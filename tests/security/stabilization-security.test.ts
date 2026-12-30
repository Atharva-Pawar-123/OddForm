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

describe("Production env & trusted IP hardening", () => {
  it("fails closed in production for mock payments, missing redis, console email, and mock shipping", async () => {
    const { isRazorpayActive, validateEnv } = await import("@/lib/security/env");
    const prodBase = {
      NODE_ENV: "production",
      APP_URL: "https://oddform.example",
      DATABASE_URL: "postgresql://u:p@db.example:5432/oddform",
      AUTH_SECRET: "x".repeat(40),
      ENCRYPTION_KEY: "a".repeat(64),
      CRON_SECRET: "y".repeat(40),
      REDIS_URL: "redis://redis.example:6379",
      PAYMENT_PROVIDER: "razorpay",
      RAZORPAY_KEY_ID: "rzp_test_123456",
      RAZORPAY_KEY_SECRET: "secret_123456",
      RAZORPAY_WEBHOOK_SECRET: "whsec_123456",
      EMAIL_PROVIDER: "resend",
      SHIPPING_PROVIDER: "manual",
    };

    expect(isRazorpayActive(prodBase)).toBe(true);
    expect(isRazorpayActive({ ...prodBase, PAYMENT_PROVIDER: "mock" })).toBe(false);
    expect(() => validateEnv(prodBase)).not.toThrow();
    expect(() => validateEnv({ ...prodBase, PAYMENT_PROVIDER: "mock" })).toThrow(/PAYMENT_PROVIDER=mock/);
    expect(() => validateEnv({ ...prodBase, REDIS_URL: "" })).toThrow(/REDIS_URL/);
    expect(() => validateEnv({ ...prodBase, EMAIL_PROVIDER: "console" })).toThrow(/EMAIL_PROVIDER/);
    expect(() => validateEnv({ ...prodBase, SHIPPING_PROVIDER: "mock" })).toThrow(/SHIPPING_PROVIDER=mock/);
  });

  it("extracts trusted proxy IP without collapsing customers in production", async () => {
    const { getTrustedClientIp } = await import("@/lib/security/http");
    const prev = process.env.TRUST_PROXY_HEADERS;
    process.env.TRUST_PROXY_HEADERS = "true";
    try {
      const req = new Request("http://localhost:3000/api/auth/login", {
        headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.1" },
      });
      expect(getTrustedClientIp(req)).toBe("203.0.113.10");
    } finally {
      process.env.TRUST_PROXY_HEADERS = prev;
    }
  });
});
