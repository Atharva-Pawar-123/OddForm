/**
 * USP 3 — Custom Print Studio (Built LAST — highest risk)
 * Mandatory safety gates: DPI warning, text length/sanitization, IP ownership confirmation,
 * and moderation queue (checkout allowed ONLY when status === "APPROVED").
 */

export const CUSTOM_PRINT_MAX_TEXT = 60;
export const CUSTOM_PRINT_MIN_DPI = 150;

export function sanitizeCustomPrintText(raw: string): string {
  return raw
    .replace(/[<>]/g, "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, CUSTOM_PRINT_MAX_TEXT);
}

export function checkPrintDpiWarning(params: {
  imageWidthPx: number;
  imageHeightPx: number;
  printWidthInches: number;
  printHeightInches: number;
}): { dpi: number; warning: string | null } {
  if (params.printWidthInches <= 0 || params.printHeightInches <= 0) {
    throw new Error("Print area dimensions must be positive.");
  }
  const dpiX = params.imageWidthPx / params.printWidthInches;
  const dpiY = params.imageHeightPx / params.printHeightInches;
  const dpi = Math.floor(Math.min(dpiX, dpiY));
  return {
    dpi,
    warning:
      dpi < CUSTOM_PRINT_MIN_DPI
        ? `Low resolution (${dpi} DPI). Upload a sharper image (recommended ≥ ${CUSTOM_PRINT_MIN_DPI} DPI) to avoid blurry prints.`
        : null,
  };
}

export function canCheckoutCustomDesign(design: {
  ipConfirmed: boolean;
  moderationStatus: "PENDING" | "APPROVED" | "REJECTED";
}): { allowed: boolean; reason?: string } {
  if (!design.ipConfirmed) {
    return { allowed: false, reason: "You must confirm IP ownership before submitting a custom design." };
  }
  if (design.moderationStatus !== "APPROVED") {
    return { allowed: false, reason: `Custom design must be APPROVED before checkout (current: ${design.moderationStatus}).` };
  }
  return { allowed: true };
}
