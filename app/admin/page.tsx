import { requireAdmin } from "@/lib/admin/session";
import { db } from "@/lib/db/prisma";
import { BRAND_CONFIG } from "@/config/brand";
import { formatMoney } from "@/lib/pricing/currency";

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

  const recentOrders = await db.order.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      orderNumber: true,
      status: true,
      totalPaise: true,
      currency: true,
      paymentMethod: true,
      reservationExpiresAt: true,
      createdAt: true,
      payments: { select: { provider: true, status: true }, take: 1, orderBy: { createdAt: "desc" } },
      _count: { select: { refunds: true } },
    },
  });

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-12">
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
          { title: "Orders & Payments", href: "/api/admin/orders", desc: "Inspect order/payment status & expiry" },
          { title: "Refunds", href: "/api/admin/refunds", desc: "Idempotent refund initiation (RBAC)" },
          { title: "Products & Variants", href: "/api/admin/products", desc: "SKUs, pricing (paise), sizes XS–5XL" },
          { title: "Drops & Bundles", href: "/api/admin/drops", desc: "Server-time launch & bundle discounts" },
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

      <section className="mt-10">
        <h2 className="mb-3 font-display text-xl font-bold">Recent Orders (Diagnostic View)</h2>
        {recentOrders.length === 0 ? (
          <p className="border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--fg)]/70">
            No orders recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border)] uppercase text-[var(--fg)]/60">
                <tr>
                  <th className="p-3">Order</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Payment</th>
                  <th className="p-3">Total</th>
                  <th className="p-3">Refunds</th>
                  <th className="p-3">Expires</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => {
                  const pay = o.payments[0];
                  return (
                    <tr key={o.id} className="border-b border-[var(--border)]/60">
                      <td className="p-3 font-mono font-semibold">{o.orderNumber}</td>
                      <td className="p-3">{o.status}</td>
                      <td className="p-3">{pay ? `${pay.provider} / ${pay.status}` : o.paymentMethod}</td>
                      <td className="p-3 font-semibold">{formatMoney(o.totalPaise, o.currency)}</td>
                      <td className="p-3">{o._count.refunds}</td>
                      <td className="p-3">{o.reservationExpiresAt ? o.reservationExpiresAt.toISOString() : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
