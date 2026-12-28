import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db/prisma";
import { requireCustomer } from "@/lib/customers/auth";
import { calculateCartTotals } from "@/lib/modules/pricing/cart-calc";

const GUEST_CART_COOKIE = "yb_guest_cart";

const addItemSchema = z
  .object({
    variantId: z.string().min(1),
    quantity: z.number().int().min(1).max(20).default(1),
    giftWrap: z.boolean().optional(),
  })
  .strict();

const updateItemSchema = z
  .object({
    itemId: z.string().min(1),
    quantity: z.number().int().min(0).max(20),
    giftWrap: z.boolean().optional(),
  })
  .strict();

async function resolveCartId(createIfMissing: boolean): Promise<{
  cartId: string | null;
  newGuestId: string | null;
}> {
  const customerAuth = await requireCustomer();
  if (customerAuth.ok) {
    let cart = await db.cart.findFirst({ where: { userId: customerAuth.customer.userId } });
    if (!cart && createIfMissing) {
      cart = await db.cart.create({ data: { userId: customerAuth.customer.userId } });
    }
    return { cartId: cart?.id ?? null, newGuestId: null };
  }

  const cookieStore = await cookies();
  let guestId = cookieStore.get(GUEST_CART_COOKIE)?.value;
  let newGuestId: string | null = null;
  if (guestId) {
    const existing = await db.cart.findUnique({ where: { guestId } });
    if (existing) return { cartId: existing.id, newGuestId: null };
  }
  if (!createIfMissing) return { cartId: null, newGuestId: null };

  guestId = crypto.randomBytes(24).toString("base64url");
  newGuestId = guestId;
  const created = await db.cart.create({ data: { guestId } });
  return { cartId: created.id, newGuestId };
}

function attachGuestCookie(res: NextResponse, newGuestId: string | null) {
  if (!newGuestId) return res;
  res.cookies.set(GUEST_CART_COOKIE, newGuestId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
  return res;
}

async function loadCartResponse(cartId: string | null, couponCode?: string, isCod = false) {
  if (!cartId) {
    return {
      items: [],
      itemCount: 0,
      totals: calculateCartTotals([]),
    };
  }

  const rows = await db.cartItem.findMany({
    where: { cartId, savedForLater: false },
    include: {
      variant: {
        include: {
          product: { select: { name: true, slug: true, isDemo: true, isCodAllowed: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  let coupon = null;
  if (couponCode) {
    const found = await db.coupon.findUnique({ where: { code: couponCode.trim().toUpperCase() } });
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

  const items = rows.map((row) => ({
    id: row.id,
    variantId: row.variantId,
    productName: row.variant.product.name,
    productSlug: row.variant.product.slug,
    isDemo: row.variant.product.isDemo,
    isCodAllowed: row.variant.product.isCodAllowed,
    size: row.variant.size,
    colour: row.variant.colour,
    sku: row.variant.sku,
    unitPricePaise: row.variant.pricePaise,
    currency: row.variant.currency,
    quantity: row.quantity,
    availableStock: Math.max(0, row.variant.stock - row.variant.reserved),
    giftWrap: row.giftWrap,
  }));

  const totals = calculateCartTotals(
    items.map((i) => ({
      variantId: i.variantId,
      unitPricePaise: i.unitPricePaise,
      quantity: i.quantity,
      giftWrap: i.giftWrap,
    })),
    { coupon, isCod }
  );

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  return { items, itemCount, totals, appliedCoupon: coupon?.code ?? null };
}

export async function GET(request: NextRequest) {
  const couponCode = request.nextUrl.searchParams.get("coupon") ?? undefined;
  const isCod = request.nextUrl.searchParams.get("cod") === "true";
  const { cartId } = await resolveCartId(false);
  const payload = await loadCartResponse(cartId, couponCode, isCod);
  return NextResponse.json(payload);
}

export async function POST(request: NextRequest) {
  const parsed = addItemSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid cart item request." }, { status: 400 });
  }

  const variant = await db.variant.findUnique({
    where: { id: parsed.data.variantId },
    include: { product: { select: { isPublished: true, deletedAt: true } } },
  });
  if (!variant || variant.deletedAt || !variant.product.isPublished || variant.product.deletedAt) {
    return NextResponse.json({ error: "Selected variant is unavailable." }, { status: 404 });
  }

  const available = variant.stock - variant.reserved;
  if (available < parsed.data.quantity) {
    return NextResponse.json({ error: `Only ${Math.max(0, available)} left in stock.` }, { status: 409 });
  }

  const { cartId, newGuestId } = await resolveCartId(true);
  if (!cartId) {
    return NextResponse.json({ error: "Could not initialize cart." }, { status: 500 });
  }

  const existing = await db.cartItem.findFirst({
    where: { cartId, variantId: variant.id, savedForLater: false },
  });

  if (existing) {
    const nextQty = existing.quantity + parsed.data.quantity;
    if (nextQty > available || nextQty > 20) {
      return NextResponse.json({ error: `Cannot add more than ${Math.min(available, 20)} units.` }, { status: 409 });
    }
    await db.cartItem.update({
      where: { id: existing.id },
      data: { quantity: nextQty },
    });
  } else {
    await db.cartItem.create({
      data: {
        cartId,
        variantId: variant.id,
        quantity: parsed.data.quantity,
        giftWrap: parsed.data.giftWrap ?? false,
      },
    });
  }

  const payload = await loadCartResponse(cartId);
  return attachGuestCookie(NextResponse.json(payload, { status: 201 }), newGuestId);
}

export async function PATCH(request: NextRequest) {
  const parsed = updateItemSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }

  const { cartId } = await resolveCartId(false);
  if (!cartId) {
    return NextResponse.json({ error: "Cart not found." }, { status: 404 });
  }

  const item = await db.cartItem.findFirst({
    where: { id: parsed.data.itemId, cartId },
    include: { variant: true },
  });
  if (!item) {
    return NextResponse.json({ error: "Item not found in cart." }, { status: 404 });
  }

  if (parsed.data.quantity === 0) {
    await db.cartItem.delete({ where: { id: item.id } });
  } else {
    const available = item.variant.stock - item.variant.reserved;
    if (parsed.data.quantity > available) {
      return NextResponse.json({ error: `Only ${Math.max(0, available)} left in stock.` }, { status: 409 });
    }
    await db.cartItem.update({
      where: { id: item.id },
      data: {
        quantity: parsed.data.quantity,
        ...(typeof parsed.data.giftWrap === "boolean" ? { giftWrap: parsed.data.giftWrap } : {}),
      },
    });
  }

  const payload = await loadCartResponse(cartId);
  return NextResponse.json(payload);
}
