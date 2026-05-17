import { z } from "zod";

import { TASK_PRIORITIES, TASK_STATUSES, TASK_WORKFLOW_STAGES } from "@/features/tasks/constants";

export const createTaskSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  description: z.string().max(10_000).optional().nullable(),
  assigneeId: z.string().uuid().optional().nullable(),
  priority: z.enum(TASK_PRIORITIES as readonly [string, ...string[]]),
  status: z.enum(TASK_STATUSES as readonly [string, ...string[]]),
  workflowStage: z.enum(TASK_WORKFLOW_STAGES as readonly [string, ...string[]]),
  dueDate: z.string().datetime({ offset: true }).optional().nullable(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;

export const updateTaskSchema = createTaskSchema.partial();

export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

export const commentSchema = z.object({
  comment: z.string().min(1, "Comment is required").max(5_000),
  isRevisionRequest: z.boolean().default(false),
});

export type CommentInput = z.infer<typeof commentSchema>;
