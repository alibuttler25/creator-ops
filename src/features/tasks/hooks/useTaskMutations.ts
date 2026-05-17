"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useSupabaseBrowser } from "@/features/tasks/hooks/useTaskQueries";
import { taskKeys } from "@/features/tasks/hooks/queryKeys";
import type { CommentInput, CreateTaskInput, UpdateTaskInput } from "@/features/tasks/schemas";
import {
  addComment,
  bulkAssign,
  bulkDeleteTasks,
  bulkUpdateTaskStatus,
  createTask,
  deleteTask,
  duplicateTask,
  softDeleteTaskUpload,
  updateTask,
  updateTaskStatus,
} from "@/services/taskService";
import type { TaskStatus, WorkspaceMemberRole } from "@/types/database";

interface BaseCtx {
  workspaceId: string;
  userId: string;
}

export function useCreateTaskMutation(ctx: BaseCtx) {
  const supabase = useSupabaseBrowser();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTaskInput) =>
      createTask(supabase, { workspaceId: ctx.workspaceId, createdBy: ctx.userId, input }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: taskKeys.workspace(ctx.workspaceId) });
      toast.success("Task created");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useUpdateTaskMutation(workspaceId: string) {
  const supabase = useSupabaseBrowser();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, input }: { taskId: string; input: UpdateTaskInput }) =>
      updateTask(supabase, taskId, input),
    onSuccess: (task) => {
      qc.invalidateQueries({ queryKey: taskKeys.workspace(workspaceId) });
      qc.invalidateQueries({ queryKey: taskKeys.detail(task.id) });
      toast.success("Task updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useDeleteTaskMutation(workspaceId: string) {
  const supabase = useSupabaseBrowser();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => deleteTask(supabase, taskId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: taskKeys.workspace(workspaceId) });
      toast.success("Task deleted");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useDuplicateTaskMutation(ctx: BaseCtx) {
  const supabase = useSupabaseBrowser();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => duplicateTask(supabase, taskId, ctx.userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: taskKeys.workspace(ctx.workspaceId) });
      toast.success("Task duplicated");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useUpdateTaskStatusMutation(workspaceId: string, role: WorkspaceMemberRole | null) {
  const supabase = useSupabaseBrowser();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: TaskStatus }) => {
      if (!role) throw new Error("No active workspace role");
      return updateTaskStatus(supabase, taskId, status, role);
    },
    onSuccess: (task) => {
      qc.invalidateQueries({ queryKey: taskKeys.workspace(workspaceId) });
      qc.invalidateQueries({ queryKey: taskKeys.detail(task.id) });
      qc.invalidateQueries({ queryKey: taskKeys.activity(task.id) });
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useBulkStatusMutation(workspaceId: string) {
  const supabase = useSupabaseBrowser();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ taskIds, status }: { taskIds: string[]; status: TaskStatus }) =>
      bulkUpdateTaskStatus(supabase, taskIds, status),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: taskKeys.workspace(workspaceId) });
      toast.success(`Updated ${vars.taskIds.length} tasks`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useBulkAssignMutation(workspaceId: string) {
  const supabase = useSupabaseBrowser();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ taskIds, assigneeId }: { taskIds: string[]; assigneeId: string | null }) =>
      bulkAssign(supabase, taskIds, assigneeId),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: taskKeys.workspace(workspaceId) });
      toast.success(`Reassigned ${vars.taskIds.length} tasks`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useBulkDeleteMutation(workspaceId: string) {
  const supabase = useSupabaseBrowser();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (taskIds: string[]) => bulkDeleteTasks(supabase, taskIds),
    onSuccess: (_, taskIds) => {
      qc.invalidateQueries({ queryKey: taskKeys.workspace(workspaceId) });
      toast.success(`Deleted ${taskIds.length} tasks`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useAddCommentMutation(taskId: string, userId: string) {
  const supabase = useSupabaseBrowser();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CommentInput) => addComment(supabase, { taskId, userId, input }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: taskKeys.comments(taskId) });
      qc.invalidateQueries({ queryKey: taskKeys.activity(taskId) });
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useDeleteUploadMutation(taskId: string) {
  const supabase = useSupabaseBrowser();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (uploadId: string) => softDeleteTaskUpload(supabase, uploadId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: taskKeys.uploads(taskId) });
      toast.success("File removed");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}
