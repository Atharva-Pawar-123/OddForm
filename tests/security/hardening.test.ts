import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildCspHeader, getStaticSecurityHeaders } from "@/lib/security/csp";
import { parseShopSearchParams } from "@/lib/modules/catalogue/queries";

function collectSourceFiles(dir: string, acc: string[] = []): string[] {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === "storage") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectSourceFiles(full, acc);
    } else if (/\.(ts|tsx|mjs)$/.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
}

describe("Phase 7 hardening & security invariants", () => {
  it("builds strict production CSP without unsafe-inline or unsafe-eval scripts", () => {
    const csp = buildCspHeader("abc123nonce", true);
    expect(csp).toContain("script-src 'self' 'nonce-abc123nonce' 'strict-dynamic' https://checkout.razorpay.com");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");

    const headers = getStaticSecurityHeaders();
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
  });

  it("rejects SQL injection payloads in shop query parser", () => {
    const parsed = parseShopSearchParams({
      sort: "price_asc; DROP TABLE Product;--",
      size: "M' OR '1'='1",
      page: "1 UNION SELECT *",
    });
    expect(parsed.sort).toBe("newest");
    expect(parsed.size).toBeUndefined();
    expect(parsed.page).toBe(1);
  });

  it("finds no hardcoded live Razorpay secrets or private keys in source files", () => {
    const root = process.cwd();
    const files = [
      ...collectSourceFiles(path.join(root, "app")),
      ...collectSourceFiles(path.join(root, "lib")),
      ...collectSourceFiles(path.join(root, "components")),
      ...collectSourceFiles(path.join(root, "config")),
      ...collectSourceFiles(path.join(root, "prisma")),
    ];

    const forbiddenPatterns = [
      /rzp_live_[A-Za-z0-9]{10,}/,
      /-----BEGIN (RSA |EC )?PRIVATE KEY-----/,
      /sk_live_[A-Za-z0-9]{10,}/,
    ];

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      for (const pattern of forbiddenPatterns) {
        expect(pattern.test(content), `Forbidden secret pattern found in ${file}`).toBe(false);
      }
    }
  });
});
