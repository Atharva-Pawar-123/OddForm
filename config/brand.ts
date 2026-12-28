/**
 * Brand & Design Token Configuration (PLACEHOLDERS ONLY)
 * Rebrand in minutes by editing this file and app/globals.css.
 */

export const BRAND_CONFIG = {
  name: "YOUR BRAND",
  shortName: "YB",
  tagline: "Original Prints. Built for Everyday Wear.",
  currency: {
    code: "INR" as const,
    symbol: "₹",
    locale: "en-IN",
    minorUnitsPerMajor: 100,
  },
  contact: {
    supportEmail: "support@yourbrand.example",
    grievanceOfficerName: "Grievance Officer (Placeholder)",
    grievanceEmail: "grievance@yourbrand.example",
    whatsappNumber: "+91-00000-00000",
    registeredAddress: "Placeholder Studio Address, City, State, India",
    gstin: "PLACEHOLDER_GSTIN_NEEDS_CA_REVIEW",
  },
  socials: {
    instagram: "https://instagram.com/yourbrand_placeholder",
    x: "https://x.com/yourbrand_placeholder",
    youtube: "https://youtube.com/@yourbrand_placeholder",
  },
  palette: {
    nearBlack: "#0B0B0F",
    offWhite: "#F5F3EE",
    acidLime: "#C6FF3D",
    electricViolet: "#7A5CFF",
    hotCoral: "#FF5C7A",
  },
  shipping: {
    freeDeliveryThresholdPaise: 99900, // ₹999.00 placeholder
    codMaxOrderValuePaise: 500000, // ₹5,000.00 placeholder
    codFeePaise: 4900, // ₹49.00 placeholder
  },
} as const;

export type BrandConfig = typeof BRAND_CONFIG;
