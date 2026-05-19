"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClipCard } from "./clip-card";
import { renderClips, ApiError } from "@/lib/api";
import type { ClipCandidate } from "@/lib/types";

interface ClipGridProps {
  jobId: string;
  clips: ClipCandidate[];
}

export function ClipGrid({ jobId, clips }: ClipGridProps) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sorted = useMemo(
    () => [...clips].sort((a, b) => b.score - a.score),
    [clips],
  );

  function toggle(index: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  async function onGenerate() {
    if (selected.size === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      await renderClips({ job_id: jobId, clip_indices: [...selected] });
      router.push(`/process/${jobId}?phase=render`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to start rendering. Try again.",
      );
      setSubmitting(false);
    }
  }

  if (sorted.length === 0) {
    return (
      <div className="rounded-xl border border-border/40 bg-card/30 p-10 text-center">
        <p className="text-muted-foreground">
          No viral clips were detected in this video.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((clip) => (
          <ClipCard
            key={clip.index}
            clip={clip}
            selected={selected.has(clip.index)}
            onToggle={toggle}
          />
        ))}
      </div>

      <div className="sticky bottom-4 mt-8 z-30">
        <div className="mx-auto max-w-3xl rounded-xl border border-border/60 bg-card/95 backdrop-blur shadow-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-sm">
            <span className="font-medium text-foreground">
              {selected.size}
            </span>
            <span className="text-muted-foreground"> of {sorted.length} selected</span>
          </div>
          <Button
            size="lg"
            onClick={onGenerate}
            disabled={selected.size === 0 || submitting}
            className="min-w-[180px]"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Starting…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate {selected.size > 0 ? `${selected.size} clip${selected.size > 1 ? "s" : ""}` : "clips"}
              </>
            )}
          </Button>
        </div>
        {error && (
          <div className="mx-auto mt-2 max-w-3xl flex items-center gap-2 text-sm text-red-400 px-2">
            <AlertCircle className="h-4 w-4" />
            {error}
          </div>
        )}
      </div>
    </>
  );
}
