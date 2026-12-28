import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;

function parseHexKey(hexKey: string): Buffer {
  if (!/^[0-9a-fA-F]{64}$/.test(hexKey)) {
    throw new Error("Encryption key must be a 64-character hex string (32 bytes).");
  }
  return Buffer.from(hexKey, "hex");
}

/**
 * Encrypts a UTF-8 plaintext string using AES-256-GCM.
 * Format: v<version>:<iv_b64>:<tag_b64>:<ciphertext_b64>
 */
export function encryptPii(
  plaintext: string,
  hexKey: string = process.env.ENCRYPTION_KEY ?? "",
  keyVersion: number = Number(process.env.ENCRYPTION_KEY_VERSION ?? 1)
): string {
  const key = parseHexKey(hexKey);
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `v${keyVersion}:${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

/**
 * Decrypts a payload produced by encryptPii. Throws on tampering or wrong key.
 */
export function decryptPii(
  payload: string,
  hexKey: string = process.env.ENCRYPTION_KEY ?? ""
): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || !parts[0]?.startsWith("v")) {
    throw new Error("Malformed encrypted payload.");
  }

  const [, ivB64, tagB64, dataB64] = parts;
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Incomplete encrypted payload.");
  }

  const key = parseHexKey(hexKey);
  const iv = Buffer.from(ivB64, "base64");
  const tag = Buffer.from(tagB64, "base64");
  const data = Buffer.from(dataB64, "base64");

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
  decipher.setAuthTag(tag);

  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

/**
 * Timing-safe string comparison for HMAC signatures and tokens.
 */
export function timingSafeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * SHA-256 hex digest for storing single-use tokens hashed at rest.
 */
export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}
