import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db/prisma";
import { verifyPassword } from "@/lib/admin/password";
import {
  computeLockoutUntil,
  CUSTOMER_SESSION_COOKIE,
  CUSTOMER_SESSION_TTL_MS,
  generateSessionToken,
  GENERIC_LOGIN_ERROR,
} from "@/lib/customers/auth";
import { loginSchema } from "@/lib/customers/schemas";
import { getRateLimiter } from "@/lib/adapters/rate-limit";
import { getTrustedClientIp, validateCsrfOrigin } from "@/lib/security/http";
import { writeAuditLog } from "@/lib/security/audit";

const DUMMY_ARGON2_HASH =
  "$argon2id$v=19$m=65536,t=3,p=1$c29tZXNhbHRzb21lc2FsdA$RdescudvJCsgt3ub+b+dWRWJTmaaJObG";

export async function POST(request: NextRequest) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.ok) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });

  const ip = getTrustedClientIp(request);
  const rl = await getRateLimiter().consume(`auth:login:${ip}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many login attempts. Try again shortly." }, { status: 429 });
  }

  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });
  }

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (!user || user.deletedAt) {
    await verifyPassword(DUMMY_ARGON2_HASH, parsed.data.password);
    return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 429 });
  }

  const ok = user.passwordHash ? await verifyPassword(user.passwordHash, parsed.data.password) : false;
  if (!ok) {
    const failedLogins = user.failedLogins + 1;
    await db.user.update({
      where: { id: user.id },
      data: { failedLogins, lockedUntil: computeLockoutUntil(failedLogins) },
    });
    return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });
  }

  // Enforce verified email for customer accounts (admin/OWNER auth semantics remain separate)
  if (user.role === "CUSTOMER" && !user.emailVerified) {
    return NextResponse.json(
      { error: "Please verify your email address before signing in." },
      { status: 403 }
    );
  }

  const { rawToken, tokenHash } = generateSessionToken();
  const expiresAt = new Date(Date.now() + CUSTOMER_SESSION_TTL_MS);

  await db.$transaction([
    db.user.update({
      where: { id: user.id },
      data: { failedLogins: 0, lockedUntil: null },
    }),
    db.session.create({
      data: {
        userId: user.id,
        tokenHash,
        ipAddress: ip,
        userAgent: request.headers.get("user-agent") ?? null,
        expiresAt,
      },
    }),
  ]);

  await writeAuditLog({
    actorId: user.id,
    action: "CUSTOMER_LOGIN",
    entityType: "User",
    entityId: user.id,
    ipAddress: ip,
  });

  const res = NextResponse.json({ ok: true, user: { id: user.id, name: user.name } });
  res.cookies.set(CUSTOMER_SESSION_COOKIE, rawToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  return res;
}
