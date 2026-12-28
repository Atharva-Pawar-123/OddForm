import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db/prisma";
import { requireAdmin } from "@/lib/admin/session";
import { bundleCreateSchema } from "@/lib/modules/catalogue/schemas";
import { writeAuditLog } from "@/lib/security/audit";

export async function GET() {
  const auth = await requireAdmin("products:read");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const bundles = await db.bundle.findMany({
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ bundles });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin("products:write");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = bundleCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed.", issues: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const bundle = await db.bundle.create({
      data: {
        name: parsed.data.name,
        slug: parsed.data.slug,
        description: parsed.data.description ?? null,
        discountType: parsed.data.discountType,
        discountValue: parsed.data.discountValue,
        startsAt: parsed.data.startsAt ? new Date(parsed.data.startsAt) : null,
        endsAt: parsed.data.endsAt ? new Date(parsed.data.endsAt) : null,
        isPublished: parsed.data.isPublished,
        items: {
          create: parsed.data.items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId ?? null,
            quantity: item.quantity,
          })),
        },
      },
      include: { items: true },
    });
    await writeAuditLog({
      actorId: auth.admin.userId,
      action: "BUNDLE_CREATED",
      entityType: "Bundle",
      entityId: bundle.id,
      afterJson: { slug: bundle.slug, itemCount: bundle.items.length },
      ipAddress: request.headers.get("x-forwarded-for") ?? null,
    });
    return NextResponse.json({ bundle }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Bundle slug already exists or invalid product reference." }, { status: 409 });
  }
}
