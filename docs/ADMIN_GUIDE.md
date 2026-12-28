# Admin Guide — Managing Your Store

## 1. First OWNER Login
1. Set `ADMIN_OWNER_EMAIL` and `ADMIN_OWNER_INITIAL_PASSWORD` (12+ chars) in your local `.env`.
2. Run `npx tsx prisma/seed.ts` (once Docker PostgreSQL is running and migrated).
3. No default password is stored anywhere in the repository. On first login, the owner account is flagged `mustResetPass: true` and must enroll **mandatory TOTP 2FA**.

## 2. Managing Catalogue (API & `/admin`)
- **Categories**: `POST /api/admin/categories` (includes optional `taxRateBps` and `hsnCode` placeholders — confirm with a CA before enabling).
- **Products & Variants**: `POST /api/admin/products` (money strictly in integer **paise**, e.g., ₹999 = `99900`; sizes XS–5XL; unique SKUs).
- **Drops (USP 1)**: `POST /api/admin/drops` (UTC `startsAt`/`endsAt`; server enforces launch timing and real low-stock warnings).
- **Bundles (USP 7)**: `POST /api/admin/bundles` (`FIXED_PAISE` or `PERCENT_BPS` server-calculated discounts).
- **Coupons**: `POST /api/admin/coupons` (percentage or fixed with caps, min order, per-user limits).
- **Stock Adjustments**: `POST /api/admin/inventory/adjust` (never overwrites silently — always writes a `StockMovement` + `AuditLog`).
- **Safe Image Uploads**: `POST /api/admin/uploads` (PNG/JPEG/WebP only; magic-byte validated, re-encoded via `sharp` stripping EXIF, stored privately under random UUID names).
