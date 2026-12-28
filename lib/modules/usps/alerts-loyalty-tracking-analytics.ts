import crypto from "node:crypto";

/**
 * USP 8 — Wishlist Alert unsubscribe token
 */
export function createAlertUnsubscribeToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

/**
 * USP 13 — First-Order Welcome Discount Code
 */
export function generateFirstOrderCode(userIdShort: string): string {
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `WELCOME-${userIdShort.slice(0, 4).toUpperCase()}-${rand}`;
}

/**
 * USP 12 — Loyalty Ledger (append-only balance sum, redeem cap, anti-abuse)
 */
export function computeLoyaltyBalance(entries: Array<{ points: number }>): number {
  return entries.reduce((sum, e) => sum + e.points, 0);
}

export function validateLoyaltyRedemption(params: {
  availablePoints: number;
  requestedPoints: number;
  orderSubtotalPaise: number;
  maxRedeemPercent?: number; // default 20%
}): { allowed: boolean; maxAllowedPoints: number; reason?: string } {
  const maxPct = params.maxRedeemPercent ?? 20;
  const maxAllowedPoints = Math.min(
    Math.max(0, params.availablePoints),
    Math.floor((params.orderSubtotalPaise * maxPct) / 100 / 100) // 1 point = ₹1 (100 paise)
  );
  if (params.requestedPoints <= 0) {
    return { allowed: false, maxAllowedPoints, reason: "Requested points must be positive." };
  }
  if (params.requestedPoints > maxAllowedPoints) {
    return { allowed: false, maxAllowedPoints, reason: `Maximum redeemable points: ${maxAllowedPoints}.` };
  }
  return { allowed: true, maxAllowedPoints };
}

export function validateReferralEligibility(params: {
  referrerId: string;
  referredUserId: string;
  friendOrderStatus: string;
}): { eligible: boolean; reason?: string } {
  if (params.referrerId === params.referredUserId) {
    return { eligible: false, reason: "Self-referrals are not permitted." };
  }
  if (params.friendOrderStatus !== "DELIVERED") {
    return { eligible: false, reason: "Reward is issued only after friend's first order is delivered." };
  }
  return { eligible: true };
}

/**
 * USP 15 — Order Tracking Timeline & WhatsApp stub interface
 */
export const TRACKING_STAGES = [
  "CREATED",
  "CONFIRMED",
  "PROCESSING_PRINTING",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
] as const;

export interface WhatsAppNotifierStub {
  status: "NOT_LIVE_UNVERIFIED";
  sendOrderUpdate(orderNumber: string, stage: string): Promise<{ sent: false; reason: string }>;
}

export const whatsappNotifierStub: WhatsAppNotifierStub = {
  status: "NOT_LIVE_UNVERIFIED",
  async sendOrderUpdate() {
    return { sent: false, reason: "WhatsApp Business API is not configured or approved." };
  },
};

/**
 * USP 16 — Admin Analytics Real-Record Aggregator & CSV formula-injection-safe export
 */
export function computeAnalyticsSummary(orders: Array<{ totalPaise: number; status: string }>) {
  const paidOrders = orders.filter((o) => o.status !== "CANCELLED" && o.status !== "PAYMENT_FAILED");
  const revenuePaise = paidOrders.reduce((sum, o) => sum + o.totalPaise, 0);
  const count = paidOrders.length;
  const aovPaise = count > 0 ? Math.round(revenuePaise / count) : 0;
  return { orderCount: count, revenuePaise, aovPaise };
}

export function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
