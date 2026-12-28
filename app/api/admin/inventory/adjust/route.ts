import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/session";
import { stockAdjustSchema } from "@/lib/modules/catalogue/schemas";
import { adjustVariantStock } from "@/lib/modules/inventory/service";

export async function POST(request: NextRequest) {
  const auth = await requireAdmin("inventory:adjust");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = stockAdjustSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await adjustVariantStock({
      ...parsed.data,
      actorId: auth.admin.userId,
      ipAddress: request.headers.get("x-forwarded-for") ?? null,
    });
    return NextResponse.json({
      variantId: result.variant.id,
      stock: result.afterQty,
      movementId: result.movement.id,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Stock adjustment failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
