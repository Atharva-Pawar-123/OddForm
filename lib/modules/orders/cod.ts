import { BRAND_CONFIG } from "@/config/brand";
import { FEATURES } from "@/config/features";

export interface CodCheckInput {
  orderTotalPaise: number;
  pincodeCodAllowed: boolean;
  allItemsAllowCod: boolean;
  customerBlocked?: boolean;
}

export interface CodEligibilityResult {
  allowed: boolean;
  reason?: string;
  codFeePaise: number;
}

export function evaluateCodEligibility(input: CodCheckInput): CodEligibilityResult {
  if (!FEATURES.codEnabled) {
    return { allowed: false, reason: "Cash on Delivery is currently disabled.", codFeePaise: 0 };
  }
  if (input.customerBlocked) {
    return { allowed: false, reason: "COD is unavailable for this account.", codFeePaise: 0 };
  }
  if (!input.pincodeCodAllowed) {
    return { allowed: false, reason: "COD is not available for this pincode.", codFeePaise: 0 };
  }
  if (!input.allItemsAllowCod) {
    return { allowed: false, reason: "One or more items are not eligible for COD.", codFeePaise: 0 };
  }
  if (input.orderTotalPaise > BRAND_CONFIG.shipping.codMaxOrderValuePaise) {
    return {
      allowed: false,
      reason: "Order exceeds the maximum allowed value for Cash on Delivery.",
      codFeePaise: 0,
    };
  }
  return { allowed: true, codFeePaise: BRAND_CONFIG.shipping.codFeePaise };
}
