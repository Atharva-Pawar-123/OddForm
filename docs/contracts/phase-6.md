{
  "phase": 6,
  "title": "The 16 Approved USPs (Feature-Flagged)",
  "mode": "implement",
  "objective": "Implement all remaining approved USPs (1-16) behind flags in config/features.ts in the prompt's exact order, ending with USP 3 (Custom Print Studio) last. Include automated acceptance tests for every USP and security tests for loyalty double-credit/self-referral and custom-print IP/moderation rules.",
  "non_goals": [
    "Do not build parked features (community voting, artist rev-share, QR identity, AR try-on, gift cards, WhatsApp live sends, marketplace).",
    "Do not generate fake reviews, fake urgency timers, or fake tracking numbers."
  ],
  "risk": "high",
  "budget": "balanced",
  "blast_radius": "usp-modules-pincode-api-preview",
  "allowed_write_scope": [
    "lib/modules/usps/**",
    "components/usps/**",
    "app/api/pincode/**",
    "tests/unit/usps.test.ts",
    "tests/security/usp-security.test.ts",
    "docs/contracts/phase-6.md",
    "docs/EVIDENCE.md"
  ],
  "prohibited_paths_and_actions": [
    ".agents/skills/**",
    "Final_Ultimate_Antigravity_Prompt.txt",
    "Never allow Custom Print Studio checkout before APPROVED moderation + IP confirmation",
    "Never allow self-referral or negative loyalty balance"
  ],
  "acceptance_criteria": [
    {
      "id": "P6-AC1",
      "description": "Every USP (1, 2, 3, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16) has a passing acceptance test in tests/unit/usps.test.ts",
      "validator": "npm test"
    },
    {
      "id": "P6-AC2",
      "description": "Security tests verify self-referral blocking, loyalty redeem cap/overdraw guard, and Custom Print Studio IP + APPROVED moderation gate",
      "validator": "npm run test:security"
    },
    {
      "id": "P6-AC3",
      "description": "Typecheck, lint, unit tests, security tests, and production build all pass cleanly",
      "validator": "npm run typecheck && npm run lint && npm test && npm run test:security && npm run build"
    }
  ],
  "external_dependencies": [
    "No live third-party services required; pincode uses clearly labelled MOCK data and WhatsApp is a stubbed interface."
  ],
  "requires_user_approval": [
    "Proceeding from Phase 6 to Phase 7 after Phase 6 checkpoint summary"
  ]
}
