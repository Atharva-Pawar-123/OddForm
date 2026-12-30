{
  "task_id": "oddform-stabilization-2026-12-30",
  "mode": "implement",
  "title": "OddForm Stabilization & Hardening (Checkpoints 0-7)",
  "objective": "Stabilize the existing OddForm codebase by completing Razorpay test-mode payment lifecycle & authoritative webhook reconciliation, atomic PostgreSQL inventory reservation & expiry worker, customer email-verification & password-reset token lifecycle, CSRF/trusted-IP/rate-limit hardening, Prisma advisory remediation with blocking CI audit gate, targeted catalogue price-sort/image/admin-order fixes, canonical 14-USP mapping, and real PostgreSQL concurrency integration tests.",
  "non_goals": [
    "Do not rewrite the application or replace Next.js/TypeScript/Prisma/PostgreSQL.",
    "Do not build all 14 USPs, Custom Print Studio, courier aggregator, global shipping, or multi-currency.",
    "Do not enable live Razorpay keys, live COD, real customer emails, or production deployment.",
    "Do not modify .agents/skills/gravitas/**, Final_Ultimate_Antigravity_Prompt.txt, or .env."
  ],
  "risk": "critical",
  "planning_depth": "deep",
  "verification_depth": "full",
  "blast_radius": "payments-inventory-auth-schema-dependencies-ci",
  "gravitas_runtime": {
    "core_detected": true,
    "native_hooks_active": false,
    "note": "Manual Core workflow contract; host-level hook enforcement is not active."
  },
  "allowed_write_scope": [
    "prisma/schema.prisma",
    "prisma/migrations/**",
    "lib/modules/payments/**",
    "lib/modules/orders/**",
    "lib/modules/inventory/**",
    "lib/modules/catalogue/queries.ts",
    "lib/customers/**",
    "lib/adapters/**",
    "lib/security/**",
    "app/api/checkout/**",
    "app/api/webhooks/razorpay/**",
    "app/api/cron/**",
    "app/api/auth/**",
    "app/api/admin/refunds/**",
    "app/api/admin/orders/**",
    "app/checkout/**",
    "app/auth/**",
    "app/admin/**",
    "app/product/[slug]/page.tsx",
    "components/storefront/ProductCard.tsx",
    "package.json",
    "package-lock.json",
    ".github/workflows/ci.yml",
    "tests/**",
    "docs/**"
  ],
  "acceptance_criteria": [
    { "id": "P0-PAY-01..10", "description": "Razorpay test-mode adapter, mock boundary, signature verification, authoritative transactional webhook reconciliation, refund lifecycle", "validator": "npm run test:security && npm test" },
    { "id": "P0-INV-01..08", "description": "Atomic conditional PostgreSQL stock reservation, commit/release, idempotent checkout, CRON_SECRET expiry worker, concurrent DB integration tests", "validator": "npm test" },
    { "id": "P1-AUTH-01..10", "description": "Persisted hashed single-use email verify & password reset tokens, session revocation, CSRF/Origin & trusted-IP hardening, fail-closed prod email/redis", "validator": "npm test && npm run test:security" },
    { "id": "P1-DEP-01..06", "description": "Prisma advisories remediated or honestly documented as release blockers, clean npm ci, blocking CI audit gate", "validator": "npm ci && npm run audit && npm run build" },
    { "id": "P2-UX-01..04", "description": "DB-level price sort before pagination, real ProductImage rendering when present, minimal RBAC /admin orders view, canonical 14-USP mapping doc", "validator": "npm run typecheck && npm run lint && npm run build" }
  ],
  "requires_user_approval": [
    "Explicit user approval obtained on stabilization_plan.md (Checkpoint 0) on 2026-12-30."
  ]
}
