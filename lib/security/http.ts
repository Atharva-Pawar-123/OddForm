import type { NextRequest } from "next/server";

/**
 * Trusted-proxy client IP extraction.
 * - When TRUST_PROXY_HEADERS=true (or in production behind a reverse proxy), extracts the
 *   first valid IP from x-forwarded-for or x-real-ip so customers are not collapsed into
 *   one shared fallback bucket.
 * - In local dev/test without proxy headers, falls back to "local".
 */
export function getTrustedClientIp(request: Pick<NextRequest, "headers">): string {
  const trustProxy =
    process.env.TRUST_PROXY_HEADERS === "true" ||
    process.env.NODE_ENV === "production";

  if (trustProxy) {
    const xff = request.headers.get("x-forwarded-for");
    if (xff) {
      const first = xff.split(",")[0]?.trim();
      if (first && first.length <= 64 && /^[0-9a-fA-F.:]+$/.test(first)) {
        return first;
      }
    }
    const realIp = request.headers.get("x-real-ip")?.trim();
    if (realIp && realIp.length <= 64 && /^[0-9a-fA-F.:]+$/.test(realIp)) {
      return realIp;
    }
    // Fail safely with a distinct marker rather than silently sharing "local"
    return "proxy-ip-unavailable";
  }

  return "local";
}

/**
 * Validates Origin/Referer for cookie-authenticated state-changing requests (CSRF defence).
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

  return { ok: true };
}
