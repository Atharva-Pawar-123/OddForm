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
import {
  computeCheckoutFingerprint,
  releaseReservedVariants,
  reserveVariantsAtomically,
} from "@/lib/modules/inventory/atomic";
import { getPaymentAdapter } from "@/lib/modules/payments/adapter";
import { getRateLimiter } from "@/lib/adapters/rate-limit";
import { getTrustedClientIp, validateCsrfOrigin } from "@/lib/security/http";
import { logEvent } from "@/lib/security/logger";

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
    paymentMethod: z.enum(["RAZORPAY", "RAZORPAY_MOCK", "COD"]),
    couponCode: z.string().trim().toUpperCase().max(32).optional(),
    idempotencyKey: z.string().trim().min(12).max(128).optional(),
  })
  .strict();

export async function POST(request: NextRequest) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.ok) {
    return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  }

  const ip = getTrustedClientIp(request);
  const rl = await getRateLimiter().consume(`checkout:place:${ip}`, 10, 60 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many checkout attempts. Please wait and retry." }, { status: 429 });
  }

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
  const scope = customerAuth.ok ? `user:${customerAuth.customer.userId}` : `guest:${guestId ?? "none"}`;

  const clientKey =
    parsed.data.idempotencyKey ??
    request.headers.get("x-idempotency-key")?.trim() ??
    crypto.randomUUID();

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
    include: { variant: { include: { product: true } } },
  });

  const requestFingerprint = computeCheckoutFingerprint({
    scope,
    items: cartItems.map((ci) => ({ variantId: ci.variantId, quantity: ci.quantity })),
    postalCode: parsed.data.postalCode,
    paymentMethod: parsed.data.paymentMethod,
    couponCode: parsed.data.couponCode ?? null,
  });

  // Check existing order for idempotent retry & enforce requestFingerprint integrity
  const existingOrder = await db.order.findUnique({
    where: { idempotencyKey: clientKey },
    include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (existingOrder) {
    if (existingOrder.idempotencyScope && existingOrder.idempotencyScope !== scope) {
      return NextResponse.json({ error: "Idempotency key conflict." }, { status: 409 });
    }
    if (
      existingOrder.requestFingerprint &&
      existingOrder.requestFingerprint !== requestFingerprint
    ) {
      return NextResponse.json(
        { error: "Idempotency key reused with a different checkout payload." },
        { status: 409 }
      );
    }
    const existingPayment = existingOrder.payments[0];
    return NextResponse.json({
      orderNumber: existingOrder.orderNumber,
      internalOrderId: existingOrder.id,
      status: existingOrder.status,
      totalPaise: existingOrder.totalPaise,
      currency: existingOrder.currency,
      paymentMode: existingOrder.paymentMethod === "COD" ? "COD" : existingPayment?.provider === "razorpay" ? "RAZORPAY_TEST" : "MOCK_TEST",
      provider: existingPayment?.provider ?? "mock",
      providerOrderId: existingPayment?.providerOrderId ?? null,
      publicKeyId: existingPayment?.provider === "razorpay" ? process.env.RAZORPAY_KEY_ID ?? null : null,
      invoiceUrl: `/orders/${existingOrder.orderNumber}/invoice`,
      idempotentReplay: true,
    });
  }

  if (cartItems.length === 0) {
    return NextResponse.json({ error: "Your bag is empty." }, { status: 400 });
  }

  for (const ci of cartItems) {
    if (!ci.variant.product.isPublished || ci.variant.product.deletedAt || ci.variant.deletedAt) {
      return NextResponse.json({ error: `Item ${ci.variant.sku} is no longer available.` }, { status: 409 });
    }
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
      pincodeCodAllowed: true, // Mock pincode table; must never authorize live COD in production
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

  let createdOrder: { id: string; orderNumber: string; status: string; totalPaise: number; currency: string };
  try {
    createdOrder = await db.$transaction(async (tx) => {
      await reserveVariantsAtomically(
        tx,
        cartItems.map((ci) => ({ variantId: ci.variantId, quantity: ci.quantity })),
        orderNumber,
        customerAuth.ok ? customerAuth.customer.userId : null
      );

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
          taxPaise: 0, // Needs CA-verified tax configuration
          codFeePaise: totals.codFeePaise,
          giftWrapPaise: totals.giftWrapPaise,
          totalPaise: totals.totalPaise,
          paymentMethod: isCod ? "COD" : "RAZORPAY",
          couponCode: coupon?.code ?? null,
          idempotencyKey: clientKey,
          idempotencyScope: scope,
          requestFingerprint,
          reservationExpiresAt: isCod ? null : new Date(Date.now() + 15 * 60 * 1000),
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
              note: isCod ? "COD order placed (local dev)" : "Awaiting payment initiation",
            },
          },
        },
      });

      await tx.cartItem.deleteMany({ where: { cartId: cart.id, savedForLater: false } });
      return order;
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not place order.";
    return NextResponse.json({ error: message }, { status: 409 });
  }

  // Create gateway order server-side; on failure, roll back reservation cleanly!
  let provider = isCod ? "cod" : "mock";
  let providerOrderId: string | null = null;
  let publicKeyId: string | null = null;

  if (!isCod) {
    try {
      const adapter = getPaymentAdapter();
      const gw = await adapter.createOrder({
        internalOrderId: createdOrder.id,
        amountPaise: createdOrder.totalPaise,
        currency: createdOrder.currency,
      });
      provider = gw.provider;
      providerOrderId = gw.providerOrderId;
      publicKeyId = gw.provider === "razorpay" ? gw.publicKeyId : null;

      await db.payment.create({
        data: {
          orderId: createdOrder.id,
          provider: gw.provider,
          providerOrderId: gw.providerOrderId,
          amountPaise: createdOrder.totalPaise,
          currency: createdOrder.currency,
          status: "PENDING",
        },
      });
    } catch (gwErr) {
      logEvent("error", "GATEWAY_ORDER_CREATE_FAILED", {
        orderId: createdOrder.id,
        err: String(gwErr),
      });
      await db.$transaction(async (tx) => {
        await releaseReservedVariants(
          tx,
          cartItems.map((ci) => ({ variantId: ci.variantId, quantity: ci.quantity })),
          createdOrder.id,
          "Gateway order creation failed — reservation released"
        );
        await tx.order.update({
          where: { id: createdOrder.id },
          data: { status: "PAYMENT_FAILED", reservationExpiresAt: null },
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId: createdOrder.id,
            status: "PAYMENT_FAILED",
            note: "Gateway order creation failed; stock reservation released",
          },
        });
      });
      return NextResponse.json(
        { error: "Could not initialize payment gateway. Your stock reservation was released." },
        { status: 502 }
      );
    }
  } else {
    await db.payment.create({
      data: {
        orderId: createdOrder.id,
        provider: "cod",
        amountPaise: createdOrder.totalPaise,
        currency: createdOrder.currency,
        status: "PENDING",
      },
    });
  }

  const guestToken =
    !customerAuth.ok && process.env.AUTH_SECRET
      ? signGuestOrderToken(createdOrder.orderNumber)
      : null;

  return NextResponse.json(
    {
      orderNumber: createdOrder.orderNumber,
      internalOrderId: createdOrder.id,
      status: createdOrder.status,
      totalPaise: createdOrder.totalPaise,
      currency: createdOrder.currency,
      paymentMode: isCod ? "COD" : provider === "razorpay" ? "RAZORPAY_TEST" : "MOCK_TEST",
      provider,
      providerOrderId,
      publicKeyId,
      guestToken,
      invoiceUrl: `/orders/${createdOrder.orderNumber}/invoice`,
    },
    { status: 201 }
  );
}
