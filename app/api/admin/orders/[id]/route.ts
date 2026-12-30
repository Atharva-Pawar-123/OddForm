import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/prisma";
import { requireAdmin } from "@/lib/admin/session";
import { assertOrderTransition } from "@/lib/modules/orders/state-machine";
import { commitReservedVariants, releaseReservedVariants } from "@/lib/modules/inventory/atomic";
import { getTrustedClientIp, validateCsrfOrigin } from "@/lib/security/http";
import { writeAuditLog } from "@/lib/security/audit";

const transitionSchema = z
  .object({
    status: z.enum([
      "PROCESSING_PRINTING",
      "PACKED",
      "SHIPPED",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
      "CANCELLED",
    ]),
    note: z.string().trim().max(240).optional(),
  })
  .strict();

/**
 * Admin order fulfilment transition endpoint.
 * Completes the COD inventory lifecycle:
 *  - COD orders commit reserved stock atomically upon SHIPPED (or DELIVERED if jumped).
 *  - COD orders cancelled before dispatch release reserved stock atomically.
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.ok) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });

  const auth = await requireAdmin("orders:fulfil");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const parsed = transitionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status transition request." }, { status: 400 });
  }

  try {
    const updated = await db.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id },
        include: { items: true, statusHistory: true },
      });
      if (!order) throw new Error("NOT_FOUND");

      assertOrderTransition(order.status, parsed.data.status);

      const lines = order.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }));
      if (order.paymentMethod === "COD") {
        const alreadyCommitted = await tx.stockMovement.count({
          where: { orderId: order.id, type: "COMMIT_SALE" },
        });
        const alreadyReleased = await tx.stockMovement.count({
          where: { orderId: order.id, type: "RELEASE" },
        });

        if (
          (parsed.data.status === "SHIPPED" || parsed.data.status === "DELIVERED") &&
          alreadyCommitted === 0 &&
          alreadyReleased === 0
        ) {
          await commitReservedVariants(tx, lines, order.id, `COD order ${order.orderNumber} dispatched`);
        }

        if (parsed.data.status === "CANCELLED" && alreadyCommitted === 0 && alreadyReleased === 0) {
          await releaseReservedVariants(tx, lines, order.id, `COD order ${order.orderNumber} cancelled`);
        }
      }

      const saved = await tx.order.update({
        where: { id: order.id },
        data: { status: parsed.data.status },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          status: parsed.data.status,
          note: parsed.data.note ?? `Admin transition to ${parsed.data.status}`,
          actorId: auth.admin.userId,
        },
      });

      return { saved, prevStatus: order.status };
    });

    await writeAuditLog({
      actorId: auth.admin.userId,
      action: "ORDER_STATUS_UPDATED",
      entityType: "Order",
      entityId: id,
      beforeJson: { status: updated.prevStatus },
      afterJson: { status: parsed.data.status },
      ipAddress: getTrustedClientIp(request),
    });

    return NextResponse.json({ order: updated.saved });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not update order.";
    if (msg === "NOT_FOUND") return NextResponse.json({ error: "Order not found." }, { status: 404 });
    return NextResponse.json({ error: msg }, { status: 409 });
  }
}
