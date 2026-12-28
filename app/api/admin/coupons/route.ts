import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db/prisma";
import { requireAdmin } from "@/lib/admin/session";
import { couponCreateSchema } from "@/lib/modules/catalogue/schemas";
import { writeAuditLog } from "@/lib/security/audit";

export async function GET() {
  const auth = await requireAdmin("promotions:write");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const coupons = await db.coupon.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ coupons });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin("promotions:write");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = couponCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed.", issues: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const coupon = await db.coupon.create({
      data: {
        ...parsed.data,
        startsAt: parsed.data.startsAt ? new Date(parsed.data.startsAt) : null,
        endsAt: parsed.data.endsAt ? new Date(parsed.data.endsAt) : null,
      },
    });
    await writeAuditLog({
      actorId: auth.admin.userId,
      action: "COUPON_CREATED",
      entityType: "Coupon",
      entityId: coupon.id,
      afterJson: { code: coupon.code, discountType: coupon.discountType },
      ipAddress: request.headers.get("x-forwarded-for") ?? null,
    });
    return NextResponse.json({ coupon }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Coupon code already exists." }, { status: 409 });
  }
}
