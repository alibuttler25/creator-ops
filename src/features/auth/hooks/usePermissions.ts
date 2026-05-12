"use client";

import { useCallback } from "react";

import { useAuthStore } from "@/store/authStore";

import { hasPermission, type Permission } from "../permissions";

export function usePermissions() {
  const workspaces = useAuthStore((s) => s.workspaces);
  const activeId = useAuthStore((s) => s.activeWorkspaceId);

  const active = workspaces.find((w) => w.id === activeId) ?? null;
  const role = active?.role ?? null;

  const can = useCallback((permission: Permission) => hasPermission(role, permission), [role]);

  return { role, can };
}
