import { cn } from "@/lib/utils";
import type { TaskPriority } from "@/types/database";

import { TASK_PRIORITY_LABELS } from "../constants";

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  low: "bg-zinc-500/15 text-zinc-300 ring-1 ring-inset ring-zinc-500/30",
  medium: "bg-blue-500/15 text-blue-300 ring-1 ring-inset ring-blue-500/30",
  high: "bg-orange-500/15 text-orange-300 ring-1 ring-inset ring-orange-500/30",
  urgent: "bg-rose-500/15 text-rose-300 ring-1 ring-inset ring-rose-500/30",
};

interface Props {
  priority: TaskPriority;
  className?: string;
}

export function TaskPriorityBadge({ priority, className }: Props) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
        PRIORITY_STYLES[priority],
        className,
      )}
    >
      {TASK_PRIORITY_LABELS[priority]}
    </span>
  );
}
