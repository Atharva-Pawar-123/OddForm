import { describe, expect, it } from "vitest";
import { computeCheckoutFingerprint } from "@/lib/modules/inventory/atomic";
import { RazorpayPaymentAdapter } from "@/lib/modules/payments/adapter";
import { validateCsrfOrigin } from "@/lib/security/http";
import { ConsoleEmailAdapter } from "@/lib/adapters/interfaces";

describe("Stabilization security guards", () => {
  it("blocks live Razorpay keys during stabilization", () => {
    expect(() => new RazorpayPaymentAdapter("rzp_live_1234567890", "secret")).toThrow(
      /Live Razorpay keys are blocked/
    );
  });

  it("computes deterministic checkout idempotency fingerprints and detects payload tampering", () => {
    const fp1 = computeCheckoutFingerprint({
      scope: "user:1",
      items: [
        { variantId: "v2", quantity: 1 },
        { variantId: "v1", quantity: 2 },
      ],
      postalCode: "400001",
      paymentMethod: "RAZORPAY",
      couponCode: "demo10",
    });
    const fp2 = computeCheckoutFingerprint({
      scope: "user:1",
      items: [
        { variantId: "v1", quantity: 2 },
        { variantId: "v2", quantity: 1 },
      ],
      postalCode: "400001",
      paymentMethod: "RAZORPAY",
      couponCode: "DEMO10",
    });
    const fpTampered = computeCheckoutFingerprint({
      scope: "user:1",
      items: [
        { variantId: "v1", quantity: 1 },
        { variantId: "v2", quantity: 1 },
      ],
      postalCode: "400001",
      paymentMethod: "RAZORPAY",
      couponCode: "DEMO10",
    });

    expect(fp1).toBe(fp2);
    expect(fp1).not.toBe(fpTampered);
  });

  it("rejects cross-origin CSRF requests while allowing same-origin", () => {
    const same = new Request("http://localhost:3000/api/cart", {
      headers: { origin: "http://localhost:3000" },
    });
    const cross = new Request("http://localhost:3000/api/cart", {
      headers: { origin: "https://evil.example" },
    });
    expect(validateCsrfOrigin(same, "http://localhost:3000").ok).toBe(true);
    expect(validateCsrfOrigin(cross, "http://localhost:3000").ok).toBe(false);
  });

  it("fails closed if ConsoleEmailAdapter is invoked in production", async () => {
    const prev = process.env.NODE_ENV;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    try {
      const adapter = new ConsoleEmailAdapter();
      await expect(
        adapter.send({ to: "a@example.com", subject: "test", html: "<p>hi</p>" })
      ).rejects.toThrow(/ConsoleEmailAdapter cannot be used in production/);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prev;
    }
  });
});
