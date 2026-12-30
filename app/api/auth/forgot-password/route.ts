import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db/prisma";
import { generateResetToken } from "@/lib/customers/auth";
import { forgotPasswordSchema } from "@/lib/customers/schemas";
import { getRateLimiter } from "@/lib/adapters/rate-limit";
import { ConsoleEmailAdapter } from "@/lib/adapters/interfaces";
import { getTrustedClientIp, validateCsrfOrigin } from "@/lib/security/http";

const emailAdapter = new ConsoleEmailAdapter();

export async function POST(request: NextRequest) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.ok) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });

  const ip = getTrustedClientIp(request);
  const rl = await getRateLimiter().consume(`auth:reset:${ip}`, 3, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many reset requests. Try again later." }, { status: 429 });
  }

  const parsed = forgotPasswordSchema.safeParse(await request.json().catch(() => null));
  if (parsed.success) {
    const user = await db.user.findUnique({ where: { email: parsed.data.email } });
    if (user && !user.deletedAt) {
      const { rawToken, tokenHash, expiresAt } = generateResetToken();

      // Revoke any previous unused PASSWORD_RESET tokens and persist the new hash
      await db.$transaction([
        db.verificationToken.updateMany({
          where: { userId: user.id, purpose: "PASSWORD_RESET", consumedAt: null },
          data: { consumedAt: new Date() },
        }),
        db.verificationToken.create({
          data: {
            userId: user.id,
            tokenHash,
            purpose: "PASSWORD_RESET",
            expiresAt,
          },
        }),
      ]);

      const baseUrl = process.env.APP_URL ?? "http://localhost:3000";
      const resetUrl = `${baseUrl}/auth/reset-password?token=${encodeURIComponent(rawToken)}`;

      await emailAdapter.send({
        to: user.email,
        subject: "Password reset request",
        html: `<p>Single-use reset link (expires in 15 min): <a href="${resetUrl}">Reset Password</a></p>`,
      });
    }
  }

  return NextResponse.json({
    message: "If an account exists for that email, a 15-minute password reset link has been sent.",
  });
}
