{
  "phase": 3,
  "title": "Customer Auth & Account Area",
  "mode": "implement",
  "objective": "Implement customer authentication (Register with consent timestamps, Login with generic errors & progressive lockout, Logout / Log out everywhere, 15-min hashed password reset, env-gated Google OAuth indicator), 14-day HttpOnly/Secure/SameSite sessions, encrypted address book (max 10), DPDP data export and account erasure/anonymization, signed single-use guest order lookup token, and /auth + /account UI pages.",
  "non_goals": [
    "Do not build storefront catalogue, search, filters, or PDP (Phase 4).",
    "Do not build cart merge UI, checkout, or Razorpay payments (Phase 5).",
    "Do not send real emails (use ConsoleEmailAdapter mock in dev)."
  ],
  "risk": "high",
  "budget": "balanced",
  "blast_radius": "customer-auth-pii-dpdp",
  "allowed_write_scope": [
    "lib/customers/**",
    "app/api/auth/**",
    "app/api/account/**",
    "app/api/orders/guest-lookup/**",
    "app/auth/**",
    "app/account/**",
    "tests/unit/customer-auth.test.ts",
    "docs/contracts/phase-3.md",
    "docs/EVIDENCE.md"
  ],
  "prohibited_paths_and_actions": [
    ".agents/skills/**",
    "Final_Ultimate_Antigravity_Prompt.txt",
    "Never leak whether an email exists on login/forgot-password",
    "Never store plaintext passwords, reset tokens, or unencrypted addresses/phones"
  ],
  "acceptance_criteria": [
    {
      "id": "P3-AC1",
      "description": "Password policy rejects short or common passwords; progressive lockout activates after repeated failures",
      "validator": "npm test"
    },
    {
      "id": "P3-AC2",
      "description": "Encrypted address book enforces AES-256-GCM roundtrip and max 10 addresses per user",
      "validator": "npm test"
    },
    {
      "id": "P3-AC3",
      "description": "Signed guest order lookup token verifies valid tokens and rejects tampered or expired tokens",
      "validator": "npm test"
    },
    {
      "id": "P3-AC4",
      "description": "DPDP export and erasure routes scope strictly to the authenticated customer session (no IDOR)",
      "validator": "npm run typecheck"
    },
    {
      "id": "P3-AC5",
      "description": "Typecheck, lint, unit tests, and production build all pass cleanly",
      "validator": "npm run typecheck && npm run lint && npm test && npm run build"
    }
  ],
  "external_dependencies": [
    "Local Docker PostgreSQL (optional for unit tests; required for live DB requests)"
  ],
  "requires_user_approval": [
    "Proceeding from Phase 3 to Phase 4 after Phase 3 checkpoint summary"
  ]
}
