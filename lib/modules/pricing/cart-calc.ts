import { BRAND_CONFIG } from "@/config/brand";

export interface AuthoritativeCartLine {
  variantId: string;
  unitPricePaise: number;
  quantity: number;
  giftWrap?: boolean;
}

export interface AppliedCouponRule {
  code: string;
  discountType: "PERCENT_BPS" | "FIXED_PAISE";
  discountValue: number;
  maxDiscountPaise?: number | null;
  minOrderPaise: number;
}

export interface CartTotals {
  subtotalPaise: number;
  discountPaise: number;
  giftWrapPaise: number;
  shippingPaise: number;
  codFeePaise: number;
  totalPaise: number;
  freeShippingRemainingPaise: number;
  currency: string;
}

export const GIFT_WRAP_FEE_PAISE = 4900; // ₹49 placeholder
export const STANDARD_SHIPPING_PAISE = 7900; // ₹79 placeholder

/**
 * Server-authoritative cart calculation in integer paise.
 * Never accepts prices, subtotals, or discounts from the browser.
 */
export function calculateCartTotals(
  lines: AuthoritativeCartLine[],
  options?: {
    coupon?: AppliedCouponRule | null;
    isCod?: boolean;
    freeDeliveryThresholdPaise?: number;
    standardShippingPaise?: number;
    codFeePaise?: number;
  }
): CartTotals {
  const threshold = options?.freeDeliveryThresholdPaise ?? BRAND_CONFIG.shipping.freeDeliveryThresholdPaise;
  const baseShipping = options?.standardShippingPaise ?? STANDARD_SHIPPING_PAISE;
  const baseCodFee = options?.codFeePaise ?? BRAND_CONFIG.shipping.codFeePaise;

  let subtotalPaise = 0;
  let giftWrapPaise = 0;

  for (const line of lines) {
    if (!Number.isInteger(line.unitPricePaise) || line.unitPricePaise < 0) {
      throw new Error("Invalid unit price in paise.");
    }
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
      throw new Error("Line quantity must be a positive integer.");
    }
    subtotalPaise += line.unitPricePaise * line.quantity;
    if (line.giftWrap) {
      giftWrapPaise += GIFT_WRAP_FEE_PAISE * line.quantity;
    }
  }

  let discountPaise = 0;
  const coupon = options?.coupon;
  if (coupon && subtotalPaise >= coupon.minOrderPaise) {
    if (coupon.discountType === "FIXED_PAISE") {
      discountPaise = Math.min(coupon.discountValue, subtotalPaise);
    } else {
      const computed = Math.floor((subtotalPaise * coupon.discountValue) / 10_000);
      discountPaise = coupon.maxDiscountPaise ? Math.min(computed, coupon.maxDiscountPaise) : computed;
      discountPaise = Math.min(discountPaise, subtotalPaise);
    }
  }

  const netMerchandise = subtotalPaise - discountPaise;
  const shippingPaise = lines.length === 0 ? 0 : netMerchandise >= threshold ? 0 : baseShipping;
  const freeShippingRemainingPaise = Math.max(0, threshold - netMerchandise);
  const codFeePaise = options?.isCod && lines.length > 0 ? baseCodFee : 0;
  const totalPaise = Math.max(0, netMerchandise + giftWrapPaise + shippingPaise + codFeePaise);

  return {
    subtotalPaise,
    discountPaise,
    giftWrapPaise,
    shippingPaise,
    codFeePaise,
    totalPaise,
    freeShippingRemainingPaise,
    currency: BRAND_CONFIG.currency.code,
  };
}
