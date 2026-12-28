import Link from "next/link";
import { StoreHeader } from "@/components/storefront/StoreHeader";
import { StoreFooter } from "@/components/storefront/StoreFooter";
import { ProductCard } from "@/components/storefront/ProductCard";
import { parseShopSearchParams, queryShopProducts } from "@/lib/modules/catalogue/queries";
import { VALID_SIZES } from "@/lib/modules/catalogue/schemas";

export const dynamic = "force-dynamic";

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parseShopSearchParams(await searchParams);
  const { items, total, page, totalPages, dbOffline } = await queryShopProducts(filters);

  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <nav aria-label="Breadcrumb" className="mb-4 text-xs text-[var(--fg)]/60">
          <Link href="/" className="hover:underline">Home</Link> / <span>Shop</span>
        </nav>

        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-4">
          <div>
            <h1 className="font-display text-3xl font-bold">
              {filters.category ? filters.category.replace(/-/g, " ") : "All Products"}
            </h1>
            <p className="mt-1 text-xs text-[var(--fg)]/70">
              {dbOffline ? "Database offline (start Docker PostgreSQL and run seed)" : `${total} item(s)`}
            </p>
          </div>

          <form action="/shop" method="GET" className="flex flex-wrap items-center gap-2">
            {filters.q && <input type="hidden" name="q" value={filters.q} />}
            {filters.category && <input type="hidden" name="category" value={filters.category} />}
            <label htmlFor="sort-select" className="text-xs font-semibold">
              Sort
            </label>
            <select
              id="sort-select"
              name="sort"
              defaultValue={filters.sort}
              className="min-h-[44px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            >
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
            <button
              type="submit"
              className="min-h-[44px] bg-[var(--accent)] px-4 text-xs font-bold text-[var(--accent-fg)]"
            >
              Apply
            </button>
          </form>
        </div>

        <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
          <aside className="space-y-4 border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold uppercase">Filters</h2>
              <Link href="/shop" className="text-xs underline">
                Clear all
              </Link>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase text-[var(--fg)]/60">Size</p>
              <div className="flex flex-wrap gap-1.5">
                {VALID_SIZES.map((s) => (
                  <Link
                    key={s}
                    href={`/shop?${new URLSearchParams({
                      ...(filters.category ? { category: filters.category } : {}),
                      ...(filters.q ? { q: filters.q } : {}),
                      size: s,
                    }).toString()}`}
                    className={`border px-2.5 py-1 text-xs font-semibold ${
                      filters.size === s
                        ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "border-[var(--border)]"
                    }`}
                  >
                    {s}
                  </Link>
                ))}
              </div>
            </div>
          </aside>

          <section>
            {dbOffline ? (
              <div className="border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
                <p className="font-display text-lg font-bold">Catalogue database is offline</p>
                <p className="mt-2 text-sm text-[var(--fg)]/70">
                  Start Docker Desktop, run <code className="font-mono">docker compose up -d</code>, apply migrations, and run <code className="font-mono">npx tsx prisma/seed.ts</code> to view the 40 DEMO products.
                </p>
              </div>
            ) : items.length === 0 ? (
              <div className="border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
                <p className="font-display text-lg font-bold">No matching products found</p>
                <Link href="/shop" className="mt-4 inline-block text-sm font-semibold underline">
                  Reset filters
                </Link>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-4">
                  {items.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
                {totalPages > 1 && (
                  <div className="mt-8 flex items-center justify-center gap-4 text-sm">
                    {page > 1 && (
                      <Link href={`/shop?page=${page - 1}`} className="border border-[var(--border)] px-4 py-2">
                        Previous
                      </Link>
                    )}
                    <span className="text-xs text-[var(--fg)]/70">
                      Page {page} of {totalPages}
                    </span>
                    {page < totalPages && (
                      <Link href={`/shop?page=${page + 1}`} className="border border-[var(--border)] px-4 py-2">
                        Next
                      </Link>
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>

      <StoreFooter />
    </div>
  );
}
