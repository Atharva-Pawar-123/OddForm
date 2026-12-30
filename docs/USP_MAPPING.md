# Canonical 14-USP Mapping Document

> Reconciles the **14 approved OddForm USPs** against the existing 16-flag `config/features.ts` structure without silently renumbering or breaking existing flags.
> Allowed Statuses: `PLANNED` | `IN_PROGRESS` | `IMPLEMENTED` | `TESTED` | `RELEASED`

| # | Approved USP | Existing Code / Flag | Status | Notes / Dependencies |
|---|---|---|---|---|
| **01** | Limited Edition Collections | `usp1DesignDrops` (`lib/modules/usps/drops-preorder-fabric.ts`) | `TESTED` | Server-time drop gating & real low-stock badge unit-tested; full drop landing UI deferred |
| **02** | Design Your Own | `usp3CustomPrintStudio` (`lib/modules/usps/custom-print.ts`) | `IN_PROGRESS` | DPI warning, text sanitization & IP/APPROVED moderation helpers exist; full editor UI deferred |
| **03** | Community-Driven Designs | Parked (`docs/ROADMAP.md`) | `PLANNED` | Needs anti-sybil voting rules; no dead UI or unused tables |
| **04** | Fabric and Print Transparency | `usp5FabricTransparency` (`app/product/[slug]/page.tsx`) | `TESTED` | Omits unverified fields; needs owner-supplied fabric/GSM/print data |
| **05** | Smart Size Recommendation | `usp6SmartFitHelper` (`lib/modules/usps/fit-bundles-pincode-reviews.ts`) | `TESTED` | Rules-based helper unit-tested; needs real size charts & PDP quiz UI |
| **06** | Build Your Own Bundle | `usp7CompleteTheLookBundles` (`app/api/admin/bundles/route.ts`) | `IN_PROGRESS` | Admin API + discount helper exist; interactive storefront builder deferred |
| **07** | Customer Style Gallery | `usp11VerifiedReviews` (schema `ReviewMedia`) | `PLANNED` | Delivered-order review gate tested; public photo gallery deferred |
| **08** | QR-Based Product Identity | Parked (`docs/ROADMAP.md`) | `PLANNED` | Depends on physical garment hangtag printing workflow |
| **09** | Early Access Club | Parked (`docs/ROADMAP.md`) | `PLANNED` | Layers onto Drops (`#01`) once membership rules are defined |
| **10** | Artist Collaborations | Parked (`docs/ROADMAP.md`) | `PLANNED` | Needs legal contracts, payout workflow & tax withholding review |
| **11** | Loyalty Rewards | `usp12LoyaltyReferrals` (`lib/modules/usps/alerts-loyalty-tracking-analytics.ts`) | `TESTED` | Append-only ledger & anti-abuse helpers unit-tested; checkout UI deferred |
| **12** | Pre-order System | `usp14PreOrderMode` (`lib/modules/usps/drops-preorder-fabric.ts`) | `TESTED` | Mixed-cart split-shipment logic tested; batch ops UI deferred |
| **13** | Personalised Gift Experience | `CartItem.giftWrap` / `app/cart/CartClient.tsx` | `IMPLEMENTED` | Per-item gift wrap (+₹49 placeholder) wired end-to-end in cart & checkout |
| **14** | Made-to-Order | Parked (`docs/ROADMAP.md`) | `PLANNED` | Separate from pre-order batching; needs supplier SLA definition |
