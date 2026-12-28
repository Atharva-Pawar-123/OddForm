import { notFound } from "next/navigation";
import { StoreHeader } from "@/components/storefront/StoreHeader";
import { StoreFooter } from "@/components/storefront/StoreFooter";

const POLICY_PAGES: Record<string, { title: string; body: string }> = {
  privacy: {
    title: "Privacy Notice",
    body: "TEMPLATE - NEEDS LEGAL REVIEW. Covers personal data collected (account email, encrypted address/phone, optional fit profile), purpose, third-party processors, DPDP Act rights (export/erasure), retention policy, and grievance officer contact.",
  },
  terms: {
    title: "Terms of Service",
    body: "TEMPLATE - NEEDS LEGAL REVIEW. Covers ordering rules, server-side pricing validation, account responsibilities, intellectual property rules for custom prints, and dispute jurisdiction.",
  },
  returns: {
    title: "Returns, Exchanges & Cancellations",
    body: "TEMPLATE - NEEDS LEGAL REVIEW. Exact return window, refund timelines, exchange eligibility, and pre-order cancellation rules will be added after owner confirmation.",
  },
  shipping: {
    title: "Shipping & Delivery Policy",
    body: "TEMPLATE - NEEDS LEGAL REVIEW. Dispatch timelines, courier partners, pincode serviceability, COD rules, and free-shipping threshold are configurable and pending owner confirmation.",
  },
};

export default async function PolicyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const policy = POLICY_PAGES[slug];
  if (!policy) notFound();

  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <div className="mb-4 inline-block border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-bold uppercase text-amber-600 dark:text-amber-400">
          TEMPLATE — NEEDS LEGAL REVIEW
        </div>
        <h1 className="font-display text-3xl font-bold">{policy.title}</h1>
        <p className="mt-4 text-sm leading-relaxed text-[var(--fg)]/80">{policy.body}</p>
      </main>
      <StoreFooter />
    </div>
  );
}
