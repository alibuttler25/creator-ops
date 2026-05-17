"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, Copy, MoreHorizontal, Trash2 } from "lucide-react";
import { useMemo } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useDeleteTaskMutation,
  useDuplicateTaskMutation,
} from "@/features/tasks/hooks/useTaskMutations";
import { formatDueDate, initials, isOverdue, workflowStageLabel } from "@/features/tasks/format";
import { cn } from "@/lib/utils";
import type { TaskSortColumn, TaskWithAssignee } from "@/services/taskService";

import { TaskPriorityBadge } from "./TaskPriorityBadge";
import { TaskStatusBadge } from "./TaskStatusBadge";

interface Props {
  tasks: TaskWithAssignee[];
  workspaceId: string;
  userId: string;
  sortColumn: TaskSortColumn;
  sortDirection: "asc" | "desc";
  onSort: (column: TaskSortColumn) => void;
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onSelectAll: (ids: string[]) => void;
  onOpenTask: (id: string) => void;
}

export function TasksTable({
  tasks,
  workspaceId,
  userId,
  sortColumn,
  sortDirection,
  onSort,
  selectedIds,
  onToggleSelect,
  onSelectAll,
  onOpenTask,
}: Props) {
  const deleteTask = useDeleteTaskMutation(workspaceId);
  const duplicateTask = useDuplicateTaskMutation({ workspaceId, userId });

  const allIds = useMemo(() => tasks.map((t) => t.id), [tasks]);
  const allSelected = allIds.length > 0 && allIds.every((id) => selectedIds.includes(id));
  const someSelected = !allSelected && allIds.some((id) => selectedIds.includes(id));

  function header(label: string, column: TaskSortColumn | null) {
    if (!column) return label;
    const active = sortColumn === column;
    const Icon = !active ? ArrowUpDown : sortDirection === "asc" ? ArrowUp : ArrowDown;
    return (
      <button
        type="button"
        onClick={() => onSort(column)}
        className={cn(
          "inline-flex items-center gap-1 text-xs font-medium uppercase tracking-wide",
          active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
        )}
      >
        {label}
        <Icon className="h-3 w-3" />
      </button>
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-border bg-muted/10">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-8">
              <Checkbox
                checked={allSelected ? true : someSelected ? "indeterminate" : false}
                onCheckedChange={(value) => {
                  if (value) onSelectAll(allIds);
                  else onSelectAll([]);
                }}
                aria-label="Select all tasks"
              />
            </TableHead>
            <TableHead>{header("Title", "title")}</TableHead>
            <TableHead className="w-[180px]">Assignee</TableHead>
            <TableHead className="w-[140px]">{header("Status", "status")}</TableHead>
            <TableHead className="w-[110px]">{header("Priority", "priority")}</TableHead>
            <TableHead className="w-[140px]">{header("Stage", "workflow_stage")}</TableHead>
            <TableHead className="w-[180px]">{header("Due date", "due_date")}</TableHead>
            <TableHead className="w-12" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {tasks.length === 0 ? (
            <TableRow>
              <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                No tasks. Create your first task to get started.
              </TableCell>
            </TableRow>
          ) : (
            tasks.map((t) => {
              const selected = selectedIds.includes(t.id);
              return (
                <TableRow
                  key={t.id}
                  data-state={selected ? "selected" : undefined}
                  className="group"
                >
                  <TableCell>
                    <Checkbox
                      checked={selected}
                      onCheckedChange={() => onToggleSelect(t.id)}
                      aria-label={`Select ${t.title}`}
                    />
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => onOpenTask(t.id)}
                      className="text-left font-medium text-foreground hover:underline"
                    >
                      {t.title}
                    </button>
                    {t.description ? (
                      <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                        {t.description}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    {t.assignee ? (
                      <span className="flex items-center gap-2">
                        <Avatar className="h-6 w-6">
                          <AvatarImage src={t.assignee.avatar_url ?? undefined} alt="" />
                          <AvatarFallback className="text-[10px]">
                            {initials(t.assignee.full_name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="truncate text-sm">{t.assignee.full_name}</span>
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Unassigned</span>
                    )}
                  </TableCell>
                  <TableCell>{t.status ? <TaskStatusBadge status={t.status} /> : null}</TableCell>
                  <TableCell>
                    {t.priority ? <TaskPriorityBadge priority={t.priority} /> : null}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {workflowStageLabel(t.workflow_stage)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "text-sm",
                      isOverdue(t.due_date, t.status ?? "pending")
                        ? "text-rose-400"
                        : "text-muted-foreground",
                    )}
                  >
                    {formatDueDate(t.due_date)}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 opacity-0 group-hover:opacity-100 data-[state=open]:opacity-100"
                          aria-label="Task actions"
                        >
                          <MoreHorizontal className="h-3.5 w-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => onOpenTask(t.id)}>Open</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => duplicateTask.mutate(t.id)}>
                          <Copy className="mr-2 h-3.5 w-3.5" />
                          Duplicate
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-rose-400 focus:text-rose-300"
                          onSelect={() => deleteTask.mutate(t.id)}
                        >
                          <Trash2 className="mr-2 h-3.5 w-3.5" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}
