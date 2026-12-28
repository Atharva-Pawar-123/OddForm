# Decision Log — Phase 0: Stack, Auth & Tooling

Date: 2026-12-16
Status: Accepted (Phase 0)

## ADR-001: Package Manager — `npm`
- **Context**: Environment audit showed Node `v24.19.0` and `npm 11.17.0` installed; `pnpm` is not installed.
- **Decision**: Use `npm` with `package-lock.json` and cross-platform `npm` scripts so every command runs identically on Windows PowerShell and macOS/Linux without requiring global tool installation.

## ADR-002: Authentication Library — `Better Auth`
- **Context**: Prompt Section 5 requires a reputable, actively maintained auth library for Next.js (Auth.js or Better Auth) with email+password (`argon2id`), optional Google OAuth, and TOTP 2FA (mandatory for admins, optional for customers).
- **Decision**: Choose **Better Auth** over Auth.js v5.
- **Rationale**: Auth.js is in maintenance mode under the Better Auth team, whereas Better Auth is actively developed, provides native TypeScript support for Next.js App Router/RSC, first-class Prisma adapter support, built-in TOTP two-factor plugin, rate limiting, and email/password flows without hand-rolling session crypto or password hashing.

## ADR-003: Gravitas Execution Mode — Global Core Skill
- **Context**: `doctor.py` confirmed `gravitas_core_detected: true` at `C:\Users\Atharva\.gemini\config\skills\gravitas` and `native_hooks_available: false`. Workspace-local `.agents/skills/gravitas/` does not exist.
- **Decision**: Follow the Gravitas Core workflow manually (`docs/contracts/phase-<N>.md`, `docs/decisions/`, `docs/EVIDENCE.md`) and report honestly that Native hooks and automatic completion gates are not active. Do not modify global Antigravity configuration.

## ADR-004: Architecture — Modular Monolith
- **Context**: Prompt Section 5 specifies a modular monolith with clear separation of presentation, domain logic, persistence, and provider adapters.
- **Decision**: Organize `/lib` into bounded domain modules (`catalogue`, `pricing`, `inventory`, `cart`, `checkout`, `payments`, `orders`, `shipping`, `customers`, `loyalty`, `recommendations`, `search`, `admin`, `notifications`) plus `/lib/adapters` (`payment`, `shipping`, `email`, `storage`, `rate-limit`, `captcha`) and `/lib/security` (`crypto`, `csp`, `audit`, `validation`).
