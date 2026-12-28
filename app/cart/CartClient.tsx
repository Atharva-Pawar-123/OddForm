"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";

interface CartItemDto {
  id: string;
  variantId: string;
  productName: string;
  productSlug: string;
  isDemo: boolean;
  size: string;
  colour: string;
  sku: string;
  unitPricePaise: number;
  currency: string;
  quantity: number;
  availableStock: number;
  giftWrap: boolean;
}

interface CartTotalsDto {
  subtotalPaise: number;
  discountPaise: number;
  giftWrapPaise: number;
  shippingPaise: number;
  codFeePaise: number;
  totalPaise: number;
  freeShippingRemainingPaise: number;
  currency: string;
}

function fmt(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

export function CartClient() {
  const [items, setItems] = useState<CartItemDto[]>([]);
  const [totals, setTotals] = useState<CartTotalsDto | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCart = useCallback(async (coupon?: string) => {
    setError(null);
    const qs = coupon ? `?coupon=${encodeURIComponent(coupon)}` : "";
    const res = await fetch(`/api/cart${qs}`, { cache: "no-store" });
    if (!res.ok) {
      setError("Could not load your bag.");
      setLoading(false);
      return;
    }
    const data = (await res.json()) as {
      items: CartItemDto[];
      totals: CartTotalsDto;
      appliedCoupon?: string | null;
    };
    setItems(data.items);
    setTotals(data.totals);
    setAppliedCoupon(data.appliedCoupon ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/cart", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("load_failed");
        return (await res.json()) as {
          items: CartItemDto[];
          totals: CartTotalsDto;
          appliedCoupon?: string | null;
        };
      })
      .then((data) => {
        if (!active) return;
        setItems(data.items);
        setTotals(data.totals);
        setAppliedCoupon(data.appliedCoupon ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Could not load your bag.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function updateItem(itemId: string, quantity: number, giftWrap?: boolean) {
    setError(null);
    const res = await fetch("/api/cart", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, quantity, ...(typeof giftWrap === "boolean" ? { giftWrap } : {}) }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Update failed.");
      return;
    }
    await fetchCart(appliedCoupon ?? undefined);
  }

  if (loading) {
    return (
      <div className="border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm">
        Loading your bag...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <section className="border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
        <p className="font-display text-lg font-bold">Your bag is currently empty</p>
        <p className="mt-2 text-sm text-[var(--fg)]/70">
          Pick any product and size to add it to your bag.
        </p>
        <Link
          href="/shop"
          className="mt-5 inline-flex min-h-[44px] items-center bg-[var(--accent)] px-6 font-display text-sm font-bold text-[var(--accent-fg)]"
        >
          Browse Shop
        </Link>
      </section>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <section className="space-y-3">
        {error && (
          <p role="alert" className="border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-500">
            {error}
          </p>
        )}
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-4 border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <div>
              <Link href={`/product/${item.productSlug}`} className="font-display text-sm font-bold hover:underline">
                {item.productName}
              </Link>
              <p className="mt-0.5 text-xs text-[var(--fg)]/70">
                Size: {item.size} • {item.colour} • {fmt(item.unitPricePaise)} each
              </p>
              <label className="mt-2 flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={item.giftWrap}
                  onChange={(e) => void updateItem(item.id, item.quantity, e.target.checked)}
                />
                <span>Gift wrap (+₹49)</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => void updateItem(item.id, item.quantity - 1)}
                className="h-9 w-9 border border-[var(--border)] font-bold"
              >
                -
              </button>
              <span className="w-6 text-center text-sm font-semibold">{item.quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => void updateItem(item.id, item.quantity + 1)}
                className="h-9 w-9 border border-[var(--border)] font-bold"
              >
                +
              </button>
              <button
                type="button"
                aria-label="Remove item"
                onClick={() => void updateItem(item.id, 0)}
                className="ml-2 inline-flex h-9 w-9 items-center justify-center border border-[var(--border)] text-red-500 hover:bg-red-500/10"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </section>

      <aside className="h-fit border border-[var(--border)] bg-[var(--surface)] p-5 text-sm">
        <h2 className="font-display text-lg font-bold">Order Summary</h2>
        {totals && totals.freeShippingRemainingPaise > 0 ? (
          <p className="mt-2 text-xs text-[var(--fg)]/70">
            Add {fmt(totals.freeShippingRemainingPaise)} more for free shipping.
          </p>
        ) : (
          <p className="mt-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            You unlocked free delivery!
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchCart(couponInput);
          }}
          className="mt-4 flex gap-2"
        >
          <input
            type="text"
            value={couponInput}
            onChange={(e) => setCouponInput(e.target.value)}
            placeholder="Coupon (try DEMO10)"
            className="min-h-[40px] flex-1 border border-[var(--border)] bg-transparent px-3 text-xs uppercase"
          />
          <button
            type="submit"
            className="min-h-[40px] border border-[var(--border)] px-3 text-xs font-bold hover:border-[var(--accent)]"
          >
            Apply
          </button>
        </form>
        {appliedCoupon && (
          <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
            Coupon applied: {appliedCoupon}
          </p>
        )}

        {totals && (
          <div className="mt-4 space-y-2 border-t border-[var(--border)] pt-4 text-xs">
            <div className="flex justify-between"><span>Subtotal</span><span>{fmt(totals.subtotalPaise)}</span></div>
            {totals.discountPaise > 0 && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Discount</span><span>-{fmt(totals.discountPaise)}</span>
              </div>
            )}
            <div className="flex justify-between"><span>Gift Wrap</span><span>{fmt(totals.giftWrapPaise)}</span></div>
            <div className="flex justify-between"><span>Shipping</span><span>{totals.shippingPaise === 0 ? "FREE" : fmt(totals.shippingPaise)}</span></div>
            <div className="flex justify-between border-t border-[var(--border)] pt-2 text-sm font-bold">
              <span>Total</span><span>{fmt(totals.totalPaise)}</span>
            </div>
          </div>
        )}

        <Link
          href={appliedCoupon ? `/checkout?coupon=${encodeURIComponent(appliedCoupon)}` : "/checkout"}
          className="mt-5 flex min-h-[46px] w-full items-center justify-center bg-[var(--accent)] font-display text-sm font-bold text-[var(--accent-fg)]"
        >
          Proceed to Checkout
        </Link>
      </aside>
    </div>
  );
}
