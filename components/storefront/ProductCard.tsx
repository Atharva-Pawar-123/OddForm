import Link from "next/link";
import { formatMoney } from "@/lib/pricing/currency";

export interface ProductCardData {
  id: string;
  slug: string;
  name: string;
  categoryName: string;
  pricePaise: number;
  mrpPaise: number | null;
  currency: string;
  isDemo: boolean;
  inStock: boolean;
  imageUrl?: string | null;
}

export function ProductCard({ product }: { product: ProductCardData }) {
  const hasGenuineDiscount =
    typeof product.mrpPaise === "number" && product.mrpPaise > product.pricePaise;
  const discountPct = hasGenuineDiscount
    ? Math.round(((product.mrpPaise! - product.pricePaise) / product.mrpPaise!) * 100)
    : 0;

  return (
    <Link
      href={`/product/${product.slug}`}
      className="group flex flex-col border border-[var(--border)] bg-[var(--surface)] transition hover:border-[var(--accent)]"
    >
      <div className="relative flex aspect-[4/5] items-center justify-center overflow-hidden bg-[var(--bg)]">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <span className="p-6 text-center font-display text-xs font-bold uppercase tracking-widest text-[var(--fg)]/40">
            {product.isDemo ? "DEMO PLACEHOLDER" : product.categoryName}
          </span>
        )}
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          {product.isDemo && (
            <span className="bg-[var(--fg)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--bg)]">
              DEMO
            </span>
          )}
          {!product.inStock && (
            <span className="bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
              Out of stock
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="text-[11px] uppercase tracking-wider text-[var(--fg)]/60">
          {product.categoryName}
        </p>
        <h3 className="font-display text-sm font-bold leading-snug group-hover:underline">
          {product.name}
        </h3>
        <div className="mt-auto flex items-baseline gap-2 pt-2 text-sm">
          <span className="font-bold">{formatMoney(product.pricePaise, product.currency)}</span>
          {hasGenuineDiscount && (
            <>
              <span className="text-xs text-[var(--fg)]/50 line-through">
                {formatMoney(product.mrpPaise!, product.currency)}
              </span>
              <span className="text-xs font-bold text-[#FF5C7A]">{discountPct}% off</span>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}
