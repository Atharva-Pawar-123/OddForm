# System Architecture — Gen-Z Print-on-Garment D2C Store

> [!NOTE]
> This document is the Phase 0 architectural baseline. All third-party integrations, tax rates, HSN codes, and legal policies remain `UNVERIFIED` until owner credentials and CA/legal reviews are supplied.

---

## 1. Verified Tech Stack (as of 2026-12-16)

| Layer | Technology | Observed Version | Notes |
|---|---|---|---|
| Framework | Next.js (App Router, RSC) | `16.5.2` | Strict TypeScript, Server Components by default |
| UI Runtime | React | `19.3.1` | Matched to Next.js 16 |
| Styling | Tailwind CSS + Radix/shadcn | `4.3.5` | Design tokens in theme + `config/brand.ts` |
| Database & ORM | PostgreSQL + Prisma | `8.0.0-rc.43` (check stable `7.x` at install) | Migrations in `/prisma`; money in integer paise |
| Validation | Zod | `4.6.7` | Every server boundary + client forms |
| Auth | Better Auth | `1.7.30` | `argon2id`, Prisma adapter, TOTP 2FA, optional Google |
| Payments | Razorpay (Test Mode) | `2.9.8` | Behind payment adapter; HMAC-SHA256 + raw-body webhook |
| Image Processing | Sharp | `0.35.6` | Server-side re-encode + EXIF strip |
| Testing | Vitest + Playwright + axe + k6 | `5.1.2` / `1.66.0` | Unit, integration, E2E, security, a11y, load |

---

## 2. Modular Monolith Map

```
/app
  /(storefront)   # Home, shop, category, product, drops, stories, cart, checkout, track
  /(account)      # /auth, /account (profile, encrypted addresses, orders, wishlist, loyalty, fit)
  /admin          # Protected RBAC + mandatory TOTP admin dashboard
  /api            # Route handlers (auth, webhooks, uploads, cron, pincode, search)
/config
  brand.ts        # YOUR BRAND placeholders, palette tokens, contact placeholders
  features.ts     # 16 USP flags + GUEST_CHECKOUT_ENABLED, GLOBAL_SHIPPING_ENABLED, MULTI_CURRENCY_ENABLED
/lib
  /modules        # catalogue, pricing, inventory, cart, checkout, payments, orders, shipping,
                  # customers, loyalty, recommendations, search, admin, notifications
  /adapters       # payment (razorpay/mock), shipping (manual/mock), email (console/mock),
                  # storage (local/r2), rate-limit (redis/in-memory), captcha (turnstile/mock)
  /security       # crypto (AES-256-GCM), csp (nonces), audit, validation, sanitize
/prisma           # schema.prisma, migrations/, seed.ts (DEMO data only)
/tests            # unit/, integration/, e2e/, security/
```

---

## 3. Data Model & ER Overview

All monetary amounts use `INTEGER` minor units (`paise`) + `currency` (`INR` default). All timestamps are UTC.

- **Identity & Access**: `User`, `Session`, `AdminTotp`, `RolePermission`, `CustomerProfile`, `Address` (AES-256-GCM encrypted), `FitProfile` (AES-256-GCM encrypted), `ConsentRecord`.
- **Catalogue**: `Category`, `Tag`, `Product`, `Variant` (`sku` UNIQUE, `size`, `colour`, `pricePaise`, `mrpPaise`, `stock`, `reserved`), `ProductImage`, `Design`, `Collection`, `Drop`, `FabricSpec`, `SizeChart`, `Bundle`, `BundleItem`, `Promotion`.
- **Shopping & Orders**: `Cart`, `CartItem`, `SavedForLater`, `Wishlist`, `WishlistItem`, `StockAlert`, `PriceAlert`, `Order`, `OrderItem` (immutable snapshot), `OrderAddress` (immutable snapshot), `OrderStatusHistory`, `GiftOption`.
- **Payments & Fulfilment**: `Payment`, `WebhookEvent` (`providerEventId` UNIQUE), `Refund`, `ReturnRequest`, `Shipment`, `ShipmentEvent`, `PincodeServiceability`, `PreorderBatch`.
- **Engagement & Governance**: `Coupon`, `CouponRedemption`, `LoyaltyLedger` (append-only), `Referral`, `Review`, `ReviewMedia`, `ReviewVote`, `CustomDesign` (moderation queue), `NotificationOutbox`, `StockMovement`, `AuditLog` (immutable), `Setting`.

---

## 4. Role & Permission Matrix (RBAC)

| Capability | CUSTOMER | SUPPORT | CATALOGUE | MANAGER | OWNER |
|---|:---:|:---:|:---:|:---:|:---:|
| Browse, Cart, Checkout, Own Orders/Profile | Yes | — | — | — | — |
| `/admin` Access (Requires Mandatory TOTP 2FA) | Deny | Yes | Yes | Yes | Yes |
| Manage Products, Variants, Drops, Bundles, Stories | Deny | Read | Yes | Yes | Yes |
| Adjust Stock (`StockMovement`) | Deny | Deny | Yes | Yes | Yes |
| View Orders, Update Fulfilment / Manual Tracking | Deny | Yes | Read | Yes | Yes |
| Moderate Reviews & Custom Designs | Deny | Yes | Yes | Yes | Yes |
| Issue Refunds (Requires Re-Auth) | Deny | Deny | Deny | Yes | Yes |
| Manage Coupons, Shipping Rules, Analytics | Deny | Deny | Deny | Yes | Yes |
| Manage Staff Roles, Business/Tax Settings (Re-Auth) | Deny | Deny | Deny | Deny | Yes |
| Delete `AuditLog` | Deny | Deny | Deny | Deny | Deny |

---

## 5. Order & Payment State Machines

### Order State Machine
```mermaid
stateDiagram-v2
    [*] --> created
    created --> payment_pending
    created --> confirmed : COD_VERIFIED
    payment_pending --> confirmed : PAYMENT_VERIFIED
    payment_pending --> payment_failed : GATEWAY_FAIL_OR_EXPIRE
    payment_failed --> payment_pending : RETRY_PAYMENT
    confirmed --> processing_printing
    processing_printing --> packed
    packed --> shipped
    shipped --> out_for_delivery
    out_for_delivery --> delivered
    out_for_delivery --> rto : DELIVERY_FAILED
    confirmed --> cancelled : CANCEL_ALLOWED
    delivered --> return_requested
    return_requested --> return_approved
    return_approved --> returned
    returned --> refund_pending
    refund_pending --> partially_refunded
    refund_pending --> refunded
```

### Payment State Machine
```mermaid
stateDiagram-v2
    [*] --> created
    created --> pending
    pending --> authorized
    authorized --> captured_paid
    pending --> captured_paid
    pending --> failed
    created --> cancelled
    captured_paid --> refund_pending
    refund_pending --> partially_refunded
    refund_pending --> refunded
```

---

## 6. Threat Model Baseline (OWASP ASVS Level 2 / Top 10)

| Threat | Primary Control |
|---|---|
| Account takeover / credential stuffing | Better Auth `argon2id`, Redis rate limiting, progressive lockout, optional CAPTCHA, TOTP 2FA |
| Broken access control / IDOR / Privilege escalation | Server-side authz on every route/action, user-scoped queries, admin TOTP + role checks |
| Payment tampering / forged webhooks | Server-recomputed totals, timing-safe HMAC-SHA256, raw-body webhook check, `WebhookEvent` idempotency |
| Inventory overselling race | Atomic conditional DB update (`stock - reserved >= qty`) inside transaction + expiry job |
| SQLi / XSS / CSRF / SSRF / Open Redirect | Prisma parameterized queries, Zod strict schemas, allow-list sanitizer, CSP nonces, origin/CSRF checks, URL allow-list |
| Malicious file uploads | Magic-byte validation (PNG/JPG/WebP only), `sharp` re-encode + EXIF strip, private storage, no SVG/polyglots |
| PII & secret leakage | AES-256-GCM field encryption (`Address`, phone, `FitProfile`), masked admin views, log scrubbing, startup env check |

---

## 7. Environment Variable Inventory (Placeholders Only in `.env.example`)

`APP_URL`, `DATABASE_URL`, `MIGRATION_DATABASE_URL`, `AUTH_SECRET`, `ENCRYPTION_KEY`, `ENCRYPTION_KEY_VERSION`, `REDIS_URL`, `PAYMENT_PROVIDER`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `SHIPPING_PROVIDER`, `EMAIL_PROVIDER`, `EMAIL_API_KEY`, `STORAGE_PROVIDER`, `STORAGE_BUCKET`, `STORAGE_ENDPOINT`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `CRON_SECRET`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `ADMIN_OWNER_EMAIL`, `ADMIN_OWNER_INITIAL_PASSWORD`, plus feature flags (`GUEST_CHECKOUT_ENABLED`, `GLOBAL_SHIPPING_ENABLED`, `MULTI_CURRENCY_ENABLED`).

---

## 8. Tax, Legal & Vendor-Dependent Assumptions (`UNVERIFIED`)

1. **GST & HSN**: Rates and HSN codes are configurable per category and currently unverified placeholders; requires qualified CA review.
2. **Legal Policies**: Privacy Notice (DPDP Act), Terms, Return/Refund Policy, Cookie Notice, and Grievance Contact are `TEMPLATE - NEEDS LEGAL REVIEW`.
3. **Razorpay & Courier**: Live payments, COD remittance, international card payments, and courier AWB/webhooks are `UNVERIFIED` until owner KYC and API credentials are provided.
4. **Product & Brand Data**: Brand name, fabric GSM, print methods, and sizing charts are `DEMO` placeholders.
