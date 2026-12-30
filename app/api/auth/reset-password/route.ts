import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/prisma";
import { hashPassword } from "@/lib/admin/password";
import { validatePasswordStrength } from "@/lib/customers/auth";
import { sha256Hex } from "@/lib/security/crypto";
import { getRateLimiter } from "@/lib/adapters/rate-limit";
import { getTrustedClientIp, validateCsrfOrigin } from "@/lib/security/http";

const resetSchema = z
  .object({
    token: z.string().trim().min(20).max(256),
    newPassword: z.string().min(10).max(128),
  })
  .strict();

export async function POST(request: NextRequest) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.ok) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });

  const ip = getTrustedClientIp(request);
  const rl = await getRateLimiter().consume(`auth:reset-confirm:${ip}`, 5, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  const parsed = resetSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid reset request." }, { status: 400 });
  }

  const strength = validatePasswordStrength(parsed.data.newPassword);
  if (!strength.ok) {
    return NextResponse.json({ error: strength.error }, { status: 400 });
  }

  const tokenHash = sha256Hex(parsed.data.token);
  const passwordHash = await hashPassword(parsed.data.newPassword);
  const now = new Date();

  const ok = await db.$transaction(async (tx) => {
    const record = await tx.verificationToken.findUnique({ where: { tokenHash } });
    if (
      !record ||
      record.purpose !== "PASSWORD_RESET" ||
      record.consumedAt ||
      record.expiresAt.getTime() < now.getTime()
    ) {
      return false;
    }

    const updated = await tx.verificationToken.updateMany({
      where: { id: record.id, consumedAt: null },
      data: { consumedAt: now },
    });
    if (updated.count !== 1) return false;

    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash, failedLogins: 0, lockedUntil: null },
    });

    // Invalidate all existing sessions after password reset
    await tx.session.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: now },
    });
    return true;
  });

  if (!ok) {
    return NextResponse.json({ error: "Invalid or expired reset token." }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    message: "Password updated and all previous sessions signed out. Please sign in.",
  });
}
