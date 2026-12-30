import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db/prisma";
import { releaseReservedVariants } from "@/lib/modules/inventory/atomic";
import { timingSafeEqualHex } from "@/lib/security/crypto";
import { logEvent } from "@/lib/security/logger";

/**
 * Authenticated Reservation Expiry Worker.
 * Requires Authorization: Bearer <CRON_SECRET>.
 * Uses atomic conditional UPDATE (WHERE status = 'PAYMENT_PENDING') inside a transaction
 * so a late captured webhook racing with expiry cannot double-consume or release captured stock.
 */
export async function POST(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET ?? "";
  if (cronSecret.length < 32) {
    return NextResponse.json({ error: "CRON_SECRET not configured." }, { status: 503 });
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token || !timingSafeEqualHex(token, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const now = new Date();
  const expiredCandidates = await db.order.findMany({
    where: {
      status: "PAYMENT_PENDING",
      reservationExpiresAt: { lte: now },
    },
    include: { items: true },
    take: 50,
  });

  let releasedCount = 0;
  for (const candidate of expiredCandidates) {
    const released = await db.$transaction(async (tx) => {
      const changed = await tx.$executeRaw`
        UPDATE "Order"
        SET "status" = 'CANCELLED',
            "reservationExpiresAt" = NULL,
            "updatedAt" = NOW()
        WHERE "id" = ${candidate.id}
          AND "status" = 'PAYMENT_PENDING'
      `;
      if (changed !== 1) {
        return false;
      }

      await releaseReservedVariants(
        tx,
        candidate.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        candidate.id,
        "Reservation expired before payment capture"
      );
      await tx.payment.updateMany({
        where: { orderId: candidate.id, status: { in: ["CREATED", "PENDING", "AUTHORIZED"] } },
        data: { status: "CANCELLED" },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: candidate.id,
          status: "CANCELLED",
          note: "Expired reservation released by cleanup worker",
        },
      });
      return true;
    });

    if (released) releasedCount += 1;
  }

  logEvent("info", "RESERVATION_EXPIRY_RUN", {
    checked: expiredCandidates.length,
    released: releasedCount,
  });
  return NextResponse.json({ checked: expiredCandidates.length, released: releasedCount });
}
