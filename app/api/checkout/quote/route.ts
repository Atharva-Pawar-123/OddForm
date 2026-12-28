import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/prisma";
import { calculateCartTotals } from "@/lib/modules/pricing/cart-calc";
import { getRateLimiter } from "@/lib/adapters/rate-limit";

const quoteSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            variantId: z.string().min(1),
            quantity: z.number().int().min(1).max(20),
            giftWrap: z.boolean().default(false),
          })
          .strict()
      )
      .min(1)
      .max(50),
    couponCode: z.string().trim().toUpperCase().max(32).optional(),
    isCod: z.boolean().default(false),
  })
  .strict();

/**
 * Recomputes cart totals exclusively from authoritative database prices and coupon rules.
 * Any client-supplied price or total field is rejected by Zod .strict().
 */
export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = await getRateLimiter().consume(`checkout:quote:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many quote requests." }, { status: 429 });
  }

  const parsed = quoteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid cart quote request.", issues: parsed.error.flatten() }, { status: 400 });
  }

  const variantIds = parsed.data.items.map((i) => i.variantId);
  const variants = await db.variant.findMany({
    where: { id: { in: variantIds }, deletedAt: null },
    include: { product: { select: { isPublished: true, deletedAt: true } } },
  });
  const byId = new Map(variants.map((v) => [v.id, v]));

  const lines = [];
  for (const reqItem of parsed.data.items) {
    const v = byId.get(reqItem.variantId);
    if (!v || !v.product.isPublished || v.product.deletedAt) {
      return NextResponse.json({ error: `Variant ${reqItem.variantId} is unavailable.` }, { status: 400 });
    }
    if (v.stock - v.reserved < reqItem.quantity) {
      return NextResponse.json({ error: `Insufficient stock for SKU ${v.sku}.` }, { status: 409 });
    }
    lines.push({
      variantId: v.id,
      unitPricePaise: v.pricePaise,
      quantity: reqItem.quantity,
      giftWrap: reqItem.giftWrap,
    });
  }

  let coupon = null;
  if (parsed.data.couponCode) {
    const found = await db.coupon.findUnique({ where: { code: parsed.data.couponCode } });
    if (found && found.isActive) {
      coupon = {
        code: found.code,
        discountType: found.discountType as "PERCENT_BPS" | "FIXED_PAISE",
        discountValue: found.discountValue,
        maxDiscountPaise: found.maxDiscountPaise,
        minOrderPaise: found.minOrderPaise,
      };
    }
  }

  const totals = calculateCartTotals(lines, { coupon, isCod: parsed.data.isCod });
  return NextResponse.json({ totals });
}
