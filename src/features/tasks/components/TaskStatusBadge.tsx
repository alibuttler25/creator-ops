import { cn } from "@/lib/utils";
import type { TaskStatus } from "@/types/database";

import { TASK_STATUS_LABELS } from "../constants";

const STATUS_STYLES: Record<TaskStatus, string> = {
  pending: "bg-zinc-500/15 text-zinc-300 ring-1 ring-inset ring-zinc-500/30",
  in_progress: "bg-blue-500/15 text-blue-300 ring-1 ring-inset ring-blue-500/30",
  review: "bg-purple-500/15 text-purple-300 ring-1 ring-inset ring-purple-500/30",
  revision_needed: "bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/30",
  approved: "bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/30",
  upload_ready: "bg-cyan-500/15 text-cyan-300 ring-1 ring-inset ring-cyan-500/30",
  completed: "bg-emerald-500/20 text-emerald-200 ring-1 ring-inset ring-emerald-500/40",
  blocked: "bg-rose-500/15 text-rose-300 ring-1 ring-inset ring-rose-500/30",
  cancelled: "bg-zinc-600/15 text-zinc-400 ring-1 ring-inset ring-zinc-600/30 line-through",
};

interface Props {
  status: TaskStatus;
  className?: string;
}

export function TaskStatusBadge({ status, className }: Props) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
        STATUS_STYLES[status],
        className,
      )}
    >
      {TASK_STATUS_LABELS[status]}
    </span>
  );
}
