import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/prisma";
import { requireCustomer, verifyGuestOrderToken } from "@/lib/customers/auth";
import { verifyRazorpayCheckoutSignature } from "@/lib/modules/payments/razorpay";
import { assertPaymentTransition } from "@/lib/modules/orders/state-machine";
import { getRateLimiter } from "@/lib/adapters/rate-limit";
import { getTrustedClientIp, validateCsrfOrigin } from "@/lib/security/http";
import { writeAuditLog } from "@/lib/security/audit";

const verifySchema = z
  .object({
    internalOrderId: z.string().min(1),
    razorpay_order_id: z.string().min(1),
    razorpay_payment_id: z.string().min(1),
    razorpay_signature: z.string().min(1),
    guestToken: z.string().optional(),
  })
  .strict();

export async function POST(request: NextRequest) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.ok) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });

  const ip = getTrustedClientIp(request);
  const rl = await getRateLimiter().consume(`checkout:verify:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many verification requests." }, { status: 429 });
  }

  const secret = process.env.RAZORPAY_KEY_SECRET ?? "";
  if (!secret) {
    return NextResponse.json(
      { error: "Payment gateway is in MOCK/TEST boundary mode (no Razorpay secret configured)." },
      { status: 503 }
    );
  }

  const parsed = verifySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid verification payload." }, { status: 400 });
  }

  const order = await db.order.findUnique({
    where: { id: parsed.data.internalOrderId },
    select: { id: true, orderNumber: true, userId: true },
  });
  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  // Ownership check prevents IDOR / cross-order verification attempts
  const customerAuth = await requireCustomer();
  if (order.userId) {
    if (!customerAuth.ok || customerAuth.customer.userId !== order.userId) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
  } else {
    const tokenOk = parsed.data.guestToken
      ? verifyGuestOrderToken(parsed.data.guestToken)
      : { valid: false as const };
    if (!tokenOk.valid || tokenOk.orderNumber !== order.orderNumber) {
      return NextResponse.json({ error: "Valid guest order token required." }, { status: 403 });
    }
  }

  const payment = await db.payment.findFirst({
    where: {
      orderId: order.id,
      providerOrderId: parsed.data.razorpay_order_id,
    },
  });

  if (!payment || !payment.providerOrderId) {
    return NextResponse.json({ error: "Payment order mismatch." }, { status: 404 });
  }

  const isValid = verifyRazorpayCheckoutSignature({
    expectedOrderId: payment.providerOrderId,
    receivedOrderId: parsed.data.razorpay_order_id,
    paymentId: parsed.data.razorpay_payment_id,
    signature: parsed.data.razorpay_signature,
    keySecret: secret,
  });

  if (!isValid) {
    await writeAuditLog({
      action: "PAYMENT_SIGNATURE_REJECTED",
      entityType: "Payment",
      entityId: payment.id,
      ipAddress: ip,
    });
    return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
  }

  // Never mark CAPTURED_PAID from browser callback alone — webhook is the source of truth
  if (payment.status === "CAPTURED_PAID" || payment.status === "AUTHORIZED") {
    return NextResponse.json({ ok: true, status: payment.status });
  }

  try {
    assertPaymentTransition(payment.status, "AUTHORIZED");
  } catch {
    return NextResponse.json({ error: "Payment cannot transition to authorized." }, { status: 409 });
  }

  await db.payment.update({
    where: { id: payment.id },
    data: {
      status: "AUTHORIZED",
      providerPaymentId: parsed.data.razorpay_payment_id,
    },
  });

  return NextResponse.json({
    ok: true,
    status: "AUTHORIZED",
    note: "Signature verified; final PAID status is confirmed via authoritative Razorpay webhook.",
  });
}
