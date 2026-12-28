{
  "phase": 2,
  "title": "Catalogue, Admin Panel & Demo Seed Data",
  "mode": "implement",
  "objective": "Implement the protected /admin area with RBAC (OWNER, MANAGER, CATALOGUE, SUPPORT), mandatory TOTP 2FA with 30m idle / 8h absolute sessions, CRUD for products/variants/categories/collections/drops/bundles/coupons, safe image upload pipeline (magic-byte check, sharp re-encode, EXIF strip, private local storage), StockMovement inventory audit trail, AuditLog entries, and a safe seed script creating ~40 clearly marked DEMO products plus the first OWNER from environment variables.",
  "non_goals": [
    "Do not build customer registration/login/account pages (Phase 3).",
    "Do not build full storefront browse/filter/PDP pages (Phase 4).",
    "Do not build cart, checkout, Razorpay payments, or orders (Phase 5).",
    "Do not add real business data, default admin passwords, or fake reviews/sales."
  ],
  "risk": "high",
  "budget": "balanced",
  "blast_radius": "admin-auth-catalogue-schema",
  "allowed_write_scope": [
    "package.json",
    "package-lock.json",
    "lib/**",
    "app/**",
    "components/**",
    "prisma/**",
    "tests/**",
    "docs/contracts/phase-2.md",
    "docs/EVIDENCE.md",
    "docs/decisions/**"
  ],
  "prohibited_paths_and_actions": [
    ".agents/skills/**",
    "Final_Ultimate_Antigravity_Prompt.txt",
    "Never hardcode admin passwords or default secrets",
    "Never bypass RBAC or TOTP checks for admin routes"
  ],
  "acceptance_criteria": [
    {
      "id": "P2-AC1",
      "description": "RBAC guard matrix enforces least-privilege access across OWNER, MANAGER, CATALOGUE, SUPPORT, and denies CUSTOMER/anonymous",
      "validator": "npm test"
    },
    {
      "id": "P2-AC2",
      "description": "Admin TOTP 2FA enrollment, verification, and session timeout rules (30m idle / 8h absolute) are implemented and unit-tested",
      "validator": "npm test"
    },
    {
      "id": "P2-AC3",
      "description": "Image upload pipeline validates magic bytes (PNG/JPG/WebP only), rejects SVG/polyglots/oversized files, re-encodes via sharp stripping EXIF, and writes random filenames to private storage",
      "validator": "npm test"
    },
    {
      "id": "P2-AC4",
      "description": "Inventory adjustments always create StockMovement records inside a DB transaction and never allow negative stock",
      "validator": "npm test"
    },
    {
      "id": "P2-AC5",
      "description": "Demo seed script defines ~40 clearly marked DEMO products (XS-5XL where applicable), drops, bundles, and env-based first OWNER with no hardcoded passwords",
      "validator": "npm run typecheck"
    },
    {
      "id": "P2-AC6",
      "description": "Typecheck, lint, unit tests, and production build all pass cleanly",
      "validator": "npm run typecheck && npm run lint && npm test && npm run build"
    }
  ],
  "external_dependencies": [
    "Local Docker PostgreSQL (optional for unit tests; required for db:validate and seed execution)"
  ],
  "requires_user_approval": [
    "Proceeding from Phase 2 to Phase 3 after Phase 2 checkpoint summary"
  ]
}
