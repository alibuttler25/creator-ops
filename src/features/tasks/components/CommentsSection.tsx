"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Loader2, MessageSquare } from "lucide-react";
import { useForm } from "react-hook-form";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { commentSchema, type CommentInput } from "@/features/tasks/schemas";
import { useAddCommentMutation } from "@/features/tasks/hooks/useTaskMutations";
import { useTaskCommentsQuery } from "@/features/tasks/hooks/useTaskQueries";
import { formatRelative, initials } from "@/features/tasks/format";
import { cn } from "@/lib/utils";

interface Props {
  taskId: string;
  userId: string;
  canRequestRevision: boolean;
}

export function CommentsSection({ taskId, userId, canRequestRevision }: Props) {
  const comments = useTaskCommentsQuery(taskId);
  const addComment = useAddCommentMutation(taskId, userId);

  const form = useForm<CommentInput>({
    resolver: zodResolver(commentSchema),
    defaultValues: { comment: "", isRevisionRequest: false },
  });

  async function submit(values: CommentInput) {
    await addComment.mutateAsync(values);
    form.reset({ comment: "", isRevisionRequest: false });
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <MessageSquare className="h-4 w-4 text-muted-foreground" />
        Comments
        {comments.data ? (
          <span className="text-xs font-normal text-muted-foreground">
            ({comments.data.length})
          </span>
        ) : null}
      </div>

      <div className="space-y-2.5">
        {comments.isLoading ? (
          <>
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </>
        ) : comments.data && comments.data.length > 0 ? (
          comments.data.map((c) => (
            <div
              key={c.id}
              className={cn(
                "flex gap-2 rounded-md border border-border bg-muted/20 p-2.5",
                c.is_revision_request && "border-amber-500/40 bg-amber-500/10",
              )}
            >
              <Avatar className="h-7 w-7">
                <AvatarImage src={c.user?.avatar_url ?? undefined} alt="" />
                <AvatarFallback className="text-[10px]">
                  {initials(c.user?.full_name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <div className="flex items-baseline gap-2 text-xs">
                  <span className="font-medium text-foreground">
                    {c.user?.full_name ?? "Unknown"}
                  </span>
                  <span className="text-muted-foreground">{formatRelative(c.created_at)}</span>
                  {c.is_revision_request ? (
                    <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                      <AlertTriangle className="h-3 w-3" />
                      Revision requested
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">{c.comment}</p>
              </div>
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">No comments yet.</p>
        )}
      </div>

      <form onSubmit={form.handleSubmit(submit)} className="space-y-2">
        <Textarea rows={3} placeholder="Write a comment…" {...form.register("comment")} />
        {form.formState.errors.comment ? (
          <p className="text-xs text-rose-400">{form.formState.errors.comment.message}</p>
        ) : null}
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            {canRequestRevision ? (
              <>
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 rounded border-border bg-background"
                  {...form.register("isRevisionRequest")}
                />
                Mark as revision request
              </>
            ) : null}
          </label>
          <Button type="submit" size="sm" disabled={addComment.isPending}>
            {addComment.isPending ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
            Post comment
          </Button>
        </div>
      </form>
    </section>
  );
}
