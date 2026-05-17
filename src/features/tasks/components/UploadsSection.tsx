"use client";

import { formatDistanceToNowStrict } from "date-fns";
import { File as FileIcon, Loader2, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDeleteUploadMutation } from "@/features/tasks/hooks/useTaskMutations";
import { useTaskUploadsQuery } from "@/features/tasks/hooks/useTaskQueries";

import { AttachmentUploader, type PendingAttachment } from "./AttachmentUploader";

interface Props {
  taskId: string;
}

export function UploadsSection({ taskId }: Props) {
  const uploads = useTaskUploadsQuery(taskId);
  const deleteUpload = useDeleteUploadMutation(taskId);
  const [pending, setPending] = useState<PendingAttachment[]>([]);

  return (
    <section className="space-y-3">
      <div className="text-sm font-semibold">Uploads</div>

      {uploads.isLoading ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : uploads.data && uploads.data.length > 0 ? (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {uploads.data.map((u) => {
            const expiresIn = u.expires_at
              ? `Expires in ${formatDistanceToNowStrict(new Date(u.expires_at))}`
              : null;
            return (
              <li
                key={u.id}
                className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/20 p-2.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <FileIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <a
                      href={u.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="block truncate text-sm font-medium text-foreground hover:underline"
                    >
                      {u.file_name}
                    </a>
                    <p className="text-[11px] text-muted-foreground">
                      {u.file_type}
                      {expiresIn ? ` · ${expiresIn}` : null}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  disabled={deleteUpload.isPending}
                  onClick={() => deleteUpload.mutate(u.id)}
                  aria-label="Delete upload"
                >
                  {deleteUpload.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No uploads yet.</p>
      )}

      <AttachmentUploader taskId={taskId} attachments={pending} onChange={setPending} />
    </section>
  );
}
