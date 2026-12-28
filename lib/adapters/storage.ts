import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { StorageProviderAdapter } from "@/lib/adapters/interfaces";

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMAGE_DIMENSION_PX = 4096;

export type AllowedImageFormat = "png" | "jpeg" | "webp";

/**
 * Validates file signature (magic bytes) rather than trusting extension or Content-Type.
 * Explicitly rejects SVG, HTML, scripts, GIF, and polyglots.
 */
export function detectImageMagicBytes(buffer: Buffer): AllowedImageFormat | null {
  if (buffer.length < 12) return null;

  // Reject SVG / XML / HTML payloads masquerading as images
  const headText = buffer.subarray(0, 64).toString("utf8").trimStart().toLowerCase();
  if (
    headText.startsWith("<svg") ||
    headText.startsWith("<?xml") ||
    headText.startsWith("<!doctype html") ||
    headText.startsWith("<html") ||
    headText.startsWith("<script")
  ) {
    return null;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }

  return null;
}

export interface SanitizedImageResult {
  buffer: Buffer;
  format: AllowedImageFormat;
  mimeType: string;
  extension: string;
  width: number;
  height: number;
  storageKey: string;
}

/**
 * Safe image upload pipeline:
 * 1. Enforces byte size limit
 * 2. Validates magic bytes (PNG/JPEG/WebP only)
 * 3. Re-encodes server-side with sharp (strips EXIF/GPS/embedded metadata)
 * 4. Enforces max pixel dimensions
 * 5. Assigns a random UUID filename (never trusts user filenames)
 */
export async function validateAndSanitizeImageUpload(
  rawBuffer: Buffer,
  options?: { maxBytes?: number; maxDimensionPx?: number; prefix?: string }
): Promise<SanitizedImageResult> {
  const maxBytes = options?.maxBytes ?? MAX_IMAGE_UPLOAD_BYTES;
  const maxDim = options?.maxDimensionPx ?? MAX_IMAGE_DIMENSION_PX;
  const prefix = (options?.prefix ?? "uploads").replace(/[^a-z0-9/_-]/gi, "");

  if (rawBuffer.length === 0) {
    throw new Error("Uploaded file is empty.");
  }
  if (rawBuffer.length > maxBytes) {
    throw new Error(`File exceeds maximum allowed size (${maxBytes} bytes).`);
  }

  const detected = detectImageMagicBytes(rawBuffer);
  if (!detected) {
    throw new Error("Unsupported or unsafe file format. Only valid PNG, JPG, and WebP are allowed.");
  }

  const metadata = await sharp(rawBuffer, { failOn: "error" }).metadata();
  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;

  if (width <= 0 || height <= 0 || width > maxDim || height > maxDim) {
    throw new Error(`Image dimensions must be between 1px and ${maxDim}px.`);
  }

  // Re-encode without .withMetadata() to strip EXIF/GPS/ICC comments
  let pipeline = sharp(rawBuffer, { failOn: "error" }).rotate();
  if (detected === "png") {
    pipeline = pipeline.png({ compressionLevel: 9 });
  } else if (detected === "jpeg") {
    pipeline = pipeline.jpeg({ quality: 88, mozjpeg: true });
  } else {
    pipeline = pipeline.webp({ quality: 86 });
  }

  const cleanBuffer = await pipeline.toBuffer();
  const extension = detected === "jpeg" ? "jpg" : detected;
  const mimeType = `image/${detected}`;
  const storageKey = `${prefix}/${crypto.randomUUID()}.${extension}`;

  return {
    buffer: cleanBuffer,
    format: detected,
    mimeType,
    extension,
    width,
    height,
    storageKey,
  };
}

/**
 * Private local-disk storage adapter for development (stored outside /public).
 */
export class LocalPrivateStorageAdapter implements StorageProviderAdapter {
  private readonly rootDir: string;

  constructor(rootDir: string = path.join(process.cwd(), "storage", "local")) {
    this.rootDir = path.resolve(rootDir);
  }

  private resolveSafePath(key: string): string {
    const normalized = path.normalize(key).replace(/^(\.\.(\/|\\|$))+/, "");
    const resolved = path.resolve(this.rootDir, normalized);
    if (!resolved.startsWith(this.rootDir + path.sep)) {
      throw new Error("Invalid storage key (path traversal blocked).");
    }
    return resolved;
  }

  async putPrivateObject(key: string, data: Buffer): Promise<{ key: string }> {
    const filePath = this.resolveSafePath(key);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, data);
    return { key };
  }

  async getPrivateObject(key: string): Promise<Buffer | null> {
    const filePath = this.resolveSafePath(key);
    try {
      return await fs.readFile(filePath);
    } catch {
      return null;
    }
  }

  async deleteObject(key: string): Promise<void> {
    const filePath = this.resolveSafePath(key);
    await fs.rm(filePath, { force: true });
  }
}
