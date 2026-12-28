import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db/prisma";
import { requireAdmin } from "@/lib/admin/session";
import { dropCreateSchema } from "@/lib/modules/catalogue/schemas";
import { writeAuditLog } from "@/lib/security/audit";

export async function GET() {
  const auth = await requireAdmin("products:read");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const drops = await db.drop.findMany({ orderBy: { startsAt: "desc" } });
  return NextResponse.json({ drops });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin("products:write");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = dropCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed.", issues: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const drop = await db.drop.create({
      data: {
        name: parsed.data.name,
        slug: parsed.data.slug,
        story: parsed.data.story ?? null,
        startsAt: new Date(parsed.data.startsAt),
        endsAt: parsed.data.endsAt ? new Date(parsed.data.endsAt) : null,
        lowStockWarn: parsed.data.lowStockWarn,
      },
    });
    await writeAuditLog({
      actorId: auth.admin.userId,
      action: "DROP_CREATED",
      entityType: "Drop",
      entityId: drop.id,
      afterJson: { slug: drop.slug, startsAt: drop.startsAt.toISOString() },
      ipAddress: request.headers.get("x-forwarded-for") ?? null,
    });
    return NextResponse.json({ drop }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Drop slug already exists." }, { status: 409 });
  }
}
