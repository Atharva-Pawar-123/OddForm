import { decryptPii, encryptPii } from "@/lib/security/crypto";

export const MAX_ADDRESSES_PER_USER = 10;

export function assertCanAddAddress(existingCount: number): void {
  if (existingCount >= MAX_ADDRESSES_PER_USER) {
    throw new Error(`Maximum of ${MAX_ADDRESSES_PER_USER} saved addresses reached.`);
  }
}

export interface PlainAddressFields {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
}

export interface EncryptedAddressFields {
  encryptedFullName: string;
  encryptedPhone: string;
  encryptedLine1: string;
  encryptedLine2: string | null;
  keyVersion: number;
}

export function encryptAddressFields(
  input: PlainAddressFields,
  hexKey?: string,
  keyVersion: number = Number(process.env.ENCRYPTION_KEY_VERSION ?? 1)
): EncryptedAddressFields {
  return {
    encryptedFullName: encryptPii(input.fullName, hexKey, keyVersion),
    encryptedPhone: encryptPii(input.phone, hexKey, keyVersion),
    encryptedLine1: encryptPii(input.line1, hexKey, keyVersion),
    encryptedLine2: input.line2 ? encryptPii(input.line2, hexKey, keyVersion) : null,
    keyVersion,
  };
}

export function decryptAddressFields(
  encrypted: EncryptedAddressFields,
  hexKey?: string
): PlainAddressFields {
  return {
    fullName: decryptPii(encrypted.encryptedFullName, hexKey),
    phone: decryptPii(encrypted.encryptedPhone, hexKey),
    line1: decryptPii(encrypted.encryptedLine1, hexKey),
    ...(encrypted.encryptedLine2
      ? { line2: decryptPii(encrypted.encryptedLine2, hexKey) }
      : {}),
  };
}
