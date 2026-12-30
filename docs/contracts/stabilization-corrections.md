{
  "task_id": "oddform-stabilization-corrections-2026-12-30",
  "branch": "fix/stabilize-payments-inventory-auth",
  "mode": "implement",
  "risk": "critical",
  "planning_depth": "deep",
  "verification_depth": "full",
  "gravitas_runtime": {
    "core_detected": true,
    "native_hooks_active": false,
    "note": "Manual Core workflow; no native hook enforcement."
  },
  "preserved_stash": "stash@{0}: WIP: Prisma 8 migration - preserve for later (on chore/prisma8-migration)",
  "non_goals": [
    "Do not upgrade Prisma in this branch.",
    "Do not merge into main, deploy, or enable live payment credentials.",
    "Do not modify .agents/skills/gravitas/** or rewrite historical docs/EVIDENCE.md entries."
  ],
  "items": [
    "1. Enforce stored checkout requestFingerprint on idempotency key reuse (HTTP 409 on mismatch) + persist pending key in sessionStorage",
    "2. Complete COD inventory lifecycle (commit on SHIPPED/DELIVERED, release on CANCELLED) via RBAC order transition route",
    "3. Protect refund calculations against concurrent over-refunding with FOR UPDATE row lock + pending Refund reservation + provider idempotency",
    "4. Harden Razorpay webhook validation (require payment id, order id, exact amount, currency, status==='captured') + actionable reconciliation",
    "5. Unify PAYMENT_PROVIDER + credential detection; fail closed in production for mock payments, missing keys/redis/shipping, console email",
    "6. Invoke validateEnv() at Next.js startup via instrumentation.ts",
    "7. Apply validateCsrfOrigin() consistently across all cookie-authenticated mutation routes",
    "8. Fix getTrustedClientIp() so production proxy headers do not collapse all customers onto one fallback IP",
    "9. Update GitHub Actions CI with PostgreSQL service, prisma migrate deploy, integration tests, and push triggers for fix/**",
    "10. Install Playwright & @axe-core/playwright with real E2E & accessibility tests",
    "11. Append fresh evidence to docs/EVIDENCE.md without rewriting historical results"
  ]
}
