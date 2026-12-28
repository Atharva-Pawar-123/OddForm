import { StoreHeader } from "@/components/storefront/StoreHeader";
import { StoreFooter } from "@/components/storefront/StoreFooter";
import { CartClient } from "./CartClient";

export const dynamic = "force-dynamic";

export default function CartPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <h1 className="mb-6 font-display text-3xl font-bold">Your Bag</h1>
        <CartClient />
      </main>
      <StoreFooter />
    </div>
  );
}
