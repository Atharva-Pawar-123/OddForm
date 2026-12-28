{
  "phase": 8,
  "title": "Documentation & Handover",
  "mode": "implement",
  "objective": "Deliver complete beginner-friendly operational and launch documentation (ADMIN_GUIDE, DEPLOYMENT, GO_LIVE_CHECKLIST, GLOBAL_EXPANSION, ROADMAP, REBRAND_GUIDE), finalize EVIDENCE.md, and present the honest Section 20 Final Report with exact release verdict.",
  "non_goals": [
    "Do not deploy, connect domains, or enable live payments.",
    "Do not claim the app is production-ready or legally compliant."
  ],
  "risk": "low",
  "budget": "eco",
  "blast_radius": "docs-only",
  "allowed_write_scope": [
    "docs/**",
    "README.md"
  ],
  "prohibited_paths_and_actions": [
    ".agents/skills/**",
    "Final_Ultimate_Antigravity_Prompt.txt"
  ],
  "acceptance_criteria": [
    {
      "id": "P8-AC1",
      "description": "All required handover guides exist in docs/ and mark unverified/external items honestly",
      "validator": "File existence & review"
    }
  ],
  "external_dependencies": [],
  "requires_user_approval": []
}
