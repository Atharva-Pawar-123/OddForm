{
  "phase": 5,
  "title": "Cart, Checkout, Razorpay Test Mode & Orders",
  "mode": "implement",
  "objective": "Implement server-authoritative cart pricing, COD eligibility rules, atomic stock reservation, Razorpay test-mode Checkout signature verification and raw-body idempotent Webhook handler, Order and Payment state machines, /cart, /checkout, printable HTML invoice placeholder, and automated Section 13.5 tamper-defense & concurrency tests.",
  "non_goals": [
    "Do not enable live payments, live COD, or real courier bookings.",
    "Do not invent GST rates or claim legal/tax compliance.",
    "Do not build the 16 USP widgets (Phase 6)."
  ],
  "risk": "critical",
  "budget": "deep",
  "blast_radius": "payments-orders-inventory",
  "allowed_write_scope": [
    "lib/modules/orders/**",
    "lib/modules/payments/**",
    "lib/modules/pricing/**",
    "app/api/checkout/**",
    "app/api/webhooks/razorpay/**",
    "app/cart/**",
    "app/checkout/**",
    "app/orders/**",
    "tests/unit/checkout.test.ts",
    "tests/security/payment-tamper.test.ts",
    "docs/contracts/phase-5.md",
    "docs/EVIDENCE.md"
  ],
  "prohibited_paths_and_actions": [
    ".agents/skills/**",
    "Final_Ultimate_Antigravity_Prompt.txt",
    "Never trust client-supplied prices, discounts, or payment success flags",
    "Never use live Razorpay keys or mark an order PAID from a redirect alone"
  ],
  "acceptance_criteria": [
    {
      "id": "P5-AC1",
      "description": "Server recomputes cart totals in integer paise; manipulated client prices have no effect",
      "validator": "npm run test:security"
    },
    {
      "id": "P5-AC2",
      "description": "Forged Checkout signatures, invalid webhook signatures, cross-order payment reuse, and replayed webhooks are rejected/ignored",
      "validator": "npm run test:security"
    },
    {
      "id": "P5-AC3",
      "description": "Concurrent reservation cannot oversell the last available unit",
      "validator": "npm run test:security"
    },
    {
      "id": "P5-AC4",
      "description": "Order and Payment state machines block invalid status transitions",
      "validator": "npm test"
    },
    {
      "id": "P5-AC5",
      "description": "Typecheck, lint, unit tests, security tests, and production build all pass cleanly",
      "validator": "npm run typecheck && npm run lint && npm test && npm run test:security && npm run build"
    }
  ],
  "external_dependencies": [
    "Razorpay Test Mode credentials (optional — honest mock boundary used when absent)",
    "Local Docker PostgreSQL (optional for unit/security tests)"
  ],
  "requires_user_approval": [
    "Proceeding from Phase 5 to Phase 6 after Phase 5 checkpoint summary"
  ]
}
