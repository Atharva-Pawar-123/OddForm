{
  "phase": 1,
  "title": "Foundation, Design Tokens & Security Baseline",
  "mode": "implement",
  "objective": "Scaffold the Next.js App Router (strict TypeScript) modular monolith with Tailwind CSS design tokens, brand/feature-flag configs, light/dark mode, Docker PostgreSQL + Redis, Prisma schema & initial migration, env validation, security headers/CSP nonces, rate-limit adapter, AES-256-GCM crypto helper, structured logger, audit helper, provider adapter skeletons, GitHub Actions CI workflow, and beginner-friendly README.",
  "non_goals": [
    "Do not build admin CRUD, customer auth pages, storefront catalogue, cart, checkout, or USPs in Phase 1.",
    "Do not connect live Razorpay, courier, email, or R2/S3 credentials.",
    "Do not add unused speculative tables for parked features."
  ],
  "risk": "high",
  "budget": "balanced",
  "blast_radius": "repository-scaffold",
  "allowed_write_scope": [
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "next.config.ts",
    "postcss.config.mjs",
    "eslint.config.mjs",
    "vitest.config.ts",
    "docker-compose.yml",
    ".env.example",
    ".gitignore",
    "README.md",
    "src/**",
    "app/**",
    "components/**",
    "config/**",
    "lib/**",
    "prisma/**",
    "tests/**",
    ".github/workflows/**",
    "docs/EVIDENCE.md",
    "docs/decisions/**"
  ],
  "prohibited_paths_and_actions": [
    ".agents/skills/**",
    "Final_Ultimate_Antigravity_Prompt.txt",
    "Never commit .env or real secrets",
    "Never disable TypeScript strict mode or ESLint security rules"
  ],
  "acceptance_criteria": [
    {
      "id": "P1-AC1",
      "description": "Next.js App Router + strict TypeScript + Tailwind v4 tokens + brand/feature configs compile with zero type errors",
      "validator": "npm run typecheck"
    },
    {
      "id": "P1-AC2",
      "description": "ESLint passes with zero errors and no disabled security rules",
      "validator": "npm run lint"
    },
    {
      "id": "P1-AC3",
      "description": "Unit tests for AES-256-GCM crypto (roundtrip, tamper detection, key rotation), rate-limiter, and Zod env validation pass",
      "validator": "npm test"
    },
    {
      "id": "P1-AC4",
      "description": "Production build succeeds cleanly",
      "validator": "npm run build"
    },
    {
      "id": "P1-AC5",
      "description": "Prisma schema validates and migrations apply cleanly on a fresh local PostgreSQL database",
      "validator": "npm run db:validate"
    }
  ],
  "external_dependencies": [
    "Local Docker PostgreSQL & Redis (docker-compose.yml)",
    "No live third-party APIs required in Phase 1"
  ],
  "requires_user_approval": [
    "Proceeding from Phase 1 to Phase 2 after Phase 1 checkpoint summary"
  ]
}
