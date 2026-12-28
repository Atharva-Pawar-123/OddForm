"use client";

import { useState } from "react";
import Link from "next/link";

interface OrderConfirmation {
  orderNumber: string;
  status: string;
  totalPaise: number;
  currency: string;
  paymentMode: "COD" | "MOCK_TEST";
  invoiceUrl: string;
}

function fmt(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

export function CheckoutClient({
  couponCode,
  rzpConfigured,
}: {
  couponCode?: string;
  rzpConfigured: boolean;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"RAZORPAY_MOCK" | "COD">("RAZORPAY_MOCK");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout/place-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          line1,
          city,
          state,
          postalCode,
          paymentMethod,
          ...(couponCode ? { couponCode } : {}),
        }),
      });
      const data = (await res.json()) as OrderConfirmation & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not place order.");
        return;
      }
      setConfirmation(data);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (confirmation) {
    return (
      <div className="border border-emerald-500/40 bg-[var(--surface)] p-6">
        <p className="text-xs font-bold uppercase text-emerald-600 dark:text-emerald-400">
          {confirmation.paymentMode === "COD" ? "Order Placed (COD)" : "Order Recorded (MOCK TEST PAYMENT)"}
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold">Order {confirmation.orderNumber}</h2>
        <p className="mt-2 text-sm text-[var(--fg)]/80">
          Status: <strong>{confirmation.status}</strong> • Total: <strong>{fmt(confirmation.totalPaise)}</strong>
        </p>
        <p className="mt-2 text-xs text-[var(--fg)]/60">
          {confirmation.paymentMode === "MOCK_TEST"
            ? "No real money was charged. Add Razorpay Test Mode keys in .env to open the real Razorpay Checkout popup."
            : "Cash on Delivery order recorded in PostgreSQL (no real courier booked)."}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href={confirmation.invoiceUrl}
            className="inline-flex min-h-[44px] items-center bg-[var(--accent)] px-5 font-display text-sm font-bold text-[var(--accent-fg)]"
          >
            View Invoice Placeholder
          </Link>
          <Link
            href="/shop"
            className="inline-flex min-h-[44px] items-center border border-[var(--border)] px-5 font-display text-sm font-bold"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 border border-[var(--border)] bg-[var(--surface)] p-6">
      <div className="inline-block border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-bold uppercase text-amber-600 dark:text-amber-400">
        {rzpConfigured ? "Razorpay Test Mode Configured" : "MOCK / TEST BOUNDARY — No Live Keys"}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="co-name" className="block text-xs font-semibold">Full Name</label>
          <input id="co-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 min-h-[42px] w-full border border-[var(--border)] bg-transparent px-3 text-sm" />
        </div>
        <div>
          <label htmlFor="co-email" className="block text-xs font-semibold">Email</label>
          <input id="co-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 min-h-[42px] w-full border border-[var(--border)] bg-transparent px-3 text-sm" />
        </div>
        <div>
          <label htmlFor="co-phone" className="block text-xs font-semibold">Phone</label>
          <input id="co-phone" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9876543210" className="mt-1 min-h-[42px] w-full border border-[var(--border)] bg-transparent px-3 text-sm" />
        </div>
        <div>
          <label htmlFor="co-pin" className="block text-xs font-semibold">6-Digit Pincode</label>
          <input id="co-pin" required maxLength={6} value={postalCode} onChange={(e) => setPostalCode(e.target.value)} placeholder="400001" className="mt-1 min-h-[42px] w-full border border-[var(--border)] bg-transparent px-3 text-sm" />
        </div>
      </div>

      <div>
        <label htmlFor="co-line1" className="block text-xs font-semibold">Address Line 1</label>
        <input id="co-line1" required value={line1} onChange={(e) => setLine1(e.target.value)} className="mt-1 min-h-[42px] w-full border border-[var(--border)] bg-transparent px-3 text-sm" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="co-city" className="block text-xs font-semibold">City</label>
          <input id="co-city" required value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 min-h-[42px] w-full border border-[var(--border)] bg-transparent px-3 text-sm" />
        </div>
        <div>
          <label htmlFor="co-state" className="block text-xs font-semibold">State</label>
          <input id="co-state" required value={state} onChange={(e) => setState(e.target.value)} className="mt-1 min-h-[42px] w-full border border-[var(--border)] bg-transparent px-3 text-sm" />
        </div>
      </div>

      <fieldset className="space-y-2 border-t border-[var(--border)] pt-4">
        <legend className="text-xs font-bold uppercase">Payment Method</legend>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="pay"
            checked={paymentMethod === "RAZORPAY_MOCK"}
            onChange={() => setPaymentMethod("RAZORPAY_MOCK")}
          />
          <span>UPI / Card / Netbanking — Razorpay (Test / Mock Boundary)</span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="pay"
            checked={paymentMethod === "COD"}
            onChange={() => setPaymentMethod("COD")}
          />
          <span>Cash on Delivery (+₹49 placeholder fee, max ₹5,000)</span>
        </label>
      </fieldset>

      {error && (
        <p role="alert" className="border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-500">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="min-h-[48px] w-full bg-[var(--accent)] font-display text-sm font-bold text-[var(--accent-fg)] disabled:opacity-50"
      >
        {loading ? "Placing Order..." : paymentMethod === "COD" ? "Place COD Order" : "Place Test Order (No Real Charge)"}
      </button>
    </form>
  );
}
