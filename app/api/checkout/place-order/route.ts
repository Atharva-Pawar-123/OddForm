import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db/prisma";
import { requireCustomer, signGuestOrderToken } from "@/lib/customers/auth";
import { encryptAddressFields } from "@/lib/customers/address";
import { calculateCartTotals } from "@/lib/modules/pricing/cart-calc";
import { evaluateCodEligibility } from "@/lib/modules/orders/cod";
import { validateIndianPincode } from "@/lib/modules/usps/fit-bundles-pincode-reviews";

const GUEST_CART_COOKIE = "yb_guest_cart";

const placeOrderSchema = z
  .object({
    fullName: z.string().trim().min(2).max(80),
    email: z.string().trim().toLowerCase().email().max(160),
    phone: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, "Enter a valid phone number"),
    line1: z.string().trim().min(4).max(160),
    city: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(80),
    postalCode: z.string().trim().min(6).max(6),
    paymentMethod: z.enum(["RAZORPAY_MOCK", "COD"]),
    couponCode: z.string().trim().toUpperCase().max(32).optional(),
  })
  .strict();

export async function POST(request: NextRequest) {
  const parsed = placeOrderSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check your shipping details.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (!validateIndianPincode(parsed.data.postalCode)) {
    return NextResponse.json({ error: "Enter a valid 6-digit Indian pincode." }, { status: 400 });
  }

  const customerAuth = await requireCustomer();
  const cookieStore = await cookies();
  const guestId = cookieStore.get(GUEST_CART_COOKIE)?.value;

  const cart = customerAuth.ok
    ? await db.cart.findFirst({ where: { userId: customerAuth.customer.userId } })
    : guestId
      ? await db.cart.findUnique({ where: { guestId } })
      : null;

  if (!cart) {
    return NextResponse.json({ error: "Your bag is empty." }, { status: 400 });
  }

  const cartItems = await db.cartItem.findMany({
    where: { cartId: cart.id, savedForLater: false },
    include: {
      variant: { include: { product: true } },
    },
  });

  if (cartItems.length === 0) {
    return NextResponse.json({ error: "Your bag is empty." }, { status: 400 });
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

  const isCod = parsed.data.paymentMethod === "COD";
  const totals = calculateCartTotals(
    cartItems.map((ci) => ({
      variantId: ci.variantId,
      unitPricePaise: ci.variant.pricePaise,
      quantity: ci.quantity,
      giftWrap: ci.giftWrap,
    })),
    { coupon, isCod }
  );

  if (isCod) {
    const codCheck = evaluateCodEligibility({
      orderTotalPaise: totals.totalPaise,
      pincodeCodAllowed: true, // Mock pincode table allows COD in local dev
      allItemsAllowCod: cartItems.every((ci) => ci.variant.product.isCodAllowed),
    });
    if (!codCheck.allowed) {
      return NextResponse.json({ error: codCheck.reason ?? "COD unavailable." }, { status: 400 });
    }
  }

  const orderNumber = `YB-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const encryptedAddress = encryptAddressFields({
    fullName: parsed.data.fullName,
    phone: parsed.data.phone,
    line1: parsed.data.line1,
  });

  try {
    const createdOrder = await db.$transaction(async (tx) => {
      // Atomic conditional stock reservation
      for (const ci of cartItems) {
        const updated = await tx.variant.findUnique({ where: { id: ci.variantId } });
        if (!updated || updated.stock - updated.reserved < ci.quantity) {
          throw new Error(`Insufficient stock for SKU ${ci.variant.sku}.`);
        }
        await tx.variant.update({
          where: { id: ci.variantId },
          data: { reserved: { increment: ci.quantity } },
        });
        await tx.stockMovement.create({
          data: {
            variantId: ci.variantId,
            type: "RESERVE",
            delta: -ci.quantity,
            beforeQty: updated.stock - updated.reserved,
            afterQty: updated.stock - updated.reserved - ci.quantity,
            reason: `Reserved for order ${orderNumber}`,
            actorId: customerAuth.ok ? customerAuth.customer.userId : null,
          },
        });
      }

      const order = await tx.order.create({
        data: {
          orderNumber,
          userId: customerAuth.ok ? customerAuth.customer.userId : null,
          guestEmail: customerAuth.ok ? null : parsed.data.email,
          status: isCod ? "CONFIRMED" : "PAYMENT_PENDING",
          currency: totals.currency,
          subtotalPaise: totals.subtotalPaise,
          discountPaise: totals.discountPaise,
          shippingPaise: totals.shippingPaise,
          taxPaise: 0,
          codFeePaise: totals.codFeePaise,
          giftWrapPaise: totals.giftWrapPaise,
          totalPaise: totals.totalPaise,
          paymentMethod: isCod ? "COD" : "RAZORPAY",
          couponCode: coupon?.code ?? null,
          idempotencyKey: crypto.randomUUID(),
          reservationExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
          items: {
            create: cartItems.map((ci) => ({
              productId: ci.variant.productId,
              variantId: ci.variantId,
              titleSnapshot: ci.variant.product.name,
              skuSnapshot: ci.variant.sku,
              sizeSnapshot: ci.variant.size,
              colourSnapshot: ci.variant.colour,
              unitPricePaise: ci.variant.pricePaise,
              quantity: ci.quantity,
              currency: ci.variant.currency,
              isPreorder: ci.variant.isPreorder,
              isGift: ci.isGift,
              giftWrap: ci.giftWrap,
            })),
          },
          address: {
            create: {
              ...encryptedAddress,
              city: parsed.data.city,
              state: parsed.data.state,
              postalCode: parsed.data.postalCode,
              countryCode: "IN",
            },
          },
          statusHistory: {
            create: {
              status: isCod ? "CONFIRMED" : "PAYMENT_PENDING",
              note: isCod
                ? "Local dev COD order placed"
                : "Local dev MOCK payment boundary — no real charge",
            },
          },
          payments: {
            create: {
              provider: isCod ? "cod" : "mock",
              providerOrderId: `mock_ord_${orderNumber}`,
              amountPaise: totals.totalPaise,
              currency: totals.currency,
              status: "PENDING",
            },
          },
        },
      });

      await tx.cartItem.deleteMany({ where: { cartId: cart.id, savedForLater: false } });
      return order;
    });

    const guestToken = !customerAuth.ok && process.env.AUTH_SECRET
      ? signGuestOrderToken(createdOrder.orderNumber)
      : null;

    return NextResponse.json(
      {
        orderNumber: createdOrder.orderNumber,
        status: createdOrder.status,
        totalPaise: createdOrder.totalPaise,
        currency: createdOrder.currency,
        paymentMode: isCod ? "COD" : "MOCK_TEST",
        guestToken,
        invoiceUrl: `/orders/${createdOrder.orderNumber}/invoice`,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not place order.";
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
