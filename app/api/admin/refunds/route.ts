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

  // Step 1: Atomically lock the Order row & reserve the refund balance BEFORE calling the provider
  let reservation:
    | { replay: true; refund: unknown }
    | { replay: false; refundId: string; orderId: string; paymentProvider: string; providerPaymentId: string | null };

  try {
    reservation = await db.$transaction(async (tx) => {
      const existing = await tx.refund.findUnique({ where: { idempotencyKey: idemKey } });
      if (existing) {
        return { replay: true as const, refund: existing };
      }

      // Row-level lock prevents two concurrent admins from double-spending refundable balance
      await tx.$executeRaw`SELECT "id" FROM "Order" WHERE "id" = ${parsed.data.orderId} FOR UPDATE`;

      const order = await tx.order.findUnique({
        where: { id: parsed.data.orderId },
        include: {
          payments: {
            where: { status: { in: ["CAPTURED_PAID", "PARTIALLY_REFUNDED"] } },
            take: 1,
          },
        },
      });
      const payment = order?.payments[0];
      if (!order || !payment) {
        throw new Error("NO_PAYMENT");
      }

      const priorSum = await tx.refund.aggregate({
        where: { orderId: order.id, status: { in: ["PENDING", "PROCESSED", "PROCESSED_MOCK"] } },
        _sum: { amountPaise: true },
      });
      const remainingRefundable = payment.amountPaise - (priorSum._sum.amountPaise ?? 0);
      if (parsed.data.amountPaise > remainingRefundable) {
        throw new Error(`EXCEEDS_BALANCE:${remainingRefundable}`);
      }

      if (!payment.providerPaymentId && payment.provider === "razorpay") {
        throw new Error("MISSING_PROVIDER_PAYMENT_ID");
      }

      const pendingRefund = await tx.refund.create({
        data: {
          orderId: order.id,
          paymentId: payment.id,
          idempotencyKey: idemKey,
          amountPaise: parsed.data.amountPaise,
          currency: payment.currency,
          reason: parsed.data.reason,
          status: "PENDING",
          initiatedById: auth.admin.userId,
        },
      });

      return {
        replay: false as const,
        refundId: pendingRefund.id,
        orderId: order.id,
        paymentProvider: payment.provider,
        providerPaymentId: payment.providerPaymentId,
      };
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Refund reservation failed.";
    if (msg === "NO_PAYMENT") {
      return NextResponse.json({ error: "No refundable captured payment found for this order." }, { status: 404 });
    }
    if (msg.startsWith("EXCEEDS_BALANCE:")) {
      const rem = msg.split(":")[1];
      return NextResponse.json(
        { error: `Amount exceeds remaining refundable balance (${rem} paise).` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 409 });
  }

  if (reservation.replay) {
    return NextResponse.json({ refund: reservation.refund, idempotentReplay: true });
  }

  // Step 2: Call provider outside the DB lock; mark FAILED if provider rejects
  try {
    const adapter = getPaymentAdapter();
    const result = await adapter.createRefund({
      providerPaymentId: reservation.providerPaymentId ?? `mock_pay_${reservation.orderId}`,
      amountPaise: parsed.data.amountPaise,
      reason: parsed.data.reason,
      internalOrderId: reservation.orderId,
    });

    const refund = await db.refund.update({
      where: { id: reservation.refundId },
      data: {
        providerRefundId: result.providerRefundId,
        status: result.provider === "mock" ? "PROCESSED_MOCK" : "PENDING",
      },
    });

    await writeAuditLog({
      actorId: auth.admin.userId,
      action: "REFUND_INITIATED",
      entityType: "Refund",
      entityId: refund.id,
      afterJson: { orderId: reservation.orderId, amountPaise: refund.amountPaise, provider: result.provider },
      ipAddress: getTrustedClientIp(request),
    });

    return NextResponse.json({ refund, isTestMode: true }, { status: 201 });
  } catch (err) {
    await db.refund.update({
      where: { id: reservation.refundId },
      data: { status: "FAILED" },
    });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Provider refund call failed." },
      { status: 502 }
    );
  }
}
