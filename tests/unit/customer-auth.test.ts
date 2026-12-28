import { describe, expect, it } from "vitest";
import {
  computeLockoutUntil,
  generateResetToken,
  signGuestOrderToken,
  validatePasswordStrength,
  verifyGuestOrderToken,
} from "@/lib/customers/auth";
import {
  assertCanAddAddress,
  decryptAddressFields,
  encryptAddressFields,
  MAX_ADDRESSES_PER_USER,
} from "@/lib/customers/address";

const TEST_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const TEST_SECRET = "test_auth_secret_at_least_32_characters_long";

describe("Customer auth & security rules", () => {
  it("enforces password length and blocks common passwords", () => {
    expect(validatePasswordStrength("short").ok).toBe(false);
    expect(validatePasswordStrength("password1234").ok).toBe(false);
    expect(validatePasswordStrength("Str0ng!Streetwear#2026").ok).toBe(true);
  });

  it("applies progressive lockout after repeated failed logins", () => {
    const now = new Date("2026-12-28T12:00:00Z");
    expect(computeLockoutUntil(4, now)).toBeNull();
    expect(computeLockoutUntil(5, now)?.getTime()).toBe(now.getTime() + 5 * 60_000);
    expect(computeLockoutUntil(8, now)?.getTime()).toBe(now.getTime() + 30 * 60_000);
    expect(computeLockoutUntil(10, now)?.getTime()).toBe(now.getTime() + 2 * 60 * 60_000);
  });

  it("generates hashed 15-minute reset tokens", () => {
    const now = new Date("2026-12-28T12:00:00Z");
    const reset = generateResetToken(now);
    expect(reset.tokenHash).not.toBe(reset.rawToken);
    expect(reset.expiresAt.getTime() - now.getTime()).toBe(15 * 60_000);
  });

  it("signs, verifies, and rejects tampered or expired guest order lookup tokens", () => {
    const nowMs = Date.UTC(2026, 11, 28, 12, 0, 0);
    const token = signGuestOrderToken("ORD-2026-0001", TEST_SECRET, 60_000, nowMs);

    expect(verifyGuestOrderToken(token, TEST_SECRET, nowMs + 10_000)).toEqual({
      valid: true,
      orderNumber: "ORD-2026-0001",
    });

    expect(verifyGuestOrderToken(`${token}x`, TEST_SECRET, nowMs + 10_000)).toEqual({
      valid: false,
      reason: "invalid_sig",
    });

    expect(verifyGuestOrderToken(token, TEST_SECRET, nowMs + 120_000)).toEqual({
      valid: false,
      reason: "expired",
    });
  });

  it("encrypts/decrypts address PII and enforces max 10 addresses", () => {
    const plain = {
      fullName: "Aarav Sharma",
      phone: "+91 9876543210",
      line1: "14 Indiranagar 100ft Rd",
      line2: "Apt 3B",
    };
    const enc = encryptAddressFields(plain, TEST_KEY, 1);
    expect(enc.encryptedLine1).not.toContain("Indiranagar");
    expect(decryptAddressFields(enc, TEST_KEY)).toEqual(plain);

    expect(() => assertCanAddAddress(MAX_ADDRESSES_PER_USER - 1)).not.toThrow();
    expect(() => assertCanAddAddress(MAX_ADDRESSES_PER_USER)).toThrow(/Maximum of 10/);
  });
});
