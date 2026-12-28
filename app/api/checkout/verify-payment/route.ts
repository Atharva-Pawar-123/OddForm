import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/prisma";
import { verifyRazorpayCheckoutSignature } from "@/lib/modules/payments/razorpay";
import { assertPaymentTransition } from "@/lib/modules/orders/state-machine";
import { writeAuditLog } from "@/lib/security/audit";

const verifySchema = z
  .object({
    internalOrderId: z.string().min(1),
    razorpay_order_id: z.string().min(1),
    razorpay_payment_id: z.string().min(1),
    razorpay_signature: z.string().min(1),
  })
  .strict();

export async function POST(request: NextRequest) {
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

  const payment = await db.payment.findFirst({
    where: {
      orderId: parsed.data.internalOrderId,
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
      ipAddress: request.headers.get("x-forwarded-for") ?? null,
    });
    return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
  }

  try {
    assertPaymentTransition(payment.status, "CAPTURED_PAID");
  } catch {
    return NextResponse.json({ ok: true, status: payment.status });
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
    note: "Signature verified; final PAID status is confirmed via authoritative Razorpay webhook.",
  });
}
