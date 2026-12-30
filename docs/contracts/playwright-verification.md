# OddForm — Playwright E2E & Accessibility Verification Contract

- **Branch**: `fix/stabilize-payments-inventory-auth`
- **Scope**: Complete Playwright end-to-end and axe-core accessibility verification infrastructure without upgrading Prisma, modifying Gravitas, enabling live Razorpay credentials, deploying, or merging.
- **Database Safety**: Tests run against the existing local PostgreSQL instance using non-destructive read/UI checks and isolated test accounts; no `migrate reset` or table drops are permitted.
- **Constraints**:
  - Do not modify `.agents/skills/gravitas/**`.
  - Do not upgrade Prisma (`6.19.3` remains pinned).
  - Do not configure live Razorpay credentials.
  - Do not claim mock payment tests process real payments.
  - Do not weaken security controls to make tests pass.
  - Record exact test counts and failures in `docs/EVIDENCE.md`.

## Acceptance Criteria

1. `playwright.config.ts` configures Chromium (desktop + mobile) and a `webServer` block with `reuseExistingServer: true`.
2. `tests/e2e/storefront.spec.ts` covers homepage, catalogue navigation, filtering/sorting, product detail & variant selection, cart/checkout validation, mock payment honesty notice, auth flows, password reset UI, account & admin RBAC access restrictions, and mobile navigation/layout.
3. `tests/a11y/a11y.spec.ts` runs `@axe-core/playwright` with WCAG 2.2 AA tags across key routes on desktop and mobile, checking critical/serious violations, heading hierarchy, and image alt text.
4. `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:security`, `npm run test:e2e`, `npm run test:a11y`, and `npm run build` are executed and exact results recorded in `docs/EVIDENCE.md`.
