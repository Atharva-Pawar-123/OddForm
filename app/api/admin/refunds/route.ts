import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/prisma";
import { requireAdmin } from "@/lib/admin/session";
import { getPaymentAdapter } from "@/lib/modules/payments/adapter";
import { writeAuditLog } from "@/lib/security/audit";
import { getTrustedClientIp, validateCsrfOrigin } from "@/lib/security/http";

const refundSchema = z
  .object({
    orderId: z.string().min(1),
    amountPaise: z.number().int().positive(),
    reason: z.string().trim().min(5).max(200),
    idempotencyKey: z.string().trim().min(12).max(128).optional(),
  })
  .strict();

export async function POST(request: NextRequest) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.ok) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });

  const auth = await requireAdmin("orders:refund");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = refundSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid refund request.", issues: parsed.error.flatten() }, { status: 400 });
  }

  const idemKey = parsed.data.idempotencyKey ?? crypto.randomUUID();
  const existing = await db.refund.findUnique({ where: { idempotencyKey: idemKey } });
  if (existing) {
    return NextResponse.json({ refund: existing, idempotentReplay: true });
  }

  const order = await db.order.findUnique({
    where: { id: parsed.data.orderId },
    include: { payments: { where: { status: { in: ["CAPTURED_PAID", "PARTIALLY_REFUNDED"] } }, take: 1 } },
  });
  const payment = order?.payments[0];
  if (!order || !payment) {
    return NextResponse.json({ error: "No refundable captured payment found for this order." }, { status: 404 });
  }

  const priorSum = await db.refund.aggregate({
    where: { orderId: order.id, status: { in: ["PENDING", "PROCESSED", "PROCESSED_MOCK"] } },
    _sum: { amountPaise: true },
  });
  const remainingRefundable = payment.amountPaise - (priorSum._sum.amountPaise ?? 0);
  if (parsed.data.amountPaise > remainingRefundable) {
    return NextResponse.json(
      { error: `Amount exceeds remaining refundable balance (${remainingRefundable} paise).` },
      { status: 400 }
    );
  }

  if (!payment.providerPaymentId && payment.provider === "razorpay") {
    return NextResponse.json({ error: "Missing providerPaymentId for Razorpay refund." }, { status: 409 });
  }

  const adapter = getPaymentAdapter();
  const result = await adapter.createRefund({
    providerPaymentId: payment.providerPaymentId ?? `mock_pay_${order.id}`,
    amountPaise: parsed.data.amountPaise,
    reason: parsed.data.reason,
    internalOrderId: order.id,
  });

  // Never mark a refund completed until provider confirmation/webhook establishes it (unless explicitly mock)
  const refund = await db.refund.create({
    data: {
      orderId: order.id,
      paymentId: payment.id,
      providerRefundId: result.providerRefundId,
      idempotencyKey: idemKey,
      amountPaise: parsed.data.amountPaise,
      currency: payment.currency,
      reason: parsed.data.reason,
      status: result.provider === "mock" ? "PROCESSED_MOCK" : "PENDING",
      initiatedById: auth.admin.userId,
    },
  });

  await writeAuditLog({
    actorId: auth.admin.userId,
    action: "REFUND_INITIATED",
    entityType: "Refund",
    entityId: refund.id,
    afterJson: { orderId: order.id, amountPaise: refund.amountPaise, provider: result.provider },
    ipAddress: getTrustedClientIp(request),
  });

  return NextResponse.json({ refund, isTestMode: true }, { status: 201 });
}
