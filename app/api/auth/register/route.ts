import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db/prisma";
import { hashPassword } from "@/lib/admin/password";
import { validatePasswordStrength } from "@/lib/customers/auth";
import { registerSchema } from "@/lib/customers/schemas";
import { getRateLimiter } from "@/lib/adapters/rate-limit";
import { ConsoleEmailAdapter } from "@/lib/adapters/interfaces";
import { writeAuditLog } from "@/lib/security/audit";

const emailAdapter = new ConsoleEmailAdapter();

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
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
  // Generic response prevents email enumeration
  if (existing) {
    return NextResponse.json(
      { message: "If this email can be registered, a verification link has been sent." },
      { status: 202 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const referralCode = `YB-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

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
    },
  });

  await emailAdapter.send({
    to: user.email,
    subject: "Verify your email address (DEMO)",
    html: "<p>Placeholder verification email — mock adapter active in dev.</p>",
  });

  await writeAuditLog({
    actorId: user.id,
    action: "CUSTOMER_REGISTERED",
    entityType: "User",
    entityId: user.id,
    ipAddress: ip,
  });

  return NextResponse.json(
    { message: "If this email can be registered, a verification link has been sent." },
    { status: 202 }
  );
}
