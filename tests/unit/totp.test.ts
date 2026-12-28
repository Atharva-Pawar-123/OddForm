import { describe, expect, it } from "vitest";
import {
  buildTotpUri,
  generateBackupCodes,
  generateTotpCode,
  generateTotpSecret,
  verifyTotpCode,
} from "@/lib/admin/totp";

describe("Admin TOTP 2FA", () => {
  it("generates and verifies 6-digit codes within ±1 time step", () => {
    const secret = generateTotpSecret();
    const now = Date.UTC(2026, 11, 27, 12, 0, 0);
    const code = generateTotpCode(secret, now);

    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(secret, code, now)).toBe(true);
    expect(verifyTotpCode(secret, code, now + 29_000)).toBe(true);
    expect(verifyTotpCode(secret, code, now + 120_000)).toBe(false);
    expect(verifyTotpCode(secret, "00000a", now)).toBe(false);
  });

  it("builds valid otpauth URI and hashed backup codes", () => {
    const secret = generateTotpSecret();
    const uri = buildTotpUri(secret, "owner@example.com", "YOUR BRAND");
    expect(uri).toContain("otpauth://totp/");
    expect(uri).toContain(`secret=${secret}`);

    const backup = generateBackupCodes(8);
    expect(backup.plain).toHaveLength(8);
    expect(backup.hashes).toHaveLength(8);
    expect(backup.hashes[0]).not.toBe(backup.plain[0]);
  });
});
