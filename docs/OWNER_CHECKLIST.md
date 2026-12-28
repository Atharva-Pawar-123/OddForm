# Owner Input Checklist

> [!IMPORTANT]
> Nothing in this checklist is invented or assumed. Every item below requires your real business, legal, vendor, or creative input before moving from local/staging to live production.

## 1. Brand & Creative Identity
- [ ] Final brand name (currently placeholder `YOUR BRAND` in `config/brand.ts`)
- [ ] Logo / wordmark SVG & favicon assets
- [ ] Domain name & production URL (`APP_URL`)
- [ ] Brand story, tone, and "About" copy
- [ ] Product names, descriptions, photos, and SKUs
- [ ] Original print artwork files & real garment mockups

## 2. Garment, Print & Inventory Details
- [ ] Garment supplier & print partner details
- [ ] Actual fabric composition per product (e.g., 100% combed cotton)
- [ ] Verified GSM weights per product
- [ ] Size run & exact garment measurements per size (for Size Charts)
- [ ] Actual print method (DTG, DTF, screen, sublimation, embroidery), placement, finish, and ink type
- [ ] Verified care instructions & shrinkage notes
- [ ] Cost price, selling price, MRP, discount & bundle pricing policy
- [ ] Real inventory counts per SKU
- [ ] Pickup/warehouse address & serviceable pincodes

## 3. Payments, Tax & Legal (Requires CA / Legal Review)
- [ ] Razorpay business KYC & account approval (never use live keys locally)
- [ ] Live `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (added via env vars only)
- [ ] Courier partner selection & API credentials (Shiprocket / NimbusPost / Delhivery)
- [ ] Delivery charges, free-shipping threshold & realistic dispatch/transit times
- [ ] Return, exchange, cancellation, and refund policy wording & windows
- [ ] COD eligibility rules, max order value, and confirmation policy
- [ ] Legal business name, registered address, GSTIN
- [ ] CA-verified GST tax rates and HSN codes per category
- [ ] Invoice format & Legal Metrology labelling review
- [ ] Support email, phone/WhatsApp, and DPDP Grievance Officer contact details
- [ ] Privacy Notice, Terms of Service, Cookie/Analytics choices, and data retention policy (all current pages are `TEMPLATE - NEEDS LEGAL REVIEW`)
- [ ] Gift packaging availability & real costs
