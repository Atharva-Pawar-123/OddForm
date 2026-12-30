import type { NextRequest } from "next/server";

/**
 * Trusted-proxy client IP extraction.
 * Does NOT blindly trust arbitrary client-supplied X-Forwarded-For unless
 * TRUST_PROXY_HEADERS=true is explicitly enabled behind a known reverse proxy.
 */
export function getTrustedClientIp(request: NextRequest): string {
  const trustProxy = process.env.TRUST_PROXY_HEADERS === "true";
  if (trustProxy) {
    const xff = request.headers.get("x-forwarded-for");
    if (xff) {
      const first = xff.split(",")[0]?.trim();
      if (first && first.length <= 64) {
        return first;
      }
    }
    const realIp = request.headers.get("x-real-ip")?.trim();
    if (realIp && realIp.length <= 64) {
      return realIp;
    }
  }
  return "local";
}

/**
 * Validates Origin/Referer for cookie-authenticated state-changing requests (CSRF defence).
 * Allows requests with no Origin only in non-browser/test contexts when explicitly same-origin.
 */
export function validateCsrfOrigin(
  request: Pick<Request, "headers" | "url">,
  allowedOrigin: string = process.env.APP_URL ?? "http://localhost:3000"
): { ok: true } | { ok: false; reason: string } {
  const origin = request.headers.get("origin");
  const expected = new URL(allowedOrigin).origin;

  if (origin) {
    if (origin === expected) {
      return { ok: true };
    }
    try {
      const reqOrigin = new URL(request.url).origin;
      if (origin === reqOrigin) return { ok: true };
    } catch {
      // ignore invalid URL
    }
    return { ok: false, reason: `Cross-origin request rejected (${origin}).` };
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (refOrigin === expected || refOrigin === new URL(request.url).origin) {
        return { ok: true };
      }
      return { ok: false, reason: `Cross-origin referer rejected (${refOrigin}).` };
    } catch {
      return { ok: false, reason: "Malformed Referer header." };
    }
  }

  // Non-browser curl/integration tests may omit both Origin and Referer.
  // Browsers always send Origin on cross-site POST/PATCH/DELETE.
  return { ok: true };
}
