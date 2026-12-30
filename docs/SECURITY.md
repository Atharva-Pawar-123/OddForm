# Security Architecture & Threat Model

> Target: **OWASP ASVS Level 2** and **OWASP Top 10**.
> This document describes implemented controls and residual risks honestly. A passing test suite is **not** a penetration test or production security certification.

---

## 1. Threat Model & Implemented Controls

| Area | Control Implemented | Code Path |
|---|---|---|
| **PII Field Classification** | `fullName`, `phone`, `line1`, `line2` encrypted with **AES-256-GCM** (`keyVersion` for rotation). `city`, `state`, and `postalCode` are intentionally stored as plaintext operational fields for pincode/shipping queries & indexing. | `lib/security/crypto.ts`, `lib/customers/address.ts`, `prisma/schema.prisma` |
| **Payment Lifecycle** | Server-side Razorpay REST Orders/Refunds adapter (`rzp_live_` blocked in stabilization) + honest `SafeMockPaymentAdapter`. Timing-safe HMAC-SHA256 verification on Checkout callback (never marks `CAPTURED_PAID` alone). Raw-body HMAC-SHA256 webhook executes deduplication + state transitions + stock commit/release in **one PostgreSQL transaction**. | `lib/modules/payments/adapter.ts`, `lib/modules/payments/razorpay.ts`, `app/api/checkout/*`, `app/api/webhooks/razorpay/route.ts` |
| **Inventory Concurrency** | Atomic conditional PostgreSQL `UPDATE "Variant" SET reserved = reserved + qty WHERE id = ... AND (stock - reserved) >= qty` sorted by `variantId`. Client-supplied `idempotencyKey` + `requestFingerprint`. Authenticated `CRON_SECRET` expiry worker uses atomic `WHERE status = 'PAYMENT_PENDING'`. | `lib/modules/inventory/atomic.ts`, `app/api/cron/expire-reservations/route.ts` |
| **Customer Auth Lifecycle** | Hashed single-use `VerificationToken` (`EMAIL_VERIFY` 24h, `PASSWORD_RESET` 15m). Customer login enforces `emailVerified = true` (admin/OWNER kept separate). Password reset revokes all existing sessions. `ConsoleEmailAdapter` fails closed in `production`. | `app/api/auth/*`, `lib/adapters/interfaces.ts` |
| **CSRF, IP & Rate Limiting** | Origin/Referer CSRF check on cookie-authenticated mutations. `getTrustedClientIp` ignores client `X-Forwarded-For` unless `TRUST_PROXY_HEADERS=true`. `getRateLimiter` fails closed in `production` if `REDIS_URL` is absent. | `lib/security/http.ts`, `lib/adapters/rate-limit.ts` |
| **Admin RBAC & 2FA** | Server-side least-privilege RBAC (`OWNER`, `MANAGER`, `CATALOGUE`, `SUPPORT`), mandatory RFC 6238 TOTP 2FA, 30m idle / 8h absolute sessions, immutable `AuditLog`. | `lib/admin/*`, `app/admin/page.tsx` |
| **File Uploads & CSP** | Magic-byte check (PNG/JPEG/WebP only), `sharp` re-encode stripping EXIF, random UUID keys outside `/public`. Nonce CSP without `unsafe-inline`/`unsafe-eval` scripts; `frame-ancestors 'none'`. | `lib/adapters/storage.ts`, `lib/security/csp.ts` |

---

## 2. Dependency Advisory Status (Release Blocker)

- **Installed versions**: `prisma@6.19.3` and `@prisma/client@6.19.3`.
- **Current `npm audit --omit=dev`**: **4 transitive `high` advisories** via `@prisma/config`:
  - `deepmerge-ts <8.0.0` (`GHSA-ggr8-5vv4-36mx`)
  - `effect <=3.22.0` (`GHSA-7589-6fvf-x4pw`)
- **Available upstream versions**: `prisma@7.10.1` (`prev` dist-tag) and `prisma@8.0.1` (`latest` dist-tag) — both require a deliberate major-version migration (`prisma.config.ts` / driver adapters).
- **CI Gate**: `continue-on-error` has been **removed** from `.github/workflows/ci.yml` so `Production Dependency Audit` is now a **real blocking gate**.
- **Status**: **Unresolved — Release Blocker** until Prisma major upgrade is performed and re-validated.

---

## 3. Residual Risks & Required Reviews
1. Prisma `6.19.3` transitive advisories (above).
2. `test:e2e` and `test:a11y` scripts are declared in `package.json` without an installed Playwright suite yet (follow-up task).
3. Live Razorpay test/prod keys, transactional email (e.g., Resend), persistent R2/S3 storage, courier API, CA GST/HSN review, legal policy review, and independent penetration test are all required before commercial launch.
