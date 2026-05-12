"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CreateWorkspaceDialog } from "@/features/auth/components/CreateWorkspaceDialog";
import { cn } from "@/lib/utils";
import { useAuthStore, useActiveWorkspace } from "@/store/authStore";

const ROLE_LABELS = {
  owner: "Owner",
  manager: "Manager",
  creator: "Creator",
  editor: "Editor",
  uploader: "Uploader",
} as const;

export function WorkspaceSwitcher() {
  const workspaces = useAuthStore((s) => s.workspaces);
  const setActiveWorkspaceId = useAuthStore((s) => s.setActiveWorkspaceId);
  const active = useActiveWorkspace();
  const [createOpen, setCreateOpen] = useState(false);

  const triggerLabel = active?.name ?? "Select workspace";
  const triggerInitial = active?.name?.[0]?.toUpperCase() ?? "?";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            className="h-11 w-full justify-between gap-2 border-border bg-card px-2.5 text-left"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/20 text-xs font-semibold text-primary">
                {triggerInitial}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium">{triggerLabel}</span>
                {active ? (
                  <span className="truncate text-[10px] uppercase tracking-wider text-muted-foreground">
                    {ROLE_LABELS[active.role]}
                  </span>
                ) : null}
              </span>
            </span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-[224px]">
          <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
          {workspaces.length === 0 ? (
            <p className="px-2 py-1.5 text-xs text-muted-foreground">No workspaces yet.</p>
          ) : (
            workspaces.map((workspace) => {
              const isActive = workspace.id === active?.id;
              return (
                <DropdownMenuItem
                  key={workspace.id}
                  onSelect={() => setActiveWorkspaceId(workspace.id)}
                  className={cn(
                    "flex items-center justify-between gap-2",
                    isActive && "bg-accent/60",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/15 text-[10px] font-semibold text-primary">
                      {workspace.name[0]?.toUpperCase() ?? "?"}
                    </span>
                    <span className="truncate text-sm">{workspace.name}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <Badge variant={isActive ? "default" : "muted"}>
                      {ROLE_LABELS[workspace.role]}
                    </Badge>
                    {isActive ? <Check className="h-3.5 w-3.5 text-primary" /> : null}
                  </span>
                </DropdownMenuItem>
              );
            })
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setCreateOpen(true)} className="text-primary">
            <Plus className="h-4 w-4" />
            Create workspace
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  );
}
