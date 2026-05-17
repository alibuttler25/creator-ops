"use client";

import { ChevronDown, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUpdateTaskStatusMutation } from "@/features/tasks/hooks/useTaskMutations";
import { getAllowedTransitions } from "@/features/tasks/state-machine";
import type { TaskStatus, WorkspaceMemberRole } from "@/types/database";

interface Props {
  taskId: string;
  workspaceId: string;
  status: TaskStatus;
  role: WorkspaceMemberRole | null;
}

export function StatusTransitionMenu({ taskId, workspaceId, status, role }: Props) {
  const mutation = useUpdateTaskStatusMutation(workspaceId, role);
  const transitions = getAllowedTransitions(status, role);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={!role}>
          {mutation.isPending ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
          Change status
          <ChevronDown className="ml-1.5 h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Move task to…</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {transitions.length === 0 ? (
          <DropdownMenuItem disabled>No transitions available</DropdownMenuItem>
        ) : (
          transitions.map((t) => (
            <DropdownMenuItem key={t.to} onSelect={() => mutation.mutate({ taskId, status: t.to })}>
              {t.label}
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
