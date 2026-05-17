"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCreateTaskMutation } from "@/features/tasks/hooks/useTaskMutations";
import { useWorkspaceMembersQuery } from "@/features/tasks/hooks/useTaskQueries";
import {
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  TASK_WORKFLOW_STAGES,
  TASK_WORKFLOW_STAGE_LABELS,
} from "@/features/tasks/constants";
import { createTaskSchema, type CreateTaskInput } from "@/features/tasks/schemas";
import type { TaskPriority, TaskStatus, TaskWorkflowStage } from "@/types/database";

import { AssigneePicker } from "./AssigneePicker";
import { AttachmentUploader, type PendingAttachment } from "./AttachmentUploader";
import { DueDatePicker } from "./DueDatePicker";
import { PrioritySegmentedControl } from "./PrioritySegmentedControl";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  userId: string;
}

const DEFAULTS: CreateTaskInput = {
  title: "",
  description: "",
  assigneeId: null,
  priority: "medium" as TaskPriority,
  status: "pending" as TaskStatus,
  workflowStage: "idea" as TaskWorkflowStage,
  dueDate: null,
};

export function CreateTaskDialog({ open, onOpenChange, workspaceId, userId }: Props) {
  const members = useWorkspaceMembersQuery(workspaceId);
  const createTask = useCreateTaskMutation({ workspaceId, userId });
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [createdTaskId, setCreatedTaskId] = useState<string | null>(null);

  const form = useForm<CreateTaskInput>({
    resolver: zodResolver(createTaskSchema),
    defaultValues: DEFAULTS,
  });

  useEffect(() => {
    if (!open) {
      form.reset(DEFAULTS);
      setAttachments([]);
      setCreatedTaskId(null);
    }
  }, [open, form]);

  async function onSubmit(values: CreateTaskInput) {
    const task = await createTask.mutateAsync(values);
    setCreatedTaskId(task.id);
    if (attachments.length === 0) {
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create task</DialogTitle>
          <DialogDescription>Add a new task to the workspace.</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="What needs to get done?" autoFocus {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Add context, references, links…"
                      rows={4}
                      {...field}
                      value={field.value ?? ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="assigneeId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Assignee</FormLabel>
                    <FormControl>
                      <AssigneePicker
                        value={field.value ?? null}
                        onChange={(v) => field.onChange(v)}
                        members={members.data ?? []}
                        disabled={members.isLoading}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="dueDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Due date</FormLabel>
                    <FormControl>
                      <DueDatePicker
                        value={field.value ?? null}
                        onChange={(v) => field.onChange(v)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="priority"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Priority</FormLabel>
                  <FormControl>
                    <PrioritySegmentedControl
                      value={field.value as TaskPriority}
                      onChange={(v) => field.onChange(v)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="workflowStage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Workflow stage</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {TASK_WORKFLOW_STAGES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {TASK_WORKFLOW_STAGE_LABELS[s]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {TASK_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {TASK_STATUS_LABELS[s]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div>
              <FormLabel className="mb-2 inline-block">Attachments</FormLabel>
              <AttachmentUploader
                taskId={createdTaskId}
                attachments={attachments}
                onChange={setAttachments}
              />
              {!createdTaskId ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  Save the task to enable uploads. Files are stored on Cloudflare R2.
                </p>
              ) : null}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                disabled={createTask.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createTask.isPending}>
                {createTask.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {createdTaskId ? "Done" : "Create task"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
