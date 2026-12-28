import os from "node:os";
import path from "node:path";
import fs from "node:fs/promises";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  detectImageMagicBytes,
  LocalPrivateStorageAdapter,
  validateAndSanitizeImageUpload,
} from "@/lib/adapters/storage";

describe("Image upload safety pipeline", () => {
  it("rejects SVG, HTML, and script payloads even if disguised", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const html = Buffer.from("<!doctype html><html><body>xss</body></html>");

    expect(detectImageMagicBytes(svg)).toBeNull();
    expect(detectImageMagicBytes(html)).toBeNull();
    await expect(validateAndSanitizeImageUpload(svg)).rejects.toThrow(/unsafe/i);
  });

  it("accepts real PNG, re-encodes via sharp, and assigns a random UUID key", async () => {
    const realPng = await sharp({
      create: { width: 16, height: 16, channels: 4, background: { r: 198, g: 255, b: 61, alpha: 1 } },
    })
      .png()
      .toBuffer();

    const result = await validateAndSanitizeImageUpload(realPng, { prefix: "catalogue" });
    expect(result.format).toBe("png");
    expect(result.width).toBe(16);
    expect(result.height).toBe(16);
    expect(result.storageKey).toMatch(/^catalogue\/[0-9a-f-]+\.png$/);
  });

  it("keeps normalized storage keys strictly inside rootDir", async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "yb-storage-test-"));
    try {
      const adapter = new LocalPrivateStorageAdapter(tmpRoot);
      await adapter.putPrivateObject("../../evil.txt", Buffer.from("safe-inside-root"));
      const saved = await adapter.getPrivateObject("evil.txt");
      expect(saved?.toString("utf8")).toBe("safe-inside-root");
    } finally {
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });
});
