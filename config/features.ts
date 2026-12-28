/**
 * Feature Flags — All 16 approved USPs + core store toggles.
 * Default ON in local/dev so every USP can be tested; switchable per environment.
 */

function envFlag(key: string, defaultValue: boolean): boolean {
  const raw = process.env[key];
  if (raw === undefined || raw === "") return defaultValue;
  return raw.toLowerCase() === "true" || raw === "1";
}

export const FEATURES = {
  // Core Store & Global-Ready Flags
  guestCheckout: envFlag("GUEST_CHECKOUT_ENABLED", true),
  globalShipping: envFlag("GLOBAL_SHIPPING_ENABLED", false),
  multiCurrency: envFlag("MULTI_CURRENCY_ENABLED", false),
  captchaEnabled: envFlag("TURNSTILE_ENABLED", false),
  codEnabled: envFlag("COD_ENABLED", true),

  // 16 Approved USPs (Section 9)
  usp1DesignDrops: envFlag("USP_1_DESIGN_DROPS", true),
  usp2LivePreview: envFlag("USP_2_LIVE_PREVIEW", true),
  usp3CustomPrintStudio: envFlag("USP_3_CUSTOM_PRINT_STUDIO", true),
  usp4DesignStories: envFlag("USP_4_DESIGN_STORIES", true),
  usp5FabricTransparency: envFlag("USP_5_FABRIC_TRANSPARENCY", true),
  usp6SmartFitHelper: envFlag("USP_6_SMART_FIT_HELPER", true),
  usp7CompleteTheLookBundles: envFlag("USP_7_BUNDLES", true),
  usp8WishlistAlerts: envFlag("USP_8_WISHLIST_ALERTS", true),
  usp9PincodeCheck: envFlag("USP_9_PINCODE_CHECK", true),
  usp10DarkModeMobileFirst: envFlag("USP_10_DARK_MODE", true),
  usp11VerifiedReviews: envFlag("USP_11_VERIFIED_REVIEWS", true),
  usp12LoyaltyReferrals: envFlag("USP_12_LOYALTY_REFERRALS", true),
  usp13FirstOrderWelcome: envFlag("USP_13_FIRST_ORDER_WELCOME", true),
  usp14PreOrderMode: envFlag("USP_14_PREORDER_MODE", true),
  usp15OrderTracking: envFlag("USP_15_ORDER_TRACKING", true),
  usp16AdminAnalytics: envFlag("USP_16_ADMIN_ANALYTICS", true),
} as const;

export type FeatureKey = keyof typeof FEATURES;
