import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/prisma";
import { sha256Hex } from "@/lib/security/crypto";
import { getRateLimiter } from "@/lib/adapters/rate-limit";
import { getTrustedClientIp, validateCsrfOrigin } from "@/lib/security/http";

const verifySchema = z.object({ token: z.string().trim().min(20).max(256) }).strict();

export async function POST(request: NextRequest) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.ok) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });

  const ip = getTrustedClientIp(request);
  const rl = await getRateLimiter().consume(`auth:verify:${ip}`, 10, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many verification attempts." }, { status: 429 });
  }

  const parsed = verifySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid or expired verification token." }, { status: 400 });
  }

  const tokenHash = sha256Hex(parsed.data.token);
  const now = new Date();

  const ok = await db.$transaction(async (tx) => {
    const record = await tx.verificationToken.findUnique({ where: { tokenHash } });
    if (
      !record ||
      record.purpose !== "EMAIL_VERIFY" ||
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
      data: { emailVerified: true },
    });
    return true;
  });

  if (!ok) {
    return NextResponse.json({ error: "Invalid or expired verification token." }, { status: 400 });
  }

  return NextResponse.json({ ok: true, message: "Email verified successfully. You may now sign in." });
}
