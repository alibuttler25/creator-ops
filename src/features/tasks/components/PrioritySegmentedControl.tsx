"use client";

import { cn } from "@/lib/utils";
import type { TaskPriority } from "@/types/database";

import { TASK_PRIORITIES, TASK_PRIORITY_LABELS } from "../constants";

const STYLES: Record<TaskPriority, string> = {
  low: "data-[active=true]:bg-zinc-500/20 data-[active=true]:text-zinc-100",
  medium: "data-[active=true]:bg-blue-500/20 data-[active=true]:text-blue-100",
  high: "data-[active=true]:bg-orange-500/20 data-[active=true]:text-orange-100",
  urgent: "data-[active=true]:bg-rose-500/20 data-[active=true]:text-rose-100",
};

interface Props {
  value: TaskPriority;
  onChange: (value: TaskPriority) => void;
  disabled?: boolean;
}

export function PrioritySegmentedControl({ value, onChange, disabled }: Props) {
  return (
    <div
      role="radiogroup"
      aria-label="Priority"
      className="inline-flex w-full rounded-md border border-border bg-muted/30 p-1"
    >
      {TASK_PRIORITIES.map((p) => {
        const active = p === value;
        return (
          <button
            type="button"
            key={p}
            role="radio"
            aria-checked={active}
            data-active={active}
            disabled={disabled}
            onClick={() => onChange(p)}
            className={cn(
              "flex-1 rounded px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50",
              STYLES[p],
            )}
          >
            {TASK_PRIORITY_LABELS[p]}
          </button>
        );
      })}
    </div>
  );
}
