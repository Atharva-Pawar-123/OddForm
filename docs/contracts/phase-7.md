{
  "phase": 7,
  "title": "Security, Accessibility & Performance Hardening",
  "mode": "implement",
  "objective": "Add security-header/CSP/secret-leak automated tests, finalize SECURITY.md (threat model + OWASP Top 10 mapped to code paths + residual risks), write BACKUP_RESTORE.md, run production dependency audit, and record honest verification status for Playwright/axe/Lighthouse/k6.",
  "non_goals": [
    "Do not claim production-ready or legally compliant.",
    "Do not fabricate Lighthouse, axe, or k6 benchmark numbers without running them."
  ],
  "risk": "high",
  "budget": "balanced",
  "blast_radius": "security-docs-tests",
  "allowed_write_scope": [
    "tests/security/hardening.test.ts",
    "docs/SECURITY.md",
    "docs/BACKUP_RESTORE.md",
    "docs/contracts/phase-7.md",
    "docs/EVIDENCE.md"
  ],
  "prohibited_paths_and_actions": [
    ".agents/skills/**",
    "Final_Ultimate_Antigravity_Prompt.txt",
    "Never weaken CSP, RBAC, or tests to pass"
  ],
  "acceptance_criteria": [
    {
      "id": "P7-AC1",
      "description": "CSP nonce header forbids unsafe-inline scripts and sets frame-ancestors none; static security headers are present",
      "validator": "npm run test:security"
    },
    {
      "id": "P7-AC2",
      "description": "Source scan finds no hardcoded live Razorpay secrets, private keys, or default admin passwords",
      "validator": "npm run test:security"
    },
    {
      "id": "P7-AC3",
      "description": "SECURITY.md and BACKUP_RESTORE.md accurately document controls, OWASP mapping, and unverified/residual risks",
      "validator": "npm run typecheck"
    },
    {
      "id": "P7-AC4",
      "description": "Typecheck, lint, unit tests, security tests, and production audit are freshly executed and recorded",
      "validator": "npm run typecheck && npm run lint && npm test && npm run test:security"
    }
  ],
  "external_dependencies": [
    "Docker Desktop & running app server required for live Playwright/k6/Lighthouse runs (recorded as NOT RUN)"
  ],
  "requires_user_approval": [
    "Proceeding from Phase 7 to Phase 8 after Phase 7 checkpoint summary"
  ]
}
