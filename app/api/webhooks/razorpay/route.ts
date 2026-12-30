import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db/prisma";
import { verifyRazorpayWebhookSignature } from "@/lib/modules/payments/razorpay";
import { commitReservedVariants, releaseReservedVariants } from "@/lib/modules/inventory/atomic";
import { logEvent } from "@/lib/security/logger";

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        amount?: number;
        currency?: string;
      };
    };
  };
}

/**
 * Authoritative Razorpay Webhook Reconciliation.
 * Reads raw request body before JSON parsing for HMAC-SHA256 verification.
 * Deduplication and state changes execute inside ONE PostgreSQL transaction.
 */
export async function POST(request: NextRequest) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET ?? "";
  if (!webhookSecret) {
    return NextResponse.json({ error: "Webhook secret not configured." }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  if (!verifyRazorpayWebhookSignature({ rawBody, signatureHeader: signature, webhookSecret })) {
    logEvent("warn", "RAZORPAY_WEBHOOK_INVALID_SIGNATURE");
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  const eventId = request.headers.get("x-razorpay-event-id");
  if (!eventId) {
    return NextResponse.json({ error: "Missing event id header." }, { status: 400 });
  }

  let parsed: RazorpayWebhookPayload;
  try {
    parsed = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Malformed webhook JSON." }, { status: 400 });
  }

  const eventType = parsed.event ?? "unknown";

  try {
    const outcome = await db.$transaction(async (tx) => {
      // Atomic idempotency claim — concurrent duplicates fail with P2002
      await tx.webhookEvent.create({
        data: {
          provider: "razorpay",
          providerEventId: eventId,
          eventType,
          outcome: "processing",
        },
      });

      const paymentEntity = parsed.payload?.payment?.entity;
      const refundEntity = parsed.payload?.refund?.entity;

      if (eventType === "payment.captured" || eventType === "order.paid") {
        // Strictly require payment id, order id, integer amount, currency, and captured status
        if (
          !paymentEntity?.id ||
          !paymentEntity?.order_id ||
          typeof paymentEntity.amount !== "number" ||
          !Number.isInteger(paymentEntity.amount) ||
          !paymentEntity.currency ||
          paymentEntity.status !== "captured"
        ) {
          await tx.webhookEvent.update({
            where: { providerEventId: eventId },
            data: { processedAt: new Date(), outcome: "invalid_captured_payload" },
          });
          return "invalid_captured_payload";
        }

        const payment = await tx.payment.findUnique({
          where: { providerOrderId: paymentEntity.order_id },
          include: { order: { include: { items: true } } },
        });
        if (!payment) {
          await tx.webhookEvent.update({
            where: { providerEventId: eventId },
            data: { processedAt: new Date(), outcome: "unmatched_order" },
          });
          return "unmatched_order";
        }

        if (
          paymentEntity.amount !== payment.amountPaise ||
          paymentEntity.currency !== payment.currency
        ) {
          await tx.webhookEvent.update({
            where: { providerEventId: eventId },
            data: { processedAt: new Date(), outcome: "amount_currency_mismatch" },
          });
          return "amount_currency_mismatch";
        }

        // Prevent duplicate capture / out-of-order regression
        if (payment.status === "CAPTURED_PAID" || payment.status === "REFUNDED" || payment.status === "PARTIALLY_REFUNDED") {
          await tx.webhookEvent.update({
            where: { providerEventId: eventId },
            data: { processedAt: new Date(), outcome: "already_final" },
          });
          return "already_final";
        }

        // Only confirm & commit stock if order is still PAYMENT_PENDING (prevents racing with expiry)
        const orderTransition = await tx.$executeRaw`
          UPDATE "Order"
          SET "status" = 'CONFIRMED',
              "reservationExpiresAt" = NULL,
              "updatedAt" = NOW()
          WHERE "id" = ${payment.orderId}
            AND "status" = 'PAYMENT_PENDING'
        `;

        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: "CAPTURED_PAID",
            providerPaymentId: paymentEntity.id ?? payment.providerPaymentId,
          },
        });

        if (orderTransition === 1) {
          await commitReservedVariants(
            tx,
            payment.order.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
            payment.orderId,
            `Committed via webhook ${eventId}`
          );
          await tx.orderStatusHistory.create({
            data: {
              orderId: payment.orderId,
              status: "CONFIRMED",
              note: `Payment captured via authoritative webhook (${eventType})`,
            },
          });
        }

        await tx.webhookEvent.update({
          where: { providerEventId: eventId },
          data: { processedAt: new Date(), outcome: orderTransition === 1 ? "captured_confirmed" : "captured_needs_reconcile" },
        });
        return orderTransition === 1 ? "captured_confirmed" : "captured_needs_reconcile";
      }

      if (eventType === "payment.failed" && paymentEntity?.order_id) {
        const payment = await tx.payment.findUnique({
          where: { providerOrderId: paymentEntity.order_id },
          include: { order: { include: { items: true } } },
        });
        if (!payment) {
          await tx.webhookEvent.update({
            where: { providerEventId: eventId },
            data: { processedAt: new Date(), outcome: "unmatched_order" },
          });
          return "unmatched_order";
        }

        // Never regress a captured/refunded payment
        if (payment.status === "CAPTURED_PAID" || payment.status === "REFUNDED" || payment.status === "PARTIALLY_REFUNDED") {
          await tx.webhookEvent.update({
            where: { providerEventId: eventId },
            data: { processedAt: new Date(), outcome: "ignored_terminal" },
          });
          return "ignored_terminal";
        }

        const orderTransition = await tx.$executeRaw`
          UPDATE "Order"
          SET "status" = 'PAYMENT_FAILED',
              "reservationExpiresAt" = NULL,
              "updatedAt" = NOW()
          WHERE "id" = ${payment.orderId}
            AND "status" = 'PAYMENT_PENDING'
        `;

        await tx.payment.update({
          where: { id: payment.id },
          data: { status: "FAILED" },
        });

        if (orderTransition === 1) {
          await releaseReservedVariants(
            tx,
            payment.order.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
            payment.orderId,
            `Payment failed via webhook ${eventId}`
          );
          await tx.orderStatusHistory.create({
            data: {
              orderId: payment.orderId,
              status: "PAYMENT_FAILED",
              note: "Payment failed; stock reservation released",
            },
          });
        }

        await tx.webhookEvent.update({
          where: { providerEventId: eventId },
          data: { processedAt: new Date(), outcome: "failed_released" },
        });
        return "failed_released";
      }

      if (eventType === "refund.processed" && refundEntity?.payment_id && refundEntity?.id) {
        const payment = await tx.payment.findUnique({
          where: { providerPaymentId: refundEntity.payment_id },
        });
        if (!payment) {
          await tx.webhookEvent.update({
            where: { providerEventId: eventId },
            data: { processedAt: new Date(), outcome: "unmatched_payment" },
          });
          return "unmatched_payment";
        }

        await tx.refund.updateMany({
          where: { providerRefundId: refundEntity.id },
          data: { status: "PROCESSED", processedAt: new Date() },
        });

        const totalRefunded = await tx.refund.aggregate({
          where: { orderId: payment.orderId, status: "PROCESSED" },
          _sum: { amountPaise: true },
        });
        const refundedSum = totalRefunded._sum.amountPaise ?? 0;
        const isFull = refundedSum >= payment.amountPaise;

        await tx.payment.update({
          where: { id: payment.id },
          data: { status: isFull ? "REFUNDED" : "PARTIALLY_REFUNDED" },
        });
        await tx.order.update({
          where: { id: payment.orderId },
          data: { status: isFull ? "REFUNDED" : "PARTIALLY_REFUNDED" },
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId: payment.orderId,
            status: isFull ? "REFUNDED" : "PARTIALLY_REFUNDED",
            note: `Refund processed via webhook ${eventId} (no automatic physical restock)`,
          },
        });
        await tx.webhookEvent.update({
          where: { providerEventId: eventId },
          data: { processedAt: new Date(), outcome: isFull ? "refunded_full" : "refunded_partial" },
        });
        return isFull ? "refunded_full" : "refunded_partial";
      }

      await tx.webhookEvent.update({
        where: { providerEventId: eventId },
        data: { processedAt: new Date(), outcome: "ignored_event_type" },
      });
      return "ignored_event_type";
    });

    logEvent("info", "RAZORPAY_WEBHOOK_PROCESSED", { eventId, eventType, outcome });
    return NextResponse.json({ status: outcome }, { status: 200 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json({ status: "duplicate_ignored" }, { status: 200 });
    }
    logEvent("error", "RAZORPAY_WEBHOOK_ERROR", { eventId, err: String(err) });
    return NextResponse.json({ error: "Temporary processing error." }, { status: 500 });
  }
}
