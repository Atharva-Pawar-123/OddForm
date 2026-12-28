import Link from "next/link";
import { BRAND_CONFIG } from "@/config/brand";
import { StoreHeader } from "@/components/storefront/StoreHeader";
import { StoreFooter } from "@/components/storefront/StoreFooter";

const CATEGORY_TILES = [
  { label: "Oversized Tees", slug: "oversized-tees" },
  { label: "Hoodies", slug: "hoodies" },
  { label: "Sweatshirts", slug: "sweatshirts" },
  { label: "Caps", slug: "caps" },
  { label: "Tote Bags", slug: "tote-bags" },
] as const;

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <section className="border border-[var(--border)] bg-[var(--surface)] px-6 py-14 sm:px-12 sm:py-20">
          <span className="inline-block bg-[var(--accent)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-fg)]">
            India-First D2C • Placeholder
          </span>
          <h1 className="mt-5 max-w-3xl font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
            {BRAND_CONFIG.tagline}
          </h1>
          <p className="mt-4 max-w-xl text-sm text-[var(--fg)]/75 sm:text-base">
            Single-brand print-on-garment streetwear. Browse catalogue, inspect fabric specs when supplied, and check out with UPI or COD once configured.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/shop"
              className="inline-flex min-h-[44px] items-center bg-[var(--accent)] px-6 font-display text-sm font-bold text-[var(--accent-fg)]"
            >
              Shop All
            </Link>
            <Link
              href="/auth"
              className="inline-flex min-h-[44px] items-center border border-[var(--border)] px-6 font-display text-sm font-bold"
            >
              Create Account
            </Link>
          </div>
        </section>

        <section aria-label="Store highlights" className="mt-6 grid gap-3 border border-[var(--border)] bg-[var(--surface)] p-4 text-xs font-semibold uppercase tracking-wider sm:grid-cols-4">
          <div>India-Wide Shipping (Configurable)</div>
          <div>COD Rules (Config-Controlled)</div>
          <div>Razorpay Test Mode Ready</div>
          <div>Policy Drafts — Legal Review Needed</div>
        </section>

        <section className="mt-12">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold">Shop by Category</h2>
            <Link href="/shop" className="text-sm font-semibold underline">
              View all
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {CATEGORY_TILES.map((cat) => (
              <Link
                key={cat.slug}
                href={`/shop?category=${cat.slug}`}
                className="flex min-h-[100px] items-end border border-[var(--border)] bg-[var(--surface)] p-4 font-display text-sm font-bold transition hover:border-[var(--accent)]"
              >
                {cat.label}
              </Link>
            ))}
          </div>
        </section>
      </main>

      <StoreFooter />
    </div>
  );
}
