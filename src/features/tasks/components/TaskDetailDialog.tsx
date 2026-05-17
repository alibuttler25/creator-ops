"use client";

import { CalendarClock, ListChecks, UserCircle2 } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useTaskQuery } from "@/features/tasks/hooks/useTaskQueries";
import {
  formatDueDate,
  formatRelative,
  initials,
  isOverdue,
  workflowStageLabel,
} from "@/features/tasks/format";
import { cn } from "@/lib/utils";
import type { WorkspaceMemberRole } from "@/types/database";

import { ActivityTimeline } from "./ActivityTimeline";
import { ApprovalControls } from "./ApprovalControls";
import { CommentsSection } from "./CommentsSection";
import { StatusTransitionMenu } from "./StatusTransitionMenu";
import { TaskPriorityBadge } from "./TaskPriorityBadge";
import { TaskStatusBadge } from "./TaskStatusBadge";
import { UploadsSection } from "./UploadsSection";

interface Props {
  taskId: string | null;
  workspaceId: string;
  userId: string;
  role: WorkspaceMemberRole | null;
  onOpenChange: (open: boolean) => void;
}

export function TaskDetailDialog({ taskId, workspaceId, userId, role, onOpenChange }: Props) {
  const task = useTaskQuery(taskId);
  const open = Boolean(taskId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        {task.isLoading || !task.data ? (
          <div className="space-y-3">
            <Skeleton className="h-7 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <div className="space-y-5">
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2 text-xl">
                {task.data.title}
                <TaskStatusBadge status={task.data.status ?? "pending"} />
                <TaskPriorityBadge priority={task.data.priority ?? "medium"} />
              </DialogTitle>
            </DialogHeader>

            <div className="flex flex-wrap items-center gap-2">
              <StatusTransitionMenu
                taskId={task.data.id}
                workspaceId={workspaceId}
                status={task.data.status ?? "pending"}
                role={role}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-md border border-border bg-muted/20 p-3 sm:grid-cols-2">
              <Meta
                icon={<UserCircle2 className="h-4 w-4" />}
                label="Assignee"
                value={
                  task.data.assignee ? (
                    <span className="flex items-center gap-2">
                      <Avatar className="h-5 w-5">
                        <AvatarImage src={task.data.assignee.avatar_url ?? undefined} alt="" />
                        <AvatarFallback className="text-[10px]">
                          {initials(task.data.assignee.full_name)}
                        </AvatarFallback>
                      </Avatar>
                      {task.data.assignee.full_name}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Unassigned</span>
                  )
                }
              />
              <Meta
                icon={<CalendarClock className="h-4 w-4" />}
                label="Due date"
                value={
                  <span
                    className={cn(
                      isOverdue(task.data.due_date, task.data.status ?? "pending") &&
                        "text-rose-400",
                    )}
                  >
                    {formatDueDate(task.data.due_date)}
                  </span>
                }
              />
              <Meta
                icon={<ListChecks className="h-4 w-4" />}
                label="Workflow stage"
                value={workflowStageLabel(task.data.workflow_stage)}
              />
              <Meta
                icon={<UserCircle2 className="h-4 w-4" />}
                label="Created by"
                value={
                  task.data.creator ? (
                    <span className="flex items-center gap-2">
                      <Avatar className="h-5 w-5">
                        <AvatarImage src={task.data.creator.avatar_url ?? undefined} alt="" />
                        <AvatarFallback className="text-[10px]">
                          {initials(task.data.creator.full_name)}
                        </AvatarFallback>
                      </Avatar>
                      {task.data.creator.full_name}
                      <span className="text-muted-foreground">
                        · {formatRelative(task.data.created_at)}
                      </span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )
                }
              />
            </div>

            {task.data.description ? (
              <div>
                <h3 className="mb-1 text-sm font-semibold">Description</h3>
                <p className="whitespace-pre-wrap text-sm text-foreground/90">
                  {task.data.description}
                </p>
              </div>
            ) : null}

            <ApprovalControls
              taskId={task.data.id}
              workspaceId={workspaceId}
              status={task.data.status ?? "pending"}
              role={role}
            />

            <Separator />

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <CommentsSection
                taskId={task.data.id}
                userId={userId}
                canRequestRevision={role === "owner" || role === "manager"}
              />
              <div className="space-y-6">
                <UploadsSection taskId={task.data.id} />
                <Separator />
                <ActivityTimeline taskId={task.data.id} workspaceId={workspaceId} />
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface MetaProps {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}

function Meta({ icon, label, value }: MetaProps) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 text-muted-foreground">{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
        <div className="mt-0.5 text-sm">{value}</div>
      </div>
    </div>
  );
}
