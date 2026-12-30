import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db/prisma";
import { CUSTOMER_SESSION_COOKIE, requireCustomer } from "@/lib/customers/auth";
import { validateCsrfOrigin } from "@/lib/security/http";
import { writeAuditLog } from "@/lib/security/audit";

/**
 * DPDP Account Erasure: hard-deletes mutable personal records (addresses, fitProfile, sessions)
 * and anonymizes the User row so legal order history remains intact without PII.
 */
export async function POST(request: NextRequest) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.ok) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });

  const auth = await requireCustomer();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const userId = auth.customer.userId;
  const anonymizedEmail = `deleted+${crypto.randomUUID()}@anonymized.invalid`;

  await db.$transaction([
    db.address.deleteMany({ where: { userId } }),
    db.fitProfile.deleteMany({ where: { userId } }),
    db.session.deleteMany({ where: { userId } }),
    db.stockAlert.deleteMany({ where: { userId } }),
    db.priceAlert.deleteMany({ where: { userId } }),
    db.user.update({
      where: { id: userId },
      data: {
        email: anonymizedEmail,
        name: "Deleted Customer",
        passwordHash: null,
        deletedAt: new Date(),
      },
    }),
  ]);

  await writeAuditLog({
    actorId: userId,
    action: "CUSTOMER_ACCOUNT_ERASED",
    entityType: "User",
    entityId: userId,
  });

  const res = NextResponse.json({ ok: true, message: "Your personal data has been erased." });
  res.cookies.set(CUSTOMER_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
