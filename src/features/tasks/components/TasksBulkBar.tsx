"use client";

import { Loader2, Trash2, UserCheck, Wand2, X } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useBulkAssignMutation,
  useBulkDeleteMutation,
  useBulkStatusMutation,
} from "@/features/tasks/hooks/useTaskMutations";
import { TASK_STATUSES, TASK_STATUS_LABELS } from "@/features/tasks/constants";
import { initials } from "@/features/tasks/format";

import type { MemberOption } from "../hooks/useTaskQueries";

interface Props {
  workspaceId: string;
  selectedIds: string[];
  members: MemberOption[];
  onClear: () => void;
}

export function TasksBulkBar({ workspaceId, selectedIds, members, onClear }: Props) {
  const bulkStatus = useBulkStatusMutation(workspaceId);
  const bulkAssign = useBulkAssignMutation(workspaceId);
  const bulkDelete = useBulkDeleteMutation(workspaceId);

  if (selectedIds.length === 0) return null;

  const pending = bulkStatus.isPending || bulkAssign.isPending || bulkDelete.isPending;

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/30 px-3 py-2 text-sm">
      <span className="font-medium">{selectedIds.length} selected</span>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" disabled={pending}>
            <Wand2 className="mr-1.5 h-3.5 w-3.5" />
            Change status
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuLabel>Set status</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {TASK_STATUSES.map((s) => (
            <DropdownMenuItem
              key={s}
              onSelect={() =>
                bulkStatus.mutate(
                  { taskIds: selectedIds, status: s },
                  { onSuccess: () => onClear() },
                )
              }
            >
              {TASK_STATUS_LABELS[s]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" disabled={pending}>
            <UserCheck className="mr-1.5 h-3.5 w-3.5" />
            Assign
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="max-h-72 overflow-y-auto">
          <DropdownMenuLabel>Assign to</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() =>
              bulkAssign.mutate(
                { taskIds: selectedIds, assigneeId: null },
                { onSuccess: () => onClear() },
              )
            }
          >
            Unassigned
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {members.map((m) => (
            <DropdownMenuItem
              key={m.id}
              onSelect={() =>
                bulkAssign.mutate(
                  { taskIds: selectedIds, assigneeId: m.id },
                  { onSuccess: () => onClear() },
                )
              }
            >
              <Avatar className="mr-2 h-5 w-5">
                <AvatarImage src={m.avatar_url ?? undefined} alt="" />
                <AvatarFallback className="text-[10px]">{initials(m.full_name)}</AvatarFallback>
              </Avatar>
              {m.full_name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <Button
        variant="outline"
        size="sm"
        className="text-rose-300"
        disabled={pending}
        onClick={() => bulkDelete.mutate(selectedIds, { onSuccess: () => onClear() })}
      >
        {bulkDelete.isPending ? (
          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
        ) : (
          <Trash2 className="mr-1.5 h-3.5 w-3.5" />
        )}
        Delete
      </Button>

      <Button variant="ghost" size="sm" onClick={onClear}>
        <X className="mr-1.5 h-3.5 w-3.5" />
        Clear selection
      </Button>
    </div>
  );
}
