import { describe, expect, it } from "vitest";
import { assertOrderTransition, assertPaymentTransition, canTransitionOrder, canTransitionPayment } from "@/lib/modules/orders/state-machine";
import { calculateCartTotals, GIFT_WRAP_FEE_PAISE, STANDARD_SHIPPING_PAISE } from "@/lib/modules/pricing/cart-calc";
import { evaluateCodEligibility } from "@/lib/modules/orders/cod";

describe("Checkout domain rules", () => {
  it("computes integer-paise cart totals with coupon caps, gift wrap, shipping, and COD fee", () => {
    const totals = calculateCartTotals(
      [{ variantId: "v1", unitPricePaise: 99900, quantity: 1, giftWrap: true }],
      {
        coupon: { code: "DEMO10", discountType: "PERCENT_BPS", discountValue: 1000, maxDiscountPaise: 30000, minOrderPaise: 50000 },
        isCod: true,
      }
    );
    expect(totals.subtotalPaise).toBe(99900);
    expect(totals.discountPaise).toBe(9990);
    expect(totals.giftWrapPaise).toBe(GIFT_WRAP_FEE_PAISE);
    expect(totals.shippingPaise).toBe(STANDARD_SHIPPING_PAISE); // net 89910 < 99900 threshold
    expect(totals.totalPaise).toBe(99900 - 9990 + GIFT_WRAP_FEE_PAISE + STANDARD_SHIPPING_PAISE + totals.codFeePaise);
  });

  it("validates Order and Payment state machines", () => {
    expect(canTransitionOrder("PAYMENT_PENDING", "CONFIRMED")).toBe(true);
    expect(canTransitionOrder("PAYMENT_PENDING", "DELIVERED")).toBe(false);
    expect(() => assertOrderTransition("CANCELLED", "SHIPPED")).toThrow(/Invalid order transition/);

    expect(canTransitionPayment("PENDING", "CAPTURED_PAID")).toBe(true);
    expect(canTransitionPayment("FAILED", "CAPTURED_PAID")).toBe(false);
    expect(() => assertPaymentTransition("REFUNDED", "CAPTURED_PAID")).toThrow(/Invalid payment transition/);
  });

  it("enforces COD eligibility limits", () => {
    expect(evaluateCodEligibility({ orderTotalPaise: 150000, pincodeCodAllowed: true, allItemsAllowCod: true }).allowed).toBe(true);
    expect(evaluateCodEligibility({ orderTotalPaise: 150000, pincodeCodAllowed: false, allItemsAllowCod: true }).allowed).toBe(false);
    expect(evaluateCodEligibility({ orderTotalPaise: 900000, pincodeCodAllowed: true, allItemsAllowCod: true }).allowed).toBe(false);
  });
});
