import Link from "next/link";
import { requireCustomer } from "@/lib/customers/auth";
import { BRAND_CONFIG } from "@/config/brand";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const auth = await requireCustomer();

  if (!auth.ok) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 px-6 py-16">
        <div className="border border-[var(--border)] bg-[var(--surface)] p-6">
          <h1 className="font-display text-2xl font-bold">Sign in to view your account</h1>
          <p className="mt-2 text-sm text-[var(--fg)]/70">
            Access your saved encrypted addresses, order history, active sessions, and privacy controls.
          </p>
          <Link
            href="/auth"
            className="mt-5 inline-flex min-h-[44px] items-center bg-[var(--accent)] px-5 font-display text-sm font-bold text-[var(--accent-fg)]"
          >
            Go to Sign In / Register
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-4xl px-6 py-12">
      <header className="border-b border-[var(--border)] pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg)]/60">
          {BRAND_CONFIG.name} Account
        </p>
        <h1 className="font-display text-3xl font-bold">{auth.customer.name ?? "Customer"}</h1>
        <p className="text-sm text-[var(--fg)]/70">{auth.customer.email}</p>
      </header>

      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="font-display text-lg font-bold">Address Book</h2>
          <p className="mt-1 text-sm text-[var(--fg)]/70">
            Up to 10 addresses encrypted at rest with AES-256-GCM.
          </p>
          <p className="mt-3 font-mono text-xs text-[var(--fg)]/60">/api/account/addresses</p>
        </div>

        <div className="border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="font-display text-lg font-bold">Privacy Controls (DPDP)</h2>
          <p className="mt-1 text-sm text-[var(--fg)]/70">
            Download your personal data JSON or request account erasure/anonymization.
          </p>
          <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
            <a href="/api/account/export" className="underline">
              Export My Data
            </a>
            <span className="text-[var(--fg)]/40">•</span>
            <span className="font-mono text-[var(--fg)]/60">POST /api/account/delete</span>
          </div>
        </div>
      </section>
    </main>
  );
}
