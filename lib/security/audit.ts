import { Prisma } from "@prisma/client";
import { db } from "@/lib/db/prisma";

export interface AuditEntryInput {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeJson?: Prisma.InputJsonValue;
  afterJson?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

/**
 * Writes an immutable audit log entry. Never throws away errors silently.
 */
export async function writeAuditLog(input: AuditEntryInput): Promise<void> {
  await db.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      beforeJson: input.beforeJson ?? Prisma.JsonNull,
      afterJson: input.afterJson ?? Prisma.JsonNull,
      ipAddress: input.ipAddress ?? null,
    },
  });
}
