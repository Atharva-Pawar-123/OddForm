/**
 * USP 6 — Smart Size & Fit Helper (rules-based, explainable, no ML)
 */
export function suggestSize(input: {
  chestIn: number;
  preferredFit: "slim" | "regular" | "oversized";
  sizeChart: Array<{ size: string; chestIn: number }>;
}): { suggestedSize: string; explanation: string; uncertaintyNote: string } {
  if (input.sizeChart.length === 0) {
    throw new Error("No real size chart supplied for this product.");
  }
  const ease = input.preferredFit === "slim" ? 2 : input.preferredFit === "regular" ? 4 : 6;
  const targetChest = input.chestIn + ease;
  const sorted = [...input.sizeChart].sort((a, b) => a.chestIn - b.chestIn);
  const match = sorted.find((s) => s.chestIn >= targetChest) ?? sorted[sorted.length - 1]!;

  return {
    suggestedSize: match.size,
    explanation: `Based on chest ${input.chestIn}in and ${input.preferredFit} fit (+${ease}in ease), we suggest ${match.size}.`,
    uncertaintyNote: "Size suggestions are estimates only and not a fit guarantee.",
  };
}

/**
 * USP 7 — Complete-the-Look Bundles (server-side discount calc)
 */
export function calculateBundleDiscountPaise(
  items: Array<{ unitPricePaise: number; quantity: number; inStock: boolean }>,
  rule: { discountType: "FIXED_PAISE" | "PERCENT_BPS"; discountValue: number }
): { eligible: boolean; subtotalPaise: number; discountPaise: number; reason?: string } {
  if (items.some((i) => !i.inStock)) {
    return { eligible: false, subtotalPaise: 0, discountPaise: 0, reason: "One or more bundle items are out of stock." };
  }
  const subtotalPaise = items.reduce((sum, i) => sum + i.unitPricePaise * i.quantity, 0);
  const rawDiscount =
    rule.discountType === "FIXED_PAISE"
      ? rule.discountValue
      : Math.floor((subtotalPaise * rule.discountValue) / 10_000);
  return {
    eligible: true,
    subtotalPaise,
    discountPaise: Math.min(rawDiscount, subtotalPaise),
  };
}

/**
 * USP 9 — Pincode Delivery Check (strict 6-digit Indian pincode; clearly labelled MOCK dataset)
 */
export function validateIndianPincode(pincode: string): boolean {
  return /^[1-9][0-9]{5}$/.test(pincode.trim());
}

/**
 * USP 11 — Verified Reviews Gate (delivered orders containing product only)
 */
export function canSubmitVerifiedReview(params: {
  orderStatus: string;
  orderContainsProduct: boolean;
  alreadyReviewed: boolean;
}): { allowed: boolean; reason?: string } {
  if (params.alreadyReviewed) {
    return { allowed: false, reason: "You have already reviewed this product." };
  }
  if (params.orderStatus !== "DELIVERED" || !params.orderContainsProduct) {
    return { allowed: false, reason: "Only customers with a delivered order containing this product can review." };
  }
  return { allowed: true };
}
