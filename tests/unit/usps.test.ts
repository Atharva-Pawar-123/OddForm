import { describe, expect, it } from "vitest";
import {
  evaluateDropPurchase,
  evaluatePreorderCart,
  formatFabricSpecRows,
} from "@/lib/modules/usps/drops-preorder-fabric";
import {
  calculateBundleDiscountPaise,
  canSubmitVerifiedReview,
  suggestSize,
  validateIndianPincode,
} from "@/lib/modules/usps/fit-bundles-pincode-reviews";
import {
  computeAnalyticsSummary,
  computeLoyaltyBalance,
  createAlertUnsubscribeToken,
  generateFirstOrderCode,
  whatsappNotifierStub,
} from "@/lib/modules/usps/alerts-loyalty-tracking-analytics";
import { checkPrintDpiWarning, sanitizeCustomPrintText } from "@/lib/modules/usps/custom-print";

describe("Phase 6 USP acceptance tests", () => {
  it("USP 1: blocks purchases before drop starts and shows real low-stock badge", () => {
    const now = new Date("2026-12-28T12:00:00Z");
    const upcoming = evaluateDropPurchase({
      startsAt: new Date("2026-12-29T12:00:00Z"),
      remainingStock: 10,
      lowStockWarn: 5,
      serverNow: now,
    });
    expect(upcoming.status).toBe("UPCOMING");
    expect(upcoming.canPurchase).toBe(false);

    const liveLow = evaluateDropPurchase({
      startsAt: new Date("2026-12-27T12:00:00Z"),
      remainingStock: 3,
      lowStockWarn: 5,
      serverNow: now,
    });
    expect(liveLow.lowStockBadge).toBe("Only 3 left");
  });

  it("USP 14 & USP 5: flags mixed pre-order carts and omits unverified fabric fields", () => {
    const mixed = evaluatePreorderCart([{ isPreorder: true }, { isPreorder: false }]);
    expect(mixed.hasMixedShipment).toBe(true);
    expect(mixed.notice).toContain("ship separately");

    const rows = formatFabricSpecRows({ composition: "100% Cotton", gsm: null, originCountry: null });
    expect(rows).toEqual([{ label: "Fabric", value: "100% Cotton" }]);
  });

  it("USP 6, USP 7, USP 9, USP 11: size helper, bundles, pincode validation, verified reviews", () => {
    const fit = suggestSize({
      chestIn: 38,
      preferredFit: "oversized",
      sizeChart: [
        { size: "M", chestIn: 40 },
        { size: "L", chestIn: 44 },
      ],
    });
    expect(fit.suggestedSize).toBe("L");

    const bundle = calculateBundleDiscountPaise(
      [
        { unitPricePaise: 100000, quantity: 1, inStock: true },
        { unitPricePaise: 50000, quantity: 1, inStock: true },
      ],
      { discountType: "PERCENT_BPS", discountValue: 1000 }
    );
    expect(bundle.discountPaise).toBe(15000);

    expect(validateIndianPincode("560001")).toBe(true);
    expect(validateIndianPincode("000001")).toBe(false);
    expect(validateIndianPincode("12345")).toBe(false);

    expect(canSubmitVerifiedReview({ orderStatus: "DELIVERED", orderContainsProduct: true, alreadyReviewed: false }).allowed).toBe(true);
    expect(canSubmitVerifiedReview({ orderStatus: "SHIPPED", orderContainsProduct: true, alreadyReviewed: false }).allowed).toBe(false);
  });

  it("USP 8, USP 13, USP 12, USP 15, USP 16, USP 3 basics", async () => {
    expect(createAlertUnsubscribeToken().length).toBeGreaterThan(20);
    expect(generateFirstOrderCode("user1234")).toMatch(/^WELCOME-USER-/);
    expect(computeLoyaltyBalance([{ points: 100 }, { points: -30 }, { points: 20 }])).toBe(90);

    const wa = await whatsappNotifierStub.sendOrderUpdate("ORD-1", "SHIPPED");
    expect(wa.sent).toBe(false);

    const summary = computeAnalyticsSummary([
      { totalPaise: 100000, status: "DELIVERED" },
      { totalPaise: 200000, status: "CONFIRMED" },
      { totalPaise: 500000, status: "CANCELLED" },
    ]);
    expect(summary).toEqual({ orderCount: 2, revenuePaise: 300000, aovPaise: 150000 });

    expect(sanitizeCustomPrintText("  <script>HI</script>  ")).toBe("scriptHI/script");
    expect(checkPrintDpiWarning({ imageWidthPx: 600, imageHeightPx: 600, printWidthInches: 10, printHeightInches: 10 }).warning).toContain("Low resolution");
  });
});
