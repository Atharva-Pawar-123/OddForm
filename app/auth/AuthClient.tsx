"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function AuthClient({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { name, email, password, acceptTerms, acceptPrivacy };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        return;
      }
      if (mode === "login") {
        router.push("/account");
        router.refresh();
      } else {
        setMessage(data.message ?? "Check your email for a verification link.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md border border-[var(--border)] bg-[var(--surface)] p-6">
      <div className="mb-6 flex border border-[var(--border)]">
        <button
          type="button"
          onClick={() => setMode("register")}
          className={`min-h-[44px] flex-1 text-sm font-semibold ${
            mode === "register" ? "bg-[var(--accent)] text-[var(--accent-fg)]" : ""
          }`}
        >
          Create Account
        </button>
        <button
          type="button"
          onClick={() => setMode("login")}
          className={`min-h-[44px] flex-1 text-sm font-semibold ${
            mode === "login" ? "bg-[var(--accent)] text-[var(--accent-fg)]" : ""
          }`}
        >
          Sign In
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "register" && (
          <div>
            <label htmlFor="auth-name" className="block text-sm font-medium">
              Full Name
            </label>
            <input
              id="auth-name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 min-h-[44px] w-full border border-[var(--border)] bg-transparent px-3 text-sm"
            />
          </div>
        )}

        <div>
          <label htmlFor="auth-email" className="block text-sm font-medium">
            Email Address
          </label>
          <input
            id="auth-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 min-h-[44px] w-full border border-[var(--border)] bg-transparent px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="auth-password" className="block text-sm font-medium">
            Password {mode === "register" ? "(min 10 characters)" : ""}
          </label>
          <input
            id="auth-password"
            type="password"
            required
            minLength={mode === "register" ? 10 : 1}
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 min-h-[44px] w-full border border-[var(--border)] bg-transparent px-3 text-sm"
          />
        </div>

        {mode === "register" && (
          <div className="space-y-2 text-xs">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                required
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4"
              />
              <span>I agree to the Terms of Service (TEMPLATE - NEEDS LEGAL REVIEW).</span>
            </label>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                required
                checked={acceptPrivacy}
                onChange={(e) => setAcceptPrivacy(e.target.checked)}
                className="mt-0.5 h-4 w-4"
              />
              <span>I agree to the Privacy Notice (TEMPLATE - NEEDS LEGAL REVIEW).</span>
            </label>
          </div>
        )}

        {error && (
          <p role="alert" className="border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-500">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-400">
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="min-h-[44px] w-full bg-[var(--accent)] font-display text-sm font-bold text-[var(--accent-fg)] disabled:opacity-60"
        >
          {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
        </button>
      </form>

      <div className="mt-5 border-t border-[var(--border)] pt-4 text-center text-xs text-[var(--fg)]/70">
        {googleEnabled ? (
          <span>Google Sign-In is configured via environment keys.</span>
        ) : (
          <span>Google Sign-In is disabled (no OAuth keys configured).</span>
        )}
      </div>
    </div>
  );
}
