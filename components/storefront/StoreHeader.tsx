import Link from "next/link";
import { Search, ShoppingBag, User, Heart } from "lucide-react";
import { BRAND_CONFIG } from "@/config/brand";
import { ThemeToggle } from "./ThemeToggle";

export function StoreHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="font-display text-lg font-bold tracking-tight sm:text-xl">
          {BRAND_CONFIG.name}
        </Link>

        <form action="/shop" method="GET" className="hidden max-w-md flex-1 md:flex">
          <label htmlFor="header-search" className="sr-only">
            Search products
          </label>
          <div className="flex w-full items-center border border-[var(--border)] bg-[var(--surface)] px-3">
            <Search className="h-4 w-4 text-[var(--fg)]/50" aria-hidden="true" />
            <input
              id="header-search"
              name="q"
              type="search"
              placeholder="Search oversized tees, hoodies..."
              className="min-h-[40px] w-full bg-transparent px-2 text-sm outline-none"
            />
          </div>
        </form>

        <nav aria-label="Primary" className="flex items-center gap-2">
          <Link
            href="/shop"
            className="hidden min-h-[44px] items-center px-3 text-sm font-semibold hover:underline sm:inline-flex"
          >
            Shop
          </Link>
          <Link
            href="/account"
            aria-label="Account"
            className="inline-flex h-11 w-11 items-center justify-center border border-[var(--border)] bg-[var(--surface)]"
          >
            <User className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/shop?inStock=true"
            aria-label="Wishlist"
            className="hidden h-11 w-11 items-center justify-center border border-[var(--border)] bg-[var(--surface)] sm:inline-flex"
          >
            <Heart className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/cart"
            aria-label="Cart"
            className="inline-flex h-11 w-11 items-center justify-center border border-[var(--border)] bg-[var(--accent)] text-[var(--accent-fg)]"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          </Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
