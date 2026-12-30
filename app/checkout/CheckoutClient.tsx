"use client";

import { useRef, useState } from "react";
import Link from "next/link";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: () => void) => void;
    };
  }
}

interface OrderConfirmation {
  orderNumber: string;
  internalOrderId?: string;
  status: string;
  totalPaise: number;
  currency: string;
  paymentMode: "COD" | "MOCK_TEST" | "RAZORPAY_TEST";
  provider?: string;
  providerOrderId?: string | null;
  publicKeyId?: string | null;
  guestToken?: string | null;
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

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CheckoutClient({
  couponCode,
  rzpConfigured,
}: {
  couponCode?: string;
  rzpConfigured: boolean;
}) {
  const idempotencyKeyRef = useRef<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"RAZORPAY" | "RAZORPAY_MOCK" | "COD">(
    rzpConfigured ? "RAZORPAY" : "RAZORPAY_MOCK"
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    setStatusNote(null);

    if (!idempotencyKeyRef.current) {
      let persisted: string | null = null;
      try {
        persisted = sessionStorage.getItem("yb_pending_checkout_idem_key");
      } catch {
        // ignore storage errors
      }
      if (persisted) {
        idempotencyKeyRef.current = persisted;
      } else {
        const nextKey =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        idempotencyKeyRef.current = nextKey;
        try {
          sessionStorage.setItem("yb_pending_checkout_idem_key", nextKey);
        } catch {
          // ignore storage errors
        }
      }
    }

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
          idempotencyKey: idempotencyKeyRef.current,
          ...(couponCode ? { couponCode } : {}),
        }),
      });
      const data = (await res.json()) as OrderConfirmation & { error?: string };
      if (!res.ok) {
        if (res.status === 409) {
          idempotencyKeyRef.current = null;
          try {
            sessionStorage.removeItem("yb_pending_checkout_idem_key");
          } catch {
            // ignore storage errors
          }
          setError(
            "Your checkout details changed since your last attempt. Please click the button again to submit with the updated details."
          );
          return;
        }
        setError(data.error ?? "Could not place order.");
        return;
      }

      idempotencyKeyRef.current = null;
      try {
        sessionStorage.removeItem("yb_pending_checkout_idem_key");
      } catch {
        // ignore storage errors
      }

      if (data.provider === "razorpay" && data.publicKeyId && data.providerOrderId) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          setError("Could not load Razorpay Checkout script. Your order is pending payment.");
          setConfirmation(data);
          return;
        }

        const rzp = new window.Razorpay({
          key: data.publicKeyId,
          amount: data.totalPaise,
          currency: data.currency,
          name: "YOUR BRAND (Test Mode)",
          description: `Order ${data.orderNumber}`,
          order_id: data.providerOrderId,
          prefill: { name: fullName, email, contact: phone },
          handler: async (resp: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            const verifyRes = await fetch("/api/checkout/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                internalOrderId: data.internalOrderId,
                razorpay_order_id: resp.razorpay_order_id,
                razorpay_payment_id: resp.razorpay_payment_id,
                razorpay_signature: resp.razorpay_signature,
                ...(data.guestToken ? { guestToken: data.guestToken } : {}),
              }),
            });
            if (verifyRes.ok) {
              setStatusNote(
                "Payment signature verified! Final PAID status is confirmed automatically by the authoritative Razorpay webhook."
              );
            } else {
              setError("Payment signature verification failed. Do not assume order is paid.");
            }
            setConfirmation({ ...data, status: "PAYMENT_PENDING" });
          },
        });
        rzp.on("payment.failed", () => {
          setError("Payment failed or cancelled. Your reservation will expire automatically if unpaid.");
          setConfirmation(data);
        });
        rzp.open();
        return;
      }

      setConfirmation(data);
    } catch {
      setError("Network error. Retry is safe — your idempotency key prevents duplicate orders.");
    } finally {
      setLoading(false);
    }
  }

  if (confirmation) {
    const isMock = confirmation.paymentMode === "MOCK_TEST";
    const isCod = confirmation.paymentMode === "COD";

    return (
      <div
        className={`border bg-[var(--surface)] p-6 ${
          isMock ? "border-amber-500/50" : "border-[var(--border)]"
        }`}
      >
        <p
          className={`text-xs font-bold uppercase ${
            isMock
              ? "text-amber-600 dark:text-amber-400"
              : isCod
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-sky-600 dark:text-sky-400"
          }`}
        >
          {isMock
            ? "MOCK TEST ORDER — NOT PAID / NO REAL CHARGE"
            : isCod
              ? "Order Recorded (COD — Local Dev)"
              : "Order Awaiting Authoritative Webhook Confirmation"}
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold">Order {confirmation.orderNumber}</h2>
        <p className="mt-2 text-sm text-[var(--fg)]/80">
          Status: <strong>{confirmation.status}</strong> • Total:{" "}
          <strong>{fmt(confirmation.totalPaise)}</strong>
        </p>
        {statusNote && (
          <p className="mt-2 border border-sky-500/40 bg-sky-500/10 p-3 text-xs">{statusNote}</p>
        )}
        <p className="mt-2 text-xs text-[var(--fg)]/60">
          {isMock
            ? "This order used the local mock boundary. No money was charged and it is NOT marked paid."
            : isCod
              ? "No courier shipment has been booked. Real COD requires live serviceability verification."
              : "Your order is only marked paid after the verified Razorpay webhook reconciles it."}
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
            checked={paymentMethod !== "COD"}
            onChange={() => setPaymentMethod(rzpConfigured ? "RAZORPAY" : "RAZORPAY_MOCK")}
          />
          <span>
            {rzpConfigured
              ? "UPI / Card / Netbanking — Razorpay (TEST MODE)"
              : "UPI / Card / Netbanking — Mock Boundary (No Real Charge)"}
          </span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="pay"
            checked={paymentMethod === "COD"}
            onChange={() => setPaymentMethod("COD")}
          />
          <span>Cash on Delivery (+₹49 placeholder fee, max ₹5,000; mock pincode)</span>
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
        {loading
          ? "Processing..."
          : paymentMethod === "COD"
            ? "Place COD Order (Local Dev)"
            : rzpConfigured
              ? "Pay with Razorpay (Test Mode)"
              : "Place Mock Test Order (Not Charged)"}
      </button>
    </form>
  );
}
