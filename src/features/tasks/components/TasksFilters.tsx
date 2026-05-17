"use client";

import { Filter, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  TASK_WORKFLOW_STAGES,
  TASK_WORKFLOW_STAGE_LABELS,
} from "@/features/tasks/constants";
import type { TaskListFilters } from "@/services/taskService";
import type { TaskPriority, TaskStatus, TaskWorkflowStage } from "@/types/database";

import { AssigneePicker } from "./AssigneePicker";
import { DueDatePicker } from "./DueDatePicker";
import type { MemberOption } from "../hooks/useTaskQueries";

interface Props {
  filters: TaskListFilters;
  onChange: (next: TaskListFilters) => void;
  members: MemberOption[];
}

export function TasksFilters({ filters, onChange, members }: Props) {
  const activeCount =
    (filters.status?.length ?? 0) +
    (filters.priority?.length ?? 0) +
    (filters.workflowStage?.length ?? 0) +
    (filters.assigneeId ? 1 : 0) +
    (filters.dueBefore ? 1 : 0) +
    (filters.dueAfter ? 1 : 0);

  function toggleStatus(s: TaskStatus) {
    const cur = filters.status ?? [];
    onChange({
      ...filters,
      status: cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s],
    });
  }
  function togglePriority(p: TaskPriority) {
    const cur = filters.priority ?? [];
    onChange({
      ...filters,
      priority: cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p],
    });
  }
  function toggleStage(s: TaskWorkflowStage) {
    const cur = filters.workflowStage ?? [];
    onChange({
      ...filters,
      workflowStage: cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s],
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm">
            <Filter className="mr-1.5 h-3.5 w-3.5" />
            Status
            {(filters.status?.length ?? 0) > 0 ? (
              <span className="ml-1.5 rounded bg-primary/20 px-1.5 text-xs text-primary">
                {filters.status?.length}
              </span>
            ) : null}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-48">
          <DropdownMenuLabel>Status</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {TASK_STATUSES.map((s) => (
            <DropdownMenuCheckboxItem
              key={s}
              checked={filters.status?.includes(s) ?? false}
              onCheckedChange={() => toggleStatus(s)}
            >
              {TASK_STATUS_LABELS[s]}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm">
            Priority
            {(filters.priority?.length ?? 0) > 0 ? (
              <span className="ml-1.5 rounded bg-primary/20 px-1.5 text-xs text-primary">
                {filters.priority?.length}
              </span>
            ) : null}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-40">
          <DropdownMenuLabel>Priority</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {TASK_PRIORITIES.map((p) => (
            <DropdownMenuCheckboxItem
              key={p}
              checked={filters.priority?.includes(p) ?? false}
              onCheckedChange={() => togglePriority(p)}
            >
              {TASK_PRIORITY_LABELS[p]}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm">
            Stage
            {(filters.workflowStage?.length ?? 0) > 0 ? (
              <span className="ml-1.5 rounded bg-primary/20 px-1.5 text-xs text-primary">
                {filters.workflowStage?.length}
              </span>
            ) : null}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-48">
          <DropdownMenuLabel>Workflow stage</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {TASK_WORKFLOW_STAGES.map((s) => (
            <DropdownMenuCheckboxItem
              key={s}
              checked={filters.workflowStage?.includes(s) ?? false}
              onCheckedChange={() => toggleStage(s)}
            >
              {TASK_WORKFLOW_STAGE_LABELS[s]}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <div className="w-[200px]">
        <AssigneePicker
          value={filters.assigneeId ?? null}
          onChange={(v) => onChange({ ...filters, assigneeId: v })}
          members={members}
          placeholder="Any assignee"
        />
      </div>

      <div className="w-[200px]">
        <DueDatePicker
          value={filters.dueBefore ?? null}
          onChange={(v) => onChange({ ...filters, dueBefore: v })}
          placeholder="Due before"
        />
      </div>

      {activeCount > 0 ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            onChange({
              status: [],
              priority: [],
              workflowStage: [],
              assigneeId: null,
              dueBefore: null,
              dueAfter: null,
              search: filters.search,
            })
          }
        >
          <X className="mr-1.5 h-3.5 w-3.5" />
          Clear ({activeCount})
        </Button>
      ) : null}
    </div>
  );
}
