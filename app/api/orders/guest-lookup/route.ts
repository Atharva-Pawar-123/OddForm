import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db/prisma";
import { verifyGuestOrderToken } from "@/lib/customers/auth";
import { guestLookupSchema } from "@/lib/customers/schemas";
import { getRateLimiter } from "@/lib/adapters/rate-limit";

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = await getRateLimiter().consume(`orders:guest-lookup:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many lookup requests." }, { status: 429 });
  }

  const parsed = guestLookupSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid lookup token." }, { status: 400 });
  }

  const verified = verifyGuestOrderToken(parsed.data.token);
  if (!verified.valid) {
    return NextResponse.json({ error: "Lookup link is invalid or expired." }, { status: 403 });
  }

  const order = await db.order.findUnique({
    where: { orderNumber: verified.orderNumber },
    select: {
      orderNumber: true,
      status: true,
      currency: true,
      totalPaise: true,
      createdAt: true,
      items: {
        select: { titleSnapshot: true, sizeSnapshot: true, colourSnapshot: true, quantity: true, unitPricePaise: true },
      },
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  return NextResponse.json({ order });
}
