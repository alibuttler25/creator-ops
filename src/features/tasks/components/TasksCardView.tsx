"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { formatDueDate, initials, isOverdue, workflowStageLabel } from "@/features/tasks/format";
import { cn } from "@/lib/utils";
import type { TaskWithAssignee } from "@/services/taskService";

import { TaskPriorityBadge } from "./TaskPriorityBadge";
import { TaskStatusBadge } from "./TaskStatusBadge";

interface Props {
  tasks: TaskWithAssignee[];
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onOpenTask: (id: string) => void;
}

export function TasksCardView({ tasks, selectedIds, onToggleSelect, onOpenTask }: Props) {
  if (tasks.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-border bg-muted/10 py-12 text-center text-sm text-muted-foreground">
        No tasks. Create your first task to get started.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {tasks.map((t) => {
        const selected = selectedIds.includes(t.id);
        return (
          <Card
            key={t.id}
            className={cn(
              "cursor-pointer transition-colors hover:border-primary/40",
              selected && "border-primary/60 ring-1 ring-primary/30",
            )}
            onClick={() => onOpenTask(t.id)}
          >
            <CardHeader className="flex flex-row items-start gap-2 space-y-0 pb-2">
              <div onClick={(e) => e.stopPropagation()}>
                <Checkbox
                  checked={selected}
                  onCheckedChange={() => onToggleSelect(t.id)}
                  aria-label={`Select ${t.title}`}
                />
              </div>
              <CardTitle className="line-clamp-2 flex-1 text-sm">{t.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {t.status ? <TaskStatusBadge status={t.status} /> : null}
                {t.priority ? <TaskPriorityBadge priority={t.priority} /> : null}
              </div>
              <p className="text-muted-foreground">
                Stage · {workflowStageLabel(t.workflow_stage)}
              </p>
              <p
                className={cn(
                  isOverdue(t.due_date, t.status ?? "pending")
                    ? "text-rose-400"
                    : "text-muted-foreground",
                )}
              >
                {formatDueDate(t.due_date)}
              </p>
              <div className="flex items-center justify-between pt-1">
                {t.assignee ? (
                  <span className="flex items-center gap-1.5">
                    <Avatar className="h-5 w-5">
                      <AvatarImage src={t.assignee.avatar_url ?? undefined} alt="" />
                      <AvatarFallback className="text-[10px]">
                        {initials(t.assignee.full_name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="truncate text-foreground/90">{t.assignee.full_name}</span>
                  </span>
                ) : (
                  <span className="text-muted-foreground">Unassigned</span>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
