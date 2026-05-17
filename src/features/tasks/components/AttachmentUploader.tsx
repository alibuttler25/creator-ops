"use client";

import { Loader2, Paperclip, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface PendingAttachment {
  id: string;
  file: File;
  uploading: boolean;
  error?: string | null;
  recordedId?: string;
  publicUrl?: string;
}

interface Props {
  taskId: string | null;
  attachments: PendingAttachment[];
  onChange: (next: PendingAttachment[]) => void;
  disabled?: boolean;
}

/**
 * R2-backed file uploader. Calls `/api/tasks/[id]/uploads/sign` to get a
 * presigned URL, PUTs the file to R2, then POSTs `/uploads/record` to
 * persist the row. Gracefully degrades (toasts a warning) if the API
 * returns `enabled: false` because R2 isn't configured.
 *
 * Requires a `taskId` — pass `null` to disable the uploader (e.g. before
 * the task has been created).
 */
export function AttachmentUploader({ taskId, attachments, onChange, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [hot, setHot] = useState(false);

  function add(files: FileList | File[]) {
    const next: PendingAttachment[] = Array.from(files).map((file) => ({
      id: `${Date.now()}-${file.name}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      uploading: Boolean(taskId),
      error: null,
    }));
    onChange([...attachments, ...next]);
    if (taskId) {
      void uploadAll(next, taskId);
    }
  }

  async function uploadAll(items: PendingAttachment[], id: string) {
    for (const item of items) {
      try {
        const signRes = await fetch(`/api/tasks/${id}/uploads/sign`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: item.file.name,
            contentType: item.file.type || "application/octet-stream",
            fileSize: item.file.size,
          }),
        });
        const signBody = (await signRes.json().catch(() => ({}))) as {
          enabled?: boolean;
          uploadUrl?: string;
          key?: string;
          reason?: string;
          error?: string;
        };
        if (!signRes.ok || !signBody.enabled || !signBody.uploadUrl) {
          const reason =
            signBody.reason ?? signBody.error ?? "Uploads are not enabled on this deployment.";
          markFailed(item.id, reason);
          toast.warning(reason);
          continue;
        }

        const putRes = await fetch(signBody.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": item.file.type || "application/octet-stream" },
          body: item.file,
        });
        if (!putRes.ok) {
          markFailed(item.id, `Upload failed (${putRes.status})`);
          continue;
        }

        const fileUrl = signBody.uploadUrl.split("?")[0] ?? "";
        const recordRes = await fetch(`/api/tasks/${id}/uploads/record`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: item.file.name,
            fileUrl,
            fileType: item.file.type || "application/octet-stream",
            fileSize: item.file.size,
          }),
        });
        const recordBody = (await recordRes.json().catch(() => ({}))) as {
          upload?: { id: string };
          error?: string;
        };
        if (!recordRes.ok || !recordBody.upload) {
          markFailed(item.id, recordBody.error ?? "Failed to record upload");
          continue;
        }

        onChange(
          attachments.concat(items).map((a) =>
            a.id === item.id
              ? {
                  ...a,
                  uploading: false,
                  error: null,
                  recordedId: recordBody.upload?.id,
                  publicUrl: fileUrl,
                }
              : a,
          ),
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : "Upload failed";
        markFailed(item.id, message);
      }
    }
  }

  function markFailed(id: string, error: string) {
    onChange(
      attachments
        .concat(/* keep parity with state */ [])
        .map((a) => (a.id === id ? { ...a, uploading: false, error } : a)),
    );
  }

  function remove(id: string) {
    onChange(attachments.filter((a) => a.id !== id));
  }

  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setHot(true);
        }}
        onDragLeave={() => setHot(false)}
        onDrop={(e) => {
          e.preventDefault();
          setHot(false);
          if (disabled) return;
          if (e.dataTransfer.files.length) add(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border bg-muted/20 px-4 py-6 text-sm text-muted-foreground transition-colors",
          hot && "border-primary/50 bg-primary/5",
          disabled && "opacity-50",
        )}
      >
        <Upload className="h-5 w-5" />
        <p>Drop files here, or</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          <Paperclip className="mr-2 h-4 w-4" />
          Choose files
        </Button>
        {!taskId ? <p className="text-xs">Save the task first to attach files.</p> : null}
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) add(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {attachments.length > 0 ? (
        <ul className="space-y-1.5">
          {attachments.map((a) => (
            <li
              key={a.id}
              className="flex items-center justify-between rounded border border-border bg-muted/20 px-2.5 py-1.5 text-sm"
            >
              <span className="flex min-w-0 items-center gap-2 truncate">
                <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">{a.file.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatSize(a.file.size)}
                </span>
              </span>
              <span className="flex items-center gap-2">
                {a.uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {a.error ? <span className="text-xs text-rose-400">{a.error}</span> : null}
                <button
                  type="button"
                  onClick={() => remove(a.id)}
                  className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Remove attachment"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
