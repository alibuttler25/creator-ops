import { format, formatDistanceToNowStrict, isPast } from "date-fns";

import type { TaskPriority, TaskStatus, TaskWorkflowStage } from "@/types/database";

import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS, TASK_WORKFLOW_STAGE_LABELS } from "./constants";

export function statusLabel(status: TaskStatus | null | undefined): string {
  if (!status) return "—";
  return TASK_STATUS_LABELS[status] ?? status;
}

export function priorityLabel(priority: TaskPriority | null | undefined): string {
  if (!priority) return "—";
  return TASK_PRIORITY_LABELS[priority] ?? priority;
}

export function workflowStageLabel(stage: TaskWorkflowStage | null | undefined): string {
  if (!stage) return "—";
  return TASK_WORKFLOW_STAGE_LABELS[stage] ?? stage;
}

export function formatDueDate(value: string | null | undefined): string {
  if (!value) return "No due date";
  try {
    return format(new Date(value), "MMM d, yyyy 'at' h:mm a");
  } catch {
    return value;
  }
}

export function formatRelative(value: string | null | undefined): string {
  if (!value) return "—";
  try {
    return `${formatDistanceToNowStrict(new Date(value))} ago`;
  } catch {
    return value;
  }
}

export function isOverdue(
  dueDate: string | null | undefined,
  status: TaskStatus | null | undefined,
): boolean {
  if (!dueDate) return false;
  if (status === "completed" || status === "cancelled") return false;
  try {
    return isPast(new Date(dueDate));
  } catch {
    return false;
  }
}

export function initials(name: string | null | undefined): string {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
