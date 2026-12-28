import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from "@/lib/modules/payments/razorpay";
import { tryReserveUnit } from "@/lib/modules/orders/reservation";
import { calculateCartTotals } from "@/lib/modules/pricing/cart-calc";

const TEST_KEY_SECRET = "rzp_test_secret_1234567890";
const TEST_WEBHOOK_SECRET = "whsec_test_1234567890";

describe("Section 13.5 Payment Tamper & Concurrency Defenses", () => {
  it("accepts authentic Checkout HMAC-SHA256 signature and rejects forged/cross-order ones", () => {
    const orderA = "order_AAA";
    const orderB = "order_BBB";
    const paymentId = "pay_123";
    const validSig = crypto
      .createHmac("sha256", TEST_KEY_SECRET)
      .update(`${orderA}|${paymentId}`)
      .digest("hex");

    expect(
      verifyRazorpayCheckoutSignature({
        expectedOrderId: orderA,
        receivedOrderId: orderA,
        paymentId,
        signature: validSig,
        keySecret: TEST_KEY_SECRET,
      })
    ).toBe(true);

    // Forged signature rejected
    expect(
      verifyRazorpayCheckoutSignature({
        expectedOrderId: orderA,
        receivedOrderId: orderA,
        paymentId,
        signature: "f".repeat(validSig.length),
        keySecret: TEST_KEY_SECRET,
      })
    ).toBe(false);

    // Cross-order replay rejected (paying orderA cannot mark orderB paid)
    expect(
      verifyRazorpayCheckoutSignature({
        expectedOrderId: orderB,
        receivedOrderId: orderA,
        paymentId,
        signature: validSig,
        keySecret: TEST_KEY_SECRET,
      })
    ).toBe(false);
  });

  it("verifies raw-body webhook signatures and rejects tampered payloads", () => {
    const rawBody = '{"event":"order.paid","payload":{"id":"order_AAA"}}';
    const validSig = crypto
      .createHmac("sha256", TEST_WEBHOOK_SECRET)
      .update(rawBody)
      .digest("hex");

    expect(
      verifyRazorpayWebhookSignature({
        rawBody,
        signatureHeader: validSig,
        webhookSecret: TEST_WEBHOOK_SECRET,
      })
    ).toBe(true);

    expect(
      verifyRazorpayWebhookSignature({
        rawBody: rawBody.replace("order_AAA", "order_EVIL"),
        signatureHeader: validSig,
        webhookSecret: TEST_WEBHOOK_SECRET,
      })
    ).toBe(false);
  });

  it("prevents overselling the last unit under concurrent attempts", () => {
    const stockState = { stock: 1, reserved: 0 };
    const attempt1 = tryReserveUnit(stockState, 1);
    const attempt2 = tryReserveUnit(stockState, 1);

    expect(attempt1.reserved).toBe(true);
    expect(attempt2.reserved).toBe(false);
    expect(stockState.reserved).toBe(1);
  });

  it("computes total strictly from authoritative server price", () => {
    const totals = calculateCartTotals([{ variantId: "v1", unitPricePaise: 129900, quantity: 2 }]);
    expect(totals.subtotalPaise).toBe(259800);
    expect(totals.totalPaise).toBe(259800); // free shipping above ₹999
  });
});
