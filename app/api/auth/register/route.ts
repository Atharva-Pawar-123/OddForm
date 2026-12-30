import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db/prisma";
import { hashPassword } from "@/lib/admin/password";
import { validatePasswordStrength } from "@/lib/customers/auth";
import { registerSchema } from "@/lib/customers/schemas";
import { sha256Hex } from "@/lib/security/crypto";
import { getRateLimiter } from "@/lib/adapters/rate-limit";
import { ConsoleEmailAdapter } from "@/lib/adapters/interfaces";
import { getTrustedClientIp, validateCsrfOrigin } from "@/lib/security/http";
import { writeAuditLog } from "@/lib/security/audit";

const emailAdapter = new ConsoleEmailAdapter();
const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export async function POST(request: NextRequest) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.ok) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });

  const ip = getTrustedClientIp(request);
  const rl = await getRateLimiter().consume(`auth:register:${ip}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
  }

  const parsed = registerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed.", issues: parsed.error.flatten() }, { status: 400 });
  }

  const strength = validatePasswordStrength(parsed.data.password);
  if (!strength.ok) {
    return NextResponse.json({ error: strength.error }, { status: 400 });
  }

  const existing = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) {
    return NextResponse.json(
      { message: "If this email can be registered, a verification link has been sent." },
      { status: 202 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const referralCode = `YB-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  const rawVerifyToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = sha256Hex(rawVerifyToken);
  const expiresAt = new Date(Date.now() + EMAIL_VERIFY_TTL_MS);

  const user = await db.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      role: "CUSTOMER",
      emailVerified: false,
      profile: { create: { referralCode, interests: [] } },
      consents: {
        create: [
          { consentType: "TERMS", granted: true, ipAddress: ip },
          { consentType: "PRIVACY", granted: true, ipAddress: ip },
        ],
      },
      tokens: {
        create: {
          tokenHash,
          purpose: "EMAIL_VERIFY",
          expiresAt,
        },
      },
    },
  });

  const baseUrl = process.env.APP_URL ?? "http://localhost:3000";
  const verifyUrl = `${baseUrl}/auth/verify-email?token=${encodeURIComponent(rawVerifyToken)}`;

  await emailAdapter.send({
    to: user.email,
    subject: "Verify your email address",
    html: `<p>Verify your account: <a href="${verifyUrl}">Verify Email</a> (expires in 24 hours).</p>`,
  });

  await writeAuditLog({
    actorId: user.id,
    action: "CUSTOMER_REGISTERED",
    entityType: "User",
    entityId: user.id,
    ipAddress: ip,
  });

  return NextResponse.json(
    {
      message:
        process.env.NODE_ENV === "production"
          ? "If this email can be registered, a verification link has been sent."
          : "Account created (MOCK EMAIL MODE — real email is not sent in local dev). Verify via POST /api/auth/verify-email.",
      ...(process.env.NODE_ENV !== "production" ? { emailMocked: true } : {}),
    },
    { status: 202 }
  );
}
