"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { taskKeys } from "@/features/tasks/hooks/queryKeys";
import { createClient } from "@/lib/supabase/client";
import {
  getComments,
  getTask,
  getTaskActivity,
  getTaskUploads,
  getTasks,
  type ListTasksParams,
} from "@/services/taskService";
import type { Database, WorkspaceMemberRole } from "@/types/database";

const ASSIGNEE_FIELDS = "id, full_name, email, avatar_url";

export interface MemberOption {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  role: WorkspaceMemberRole;
}

export function useSupabaseBrowser() {
  return useMemo(() => createClient(), []);
}

export function useTasksQuery(params: ListTasksParams, enabled = true) {
  const supabase = useSupabaseBrowser();
  return useQuery({
    queryKey: taskKeys.list(params.workspaceId, {
      filters: params.filters,
      sort: params.sort,
      pagination: params.pagination,
    }),
    queryFn: () => getTasks(supabase, params),
    enabled: enabled && Boolean(params.workspaceId),
  });
}

export function useTaskQuery(taskId: string | null) {
  const supabase = useSupabaseBrowser();
  return useQuery({
    queryKey: taskKeys.detail(taskId ?? "none"),
    queryFn: () => getTask(supabase, taskId as string),
    enabled: Boolean(taskId),
  });
}

export function useTaskCommentsQuery(taskId: string | null) {
  const supabase = useSupabaseBrowser();
  return useQuery({
    queryKey: taskKeys.comments(taskId ?? "none"),
    queryFn: () => getComments(supabase, taskId as string),
    enabled: Boolean(taskId),
  });
}

export function useTaskUploadsQuery(taskId: string | null) {
  const supabase = useSupabaseBrowser();
  return useQuery({
    queryKey: taskKeys.uploads(taskId ?? "none"),
    queryFn: () => getTaskUploads(supabase, taskId as string),
    enabled: Boolean(taskId),
  });
}

export function useTaskActivityQuery(taskId: string | null, workspaceId: string | null) {
  const supabase = useSupabaseBrowser();
  return useQuery({
    queryKey: taskKeys.activity(taskId ?? "none"),
    queryFn: () => getTaskActivity(supabase, taskId as string, workspaceId as string),
    enabled: Boolean(taskId && workspaceId),
  });
}

type MemberRow = {
  role: WorkspaceMemberRole;
  user: Database["public"]["Tables"]["users"]["Row"] | null;
};

export function useWorkspaceMembersQuery(workspaceId: string | null) {
  const supabase = useSupabaseBrowser();
  return useQuery({
    queryKey: taskKeys.members(workspaceId ?? "none"),
    queryFn: async (): Promise<MemberOption[]> => {
      const { data, error } = await supabase
        .from("workspace_members")
        .select(`role, user:user_id (${ASSIGNEE_FIELDS})`)
        .eq("workspace_id", workspaceId as string);
      if (error) throw error;
      return ((data ?? []) as unknown as MemberRow[])
        .filter((row): row is MemberRow & { user: NonNullable<MemberRow["user"]> } =>
          Boolean(row.user),
        )
        .map((row) => ({
          id: row.user.id,
          full_name: row.user.full_name,
          email: row.user.email,
          avatar_url: row.user.avatar_url,
          role: row.role,
        }));
    },
    enabled: Boolean(workspaceId),
  });
}
