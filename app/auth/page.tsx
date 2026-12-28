import { isGoogleOAuthConfigured } from "@/lib/customers/auth";
import { BRAND_CONFIG } from "@/config/brand";
import { AuthClient } from "./AuthClient";

export const dynamic = "force-dynamic";

export default function AuthPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center gap-6 px-6 py-16">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg)]/60">
          {BRAND_CONFIG.name}
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold">Welcome</h1>
        <p className="mt-1 text-sm text-[var(--fg)]/70">
          Guest checkout is enabled — create an account for saved addresses, wishlist alerts, and order history.
        </p>
      </div>
      <AuthClient googleEnabled={isGoogleOAuthConfigured()} />
    </main>
  );
}
