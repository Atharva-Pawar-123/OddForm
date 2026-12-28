{
  "phase": 4,
  "title": "Storefront Discovery & Editorial UX",
  "mode": "implement",
  "objective": "Implement the mobile-first Gen-Z streetwear storefront shell (Navbar, Footer, dark/light ThemeToggle, 44px+ touch targets), Home page sections, /shop browse/filter/sort/search page with URL-synced state and pagination, /product/[slug] detail page (size chart, fabric transparency placeholder, related products, mobile sticky ATC), SEO (sitemap.ts, robots.ts, accurate JSON-LD), and clearly marked TEMPLATE - NEEDS LEGAL REVIEW policy pages.",
  "non_goals": [
    "Do not build cart mutations, checkout, or Razorpay payments (Phase 5).",
    "Do not fabricate ratings, sales counts, stock, or countdowns.",
    "Do not build the 16 USP widgets (Phase 6)."
  ],
  "risk": "medium",
  "budget": "balanced",
  "blast_radius": "storefront-ui-seo",
  "allowed_write_scope": [
    "lib/modules/catalogue/queries.ts",
    "lib/modules/recommendations/rules.ts",
    "components/storefront/**",
    "app/page.tsx",
    "app/shop/**",
    "app/product/**",
    "app/policies/**",
    "app/sitemap.ts",
    "app/robots.ts",
    "tests/unit/storefront.test.ts",
    "docs/contracts/phase-4.md",
    "docs/EVIDENCE.md"
  ],
  "prohibited_paths_and_actions": [
    ".agents/skills/**",
    "Final_Ultimate_Antigravity_Prompt.txt",
    "Never invent ratings, reviews, stock counts, or legal claims"
  ],
  "acceptance_criteria": [
    {
      "id": "P4-AC1",
      "description": "URL filter/sort parser validates search, category, gender, size, price range, sort, and pagination safely without injection",
      "validator": "npm test"
    },
    {
      "id": "P4-AC2",
      "description": "Rules-based recommendations engine returns explainable, deterministic picks without ML or third-party tracking",
      "validator": "npm test"
    },
    {
      "id": "P4-AC3",
      "description": "All legal policy pages display TEMPLATE - NEEDS LEGAL REVIEW",
      "validator": "npm run build"
    },
    {
      "id": "P4-AC4",
      "description": "Typecheck, lint, unit tests, and production build all pass cleanly",
      "validator": "npm run typecheck && npm run lint && npm test && npm run build"
    }
  ],
  "external_dependencies": [
    "Local Docker PostgreSQL (graceful empty/offline UI state when unreachable)"
  ],
  "requires_user_approval": [
    "Proceeding from Phase 4 to Phase 5 after Phase 4 checkpoint summary"
  ]
}
