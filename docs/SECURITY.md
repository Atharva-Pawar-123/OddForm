# Security Architecture & Threat Model

> Target: **OWASP ASVS Level 2** and **OWASP Top 10**.
> This document describes implemented controls and residual risks honestly. A passing test suite is **not** a penetration test or production security certification.

---

## 1. Threat Model Summary

| Asset | Threat Actor | Attack Path | Implemented Mitigation |
|---|---|---|---|
| Customer PII (`Address`, phone, `FitProfile`) | External attacker / DB leak | SQLi or dump exposure | `AES-256-GCM` field encryption with `keyVersion` (`lib/security/crypto.ts`), Prisma parameterized queries, log scrubbing (`lib/security/logger.ts`) |
| Admin console (`/admin`) | External attacker / customer | Privilege escalation, stolen creds | Server-side RBAC matrix (`lib/admin/rbac.ts`), mandatory RFC 6238 TOTP 2FA (`lib/admin/totp.ts`), 30m idle / 8h absolute sessions |
| Payment integrity | Tampering client | Price edit, forged signature, cross-order replay, duplicate webhook | Strict Zod quote (`app/api/checkout/quote`), timing-safe HMAC-SHA256 checkout & raw-body webhook checks (`lib/modules/payments/razorpay.ts`), `WebhookEvent` unique ID |
| Inventory | Concurrent buyers / bots | Overselling last unit | Atomic reservation guard (`lib/modules/orders/reservation.ts`) & transactional `StockMovement` (`lib/modules/inventory/service.ts`) |
| File uploads | Malicious uploader | SVG XSS, polyglots, EXIF GPS leak, path traversal | Magic-byte check (PNG/JPEG/WebP only), `sharp` re-encode stripping EXIF, random UUID filenames outside `/public` (`lib/adapters/storage.ts`) |
| Secrets | Supply chain / repo leak | Hardcoded keys or env fallback | Fail-fast `validateEnv` blocking placeholders in prod (`lib/security/env.ts`), automated secret scan test (`tests/security/hardening.test.ts`) |

---

## 2. OWASP Top 10 Mapping

- **A01 Broken Access Control**: `requireAdmin`, `requireCustomer`, user-scoped DB queries on addresses/export/delete, HMAC guest lookup tokens.
- **A02 Cryptographic Failures**: `argon2id` (`@node-rs/argon2`), `AES-256-GCM` PII encryption, `SHA-256` hashed session/reset tokens, `timingSafeEqualHex`.
- **A03 Injection**: Prisma ORM parameterized queries, strict Zod schemas (`.strict()`), CSV formula-injection neutralization (`escapeCsvCell`).
- **A04 Insecure Design**: Server-authoritative cart/order totals, Order & Payment state machines, Custom Print Studio moderation gate (`APPROVED` + IP confirm).
- **A05 Security Misconfiguration**: Nonce-based CSP (`lib/security/csp.ts`), `nosniff`, `DENY` framing, `Referrer-Policy`, `Permissions-Policy`, `poweredByHeader: false`.
- **A06 Vulnerable Components**: Lockfile (`package-lock.json`), `npm run audit` in CI. *(See Residual Risk #1 below.)*
- **A07 Identification & Auth Failures**: Min-10 char + common-password deny-list, generic login/reset errors, progressive lockout, mandatory admin TOTP 2FA.
- **A08 Software & Data Integrity Failures**: Raw-body HMAC-SHA256 webhook verification, immutable `OrderItem`/`OrderAddress` snapshots, `AuditLog`.
- **A09 Security Logging & Monitoring Failures**: Structured JSON logger with PII/secret redaction + immutable `AuditLog`.
- **A10 SSRF**: No server-side fetches to arbitrary user-supplied URLs.

---

## 3. Residual Risks & Release Blockers

1. **Transitive `high` advisories in `prisma@6.19.3`**: `@prisma/config` pulls `deepmerge-ts` and `effect` advisories (fixed in `prisma@7.10.1`, a breaking major upgrade). Must be upgraded and re-validated before production launch.
2. **Docker DB, E2E, a11y, Lighthouse & k6 not executed**: Require a running PostgreSQL instance and live local server. Marked `BLOCKED` / `NOT RUN` in `docs/EVIDENCE.md`.
3. **External integrations unconfigured**: Razorpay live/test keys, real courier API, transactional email, R2/S3 storage, and Cloudflare Turnstile are not connected.
4. **Independent penetration test & legal/CA review required** before accepting real customer payments or personal data.
