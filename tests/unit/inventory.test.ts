import { describe, expect, it } from "vitest";
import { computeStockAdjustment } from "@/lib/modules/inventory/service";

describe("Inventory StockMovement rules", () => {
  it("computes valid restock and decrement adjustments", () => {
    expect(computeStockAdjustment(10, 2, 5)).toEqual({
      beforeQty: 10,
      afterQty: 15,
      delta: 5,
    });
    expect(computeStockAdjustment(10, 2, -8)).toEqual({
      beforeQty: 10,
      afterQty: 2,
      delta: -8,
    });
  });

  it("rejects zero delta, negative stock, and adjustments below reserved count", () => {
    expect(() => computeStockAdjustment(10, 0, 0)).toThrow(/non-zero/);
    expect(() => computeStockAdjustment(5, 0, -6)).toThrow(/negative/);
    expect(() => computeStockAdjustment(10, 4, -7)).toThrow(/reserved/);
  });
});
