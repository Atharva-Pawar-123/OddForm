import crypto from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import {
  commitReservedVariants,
  releaseReservedVariants,
  reserveVariantsAtomically,
} from "@/lib/modules/inventory/atomic";

const prisma = new PrismaClient();
const suffix = crypto.randomBytes(4).toString("hex");
const createdVariantIds: string[] = [];
const createdProductIds: string[] = [];
const createdCategoryIds: string[] = [];

async function makeTempVariant(stock: number, reserved = 0) {
  const cat = await prisma.category.create({
    data: { name: `Test Cat ${suffix}-${crypto.randomBytes(2).toString("hex")}`, slug: `test-cat-${suffix}-${crypto.randomBytes(3).toString("hex")}` },
  });
  createdCategoryIds.push(cat.id);
  const product = await prisma.product.create({
    data: {
      name: `Test Product ${suffix}`,
      slug: `test-prod-${suffix}-${crypto.randomBytes(3).toString("hex")}`,
      description: "Disposable integration test product",
      categoryId: cat.id,
      isPublished: true,
      isDemo: true,
    },
  });
  createdProductIds.push(product.id);
  const variant = await prisma.variant.create({
    data: {
      productId: product.id,
      sku: `TST-${suffix.toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      size: "L",
      colour: "Black",
      pricePaise: 99900,
      stock,
      reserved,
    },
  });
  createdVariantIds.push(variant.id);
  return variant;
}

describe("PostgreSQL Concurrency & Atomic Inventory Integration", () => {
  afterAll(async () => {
    if (createdVariantIds.length > 0) {
      await prisma.stockMovement.deleteMany({ where: { variantId: { in: createdVariantIds } } });
      await prisma.variant.deleteMany({ where: { id: { in: createdVariantIds } } });
    }
    if (createdProductIds.length > 0) {
      await prisma.product.deleteMany({ where: { id: { in: createdProductIds } } });
    }
    if (createdCategoryIds.length > 0) {
      await prisma.category.deleteMany({ where: { id: { in: createdCategoryIds } } });
    }
    await prisma.$disconnect();
  });

  it("P0-INV-01: prevents overselling the final unit under concurrent PostgreSQL transactions", async () => {
    const variant = await makeTempVariant(1, 0);

    const results = await Promise.allSettled([
      prisma.$transaction((tx) =>
        reserveVariantsAtomically(tx, [{ variantId: variant.id, quantity: 1 }], `ORD-A-${suffix}`, null)
      ),
      prisma.$transaction((tx) =>
        reserveVariantsAtomically(tx, [{ variantId: variant.id, quantity: 1 }], `ORD-B-${suffix}`, null)
      ),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const fresh = await prisma.variant.findUnique({ where: { id: variant.id } });
    expect(fresh?.stock).toBe(1);
    expect(fresh?.reserved).toBe(1);
  });

  it("P0-INV-02: multi-variant reservation is strictly all-or-nothing", async () => {
    const inStock = await makeTempVariant(5, 0);
    const outOfStock = await makeTempVariant(0, 0);

    await expect(
      prisma.$transaction((tx) =>
        reserveVariantsAtomically(
          tx,
          [
            { variantId: inStock.id, quantity: 1 },
            { variantId: outOfStock.id, quantity: 1 },
          ],
          `ORD-MULTI-${suffix}`,
          null
        )
      )
    ).rejects.toThrow(/Insufficient stock/);

    const freshInStock = await prisma.variant.findUnique({ where: { id: inStock.id } });
    expect(freshInStock?.reserved).toBe(0);
  });

  it("P0-INV-03 & P0-INV-04: commit and release update stock/reserved atomically with StockMovement rows", async () => {
    const variant = await makeTempVariant(3, 0);

    await prisma.$transaction((tx) =>
      reserveVariantsAtomically(tx, [{ variantId: variant.id, quantity: 2 }], `ORD-CR-${suffix}`, null)
    );
    await prisma.$transaction((tx) =>
      commitReservedVariants(tx, [{ variantId: variant.id, quantity: 1 }], `ord-1-${suffix}`, "Webhook captured")
    );
    await prisma.$transaction((tx) =>
      releaseReservedVariants(tx, [{ variantId: variant.id, quantity: 1 }], `ord-2-${suffix}`, "Expired reservation")
    );

    const fresh = await prisma.variant.findUnique({ where: { id: variant.id } });
    expect(fresh?.stock).toBe(2);
    expect(fresh?.reserved).toBe(0);

    const movements = await prisma.stockMovement.findMany({ where: { variantId: variant.id } });
    expect(movements.map((m) => m.type).sort()).toEqual(["COMMIT_SALE", "RELEASE", "RESERVE"]);
  });
});
