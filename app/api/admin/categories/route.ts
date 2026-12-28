import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db/prisma";
import { requireAdmin } from "@/lib/admin/session";
import { categorySchema } from "@/lib/modules/catalogue/schemas";
import { writeAuditLog } from "@/lib/security/audit";

export async function GET() {
  const auth = await requireAdmin("products:read");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const categories = await db.category.findMany({ orderBy: { sortOrder: "asc" } });
  return NextResponse.json({ categories });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin("products:write");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = categorySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed.", issues: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const category = await db.category.create({ data: parsed.data });
    await writeAuditLog({
      actorId: auth.admin.userId,
      action: "CATEGORY_CREATED",
      entityType: "Category",
      entityId: category.id,
      afterJson: { slug: category.slug },
      ipAddress: request.headers.get("x-forwarded-for") ?? null,
    });
    return NextResponse.json({ category }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Category slug already exists." }, { status: 409 });
  }
}
