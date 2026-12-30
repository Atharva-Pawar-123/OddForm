import { NextResponse } from "next/server";
import { db } from "@/lib/db/prisma";
import { requireAdmin } from "@/lib/admin/session";

export async function GET() {
  const auth = await requireAdmin("orders:read");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const orders = await db.order.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      orderNumber: true,
      status: true,
      currency: true,
      totalPaise: true,
      paymentMethod: true,
      reservationExpiresAt: true,
      createdAt: true,
      payments: {
        select: { provider: true, providerOrderId: true, providerPaymentId: true, status: true, amountPaise: true },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      refunds: {
        select: { id: true, amountPaise: true, status: true, createdAt: true },
      },
    },
  });

  return NextResponse.json({ orders });
}
