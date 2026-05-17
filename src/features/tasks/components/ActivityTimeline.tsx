"use client";

import { Activity } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { useTaskActivityQuery } from "@/features/tasks/hooks/useTaskQueries";
import { formatRelative } from "@/features/tasks/format";

interface Props {
  taskId: string;
  workspaceId: string;
}

interface ActivityMetadata {
  from?: string;
  to?: string;
  field?: string;
}

function actionLabel(
  action: string,
  metadata: ActivityMetadata | null,
): { title: string; subtitle?: string } {
  switch (action) {
    case "task.status_changed":
      return {
        title: "Status changed",
        subtitle: metadata?.from && metadata?.to ? `${metadata.from} → ${metadata.to}` : undefined,
      };
    case "task.created":
      return { title: "Task created" };
    case "task.updated":
      return { title: "Task updated", subtitle: metadata?.field };
    case "task.commented":
      return { title: "Comment added" };
    case "task.upload_added":
      return { title: "File uploaded" };
    default:
      return { title: action };
  }
}

export function ActivityTimeline({ taskId, workspaceId }: Props) {
  const activity = useTaskActivityQuery(taskId, workspaceId);

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Activity className="h-4 w-4 text-muted-foreground" />
        Activity
      </div>

      {activity.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-3/4" />
        </div>
      ) : activity.data && activity.data.length > 0 ? (
        <ol className="space-y-2.5 border-l border-border pl-4">
          {activity.data.map((log) => {
            const meta = (log.metadata as ActivityMetadata | null) ?? null;
            const labels = actionLabel(log.action, meta);
            return (
              <li key={log.id} className="relative">
                <span className="absolute -left-[19px] top-1.5 h-2 w-2 rounded-full bg-primary" />
                <p className="text-sm text-foreground">{labels.title}</p>
                {labels.subtitle ? (
                  <p className="text-xs text-muted-foreground">{labels.subtitle}</p>
                ) : null}
                <p className="text-[11px] text-muted-foreground">
                  {formatRelative(log.created_at)}
                </p>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">No recorded activity yet.</p>
      )}
    </section>
  );
}
