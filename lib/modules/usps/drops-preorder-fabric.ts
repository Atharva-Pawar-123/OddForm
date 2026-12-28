/**
 * USP 1 — Design Drops (server-time countdown & real scarcity only)
 */
export function evaluateDropPurchase(params: {
  startsAt: Date;
  endsAt?: Date | null;
  remainingStock: number;
  lowStockWarn: number;
  serverNow?: Date;
}): {
  status: "UPCOMING" | "LIVE" | "ENDED" | "SOLD_OUT";
  canPurchase: boolean;
  msUntilStart: number;
  lowStockBadge: string | null;
} {
  const nowMs = (params.serverNow ?? new Date()).getTime();
  if (nowMs < params.startsAt.getTime()) {
    return { status: "UPCOMING", canPurchase: false, msUntilStart: params.startsAt.getTime() - nowMs, lowStockBadge: null };
  }
  if (params.endsAt && nowMs > params.endsAt.getTime()) {
    return { status: "ENDED", canPurchase: false, msUntilStart: 0, lowStockBadge: null };
  }
  if (params.remainingStock <= 0) {
    return { status: "SOLD_OUT", canPurchase: false, msUntilStart: 0, lowStockBadge: null };
  }
  const lowStockBadge =
    params.remainingStock <= params.lowStockWarn ? `Only ${params.remainingStock} left` : null;
  return { status: "LIVE", canPurchase: true, msUntilStart: 0, lowStockBadge };
}

/**
 * USP 14 — Pre-Order Mode (split-shipment notice & estimated window)
 */
export function evaluatePreorderCart(items: Array<{ isPreorder: boolean }>): {
  hasPreorder: boolean;
  hasMixedShipment: boolean;
  notice: string | null;
} {
  const hasPreorder = items.some((i) => i.isPreorder);
  const hasInStock = items.some((i) => !i.isPreorder);
  const hasMixedShipment = hasPreorder && hasInStock;
  return {
    hasPreorder,
    hasMixedShipment,
    notice: hasMixedShipment
      ? "Your order contains both in-stock and pre-order items. They may ship separately. Ship dates are estimates."
      : hasPreorder
        ? "This is a pre-order batch item. Ship date is an estimate."
        : null,
  };
}

/**
 * USP 5 — Fabric & Print Transparency (omits unverified/missing fields; never invents)
 */
export function formatFabricSpecRows(spec: {
  composition?: string | null;
  gsm?: number | null;
  fitCut?: string | null;
  printMethod?: string | null;
  originCountry?: string | null;
  careInstructions?: string | null;
}): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [];
  if (spec.composition) rows.push({ label: "Fabric", value: spec.composition });
  if (typeof spec.gsm === "number" && spec.gsm > 0) rows.push({ label: "Weight", value: `${spec.gsm} GSM` });
  if (spec.fitCut) rows.push({ label: "Fit", value: spec.fitCut });
  if (spec.printMethod) rows.push({ label: "Print Method", value: spec.printMethod });
  if (spec.originCountry) rows.push({ label: "Origin", value: spec.originCountry });
  if (spec.careInstructions) rows.push({ label: "Care", value: spec.careInstructions });
  return rows;
}
