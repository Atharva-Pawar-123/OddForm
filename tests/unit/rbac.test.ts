import { describe, expect, it } from "vitest";
import {
  ADMIN_ABSOLUTE_TIMEOUT_MS,
  ADMIN_IDLE_TIMEOUT_MS,
  hasPermission,
  isAdminRole,
  isAdminSessionActive,
} from "@/lib/admin/rbac";

describe("Admin RBAC matrix", () => {
  it("denies CUSTOMER all admin permissions", () => {
    expect(isAdminRole("CUSTOMER")).toBe(false);
    expect(hasPermission("CUSTOMER", "admin:access")).toBe(false);
    expect(hasPermission("CUSTOMER", "products:write")).toBe(false);
    expect(hasPermission("CUSTOMER", "orders:refund")).toBe(false);
  });

  it("enforces least-privilege permissions across staff roles", () => {
    expect(hasPermission("SUPPORT", "orders:fulfil")).toBe(true);
    expect(hasPermission("SUPPORT", "orders:refund")).toBe(false);
    expect(hasPermission("SUPPORT", "settings:write")).toBe(false);

    expect(hasPermission("CATALOGUE", "products:write")).toBe(true);
    expect(hasPermission("CATALOGUE", "inventory:adjust")).toBe(true);
    expect(hasPermission("CATALOGUE", "orders:refund")).toBe(false);
    expect(hasPermission("CATALOGUE", "staff:manage")).toBe(false);

    expect(hasPermission("MANAGER", "orders:refund")).toBe(true);
    expect(hasPermission("MANAGER", "staff:manage")).toBe(false);

    expect(hasPermission("OWNER", "staff:manage")).toBe(true);
    expect(hasPermission("OWNER", "settings:write")).toBe(true);
  });

  it("enforces 30m idle and 8h absolute session limits", () => {
    const now = new Date("2026-12-27T12:00:00Z");
    expect(
      isAdminSessionActive({
        createdAt: new Date(now.getTime() - 60_000),
        lastActiveAt: new Date(now.getTime() - 60_000),
        revokedAt: null,
        now,
      }).active
    ).toBe(true);

    expect(
      isAdminSessionActive({
        createdAt: new Date(now.getTime() - 60 * 60_000),
        lastActiveAt: new Date(now.getTime() - ADMIN_IDLE_TIMEOUT_MS - 1),
        revokedAt: null,
        now,
      })
    ).toEqual({ active: false, reason: "idle_timeout" });

    expect(
      isAdminSessionActive({
        createdAt: new Date(now.getTime() - ADMIN_ABSOLUTE_TIMEOUT_MS - 1),
        lastActiveAt: new Date(now.getTime() - 1000),
        revokedAt: null,
        now,
      })
    ).toEqual({ active: false, reason: "absolute_timeout" });

    expect(
      isAdminSessionActive({
        createdAt: new Date(now.getTime() - 1000),
        lastActiveAt: new Date(now.getTime() - 1000),
        revokedAt: now,
        now,
      })
    ).toEqual({ active: false, reason: "revoked" });
  });
});
