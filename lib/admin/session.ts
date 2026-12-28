import { cookies } from "next/headers";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db/prisma";
import { sha256Hex } from "@/lib/security/crypto";
import {
  type AdminPermission,
  hasPermission,
  isAdminRole,
  isAdminSessionActive,
} from "@/lib/admin/rbac";

export const ADMIN_SESSION_COOKIE = "yb_admin_session";

export interface AuthenticatedAdmin {
  userId: string;
  email: string;
  name: string | null;
  role: Role;
  totpVerified: boolean;
  mustResetPass: boolean;
  sessionId: string;
}

export type AdminAuthResult =
  | { ok: true; admin: AuthenticatedAdmin }
  | { ok: false; status: 401 | 403; error: string };

/**
 * Verifies the server-side admin session, RBAC role, session window (30m idle / 8h abs),
 * and mandatory TOTP verification.
 */
export async function requireAdmin(
  permission: AdminPermission,
  options?: { allowUnverifiedTotp?: boolean }
): Promise<AdminAuthResult> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!rawToken) {
    return { ok: false, status: 401, error: "Authentication required." };
  }

  const tokenHash = sha256Hex(rawToken);
  const session = await db.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: { adminTotp: true },
      },
    },
  });

  if (!session || session.user.deletedAt) {
    return { ok: false, status: 401, error: "Invalid session." };
  }

  const windowCheck = isAdminSessionActive({
    createdAt: session.createdAt,
    lastActiveAt: session.lastActiveAt,
    revokedAt: session.revokedAt,
  });

  if (!windowCheck.active) {
    return { ok: false, status: 401, error: "Admin session expired. Please sign in again." };
  }

  if (!isAdminRole(session.user.role) || !hasPermission(session.user.role, permission)) {
    return { ok: false, status: 403, error: "Forbidden." };
  }

  const totpVerified = Boolean(session.user.adminTotp?.verified);
  if (!options?.allowUnverifiedTotp && !totpVerified) {
    return { ok: false, status: 403, error: "Two-factor authentication enrollment required." };
  }

  await db.session.update({
    where: { id: session.id },
    data: { lastActiveAt: new Date() },
  });

  return {
    ok: true,
    admin: {
      userId: session.user.id,
      email: session.user.email,
      name: session.user.name,
      role: session.user.role,
      totpVerified,
      mustResetPass: session.user.mustResetPass,
      sessionId: session.id,
    },
  };
}
