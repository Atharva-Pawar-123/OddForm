import crypto from "node:crypto";
import { timingSafeEqualHex } from "@/lib/security/crypto";

/**
 * Verifies Razorpay Standard Checkout signature using timing-safe HMAC-SHA256.
 * Official format: HMAC-SHA256(key_secret, `${razorpay_order_id}|${razorpay_payment_id}`).
 */
export function verifyRazorpayCheckoutSignature(params: {
  expectedOrderId: string;
  receivedOrderId: string;
  paymentId: string;
  signature: string;
  keySecret: string;
}): boolean {
  if (!params.keySecret || !params.signature || !params.paymentId) {
    return false;
  }
  // Prevents paying one order and applying the signature to a different order
  if (params.expectedOrderId !== params.receivedOrderId) {
    return false;
  }
  const expectedSig = crypto
    .createHmac("sha256", params.keySecret)
    .update(`${params.expectedOrderId}|${params.paymentId}`)
    .digest("hex");

  return timingSafeEqualHex(expectedSig, params.signature);
}

/**
 * Verifies Razorpay Webhook signature against the RAW request body string/buffer.
 * Never parse JSON before calling this helper.
 */
export function verifyRazorpayWebhookSignature(params: {
  rawBody: string | Buffer;
  signatureHeader: string | null;
  webhookSecret: string;
}): boolean {
  if (!params.webhookSecret || !params.signatureHeader) {
    return false;
  }
  const expectedSig = crypto
    .createHmac("sha256", params.webhookSecret)
    .update(params.rawBody)
    .digest("hex");

  return timingSafeEqualHex(expectedSig, params.signatureHeader);
}

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID &&
      process.env.RAZORPAY_KEY_SECRET &&
      process.env.RAZORPAY_WEBHOOK_SECRET
  );
}
