"use client";

import { Loader2 } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";

import { TASKS_PAGE_SIZE } from "@/features/tasks/constants";
import { downloadCsv, tasksToCsv } from "@/features/tasks/csv";
import { useTasksRealtime } from "@/features/tasks/hooks/useTasksRealtime";
import { useTasksQuery, useWorkspaceMembersQuery } from "@/features/tasks/hooks/useTaskQueries";
import { useActiveWorkspace, useAuthStore } from "@/store/authStore";
import { useTaskStore } from "@/store/taskStore";
import type { TaskSortColumn } from "@/services/taskService";

import { CreateTaskDialog } from "./CreateTaskDialog";
import { TaskDetailDialog } from "./TaskDetailDialog";
import { TasksBulkBar } from "./TasksBulkBar";
import { TasksCardView } from "./TasksCardView";
import { TasksPagination } from "./TasksPagination";
import { TasksTable } from "./TasksTable";
import { TasksTopBar } from "./TasksTopBar";

export function TasksScreen() {
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const activeWorkspace = useActiveWorkspace();
  const workspaceId = activeWorkspace?.id ?? null;
  const role = activeWorkspace?.role ?? null;

  const view = useTaskStore((s) => s.view);
  const filters = useTaskStore((s) => s.filters);
  const search = useTaskStore((s) => s.search);
  const selectedIds = useTaskStore((s) => s.selectedIds);
  const toggleSelected = useTaskStore((s) => s.toggleSelected);
  const setSelectedIds = useTaskStore((s) => s.setSelectedIds);
  const clearSelected = useTaskStore((s) => s.clearSelected);

  const [page, setPage] = useState(1);
  const [sortColumn, setSortColumn] = useState<TaskSortColumn>("created_at");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [createOpen, setCreateOpen] = useState(false);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);

  const params = useMemo(
    () => ({
      workspaceId: workspaceId ?? "",
      filters: { ...filters, search: search.trim() || undefined },
      sort: { column: sortColumn, direction: sortDirection },
      pagination: { page, pageSize: TASKS_PAGE_SIZE },
    }),
    [workspaceId, filters, search, sortColumn, sortDirection, page],
  );

  const tasks = useTasksQuery(params, Boolean(workspaceId));
  const members = useWorkspaceMembersQuery(workspaceId);

  useTasksRealtime(workspaceId);

  const onSort = useCallback(
    (column: TaskSortColumn) => {
      if (sortColumn === column) {
        setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
      } else {
        setSortColumn(column);
        setSortDirection("asc");
      }
    },
    [sortColumn],
  );

  const onExport = useCallback(() => {
    if (!tasks.data) return;
    if (tasks.data.tasks.length === 0) {
      toast.info("No tasks to export.");
      return;
    }
    const csv = tasksToCsv(tasks.data.tasks);
    downloadCsv(`tasks-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  }, [tasks.data]);

  if (!workspaceId || !userId) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        Select or create a workspace to manage tasks.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
        <p className="text-sm text-muted-foreground">
          Coordinate everything that needs to ship in {activeWorkspace?.name ?? "this workspace"}.
        </p>
      </div>

      <TasksTopBar
        members={members.data ?? []}
        onCreate={() => setCreateOpen(true)}
        onExport={onExport}
        exporting={tasks.isLoading}
      />

      <TasksBulkBar
        workspaceId={workspaceId}
        selectedIds={selectedIds}
        members={members.data ?? []}
        onClear={clearSelected}
      />

      {tasks.isLoading && !tasks.data ? (
        <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading tasks…
        </div>
      ) : tasks.error ? (
        <div className="rounded-md border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-300">
          Failed to load tasks: {(tasks.error as Error).message}
        </div>
      ) : view === "table" ? (
        <TasksTable
          tasks={tasks.data?.tasks ?? []}
          workspaceId={workspaceId}
          userId={userId}
          sortColumn={sortColumn}
          sortDirection={sortDirection}
          onSort={onSort}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelected}
          onSelectAll={setSelectedIds}
          onOpenTask={setOpenTaskId}
        />
      ) : (
        <TasksCardView
          tasks={tasks.data?.tasks ?? []}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelected}
          onOpenTask={setOpenTaskId}
        />
      )}

      <TasksPagination
        page={page}
        pageSize={TASKS_PAGE_SIZE}
        total={tasks.data?.total ?? 0}
        onPageChange={setPage}
      />

      <CreateTaskDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        workspaceId={workspaceId}
        userId={userId}
      />

      <TaskDetailDialog
        taskId={openTaskId}
        workspaceId={workspaceId}
        userId={userId}
        role={role}
        onOpenChange={(o) => {
          if (!o) setOpenTaskId(null);
        }}
      />
    </div>
  );
}
