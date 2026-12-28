import { describe, expect, it } from "vitest";
import {
  escapeCsvCell,
  validateLoyaltyRedemption,
  validateReferralEligibility,
} from "@/lib/modules/usps/alerts-loyalty-tracking-analytics";
import { canCheckoutCustomDesign } from "@/lib/modules/usps/custom-print";

describe("Phase 6 USP security tests", () => {
  it("blocks self-referral and premature referral rewards", () => {
    expect(
      validateReferralEligibility({
        referrerId: "user-1",
        referredUserId: "user-1",
        friendOrderStatus: "DELIVERED",
      }).eligible
    ).toBe(false);

    expect(
      validateReferralEligibility({
        referrerId: "user-1",
        referredUserId: "user-2",
        friendOrderStatus: "SHIPPED",
      }).eligible
    ).toBe(false);
  });

  it("caps loyalty redemption and blocks overdraw attempts", () => {
    const res = validateLoyaltyRedemption({
      availablePoints: 500,
      requestedPoints: 250,
      orderSubtotalPaise: 100000, // ₹1000 -> max 20% = 200 pts
      maxRedeemPercent: 20,
    });
    expect(res.allowed).toBe(false);
    expect(res.maxAllowedPoints).toBe(200);
  });

  it("neutralizes CSV formula injection in analytics exports", () => {
    expect(escapeCsvCell("=cmd|' /C calc'!A0")).toBe('"\'=cmd|\' /C calc\'!A0"');
    expect(escapeCsvCell("+SUM(A1:A2)")).toBe('"\'+SUM(A1:A2)"');
  });

  it("blocks Custom Print Studio checkout unless IP confirmed and APPROVED", () => {
    expect(canCheckoutCustomDesign({ ipConfirmed: false, moderationStatus: "APPROVED" }).allowed).toBe(false);
    expect(canCheckoutCustomDesign({ ipConfirmed: true, moderationStatus: "PENDING" }).allowed).toBe(false);
    expect(canCheckoutCustomDesign({ ipConfirmed: true, moderationStatus: "REJECTED" }).allowed).toBe(false);
    expect(canCheckoutCustomDesign({ ipConfirmed: true, moderationStatus: "APPROVED" }).allowed).toBe(true);
  });
});
