# Global Expansion Notes

Launch scope is **India-only (`INR`)**. Feature flags keep global options disabled:
- `GLOBAL_SHIPPING_ENABLED=false`
- `MULTI_CURRENCY_ENABLED=false`

## Ready Abstractions
- `Order`, `OrderItem`, and `Variant` store explicit ISO `currency` codes alongside integer minor units.
- `Address` supports non-Indian `countryCode`, `state`, and `postalCode` formats.
- `lib/pricing/currency.ts` formats amounts via `Intl.NumberFormat` without hard-coded symbols.

## Required Before Enabling International Sales
- Enable international card payments on your Razorpay account (subject to Razorpay approval, settlement, and FX rules — verify current official docs).
- Configure country-specific tax adapters, customs/HS codes, duties, and international courier quotes.
- Add translated locale bundles (e.g., `next-intl`) if expanding beyond English.
