import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db/prisma";
import { requireCustomer } from "@/lib/customers/auth";
import {
  assertCanAddAddress,
  decryptAddressFields,
  encryptAddressFields,
} from "@/lib/customers/address";
import { addressCreateSchema } from "@/lib/customers/schemas";

export async function GET() {
  const auth = await requireCustomer();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const rows = await db.address.findMany({
    where: { userId: auth.customer.userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });

  const addresses = rows.map((row) => ({
    id: row.id,
    label: row.label,
    ...decryptAddressFields({
      encryptedFullName: row.encryptedFullName,
      encryptedPhone: row.encryptedPhone,
      encryptedLine1: row.encryptedLine1,
      encryptedLine2: row.encryptedLine2,
      keyVersion: row.keyVersion,
    }),
    city: row.city,
    state: row.state,
    postalCode: row.postalCode,
    countryCode: row.countryCode,
    isDefault: row.isDefault,
  }));

  return NextResponse.json({ addresses });
}

export async function POST(request: NextRequest) {
  const auth = await requireCustomer();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = addressCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed.", issues: parsed.error.flatten() }, { status: 400 });
  }

  const existingCount = await db.address.count({ where: { userId: auth.customer.userId } });
  try {
    assertCanAddAddress(existingCount);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Address limit reached." }, { status: 400 });
  }

  const encrypted = encryptAddressFields({
    fullName: parsed.data.fullName,
    phone: parsed.data.phone,
    line1: parsed.data.line1,
    line2: parsed.data.line2,
  });

  const created = await db.address.create({
    data: {
      userId: auth.customer.userId,
      label: parsed.data.label,
      ...encrypted,
      city: parsed.data.city,
      state: parsed.data.state,
      postalCode: parsed.data.postalCode,
      countryCode: parsed.data.countryCode,
      isDefault: parsed.data.isDefault || existingCount === 0,
    },
    select: { id: true, label: true, city: true, state: true, postalCode: true, isDefault: true },
  });

  return NextResponse.json({ address: created }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireCustomer();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing address id." }, { status: 400 });

  // Scoped strictly to authenticated user (prevents IDOR)
  const deleted = await db.address.deleteMany({
    where: { id, userId: auth.customer.userId },
  });
  if (deleted.count === 0) {
    return NextResponse.json({ error: "Address not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
