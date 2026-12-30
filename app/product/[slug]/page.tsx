import Link from "next/link";
import { notFound } from "next/navigation";
import { StoreHeader } from "@/components/storefront/StoreHeader";
import { StoreFooter } from "@/components/storefront/StoreFooter";
import { AddToCartPanel } from "@/components/storefront/AddToCartPanel";
import { getProductBySlug } from "@/lib/modules/catalogue/queries";
import { formatMoney } from "@/lib/pricing/currency";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    notFound();
  }

  const primaryVariant = product.variants[0];
  const jsonLd = primaryVariant
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.name,
        description: product.description,
        sku: primaryVariant.sku,
        offers: {
          "@type": "Offer",
          priceCurrency: primaryVariant.currency,
          price: (primaryVariant.pricePaise / 100).toFixed(2),
          availability: product.variants.some((v) => v.stock - v.reserved > 0)
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
        },
      }
    : null;

  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {jsonLd && (
          <script
            type="application/ld+json"
            // Accurate DB-backed structured data (no fake ratings or reviews)
            dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
          />
        )}

        <nav aria-label="Breadcrumb" className="mb-4 text-xs text-[var(--fg)]/60">
          <Link href="/" className="hover:underline">Home</Link> /{" "}
          <Link href="/shop" className="hover:underline">Shop</Link> / <span>{product.name}</span>
        </nav>

        <div className="grid gap-8 md:grid-cols-2">
          <div className="flex aspect-[4/5] items-center justify-center overflow-hidden border border-[var(--border)] bg-[var(--surface)]">
            {product.images[0]?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={product.images[0].url}
                alt={product.images[0].altText || product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="p-8 font-display text-sm font-bold uppercase tracking-widest text-[var(--fg)]/40">
                {product.isDemo ? "DEMO PRODUCT MOCKUP" : product.category.name}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--fg)]/60">
                {product.category.name}
              </span>
              {product.isDemo && (
                <span className="bg-[var(--fg)] px-2 py-0.5 text-[10px] font-bold text-[var(--bg)]">
                  DEMO
                </span>
              )}
            </div>

            <h1 className="font-display text-3xl font-bold">{product.name}</h1>

            {primaryVariant && (
              <p className="text-2xl font-bold">
                {formatMoney(primaryVariant.pricePaise, primaryVariant.currency)}
              </p>
            )}

            <p className="text-sm leading-relaxed text-[var(--fg)]/80">{product.description}</p>

            <AddToCartPanel
              variants={product.variants.map((v) => ({
                id: v.id,
                size: v.size,
                colour: v.colour,
                sku: v.sku,
                availableStock: Math.max(0, v.stock - v.reserved),
              }))}
            />

            <div className="border border-[var(--border)] bg-[var(--surface)] p-4 text-xs">
              <p className="font-display text-sm font-bold">What you&apos;re getting</p>
              <p className="mt-1 text-[var(--fg)]/70">
                {product.fabricSpec?.composition
                  ? `Fabric: ${product.fabricSpec.composition}`
                  : "Fabric, GSM, print method, and origin details are not supplied yet."}
              </p>
            </div>

            <p className="text-xs text-[var(--fg)]/60">
              <Link href="/policies/returns" className="underline">
                View return policy draft
              </Link>
              .
            </p>
          </div>
        </div>
      </main>

      <StoreFooter />
    </div>
  );
}
