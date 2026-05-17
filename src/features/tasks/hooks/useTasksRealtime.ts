"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useSupabaseBrowser } from "@/features/tasks/hooks/useTaskQueries";
import { taskKeys } from "@/features/tasks/hooks/queryKeys";
import { useAuthStore } from "@/store/authStore";
import type { Task } from "@/types/database";

/**
 * Subscribes to `tasks` realtime changes for the active workspace. On any
 * INSERT/UPDATE/DELETE we invalidate the tasks list and (if the change
 * was made by someone else) surface a toast.
 *
 * Requires `tasks` to be in the Supabase Realtime publication (Settings
 * \u2192 Database \u2192 Replication \u2192 Source `supabase_realtime`).
 */
export function useTasksRealtime(workspaceId: string | null) {
  const supabase = useSupabaseBrowser();
  const qc = useQueryClient();
  const currentUserId = useAuthStore((s) => s.user?.id ?? null);

  useEffect(() => {
    if (!workspaceId) return;

    const channel = supabase
      .channel(`tasks:${workspaceId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "tasks",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (payload) => {
          qc.invalidateQueries({ queryKey: taskKeys.workspace(workspaceId) });
          const next = (payload.new ?? payload.old) as Partial<Task> | undefined;
          if (next?.id) {
            qc.invalidateQueries({ queryKey: taskKeys.detail(next.id) });
            qc.invalidateQueries({ queryKey: taskKeys.activity(next.id) });
          }
          if (payload.eventType === "UPDATE" && next?.id) {
            // Only toast if someone else changed it. The Supabase realtime
            // payload doesn\u2019t include the auth user, so we approximate by
            // skipping if the row\u2019s `assigned_to` matches us \u2014 cheap and
            // good enough; refine when we add an `actor_id` column.
            if (next.assigned_to && next.assigned_to !== currentUserId) {
              toast("Task updated", { description: next.title ?? undefined });
            }
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, qc, workspaceId, currentUserId]);
}
