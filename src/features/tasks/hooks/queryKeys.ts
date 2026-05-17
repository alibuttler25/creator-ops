import type { ListTasksParams } from "@/services/taskService";

export const taskKeys = {
  all: ["tasks"] as const,
  workspace: (workspaceId: string) => [...taskKeys.all, "workspace", workspaceId] as const,
  list: (workspaceId: string, params?: Omit<ListTasksParams, "workspaceId">) =>
    [...taskKeys.workspace(workspaceId), "list", params ?? {}] as const,
  detail: (taskId: string) => [...taskKeys.all, "detail", taskId] as const,
  comments: (taskId: string) => [...taskKeys.all, "comments", taskId] as const,
  uploads: (taskId: string) => [...taskKeys.all, "uploads", taskId] as const,
  activity: (taskId: string) => [...taskKeys.all, "activity", taskId] as const,
  members: (workspaceId: string) => [...taskKeys.workspace(workspaceId), "members"] as const,
};
