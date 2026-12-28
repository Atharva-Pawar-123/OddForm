import { BRAND_CONFIG } from "@/config/brand";

/**
 * Formats integer minor units (paise) into localized currency display.
 * Never stores or calculates money with floats.
 */
export function formatMoney(
  amountPaise: number,
  currencyCode: string = BRAND_CONFIG.currency.code,
  locale: string = BRAND_CONFIG.currency.locale
): string {
  const major = amountPaise / BRAND_CONFIG.currency.minorUnitsPerMajor;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: amountPaise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(major);
}
