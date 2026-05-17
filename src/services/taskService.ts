import type { SupabaseClient } from "@supabase/supabase-js";

import { canTransition } from "@/features/tasks/state-machine";
import type { CommentInput, CreateTaskInput, UpdateTaskInput } from "@/features/tasks/schemas";
import type {
  ActivityLog,
  Database,
  Task,
  TaskComment,
  TaskPriority,
  TaskStatus,
  TaskUpload,
  TaskWorkflowStage,
  TablesInsert,
  TablesUpdate,
  User,
  WorkspaceMemberRole,
} from "@/types/database";

/** Browser or server Supabase client typed against our schema. */
export type TasksClient = SupabaseClient<Database>;

export interface TaskListFilters {
  status?: TaskStatus[];
  priority?: TaskPriority[];
  workflowStage?: TaskWorkflowStage[];
  assigneeId?: string | null;
  search?: string;
  dueBefore?: string | null;
  dueAfter?: string | null;
}

export type TaskSortColumn =
  | "title"
  | "status"
  | "priority"
  | "workflow_stage"
  | "due_date"
  | "created_at"
  | "updated_at";

export interface TaskListSort {
  column: TaskSortColumn;
  direction: "asc" | "desc";
}

export interface TaskListPagination {
  page: number;
  pageSize: number;
}

export type TaskWithAssignee = Task & {
  assignee: Pick<User, "id" | "full_name" | "email" | "avatar_url"> | null;
  creator: Pick<User, "id" | "full_name" | "email" | "avatar_url"> | null;
};

export type TaskCommentWithUser = TaskComment & {
  user: Pick<User, "id" | "full_name" | "email" | "avatar_url"> | null;
};

const ASSIGNEE_FIELDS = "id, full_name, email, avatar_url";

const TASK_SELECT = `
  *,
  assignee:assigned_to (${ASSIGNEE_FIELDS}),
  creator:created_by (${ASSIGNEE_FIELDS})
` as const;

export interface ListTasksParams {
  workspaceId: string;
  filters?: TaskListFilters;
  sort?: TaskListSort;
  pagination?: TaskListPagination;
}

export interface ListTasksResult {
  tasks: TaskWithAssignee[];
  total: number;
}

export async function getTasks(
  client: TasksClient,
  params: ListTasksParams,
): Promise<ListTasksResult> {
  const {
    workspaceId,
    filters = {},
    sort = { column: "created_at", direction: "desc" },
    pagination = { page: 1, pageSize: 20 },
  } = params;

  let query = client
    .from("tasks")
    .select(TASK_SELECT, { count: "exact" })
    .eq("workspace_id", workspaceId);

  if (filters.status && filters.status.length > 0) {
    query = query.in("status", filters.status);
  }
  if (filters.priority && filters.priority.length > 0) {
    query = query.in("priority", filters.priority);
  }
  if (filters.workflowStage && filters.workflowStage.length > 0) {
    query = query.in("workflow_stage", filters.workflowStage);
  }
  if (filters.assigneeId) {
    query = query.eq("assigned_to", filters.assigneeId);
  }
  if (filters.search && filters.search.trim().length > 0) {
    const needle = filters.search.trim().replace(/[,()]/g, "");
    query = query.or(`title.ilike.%${needle}%,description.ilike.%${needle}%`);
  }
  if (filters.dueBefore) {
    query = query.lte("due_date", filters.dueBefore);
  }
  if (filters.dueAfter) {
    query = query.gte("due_date", filters.dueAfter);
  }

  const from = Math.max(0, (pagination.page - 1) * pagination.pageSize);
  const to = from + pagination.pageSize - 1;

  const { data, error, count } = await query
    .order(sort.column, { ascending: sort.direction === "asc", nullsFirst: false })
    .range(from, to);

  if (error) throw error;

  return {
    tasks: (data ?? []) as unknown as TaskWithAssignee[],
    total: count ?? 0,
  };
}

export async function getTask(
  client: TasksClient,
  taskId: string,
): Promise<TaskWithAssignee | null> {
  const { data, error } = await client
    .from("tasks")
    .select(TASK_SELECT)
    .eq("id", taskId)
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as TaskWithAssignee | null) ?? null;
}

export async function createTask(
  client: TasksClient,
  params: { workspaceId: string; createdBy: string; input: CreateTaskInput },
): Promise<TaskWithAssignee> {
  const row: TablesInsert<"tasks"> = {
    workspace_id: params.workspaceId,
    created_by: params.createdBy,
    assigned_to: params.input.assigneeId ?? null,
    title: params.input.title,
    description: params.input.description ?? null,
    priority: params.input.priority as TaskPriority,
    status: params.input.status as TaskStatus,
    workflow_stage: params.input.workflowStage as TaskWorkflowStage,
    due_date: params.input.dueDate ?? null,
  };

  const { data, error } = await client.from("tasks").insert(row).select(TASK_SELECT).single();
  if (error) throw error;
  return data as unknown as TaskWithAssignee;
}

export async function updateTask(
  client: TasksClient,
  taskId: string,
  input: UpdateTaskInput,
): Promise<TaskWithAssignee> {
  const update: TablesUpdate<"tasks"> = {};
  if (input.title !== undefined) update.title = input.title;
  if (input.description !== undefined) update.description = input.description ?? null;
  if (input.assigneeId !== undefined) update.assigned_to = input.assigneeId ?? null;
  if (input.priority !== undefined) update.priority = input.priority as TaskPriority;
  if (input.status !== undefined) update.status = input.status as TaskStatus;
  if (input.workflowStage !== undefined) {
    update.workflow_stage = input.workflowStage as TaskWorkflowStage;
  }
  if (input.dueDate !== undefined) update.due_date = input.dueDate ?? null;

  const { data, error } = await client
    .from("tasks")
    .update(update)
    .eq("id", taskId)
    .select(TASK_SELECT)
    .single();
  if (error) throw error;
  return data as unknown as TaskWithAssignee;
}

export async function deleteTask(client: TasksClient, taskId: string): Promise<void> {
  const { error } = await client.from("tasks").delete().eq("id", taskId);
  if (error) throw error;
}

export async function duplicateTask(
  client: TasksClient,
  taskId: string,
  createdBy: string,
): Promise<TaskWithAssignee> {
  const original = await getTask(client, taskId);
  if (!original) throw new Error("Task not found");

  const row: TablesInsert<"tasks"> = {
    workspace_id: original.workspace_id,
    created_by: createdBy,
    assigned_to: original.assigned_to,
    title: `${original.title} (copy)`,
    description: original.description,
    priority: original.priority,
    status: "pending",
    workflow_stage: original.workflow_stage,
    due_date: original.due_date,
  };

  const { data, error } = await client.from("tasks").insert(row).select(TASK_SELECT).single();
  if (error) throw error;
  return data as unknown as TaskWithAssignee;
}

export async function updateTaskStatus(
  client: TasksClient,
  taskId: string,
  newStatus: TaskStatus,
  role: WorkspaceMemberRole,
): Promise<TaskWithAssignee> {
  const current = await getTask(client, taskId);
  if (!current) throw new Error("Task not found");
  if (current.status !== newStatus && !canTransition(current.status, newStatus, role)) {
    throw new Error(
      `Cannot move from "${current.status ?? "unknown"}" to "${newStatus}" as ${role}.`,
    );
  }

  const update: TablesUpdate<"tasks"> = {
    status: newStatus,
    completed_at: newStatus === "completed" ? new Date().toISOString() : null,
  };

  const { data, error } = await client
    .from("tasks")
    .update(update)
    .eq("id", taskId)
    .select(TASK_SELECT)
    .single();
  if (error) throw error;
  return data as unknown as TaskWithAssignee;
}

export async function bulkUpdateTaskStatus(
  client: TasksClient,
  taskIds: string[],
  newStatus: TaskStatus,
): Promise<void> {
  if (taskIds.length === 0) return;
  const update: TablesUpdate<"tasks"> = {
    status: newStatus,
    completed_at: newStatus === "completed" ? new Date().toISOString() : null,
  };
  const { error } = await client.from("tasks").update(update).in("id", taskIds);
  if (error) throw error;
}

export async function bulkAssign(
  client: TasksClient,
  taskIds: string[],
  assigneeId: string | null,
): Promise<void> {
  if (taskIds.length === 0) return;
  const { error } = await client
    .from("tasks")
    .update({ assigned_to: assigneeId })
    .in("id", taskIds);
  if (error) throw error;
}

export async function bulkDeleteTasks(client: TasksClient, taskIds: string[]): Promise<void> {
  if (taskIds.length === 0) return;
  const { error } = await client.from("tasks").delete().in("id", taskIds);
  if (error) throw error;
}

export async function getTaskActivity(
  client: TasksClient,
  taskId: string,
  workspaceId: string,
): Promise<ActivityLog[]> {
  const { data, error } = await client
    .from("activity_logs")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("target_id", taskId)
    .eq("target_type", "task")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as ActivityLog[];
}

export async function getComments(
  client: TasksClient,
  taskId: string,
): Promise<TaskCommentWithUser[]> {
  const { data, error } = await client
    .from("task_comments")
    .select(`*, user:user_id (${ASSIGNEE_FIELDS})`)
    .eq("task_id", taskId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as TaskCommentWithUser[];
}

export async function addComment(
  client: TasksClient,
  params: { taskId: string; userId: string; input: CommentInput },
): Promise<TaskCommentWithUser> {
  const row: TablesInsert<"task_comments"> = {
    task_id: params.taskId,
    user_id: params.userId,
    comment: params.input.comment,
    is_revision_request: params.input.isRevisionRequest,
  };
  const { data, error } = await client
    .from("task_comments")
    .insert(row)
    .select(`*, user:user_id (${ASSIGNEE_FIELDS})`)
    .single();
  if (error) throw error;
  return data as unknown as TaskCommentWithUser;
}

export async function getTaskUploads(client: TasksClient, taskId: string): Promise<TaskUpload[]> {
  const { data, error } = await client
    .from("task_uploads")
    .select("*")
    .eq("task_id", taskId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as TaskUpload[];
}

export async function softDeleteTaskUpload(client: TasksClient, uploadId: string): Promise<void> {
  const { error } = await client
    .from("task_uploads")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", uploadId);
  if (error) throw error;
}
