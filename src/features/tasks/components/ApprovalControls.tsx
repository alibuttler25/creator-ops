"use client";

import { Check, Loader2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useUpdateTaskStatusMutation } from "@/features/tasks/hooks/useTaskMutations";
import type { TaskStatus, WorkspaceMemberRole } from "@/types/database";

interface Props {
  taskId: string;
  workspaceId: string;
  status: TaskStatus;
  role: WorkspaceMemberRole | null;
}

export function ApprovalControls({ taskId, workspaceId, status, role }: Props) {
  const mutation = useUpdateTaskStatusMutation(workspaceId, role);
  const isManager = role === "owner" || role === "manager";

  if (!isManager) return null;
  if (status !== "review") return null;

  const pending = mutation.isPending;

  return (
    <div className="flex flex-wrap gap-2 rounded-md border border-border bg-muted/20 p-3">
      <Button
        type="button"
        size="sm"
        className="bg-emerald-600 text-white hover:bg-emerald-500"
        disabled={pending}
        onClick={() => mutation.mutate({ taskId, status: "approved" })}
      >
        {pending ? (
          <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
        ) : (
          <Check className="mr-2 h-3.5 w-3.5" />
        )}
        Approve
      </Button>
      <Button
        type="button"
        size="sm"
        className="bg-amber-600 text-white hover:bg-amber-500"
        disabled={pending}
        onClick={() => mutation.mutate({ taskId, status: "revision_needed" })}
      >
        Request revision
      </Button>
      <Button
        type="button"
        size="sm"
        className="bg-rose-600 text-white hover:bg-rose-500"
        disabled={pending}
        onClick={() => mutation.mutate({ taskId, status: "cancelled" })}
      >
        <X className="mr-2 h-3.5 w-3.5" />
        Reject
      </Button>
    </div>
  );
}
