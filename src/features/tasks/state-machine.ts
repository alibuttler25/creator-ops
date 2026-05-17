import type { TaskStatus, WorkspaceMemberRole } from "@/types/database";

/**
 * Task status state machine.
 *
 * pending → in_progress (creator starts work)
 * in_progress → review (creator submits)
 * review → approved (manager approves)
 * review → revision_needed (manager requests revision)
 * revision_needed → in_progress (creator revises)
 * approved → upload_ready (system moves)
 * upload_ready → completed (uploader confirms)
 * any → blocked (anyone can flag)
 * any → cancelled (owner only)
 */

type RoleSet = readonly WorkspaceMemberRole[];

const ANY_ROLE: RoleSet = ["owner", "manager", "creator", "editor", "uploader"];
const MANAGER_ROLES: RoleSet = ["owner", "manager"];
const OWNER_ROLES: RoleSet = ["owner"];
const UPLOADER_ROLES: RoleSet = ["owner", "manager", "uploader"];
const CREATOR_ROLES: RoleSet = ["owner", "manager", "creator", "editor"];

interface Transition {
  to: TaskStatus;
  roles: RoleSet;
  label: string;
  description?: string;
}

const TERMINAL_TRANSITIONS: readonly Transition[] = [
  { to: "blocked", roles: ANY_ROLE, label: "Block task", description: "Flag a blocker" },
  { to: "cancelled", roles: OWNER_ROLES, label: "Cancel task" },
];

const TRANSITIONS: Record<TaskStatus, readonly Transition[]> = {
  pending: [
    { to: "in_progress", roles: CREATOR_ROLES, label: "Start work" },
    ...TERMINAL_TRANSITIONS,
  ],
  in_progress: [
    { to: "review", roles: CREATOR_ROLES, label: "Submit for review" },
    ...TERMINAL_TRANSITIONS,
  ],
  review: [
    { to: "approved", roles: MANAGER_ROLES, label: "Approve" },
    { to: "revision_needed", roles: MANAGER_ROLES, label: "Request revision" },
    ...TERMINAL_TRANSITIONS,
  ],
  revision_needed: [
    { to: "in_progress", roles: CREATOR_ROLES, label: "Resume work" },
    ...TERMINAL_TRANSITIONS,
  ],
  approved: [
    { to: "upload_ready", roles: ANY_ROLE, label: "Move to upload" },
    ...TERMINAL_TRANSITIONS,
  ],
  upload_ready: [
    { to: "completed", roles: UPLOADER_ROLES, label: "Mark complete" },
    ...TERMINAL_TRANSITIONS,
  ],
  completed: [...TERMINAL_TRANSITIONS],
  blocked: [
    { to: "in_progress", roles: ANY_ROLE, label: "Unblock" },
    { to: "cancelled", roles: OWNER_ROLES, label: "Cancel task" },
  ],
  cancelled: [],
};

export function getAllowedTransitions(
  status: TaskStatus | null | undefined,
  role: WorkspaceMemberRole | null | undefined,
): Transition[] {
  if (!status || !role) return [];
  return TRANSITIONS[status].filter((t) => t.roles.includes(role));
}

export function canTransition(
  from: TaskStatus | null | undefined,
  to: TaskStatus,
  role: WorkspaceMemberRole | null | undefined,
): boolean {
  return getAllowedTransitions(from, role).some((t) => t.to === to);
}

export function isTerminal(status: TaskStatus): boolean {
  return status === "completed" || status === "cancelled";
}
