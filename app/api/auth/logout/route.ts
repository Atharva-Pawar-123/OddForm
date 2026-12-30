import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db/prisma";
import { CUSTOMER_SESSION_COOKIE, requireCustomer } from "@/lib/customers/auth";
import { validateCsrfOrigin } from "@/lib/security/http";

export async function POST(request: NextRequest) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.ok) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });

  const auth = await requireCustomer();
  if (auth.ok) {
    const body = (await request.json().catch(() => ({}))) as { all?: boolean };
    if (body.all) {
      await db.session.updateMany({
        where: { userId: auth.customer.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    } else {
      await db.session.update({
        where: { id: auth.customer.sessionId },
        data: { revokedAt: new Date() },
      });
    }
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(CUSTOMER_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
