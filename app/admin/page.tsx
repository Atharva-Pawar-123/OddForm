import { requireAdmin } from "@/lib/admin/session";
import { BRAND_CONFIG } from "@/config/brand";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const auth = await requireAdmin("admin:access");

  if (!auth.ok) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 px-6 py-16">
        <div className="border border-[var(--border)] bg-[var(--surface)] p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg)]/60">
            {BRAND_CONFIG.name} — Protected Area
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold">Admin Access Required</h1>
          <p className="mt-2 text-sm text-[var(--fg)]/80">{auth.error}</p>
          <p className="mt-4 text-xs text-[var(--fg)]/60">
            All admin routes enforce server-side RBAC, 30m idle / 8h absolute sessions, and
            mandatory TOTP two-factor authentication.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-12">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg)]/60">
            {BRAND_CONFIG.name} Admin Console
          </p>
          <h1 className="font-display text-3xl font-bold">Operations Dashboard</h1>
        </div>
        <div className="border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold">
          Role: {auth.admin.role} • 2FA Active
        </div>
      </header>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { title: "Products & Variants", href: "/api/admin/products", desc: "SKUs, pricing (paise), sizes XS–5XL" },
          { title: "Categories", href: "/api/admin/categories", desc: "Tax/HSN placeholders & sort order" },
          { title: "Drops", href: "/api/admin/drops", desc: "Server-time launch & scarcity rules" },
          { title: "Bundles", href: "/api/admin/bundles", desc: "Complete-the-look server discounts" },
          { title: "Coupons", href: "/api/admin/coupons", desc: "Single-use & capped promo codes" },
          { title: "Inventory Adjustments", href: "/api/admin/inventory/adjust", desc: "Transactional StockMovement trail" },
        ].map((card) => (
          <div key={card.title} className="border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="font-display text-lg font-bold">{card.title}</h2>
            <p className="mt-1 text-sm text-[var(--fg)]/70">{card.desc}</p>
            <p className="mt-3 font-mono text-xs text-[var(--fg)]/60">{card.href}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
