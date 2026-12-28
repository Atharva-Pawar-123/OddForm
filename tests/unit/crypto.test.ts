import { describe, expect, it } from "vitest";
import { decryptPii, encryptPii, sha256Hex, timingSafeEqualHex } from "@/lib/security/crypto";

const TEST_KEY_V1 = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const TEST_KEY_V2 = "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210";

describe("AES-256-GCM PII crypto", () => {
  it("encrypts and decrypts UTF-8 text with key version", () => {
    const plaintext = "42 MG Road, Bengaluru 560001";
    const cipher = encryptPii(plaintext, TEST_KEY_V1, 1);

    expect(cipher.startsWith("v1:")).toBe(true);
    expect(cipher).not.toContain("Bengaluru");
    expect(decryptPii(cipher, TEST_KEY_V1)).toBe(plaintext);
  });

  it("produces unique ciphertexts for identical plaintexts (random IV)", () => {
    const a = encryptPii("9876543210", TEST_KEY_V1, 1);
    const b = encryptPii("9876543210", TEST_KEY_V1, 1);
    expect(a).not.toBe(b);
  });

  it("throws on tampered ciphertext or wrong key", () => {
    const cipher = encryptPii("secret line", TEST_KEY_V1, 1);
    const tampered = `${cipher.slice(0, -2)}AA`;

    expect(() => decryptPii(tampered, TEST_KEY_V1)).toThrow();
    expect(() => decryptPii(cipher, TEST_KEY_V2)).toThrow();
  });

  it("supports timing-safe comparisons and SHA-256 hashing", () => {
    const h1 = sha256Hex("reset-token-123");
    const h2 = sha256Hex("reset-token-123");
    const h3 = sha256Hex("reset-token-999");

    expect(timingSafeEqualHex(h1, h2)).toBe(true);
    expect(timingSafeEqualHex(h1, h3)).toBe(false);
    expect(timingSafeEqualHex("short", "longer-string")).toBe(false);
  });
});
