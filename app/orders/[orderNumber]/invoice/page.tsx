import { BRAND_CONFIG } from "@/config/brand";

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;

  return (
    <main className="mx-auto max-w-2xl p-8 text-sm">
      <div className="border border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="mb-4 inline-block border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold uppercase text-amber-600">
          TEMPLATE — NEEDS CA / LEGAL REVIEW
        </div>
        <h1 className="font-display text-2xl font-bold">Tax Invoice (Placeholder)</h1>
        <p className="mt-1 text-xs text-[var(--fg)]/70">Order: {orderNumber}</p>

        <div className="mt-6 grid gap-2 border-t border-[var(--border)] pt-4 text-xs">
          <p><strong>Seller:</strong> {BRAND_CONFIG.name}</p>
          <p><strong>Address:</strong> {BRAND_CONFIG.contact.registeredAddress}</p>
          <p><strong>GSTIN:</strong> {BRAND_CONFIG.contact.gstin}</p>
          <p className="mt-2 text-[var(--fg)]/60">
            Tax rates and HSN breakup are intentionally omitted until verified by a qualified Chartered Accountant.
          </p>
        </div>
      </div>
    </main>
  );
}
