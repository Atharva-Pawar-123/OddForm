import type { StockMovementType } from "@prisma/client";
import { db } from "@/lib/db/prisma";
import { writeAuditLog } from "@/lib/security/audit";

export interface StockComputationResult {
  beforeQty: number;
  afterQty: number;
  delta: number;
}

/**
 * Pure domain validator ensuring stock can never go negative or below reserved quantity.
 */
export function computeStockAdjustment(
  currentStock: number,
  currentReserved: number,
  delta: number
): StockComputationResult {
  const afterQty = currentStock + delta;
  if (!Number.isInteger(delta) || delta === 0) {
    throw new Error("Stock delta must be a non-zero integer.");
  }
  if (afterQty < 0) {
    throw new Error(`Stock cannot go negative (current: ${currentStock}, delta: ${delta}).`);
  }
  if (afterQty < currentReserved) {
    throw new Error(
      `Stock (${afterQty}) cannot drop below currently reserved units (${currentReserved}).`
    );
  }
  return {
    beforeQty: currentStock,
    afterQty,
    delta,
  };
}

export interface AdjustStockInput {
  variantId: string;
  delta: number;
  type: Extract<StockMovementType, "RESTOCK" | "ADJUSTMENT" | "RETURN_RESTOCK">;
  reason: string;
  actorId: string;
  ipAddress?: string | null;
}

/**
 * Adjusts variant stock atomically and writes an immutable StockMovement + AuditLog record.
 */
export async function adjustVariantStock(input: AdjustStockInput) {
  const result = await db.$transaction(async (tx) => {
    const variant = await tx.variant.findUnique({ where: { id: input.variantId } });
    if (!variant) {
      throw new Error("Variant not found.");
    }

    const calc = computeStockAdjustment(variant.stock, variant.reserved, input.delta);

    const updated = await tx.variant.update({
      where: { id: variant.id },
      data: { stock: calc.afterQty },
    });

    const movement = await tx.stockMovement.create({
      data: {
        variantId: variant.id,
        type: input.type,
        delta: calc.delta,
        beforeQty: calc.beforeQty,
        afterQty: calc.afterQty,
        reason: input.reason,
        actorId: input.actorId,
      },
    });

    return { variant: updated, movement, beforeQty: calc.beforeQty, afterQty: calc.afterQty };
  });

  await writeAuditLog({
    actorId: input.actorId,
    action: "STOCK_ADJUSTED",
    entityType: "Variant",
    entityId: input.variantId,
    beforeJson: { stock: result.beforeQty },
    afterJson: { stock: result.afterQty, delta: input.delta, reason: input.reason },
    ipAddress: input.ipAddress ?? null,
  });

  return result;
}
