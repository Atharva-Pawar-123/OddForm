"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ShoppingBag } from "lucide-react";

export interface VariantOption {
  id: string;
  size: string;
  colour: string;
  sku: string;
  availableStock: number;
}

export function AddToCartPanel({ variants }: { variants: VariantOption[] }) {
  const firstInStock = variants.find((v) => v.availableStock > 0) ?? variants[0];
  const [selectedId, setSelectedId] = useState<string>(firstInStock?.id ?? "");
  const [loading, setLoading] = useState(false);
  const [addedMsg, setAddedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selected = variants.find((v) => v.id === selectedId);

  async function handleAdd() {
    if (!selected || selected.availableStock <= 0) return;
    setLoading(true);
    setError(null);
    setAddedMsg(null);
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId: selected.id, quantity: 1 }),
      });
      const data = (await res.json()) as { error?: string; itemCount?: number };
      if (!res.ok) {
        setError(data.error ?? "Could not add item to bag.");
        return;
      }
      setAddedMsg(`Added size ${selected.size} to your bag (${data.itemCount ?? 1} item(s)).`);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-xs font-bold uppercase">Select Size</p>
        <div className="flex flex-wrap gap-2">
          {variants.map((v) => {
            const outOfStock = v.availableStock <= 0;
            const active = v.id === selectedId;
            return (
              <button
                key={v.id}
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  setSelectedId(v.id);
                  setAddedMsg(null);
                  setError(null);
                }}
                className={`min-h-[44px] min-w-[48px] border px-3 text-xs font-bold transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
                } ${outOfStock ? "cursor-not-allowed opacity-40 line-through" : ""}`}
              >
                {v.size}
              </button>
            );
          })}
        </div>
        {selected && (
          <p className="mt-2 text-xs text-[var(--fg)]/60">
            Colour: {selected.colour} • SKU: {selected.sku} •{" "}
            {selected.availableStock > 0 ? `${selected.availableStock} available` : "Out of stock"}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={handleAdd}
          disabled={loading || !selected || selected.availableStock <= 0}
          className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 bg-[var(--accent)] px-6 font-display text-sm font-bold text-[var(--accent-fg)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          {loading ? "Adding..." : "Add to Bag"}
        </button>
        <Link
          href="/cart"
          className="inline-flex min-h-[48px] items-center justify-center border border-[var(--border)] bg-[var(--surface)] px-5 font-display text-sm font-bold hover:border-[var(--accent)]"
        >
          View Bag
        </Link>
      </div>

      {error && (
        <p role="alert" className="border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-500">
          {error}
        </p>
      )}
      {addedMsg && (
        <p role="status" className="flex items-center gap-2 border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-400">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{addedMsg}</span>
          <Link href="/cart" className="ml-auto font-bold underline">
            Go to Bag →
          </Link>
        </p>
      )}
    </div>
  );
}
