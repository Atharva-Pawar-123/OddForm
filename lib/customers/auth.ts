import crypto from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db/prisma";
import { sha256Hex, timingSafeEqualHex } from "@/lib/security/crypto";

export const CUSTOMER_SESSION_COOKIE = "yb_customer_session";
export const CUSTOMER_SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
export const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000; // 15 minutes
export const GENERIC_LOGIN_ERROR = "Invalid email or password.";

const COMMON_PASSWORDS = new Set([
  "1234567890",
  "password123",
  "password1234",
  "qwerty12345",
  "letmein1234",
  "welcome1234",
  "admin123456",
  "iloveyou123",
  "india123456",
  "changeme123",
]);

export function validatePasswordStrength(password: string): { ok: true } | { ok: false; error: string } {
  if (password.length < 10) {
    return { ok: false, error: "Password must be at least 10 characters long." };
  }
  if (password.length > 128) {
    return { ok: false, error: "Password must be 128 characters or fewer." };
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return { ok: false, error: "This password is too common. Choose a stronger password." };
  }
  return { ok: true };
}

/**
 * Progressive lockout:
 * < 5 failures: unlocked
 * 5–7 failures: 5 minutes
 * 8–9 failures: 30 minutes
 * >= 10 failures: 2 hours
 */
export function computeLockoutUntil(failedLogins: number, now: Date = new Date()): Date | null {
  if (failedLogins < 5) return null;
  if (failedLogins < 8) return new Date(now.getTime() + 5 * 60 * 1000);
  if (failedLogins < 10) return new Date(now.getTime() + 30 * 60 * 1000);
  return new Date(now.getTime() + 2 * 60 * 60 * 1000);
}

export function generateSessionToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  return { rawToken, tokenHash: sha256Hex(rawToken) };
}

export function generateResetToken(now: Date = new Date()): {
  rawToken: string;
  tokenHash: string;
  expiresAt: Date;
} {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  return {
    rawToken,
    tokenHash: sha256Hex(rawToken),
    expiresAt: new Date(now.getTime() + PASSWORD_RESET_TTL_MS),
  };
}

/**
 * Creates a signed, time-limited guest order lookup token (never guessable by order number).
 */
export function signGuestOrderToken(
  orderNumber: string,
  secret: string = process.env.AUTH_SECRET ?? "",
  ttlMs: number = 60 * 60 * 1000,
  nowMs: number = Date.now()
): string {
  if (secret.length < 16) {
    throw new Error("AUTH_SECRET is required to sign guest order lookup tokens.");
  }
  const expiresAtMs = nowMs + ttlMs;
  const payload = `${orderNumber}.${expiresAtMs}`;
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return `${Buffer.from(payload, "utf8").toString("base64url")}.${sig}`;
}

export function verifyGuestOrderToken(
  token: string,
  secret: string = process.env.AUTH_SECRET ?? "",
  nowMs: number = Date.now()
): { valid: true; orderNumber: string } | { valid: false; reason: "malformed" | "invalid_sig" | "expired" } {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, reason: "malformed" };
  }
  let payload: string;
  try {
    payload = Buffer.from(parts[0], "base64url").toString("utf8");
  } catch {
    return { valid: false, reason: "malformed" };
  }
  const expectedSig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  if (!timingSafeEqualHex(expectedSig, parts[1])) {
    return { valid: false, reason: "invalid_sig" };
  }
  const dotIdx = payload.lastIndexOf(".");
  if (dotIdx <= 0) {
    return { valid: false, reason: "malformed" };
  }
  const orderNumber = payload.slice(0, dotIdx);
  const expiresAtMs = Number(payload.slice(dotIdx + 1));
  if (!Number.isFinite(expiresAtMs) || nowMs > expiresAtMs) {
    return { valid: false, reason: "expired" };
  }
  return { valid: true, orderNumber };
}

export interface AuthenticatedCustomer {
  userId: string;
  email: string;
  name: string | null;
  emailVerified: boolean;
  sessionId: string;
}

export async function requireCustomer(): Promise<
  { ok: true; customer: AuthenticatedCustomer } | { ok: false; status: 401; error: string }
> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(CUSTOMER_SESSION_COOKIE)?.value;
  if (!rawToken) {
    return { ok: false, status: 401, error: "Authentication required." };
  }
  const session = await db.session.findUnique({
    where: { tokenHash: sha256Hex(rawToken) },
    include: { user: true },
  });
  if (
    !session ||
    session.revokedAt ||
    session.expiresAt.getTime() < Date.now() ||
    session.user.deletedAt
  ) {
    return { ok: false, status: 401, error: "Session expired or invalid." };
  }
  return {
    ok: true,
    customer: {
      userId: session.user.id,
      email: session.user.email,
      name: session.user.name,
      emailVerified: session.user.emailVerified,
      sessionId: session.id,
    },
  };
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}
