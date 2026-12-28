import Link from "next/link";
import { BRAND_CONFIG } from "@/config/brand";

export function StoreFooter() {
  return (
    <footer className="mt-16 border-t border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 text-sm sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <p className="font-display text-lg font-bold">{BRAND_CONFIG.name}</p>
          <p className="mt-2 text-xs text-[var(--fg)]/70">{BRAND_CONFIG.tagline}</p>
          <p className="mt-3 text-xs text-[var(--fg)]/60">
            Support: {BRAND_CONFIG.contact.supportEmail}
          </p>
        </div>
        <div>
          <p className="font-display font-bold">Shop</p>
          <ul className="mt-2 space-y-1.5 text-xs text-[var(--fg)]/80">
            <li><Link href="/shop" className="hover:underline">All Products</Link></li>
            <li><Link href="/shop?category=oversized-tees" className="hover:underline">Oversized Tees</Link></li>
            <li><Link href="/shop?category=hoodies" className="hover:underline">Hoodies</Link></li>
            <li><Link href="/shop?category=caps" className="hover:underline">Caps</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-display font-bold">Policies (Draft)</p>
          <ul className="mt-2 space-y-1.5 text-xs text-[var(--fg)]/80">
            <li><Link href="/policies/shipping" className="hover:underline">Shipping Policy</Link></li>
            <li><Link href="/policies/returns" className="hover:underline">Returns & Exchanges</Link></li>
            <li><Link href="/policies/privacy" className="hover:underline">Privacy Notice</Link></li>
            <li><Link href="/policies/terms" className="hover:underline">Terms of Service</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-display font-bold">Grievance Contact</p>
          <p className="mt-2 text-xs text-[var(--fg)]/70">
            {BRAND_CONFIG.contact.grievanceOfficerName}
          </p>
          <p className="text-xs text-[var(--fg)]/60">{BRAND_CONFIG.contact.grievanceEmail}</p>
          <p className="mt-2 text-[11px] uppercase tracking-wider text-amber-600 dark:text-amber-400">
            Template — Needs Legal Review
          </p>
        </div>
      </div>
    </footer>
  );
}
