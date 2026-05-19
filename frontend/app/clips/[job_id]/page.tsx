"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ClipGrid } from "@/components/clip-grid";
import { getClips, ApiError } from "@/lib/api";
import type { ClipCandidate } from "@/lib/types";

export default function ClipsPage() {
  const params = useParams<{ job_id: string }>();
  const jobId = params.job_id;

  const [clips, setClips] = useState<ClipCandidate[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await getClips(jobId);
        if (!cancelled) setClips(r.clips);
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof ApiError
            ? err.status === 0
              ? "Backend isn't running."
              : err.status === 404
                ? "Job not found. It may have expired."
                : err.message
            : "Failed to load clips.",
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [jobId]);

  return (
    <>
      <Navbar />
      <main className="container py-12 sm:py-16 pb-32">
        <Button asChild variant="ghost" size="sm" className="mb-6">
          <Link href="/">
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
        </Button>

        <div className="flex items-end justify-between flex-wrap gap-4 mb-8">
          <div>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
              Top Clips Found
            </h1>
            <p className="mt-2 text-muted-foreground">
              Pick the moments you want to render. Selected clips will be
              cut, captioned, and converted to 9:16 sequentially.
            </p>
          </div>
          {clips && (
            <span className="text-sm text-muted-foreground font-mono">
              {clips.length} candidate{clips.length === 1 ? "" : "s"}
            </span>
          )}
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1 text-sm">
              <p className="font-medium text-red-300">{error}</p>
              <Button asChild variant="outline" size="sm" className="mt-3">
                <Link href="/">Try another video</Link>
              </Button>
            </div>
          </div>
        )}

        {!clips && !error && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-44" />
            ))}
          </div>
        )}

        {clips && clips.length > 0 && (
          <ClipGrid jobId={jobId} clips={clips} />
        )}

        {clips && clips.length === 0 && (
          <div className="rounded-xl border border-border/40 bg-card/30 p-12 text-center">
            <p className="text-muted-foreground">
              No viral clips detected in this video.
            </p>
            <Button asChild variant="outline" size="sm" className="mt-4">
              <Link href="/">Try another video</Link>
            </Button>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
