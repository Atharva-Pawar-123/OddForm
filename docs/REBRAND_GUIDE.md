# How to Rebrand in Minutes

All brand-specific placeholders live in two files:

1. **`config/brand.ts`**: Update `name`, `shortName`, `tagline`, `supportEmail`, `grievanceOfficerName`, `grievanceEmail`, `whatsappNumber`, `registeredAddress`, `gstin`, `socials`, and `shipping` thresholds.
2. **`app/globals.css`**: Update the `@theme` tokens (`--color-ink`, `--color-paper`, `--color-lime`, `--color-violet`, `--color-coral`) and `:root` / `.dark` CSS variables.

Replace generated/placeholder images with your own licensed product photography and print mockups, and remove `isDemo: true` on live products.
