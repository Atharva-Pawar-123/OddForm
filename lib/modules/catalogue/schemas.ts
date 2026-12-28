import { z } from "zod";

export const VALID_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"] as const;

export const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const categorySchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    slug: z.string().trim().regex(slugRegex, "Slug must be lowercase alphanumeric with hyphens"),
    description: z.string().trim().max(500).optional(),
    taxRateBps: z.number().int().min(0).max(5000).nullable().optional(),
    hsnCode: z.string().trim().max(16).nullable().optional(),
    sortOrder: z.number().int().min(0).default(0),
  })
  .strict();

export const variantSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{3,40}$/, "SKU must be uppercase alphanumeric with hyphens"),
    size: z.enum(VALID_SIZES),
    colour: z.string().trim().min(2).max(40),
    colourHex: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .optional(),
    pricePaise: z.number().int().positive().max(100_000_000),
    mrpPaise: z.number().int().positive().max(100_000_000).optional(),
    stock: z.number().int().min(0).max(1_000_000).default(0),
    isPreorder: z.boolean().default(false),
  })
  .strict()
  .refine((v) => !v.mrpPaise || v.mrpPaise >= v.pricePaise, {
    message: "MRP must be greater than or equal to selling price",
    path: ["mrpPaise"],
  });

export const productCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    slug: z.string().trim().regex(slugRegex),
    description: z.string().trim().min(10).max(3000),
    gender: z.enum(["MEN", "WOMEN", "UNISEX", "KIDS"]).default("UNISEX"),
    categoryId: z.string().min(1),
    collectionId: z.string().optional(),
    dropId: z.string().optional(),
    isPublished: z.boolean().default(false),
    isDemo: z.boolean().default(true),
    isCodAllowed: z.boolean().default(true),
    variants: z.array(variantSchema).min(1).max(100),
  })
  .strict();

export const dropCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    slug: z.string().trim().regex(slugRegex),
    story: z.string().trim().max(2000).optional(),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime().optional(),
    lowStockWarn: z.number().int().min(1).max(100).default(5),
  })
  .strict();

export const bundleCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    slug: z.string().trim().regex(slugRegex),
    description: z.string().trim().max(1000).optional(),
    discountType: z.enum(["FIXED_PAISE", "PERCENT_BPS"]),
    discountValue: z.number().int().positive(),
    startsAt: z.string().datetime().optional(),
    endsAt: z.string().datetime().optional(),
    isPublished: z.boolean().default(false),
    items: z
      .array(
        z
          .object({
            productId: z.string().min(1),
            variantId: z.string().optional(),
            quantity: z.number().int().min(1).max(10).default(1),
          })
          .strict()
      )
      .min(2),
  })
  .strict();

export const couponCreateSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,32}$/),
    discountType: z.enum(["PERCENT_BPS", "FIXED_PAISE"]),
    discountValue: z.number().int().positive(),
    maxDiscountPaise: z.number().int().positive().optional(),
    minOrderPaise: z.number().int().min(0).default(0),
    maxUses: z.number().int().positive().optional(),
    perUserLimit: z.number().int().min(1).max(20).default(1),
    isFirstOrder: z.boolean().default(false),
    isActive: z.boolean().default(true),
    startsAt: z.string().datetime().optional(),
    endsAt: z.string().datetime().optional(),
  })
  .strict();

export const stockAdjustSchema = z
  .object({
    variantId: z.string().min(1),
    delta: z.number().int().refine((n) => n !== 0, "Delta cannot be zero"),
    type: z.enum(["RESTOCK", "ADJUSTMENT", "RETURN_RESTOCK"]),
    reason: z.string().trim().min(3).max(200),
  })
  .strict();
