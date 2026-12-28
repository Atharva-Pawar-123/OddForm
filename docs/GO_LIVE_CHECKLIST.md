# Go-Live Checklist (`UNVERIFIED`)

> Every item below is **`UNVERIFIED`** until you personally complete and approve it.

- [ ] **Razorpay KYC & Business Verification** (`UNVERIFIED`)
- [ ] **Live Razorpay Keys** added strictly in host env vars (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) (`UNVERIFIED`)
- [ ] **Webhook URL Registered** (`/api/webhooks/razorpay`) for `order.paid`, `payment.captured`, `payment.failed`, `refund.processed` (`UNVERIFIED`)
- [ ] **Small Real Transaction + Refund Test** executed on live account (`UNVERIFIED`)
- [ ] **Courier Partner Selected & API Configured** (currently mock/manual mode) (`UNVERIFIED`)
- [ ] **CA Review** of GST rates, HSN codes, invoice format, and tax-inclusive pricing (`UNVERIFIED`)
- [ ] **Legal Review** of Privacy Notice (DPDP Act), Terms, Returns/Refund Policy, Cookie Notice, and Grievance Contact (`UNVERIFIED`)
- [ ] **Prisma Security Upgrade** resolving the 4 transitive `high` advisories (`UNVERIFIED`)
- [ ] **Backup & Restore Test** executed on a non-production database (`UNVERIFIED`)
- [ ] **Independent Penetration Test / Security Review** (`UNVERIFIED`)
