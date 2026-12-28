import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/session";
import {
  LocalPrivateStorageAdapter,
  MAX_IMAGE_UPLOAD_BYTES,
  validateAndSanitizeImageUpload,
} from "@/lib/adapters/storage";
import { writeAuditLog } from "@/lib/security/audit";

const storage = new LocalPrivateStorageAdapter();

export async function POST(request: NextRequest) {
  const auth = await requireAdmin("products:write");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_IMAGE_UPLOAD_BYTES + 1024 * 64) {
    return NextResponse.json({ error: "Request payload too large." }, { status: 413 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing image file field 'file'." }, { status: 400 });
  }

  try {
    const rawBuffer = Buffer.from(await file.arrayBuffer());
    const sanitized = await validateAndSanitizeImageUpload(rawBuffer, { prefix: "catalogue" });
    await storage.putPrivateObject(sanitized.storageKey, sanitized.buffer);

    await writeAuditLog({
      actorId: auth.admin.userId,
      action: "CATALOGUE_IMAGE_UPLOADED",
      entityType: "StorageObject",
      entityId: sanitized.storageKey,
      afterJson: {
        mimeType: sanitized.mimeType,
        width: sanitized.width,
        height: sanitized.height,
        bytes: sanitized.buffer.length,
      },
      ipAddress: request.headers.get("x-forwarded-for") ?? null,
    });

    return NextResponse.json(
      {
        storageKey: sanitized.storageKey,
        mimeType: sanitized.mimeType,
        width: sanitized.width,
        height: sanitized.height,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Image upload rejected.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
