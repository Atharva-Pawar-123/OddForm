/**
 * Pure concurrency guard used by both atomic DB transactions and tamper tests.
 */
export function tryReserveUnit(
  state: { stock: number; reserved: number },
  qty: number
): { reserved: boolean; availableBefore: number; availableAfter: number } {
  const availableBefore = state.stock - state.reserved;
  if (qty <= 0 || availableBefore < qty) {
    return { reserved: false, availableBefore, availableAfter: availableBefore };
  }
  state.reserved += qty;
  return { reserved: true, availableBefore, availableAfter: state.stock - state.reserved };
}
