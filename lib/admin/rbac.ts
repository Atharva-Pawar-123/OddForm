import type { Role } from "@prisma/client";

export const ADMIN_ROLES: ReadonlySet<Role> = new Set([
  "SUPPORT",
  "CATALOGUE",
  "MANAGER",
  "OWNER",
]);

export const ADMIN_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
export const ADMIN_ABSOLUTE_TIMEOUT_MS = 8 * 60 * 60 * 1000; // 8 hours
export const ADMIN_REAUTH_WINDOW_MS = 10 * 60 * 1000; // 10 minutes for sensitive actions

export type AdminPermission =
  | "admin:access"
  | "products:read"
  | "products:write"
  | "inventory:adjust"
  | "orders:read"
  | "orders:fulfil"
  | "orders:refund"
  | "moderation:write"
  | "promotions:write"
  | "analytics:read"
  | "audit:read"
  | "staff:manage"
  | "settings:write";

const ROLE_PERMISSIONS: Record<Role, ReadonlySet<AdminPermission>> = {
  CUSTOMER: new Set(),
  SUPPORT: new Set([
    "admin:access",
    "products:read",
    "orders:read",
    "orders:fulfil",
    "moderation:write",
  ]),
  CATALOGUE: new Set([
    "admin:access",
    "products:read",
    "products:write",
    "inventory:adjust",
    "orders:read",
    "moderation:write",
  ]),
  MANAGER: new Set([
    "admin:access",
    "products:read",
    "products:write",
    "inventory:adjust",
    "orders:read",
    "orders:fulfil",
    "orders:refund",
    "moderation:write",
    "promotions:write",
    "analytics:read",
    "audit:read",
  ]),
  OWNER: new Set([
    "admin:access",
    "products:read",
    "products:write",
    "inventory:adjust",
    "orders:read",
    "orders:fulfil",
    "orders:refund",
    "moderation:write",
    "promotions:write",
    "analytics:read",
    "audit:read",
    "staff:manage",
    "settings:write",
  ]),
};

export function isAdminRole(role: Role): boolean {
  return ADMIN_ROLES.has(role);
}

export function hasPermission(role: Role, permission: AdminPermission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export interface SessionWindowInput {
  createdAt: Date;
  lastActiveAt: Date;
  revokedAt: Date | null;
  now?: Date;
}

export function isAdminSessionActive(session: SessionWindowInput): {
  active: boolean;
  reason?: "revoked" | "idle_timeout" | "absolute_timeout";
} {
  const nowMs = (session.now ?? new Date()).getTime();
  if (session.revokedAt) {
    return { active: false, reason: "revoked" };
  }
  if (nowMs - session.lastActiveAt.getTime() > ADMIN_IDLE_TIMEOUT_MS) {
    return { active: false, reason: "idle_timeout" };
  }
  if (nowMs - session.createdAt.getTime() > ADMIN_ABSOLUTE_TIMEOUT_MS) {
    return { active: false, reason: "absolute_timeout" };
  }
  return { active: true };
}
