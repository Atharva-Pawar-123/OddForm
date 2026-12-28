import { NextResponse } from "next/server";
import { db } from "@/lib/db/prisma";
import { requireCustomer } from "@/lib/customers/auth";
import { decryptAddressFields } from "@/lib/customers/address";

/**
 * DPDP Data Portability Export — strictly scoped to authenticated customer.
 */
export async function GET() {
  const auth = await requireCustomer();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const user = await db.user.findUnique({
    where: { id: auth.customer.userId },
    select: {
      id: true,
      email: true,
      name: true,
      emailVerified: true,
      createdAt: true,
      addresses: true,
      consents: { select: { consentType: true, granted: true, grantedAt: true, withdrawnAt: true } },
      orders: {
        select: {
          orderNumber: true,
          status: true,
          currency: true,
          totalPaise: true,
          createdAt: true,
        },
      },
    },
  });

  if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });

  const payload = {
    exportedAt: new Date().toISOString(),
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
    },
    addresses: user.addresses.map((a) => ({
      label: a.label,
      ...decryptAddressFields({
        encryptedFullName: a.encryptedFullName,
        encryptedPhone: a.encryptedPhone,
        encryptedLine1: a.encryptedLine1,
        encryptedLine2: a.encryptedLine2,
        keyVersion: a.keyVersion,
      }),
      city: a.city,
      state: a.state,
      postalCode: a.postalCode,
      countryCode: a.countryCode,
    })),
    consents: user.consents,
    orders: user.orders,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": 'attachment; filename="my-account-data.json"',
      "Cache-Control": "no-store",
    },
  });
}
