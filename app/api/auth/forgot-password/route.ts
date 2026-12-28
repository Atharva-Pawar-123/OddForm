import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db/prisma";
import { generateResetToken } from "@/lib/customers/auth";
import { forgotPasswordSchema } from "@/lib/customers/schemas";
import { getRateLimiter } from "@/lib/adapters/rate-limit";
import { ConsoleEmailAdapter } from "@/lib/adapters/interfaces";

const emailAdapter = new ConsoleEmailAdapter();

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = await getRateLimiter().consume(`auth:reset:${ip}`, 3, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many reset requests. Try again later." }, { status: 429 });
  }

  const parsed = forgotPasswordSchema.safeParse(await request.json().catch(() => null));
  if (parsed.success) {
    const user = await db.user.findUnique({ where: { email: parsed.data.email } });
    if (user && !user.deletedAt) {
      const { expiresAt } = generateResetToken();
      await emailAdapter.send({
        to: user.email,
        subject: "Password reset request (DEMO)",
        html: `<p>Single-use reset link expires at ${expiresAt.toISOString()} (mock adapter).</p>`,
      });
    }
  }

  // Always return the same generic response to prevent account enumeration
  return NextResponse.json({
    message: "If an account exists for that email, a 15-minute password reset link has been sent.",
  });
}
