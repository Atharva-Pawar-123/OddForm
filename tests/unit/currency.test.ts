import { describe, expect, it } from "vitest";
import { formatMoney } from "@/lib/pricing/currency";

describe("formatMoney", () => {
  it("formats integer paise to INR cleanly", () => {
    expect(formatMoney(99900)).toBe("₹999");
    expect(formatMoney(149950)).toBe("₹1,499.50");
  });
});
