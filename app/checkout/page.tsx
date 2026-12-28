import { StoreHeader } from "@/components/storefront/StoreHeader";
import { StoreFooter } from "@/components/storefront/StoreFooter";
import { isRazorpayConfigured } from "@/lib/modules/payments/razorpay";
import { CheckoutClient } from "./CheckoutClient";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ coupon?: string }>;
}) {
  const { coupon } = await searchParams;

  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <h1 className="font-display text-3xl font-bold">Checkout</h1>
        <p className="mb-6 mt-1 text-xs text-[var(--fg)]/70">
          Server recomputes all prices, discounts, stock reservation, and shipping before recording the order.
        </p>
        <CheckoutClient couponCode={coupon} rzpConfigured={isRazorpayConfigured()} />
      </main>
      <StoreFooter />
    </div>
  );
}
