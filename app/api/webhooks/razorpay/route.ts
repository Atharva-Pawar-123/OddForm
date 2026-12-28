import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db/prisma";
import { verifyRazorpayWebhookSignature } from "@/lib/modules/payments/razorpay";
import { logEvent } from "@/lib/security/logger";

/**
 * Razorpay Webhook (Authoritative source of truth).
 * Reads the RAW request body before JSON parsing for HMAC-SHA256 verification.
 * Deduplicates events via unique WebhookEvent.providerEventId.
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

  let parsed: { event?: string };
  try {
    parsed = JSON.parse(rawBody) as { event?: string };
  } catch {
    return NextResponse.json({ error: "Malformed webhook JSON." }, { status: 400 });
  }

  const existing = await db.webhookEvent.findUnique({ where: { providerEventId: eventId } });
  if (existing) {
    return NextResponse.json({ status: "duplicate_ignored" }, { status: 200 });
  }

  await db.webhookEvent.create({
    data: {
      provider: "razorpay",
      providerEventId: eventId,
      eventType: parsed.event ?? "unknown",
      processedAt: new Date(),
      outcome: "recorded",
    },
  });

  logEvent("info", "RAZORPAY_WEBHOOK_ACCEPTED", { eventId, eventType: parsed.event });
  return NextResponse.json({ status: "ok" }, { status: 200 });
}
