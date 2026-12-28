import { describe, expect, it } from "vitest";
import { validateEnv } from "@/lib/security/env";

const BASE_DEV_ENV = {
  NODE_ENV: "development",
  APP_URL: "http://localhost:3000",
  DATABASE_URL: "postgresql://postgres:pass@localhost:5432/clothing_store",
  AUTH_SECRET: "a".repeat(32),
  ENCRYPTION_KEY: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  CRON_SECRET: "b".repeat(32),
};

describe("Environment validation", () => {
  it("accepts valid development environment", () => {
    const env = validateEnv(BASE_DEV_ENV);
    expect(env.PAYMENT_PROVIDER).toBe("mock");
    expect(env.ENCRYPTION_KEY_VERSION).toBe(1);
  });

  it("rejects short AUTH_SECRET or malformed ENCRYPTION_KEY", () => {
    expect(() =>
      validateEnv({ ...BASE_DEV_ENV, AUTH_SECRET: "too-short" })
    ).toThrow(/AUTH_SECRET/);

    expect(() =>
      validateEnv({ ...BASE_DEV_ENV, ENCRYPTION_KEY: "not-hex" })
    ).toThrow(/ENCRYPTION_KEY/);
  });

  it("blocks placeholder secrets in production", () => {
    expect(() =>
      validateEnv({
        ...BASE_DEV_ENV,
        NODE_ENV: "production",
      })
    ).toThrow(/Production startup blocked/);
  });
});
