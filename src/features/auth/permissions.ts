import type { WorkspaceMemberRole } from "@/types/database";

export type Permission =
  | "workspace:manage"
  | "workspace:invite"
  | "members:view"
  | "tasks:create"
  | "tasks:edit"
  | "tasks:delete"
  | "tasks:approve"
  | "uploads:create"
  | "uploads:delete"
  | "analytics:view"
  | "settings:billing";

const ROLE_PERMISSIONS: Record<WorkspaceMemberRole, readonly Permission[]> = {
  owner: [
    "workspace:manage",
    "workspace:invite",
    "members:view",
    "tasks:create",
    "tasks:edit",
    "tasks:delete",
    "tasks:approve",
    "uploads:create",
    "uploads:delete",
    "analytics:view",
    "settings:billing",
  ],
  manager: [
    "workspace:invite",
    "members:view",
    "tasks:create",
    "tasks:edit",
    "tasks:delete",
    "tasks:approve",
    "uploads:create",
    "uploads:delete",
    "analytics:view",
  ],
  creator: ["members:view", "tasks:create", "tasks:edit", "uploads:create", "analytics:view"],
  editor: ["members:view", "tasks:edit", "uploads:create"],
  uploader: ["members:view", "uploads:create"],
};

export function hasPermission(
  role: WorkspaceMemberRole | null | undefined,
  permission: Permission,
): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function rolePermissions(role: WorkspaceMemberRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role];
}
