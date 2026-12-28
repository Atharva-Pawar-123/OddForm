import type { OrderStatus, PaymentStatus } from "@prisma/client";

const ORDER_TRANSITIONS: Record<OrderStatus, ReadonlySet<OrderStatus>> = {
  CREATED: new Set(["PAYMENT_PENDING", "CONFIRMED", "CANCELLED"]),
  PAYMENT_PENDING: new Set(["CONFIRMED", "PAYMENT_FAILED", "CANCELLED"]),
  PAYMENT_FAILED: new Set(["PAYMENT_PENDING", "CANCELLED"]),
  CONFIRMED: new Set(["PROCESSING_PRINTING", "CANCELLED"]),
  PROCESSING_PRINTING: new Set(["PACKED", "CANCELLED"]),
  PACKED: new Set(["SHIPPED"]),
  SHIPPED: new Set(["OUT_FOR_DELIVERY", "RTO"]),
  OUT_FOR_DELIVERY: new Set(["DELIVERED", "RTO"]),
  DELIVERED: new Set(["RETURN_REQUESTED"]),
  RETURN_REQUESTED: new Set(["RETURN_APPROVED", "DELIVERED"]),
  RETURN_APPROVED: new Set(["RETURNED"]),
  RETURNED: new Set(["REFUND_PENDING"]),
  REFUND_PENDING: new Set(["PARTIALLY_REFUNDED", "REFUNDED"]),
  PARTIALLY_REFUNDED: new Set(["REFUNDED"]),
  REFUNDED: new Set(),
  CANCELLED: new Set(["REFUND_PENDING"]),
  RTO: new Set(["REFUND_PENDING", "RETURNED"]),
};

const PAYMENT_TRANSITIONS: Record<PaymentStatus, ReadonlySet<PaymentStatus>> = {
  CREATED: new Set(["PENDING", "CANCELLED"]),
  PENDING: new Set(["AUTHORIZED", "CAPTURED_PAID", "FAILED", "CANCELLED"]),
  AUTHORIZED: new Set(["CAPTURED_PAID", "FAILED", "CANCELLED"]),
  CAPTURED_PAID: new Set(["REFUND_PENDING"]),
  FAILED: new Set(["PENDING"]),
  CANCELLED: new Set(),
  REFUND_PENDING: new Set(["PARTIALLY_REFUNDED", "REFUNDED"]),
  PARTIALLY_REFUNDED: new Set(["REFUNDED"]),
  REFUNDED: new Set(),
};

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from]?.has(to) ?? false;
}

export function assertOrderTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransitionOrder(from, to)) {
    throw new Error(`Invalid order transition: ${from} -> ${to}`);
  }
}

export function canTransitionPayment(from: PaymentStatus, to: PaymentStatus): boolean {
  return PAYMENT_TRANSITIONS[from]?.has(to) ?? false;
}

export function assertPaymentTransition(from: PaymentStatus, to: PaymentStatus): void {
  if (!canTransitionPayment(from, to)) {
    throw new Error(`Invalid payment transition: ${from} -> ${to}`);
  }
}
