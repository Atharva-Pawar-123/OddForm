import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db/prisma";
import { requireAdmin } from "@/lib/admin/session";
import { productCreateSchema } from "@/lib/modules/catalogue/schemas";
import { writeAuditLog } from "@/lib/security/audit";
import { logEvent } from "@/lib/security/logger";

export async function GET() {
  const auth = await requireAdmin("products:read");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const products = await db.product.findMany({
    where: { deletedAt: null },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      variants: { where: { deletedAt: null }, orderBy: { size: "asc" } },
      images: { orderBy: { sortOrder: "asc" } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ products });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin("products:write");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = productCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  try {
    const product = await db.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          name: data.name,
          slug: data.slug,
          description: data.description,
          gender: data.gender,
          categoryId: data.categoryId,
          collectionId: data.collectionId ?? null,
          dropId: data.dropId ?? null,
          isPublished: data.isPublished,
          isDemo: data.isDemo,
          isCodAllowed: data.isCodAllowed,
          variants: {
            create: data.variants.map((v) => ({
              sku: v.sku,
              size: v.size,
              colour: v.colour,
              colourHex: v.colourHex ?? null,
              pricePaise: v.pricePaise,
              mrpPaise: v.mrpPaise ?? null,
              stock: v.stock,
              isPreorder: v.isPreorder,
            })),
          },
        },
        include: { variants: true },
      });

      for (const variant of created.variants) {
        if (variant.stock > 0) {
          await tx.stockMovement.create({
            data: {
              variantId: variant.id,
              type: "INITIAL",
              delta: variant.stock,
              beforeQty: 0,
              afterQty: variant.stock,
              reason: "Initial stock on product creation",
              actorId: auth.admin.userId,
            },
          });
        }
      }

      return created;
    });

    await writeAuditLog({
      actorId: auth.admin.userId,
      action: "PRODUCT_CREATED",
      entityType: "Product",
      entityId: product.id,
      afterJson: { slug: product.slug, variantCount: product.variants.length },
      ipAddress: request.headers.get("x-forwarded-for") ?? null,
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    logEvent("error", "ADMIN_PRODUCT_CREATE_FAILED", { err: String(err) });
    return NextResponse.json({ error: "Could not create product (check unique slug/SKU)." }, { status: 409 });
  }
}
