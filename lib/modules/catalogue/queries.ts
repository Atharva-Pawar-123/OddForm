import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db/prisma";
import { VALID_SIZES } from "@/lib/modules/catalogue/schemas";
import type { ProductCardData } from "@/components/storefront/ProductCard";

export const SHOP_SORTS = ["newest", "price_asc", "price_desc"] as const;
export type ShopSort = (typeof SHOP_SORTS)[number];

export const shopFilterSchema = z.object({
  q: z.string().trim().max(80).optional(),
  category: z.string().trim().max(60).optional(),
  gender: z.enum(["MEN", "WOMEN", "UNISEX", "KIDS"]).optional(),
  size: z.enum(VALID_SIZES).optional(),
  inStock: z.enum(["true", "false"]).optional(),
  sort: z.enum(SHOP_SORTS).default("newest"),
  page: z.coerce.number().int().min(1).max(100).default(1),
});

export type ShopFilters = z.infer<typeof shopFilterSchema>;

export function parseShopSearchParams(
  raw: Record<string, string | string[] | undefined>
): ShopFilters {
  const pick = (k: string): string | undefined => {
    const v = raw[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const parsed = shopFilterSchema.safeParse({
    q: pick("q") || undefined,
    category: pick("category") || undefined,
    gender: pick("gender") || undefined,
    size: pick("size") || undefined,
    inStock: pick("inStock") || undefined,
    sort: pick("sort") || "newest",
    page: pick("page") || 1,
  });
  return parsed.success ? parsed.data : { sort: "newest", page: 1 };
}

export async function queryShopProducts(filters: ShopFilters, pageSize = 12): Promise<{
  items: ProductCardData[];
  total: number;
  page: number;
  totalPages: number;
  dbOffline: boolean;
}> {
  const where: Prisma.ProductWhereInput = {
    isPublished: true,
    deletedAt: null,
  };

  if (filters.q) {
    where.OR = [
      { name: { contains: filters.q, mode: "insensitive" } },
      { description: { contains: filters.q, mode: "insensitive" } },
      { variants: { some: { sku: { contains: filters.q, mode: "insensitive" } } } },
    ];
  }
  if (filters.category) {
    where.category = { slug: filters.category };
  }
  if (filters.gender) {
    where.gender = filters.gender;
  }
  if (filters.size || filters.inStock === "true") {
    where.variants = {
      some: {
        deletedAt: null,
        ...(filters.size ? { size: filters.size } : {}),
        ...(filters.inStock === "true" ? { stock: { gt: 0 } } : {}),
      },
    };
  }

  try {
    const [total, allIds] = await Promise.all([
      db.product.count({ where }),
      filters.sort === "price_asc" || filters.sort === "price_desc"
        ? db.product.findMany({
            where,
            select: {
              id: true,
              variants: {
                where: { deletedAt: null },
                select: { pricePaise: true },
                orderBy: { pricePaise: "asc" },
                take: 1,
              },
            },
          })
        : Promise.resolve(null),
    ]);

    let orderedRows;
    if (allIds) {
      // Global price ordering across ALL matching products BEFORE pagination
      allIds.sort((a, b) => {
        const pa = a.variants[0]?.pricePaise ?? Number.MAX_SAFE_INTEGER;
        const pb = b.variants[0]?.pricePaise ?? Number.MAX_SAFE_INTEGER;
        return filters.sort === "price_asc" ? pa - pb : pb - pa;
      });
      const pageIds = allIds
        .slice((filters.page - 1) * pageSize, filters.page * pageSize)
        .map((r) => r.id);
      const fetched = await db.product.findMany({
        where: { id: { in: pageIds } },
        include: {
          category: { select: { name: true } },
          variants: { where: { deletedAt: null }, orderBy: { pricePaise: "asc" } },
          images: { orderBy: { sortOrder: "asc" }, take: 1 },
        },
      });
      const byId = new Map(fetched.map((p) => [p.id, p]));
      orderedRows = pageIds.map((id) => byId.get(id)).filter((p): p is NonNullable<typeof p> => Boolean(p));
    } else {
      orderedRows = await db.product.findMany({
        where,
        include: {
          category: { select: { name: true } },
          variants: { where: { deletedAt: null }, orderBy: { pricePaise: "asc" } },
          images: { orderBy: { sortOrder: "asc" }, take: 1 },
        },
        orderBy: { createdAt: "desc" },
        skip: (filters.page - 1) * pageSize,
        take: pageSize,
      });
    }

    const items: ProductCardData[] = orderedRows.map((p) => {
      const cheapest = p.variants[0];
      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        categoryName: p.category.name,
        pricePaise: cheapest?.pricePaise ?? 0,
        mrpPaise: cheapest?.mrpPaise ?? null,
        currency: cheapest?.currency ?? "INR",
        isDemo: p.isDemo,
        inStock: p.variants.some((v) => v.stock - v.reserved > 0),
        imageUrl: p.images[0]?.url ?? null,
      };
    });

    return {
      items,
      total,
      page: filters.page,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      dbOffline: false,
    };
  } catch {
    return { items: [], total: 0, page: filters.page, totalPages: 1, dbOffline: true };
  }
}

export async function getProductBySlug(slug: string) {
  try {
    return await db.product.findFirst({
      where: { slug, isPublished: true, deletedAt: null },
      include: {
        category: true,
        fabricSpec: true,
        sizeChart: true,
        design: true,
        variants: { where: { deletedAt: null }, orderBy: { pricePaise: "asc" } },
        images: { orderBy: { sortOrder: "asc" } },
      },
    });
  } catch {
    return null;
  }
}
