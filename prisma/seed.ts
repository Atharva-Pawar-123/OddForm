import { PrismaClient, DropStatus } from "@prisma/client";
import { hashPassword } from "../lib/admin/password";

const prisma = new PrismaClient();

const DEMO_CATEGORIES = [
  { name: "Oversized Tees", slug: "oversized-tees", sortOrder: 1 },
  { name: "Hoodies", slug: "hoodies", sortOrder: 2 },
  { name: "Sweatshirts", slug: "sweatshirts", sortOrder: 3 },
  { name: "Caps", slug: "caps", sortOrder: 4 },
  { name: "Tote Bags", slug: "tote-bags", sortOrder: 5 },
] as const;

const APPAREL_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"] as const;
const COLOURS = [
  { name: "Void Black", hex: "#0B0B0F" },
  { name: "Off White", hex: "#F5F3EE" },
  { name: "Acid Lime", hex: "#C6FF3D" },
] as const;

async function main() {
  // 1. Seed first OWNER ONLY from env vars — never hardcode passwords.
  const ownerEmail = process.env.ADMIN_OWNER_EMAIL?.trim().toLowerCase();
  const ownerPass = process.env.ADMIN_OWNER_INITIAL_PASSWORD;

  if (ownerEmail && ownerPass && ownerPass.length >= 12) {
    const existingOwner = await prisma.user.findUnique({ where: { email: ownerEmail } });
    if (!existingOwner) {
      const passwordHash = await hashPassword(ownerPass);
      await prisma.user.create({
        data: {
          email: ownerEmail,
          name: "Store Owner (Setup)",
          passwordHash,
          role: "OWNER",
          emailVerified: true,
          mustResetPass: true,
        },
      });
      console.warn(`Seeded initial OWNER (${ownerEmail}) with mustResetPass=true.`);
    }
  } else {
    console.warn("Skipping OWNER seed: set ADMIN_OWNER_EMAIL and ADMIN_OWNER_INITIAL_PASSWORD (>=12 chars).");
  }

  // 2. Categories
  const categoryMap = new Map<string, string>();
  for (const cat of DEMO_CATEGORIES) {
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, sortOrder: cat.sortOrder },
      create: { name: cat.name, slug: cat.slug, sortOrder: cat.sortOrder },
    });
    categoryMap.set(cat.slug, record.id);
  }

  // 3. Demo Drops (clearly marked DEMO)
  const now = Date.now();
  const liveDrop = await prisma.drop.upsert({
    where: { slug: "demo-drop-01-live" },
    update: {},
    create: {
      name: "DEMO Drop 01 — Static Noise",
      slug: "demo-drop-01-live",
      story: "DEMO placeholder drop story. Replace with real artwork and release notes.",
      startsAt: new Date(now - 24 * 60 * 60 * 1000),
      endsAt: new Date(now + 7 * 24 * 60 * 60 * 1000),
      status: DropStatus.LIVE,
      lowStockWarn: 5,
    },
  });

  const upcomingDrop = await prisma.drop.upsert({
    where: { slug: "demo-drop-02-upcoming" },
    update: {},
    create: {
      name: "DEMO Drop 02 — Midnight Grid",
      slug: "demo-drop-02-upcoming",
      story: "DEMO upcoming drop placeholder.",
      startsAt: new Date(now + 5 * 24 * 60 * 60 * 1000),
      status: DropStatus.UPCOMING,
      lowStockWarn: 5,
    },
  });

  // 4. 40 clearly marked DEMO products
  const categorySlugs = DEMO_CATEGORIES.map((c) => c.slug);
  const createdProductIds: string[] = [];

  for (let i = 1; i <= 40; i++) {
    const catSlug = categorySlugs[(i - 1) % categorySlugs.length]!;
    const categoryId = categoryMap.get(catSlug)!;
    const isAccessory = catSlug === "caps" || catSlug === "tote-bags";
    const slug = `demo-product-${String(i).padStart(2, "0")}-${catSlug}`;
    const basePricePaise = isAccessory ? 49900 : catSlug === "hoodies" ? 199900 : 99900;

    const existing = await prisma.product.findUnique({ where: { slug } });
    if (existing) {
      createdProductIds.push(existing.id);
      continue;
    }

    const sizes = isAccessory ? ["OS"] : APPAREL_SIZES;
    const colour = COLOURS[i % COLOURS.length]!;

    const product = await prisma.product.create({
      data: {
        name: `DEMO Graphic ${catSlug.replace("-", " ")} #${String(i).padStart(2, "0")}`,
        slug,
        description:
          "DEMO placeholder product for local testing. Fabric GSM, print method, origin, and care details are not supplied until verified by the owner.",
        gender: i % 4 === 0 ? "WOMEN" : i % 3 === 0 ? "MEN" : "UNISEX",
        isPublished: true,
        isDemo: true,
        isCodAllowed: true,
        categoryId,
        dropId: i <= 6 ? liveDrop.id : i <= 10 ? upcomingDrop.id : null,
        variants: {
          create: sizes.map((size) => ({
            sku: `DEMO-${String(i).padStart(2, "0")}-${size}`,
            size,
            colour: colour.name,
            colourHex: colour.hex,
            pricePaise: basePricePaise,
            mrpPaise: basePricePaise + 30000,
            stock: size === "L" || size === "OS" ? 12 : 6,
          })),
        },
      },
    });
    createdProductIds.push(product.id);
  }

  // 5. Demo Bundles
  if (createdProductIds.length >= 4) {
    await prisma.bundle.upsert({
      where: { slug: "demo-starter-fit-bundle" },
      update: {},
      create: {
        name: "DEMO Starter Fit Bundle",
        slug: "demo-starter-fit-bundle",
        description: "DEMO bundle combining tee + cap placeholder items.",
        discountType: "PERCENT_BPS",
        discountValue: 1000, // 10%
        isPublished: true,
        items: {
          create: [
            { productId: createdProductIds[0]!, quantity: 1 },
            { productId: createdProductIds[3]!, quantity: 1 },
          ],
        },
      },
    });
  }

  // 6. Demo Coupon
  await prisma.coupon.upsert({
    where: { code: "DEMO10" },
    update: {},
    create: {
      code: "DEMO10",
      discountType: "PERCENT_BPS",
      discountValue: 1000,
      maxDiscountPaise: 30000,
      minOrderPaise: 99900,
      perUserLimit: 1,
      isActive: true,
    },
  });

  console.warn(`Seed complete: ${createdProductIds.length} DEMO products verified.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
