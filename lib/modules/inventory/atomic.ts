import crypto from "node:crypto";
import type { Prisma } from "@prisma/client";

export interface ReservationLine {
  variantId: string;
  quantity: number;
}

/**
 * Deterministic request fingerprint for checkout idempotency.
 * Same idempotency key with a different cart/address/payment payload must be rejected.
 */
export function computeCheckoutFingerprint(payload: {
  scope: string;
  items: Array<{ variantId: string; quantity: number }>;
  postalCode: string;
  paymentMethod: string;
  couponCode?: string | null;
}): string {
  const sortedItems = [...payload.items]
    .sort((a, b) => a.variantId.localeCompare(b.variantId))
    .map((i) => `${i.variantId}:${i.quantity}`)
    .join(",");

  const canonical = [
    payload.scope,
    sortedItems,
    payload.postalCode.trim(),
    payload.paymentMethod,
    (payload.couponCode ?? "").trim().toUpperCase(),
  ].join("|");

  return crypto.createHash("sha256").update(canonical, "utf8").digest("hex");
}

/**
 * Atomic PostgreSQL conditional stock reservation.
 * Guarantees at the DB row level that (stock - reserved) >= quantity at the moment of UPDATE.
 * Items are sorted by variantId to avoid lock-ordering deadlocks across concurrent multi-item orders.
 */
export async function reserveVariantsAtomically(
  tx: Prisma.TransactionClient,
  lines: ReservationLine[],
  orderNumber: string,
  actorId: string | null
): Promise<void> {
  const sorted = [...lines].sort((a, b) => a.variantId.localeCompare(b.variantId));

  for (const line of sorted) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
      throw new Error("Reservation quantity must be a positive integer.");
    }

    const updated = await tx.$executeRaw`
      UPDATE "Variant"
      SET "reserved" = "reserved" + ${line.quantity},
          "updatedAt" = NOW()
      WHERE "id" = ${line.variantId}
        AND "deletedAt" IS NULL
        AND ("stock" - "reserved") >= ${line.quantity}
    `;

    if (updated !== 1) {
      throw new Error(`Insufficient stock for variant ${line.variantId}.`);
    }

    const current = await tx.variant.findUnique({
      where: { id: line.variantId },
      select: { stock: true, reserved: true },
    });
    const availAfter = (current?.stock ?? 0) - (current?.reserved ?? 0);

    await tx.stockMovement.create({
      data: {
        variantId: line.variantId,
        type: "RESERVE",
        delta: -line.quantity,
        beforeQty: availAfter + line.quantity,
        afterQty: availAfter,
        reason: `Reserved for order ${orderNumber}`,
        actorId,
      },
    });
  }
}

/**
 * Converts a held reservation into a completed sale (decrements both stock and reserved atomically).
 */
export async function commitReservedVariants(
  tx: Prisma.TransactionClient,
  lines: ReservationLine[],
  orderId: string,
  reason: string
): Promise<void> {
  const sorted = [...lines].sort((a, b) => a.variantId.localeCompare(b.variantId));

  for (const line of sorted) {
    const updated = await tx.$executeRaw`
      UPDATE "Variant"
      SET "stock" = "stock" - ${line.quantity},
          "reserved" = "reserved" - ${line.quantity},
          "updatedAt" = NOW()
      WHERE "id" = ${line.variantId}
        AND "reserved" >= ${line.quantity}
        AND "stock" >= ${line.quantity}
    `;

    if (updated !== 1) {
      throw new Error(`Cannot commit reservation for variant ${line.variantId}.`);
    }

    const current = await tx.variant.findUnique({
      where: { id: line.variantId },
      select: { stock: true },
    });

    await tx.stockMovement.create({
      data: {
        variantId: line.variantId,
        type: "COMMIT_SALE",
        delta: -line.quantity,
        beforeQty: (current?.stock ?? 0) + line.quantity,
        afterQty: current?.stock ?? 0,
        reason,
        orderId,
      },
    });
  }
}

/**
 * Releases a held reservation without decrementing physical on-hand stock.
 */
export async function releaseReservedVariants(
  tx: Prisma.TransactionClient,
  lines: ReservationLine[],
  orderId: string,
  reason: string
): Promise<void> {
  const sorted = [...lines].sort((a, b) => a.variantId.localeCompare(b.variantId));

  for (const line of sorted) {
    const updated = await tx.$executeRaw`
      UPDATE "Variant"
      SET "reserved" = "reserved" - ${line.quantity},
          "updatedAt" = NOW()
      WHERE "id" = ${line.variantId}
        AND "reserved" >= ${line.quantity}
    `;

    if (updated !== 1) {
      throw new Error(`Cannot release reservation for variant ${line.variantId}.`);
    }

    const current = await tx.variant.findUnique({
      where: { id: line.variantId },
      select: { stock: true, reserved: true },
    });
    const availAfter = (current?.stock ?? 0) - (current?.reserved ?? 0);

    await tx.stockMovement.create({
      data: {
        variantId: line.variantId,
        type: "RELEASE",
        delta: line.quantity,
        beforeQty: availAfter - line.quantity,
        afterQty: availAfter,
        reason,
        orderId,
      },
    });
  }
}
