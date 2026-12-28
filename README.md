# YOUR BRAND — Gen-Z Print-on-Garment D2C Store

A single-brand, India-first (global-ready) direct-to-consumer clothing storefront built with Next.js App Router, strict TypeScript, Tailwind CSS, Prisma + PostgreSQL, and security-by-design controls.

> **Status**: Phase 1 Foundation & Security Baseline (local development only; not approved for real transactions).

---

## Prerequisites

- **Node.js** `v22+` or `v24+` (tested on `v24.19.0`)
- **npm** `v10+` (tested on `11.17.0`)
- **Docker Desktop** (for local PostgreSQL 16 and Redis 7)

---

## Quick Start (Windows PowerShell & macOS/Linux)

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure local environment**:
   Copy `.env.example` to `.env` and fill in local values (never commit `.env`):
   - Windows PowerShell: `Copy-Item .env.example .env`
   - macOS/Linux: `cp .env.example .env`

3. **Start PostgreSQL & Redis**:
   ```bash
   docker compose up -d
   ```

4. **Generate Prisma client & apply migrations**:
   ```bash
   npm run db:generate
   npm run db:migrate
   ```

5. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

---

## Verification Commands

| Check | Command |
|---|---|
| TypeScript check | `npm run typecheck` |
| ESLint | `npm run lint` |
| Unit & integration tests | `npm test` |
| Production build | `npm run build` |
| Validate DB & migrations | `npm run db:validate` |
| Production dependency audit | `npm run audit` |

---

## Project Structure

- `app/` — Next.js App Router pages and API routes
- `config/` — `brand.ts` (rebrandable placeholders & tokens), `features.ts` (16 USP flags)
- `lib/security/` — Env validation, AES-256-GCM PII crypto, CSP nonces, structured logger, audit log
- `lib/adapters/` — Payment, shipping, email, storage, rate-limit, and CAPTCHA boundaries
- `prisma/` — Normalized PostgreSQL schema and migrations
- `docs/` — Architecture, Gravitas contracts, decision log, evidence ledger, owner checklist
