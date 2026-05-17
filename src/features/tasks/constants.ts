import type { TaskPriority, TaskStatus, TaskWorkflowStage } from "@/types/database";

export const TASK_STATUSES: readonly TaskStatus[] = [
  "pending",
  "in_progress",
  "review",
  "revision_needed",
  "approved",
  "upload_ready",
  "completed",
  "blocked",
  "cancelled",
];

export const TASK_PRIORITIES: readonly TaskPriority[] = ["low", "medium", "high", "urgent"];

export const TASK_WORKFLOW_STAGES: readonly TaskWorkflowStage[] = [
  "idea",
  "script",
  "ai_generate",
  "edit",
  "thumbnail",
  "review",
  "upload",
  "done",
];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  pending: "Pending",
  in_progress: "In progress",
  review: "In review",
  revision_needed: "Revision needed",
  approved: "Approved",
  upload_ready: "Upload ready",
  completed: "Completed",
  blocked: "Blocked",
  cancelled: "Cancelled",
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export const TASK_WORKFLOW_STAGE_LABELS: Record<TaskWorkflowStage, string> = {
  idea: "Idea",
  script: "Script",
  ai_generate: "AI generate",
  edit: "Edit",
  thumbnail: "Thumbnail",
  review: "Review",
  upload: "Upload",
  done: "Done",
};

export const TASKS_PAGE_SIZE = 20;
