"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowLeft, CheckCircle2 } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DownloadCard } from "@/components/download-card";
import { getStatus, ApiError, API_BASE } from "@/lib/api";
import type { JobStatus } from "@/lib/types";

export default function DownloadsPage() {
  const params = useParams<{ job_id: string }>();
  const jobId = params.job_id;

  const [status, setStatus] = useState<JobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await getStatus(jobId);
        if (!cancelled) setStatus(s);
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof ApiError
            ? err.status === 0
              ? "Backend isn't running."
              : err.status === 404
                ? "Job not found. It may have expired."
                : err.message
            : "Failed to load downloads.",
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [jobId]);

  const outputs = status?.outputs ?? null;

  return (
    <>
      <Navbar />
      <main className="container py-12 sm:py-16">
        <Button asChild variant="ghost" size="sm" className="mb-6">
          <Link href="/">
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
        </Button>

        <div className="flex items-center gap-3 mb-2">
          {status?.stage === "complete" && (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          )}
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
            {status?.stage === "complete" ? "Your clips are ready" : "Downloads"}
          </h1>
        </div>
        <p className="mt-2 text-muted-foreground">
          {status?.stage === "complete"
            ? "Click any tile to download the captioned 9:16 MP4."
            : "Once rendering finishes, your clips will appear here."}
        </p>

        {error && (
          <div className="mt-8 rounded-lg border border-red-500/30 bg-red-500/10 p-4 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1 text-sm">
              <p className="font-medium text-red-300">{error}</p>
              <Button asChild variant="outline" size="sm" className="mt-3">
                <Link href="/">Try another video</Link>
              </Button>
            </div>
          </div>
        )}

        {!outputs && !error && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-80" />
            ))}
          </div>
        )}

        {outputs && outputs.length > 0 && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {outputs.map((clip) => (
              <DownloadCard
                key={clip.index}
                clip={clip}
                fullUrl={
                  clip.download_url.startsWith("http")
                    ? clip.download_url
                    : `${API_BASE}${clip.download_url}`
                }
              />
            ))}
          </div>
        )}

        {outputs && outputs.length === 0 && status?.stage === "complete" && (
          <div className="mt-8 rounded-xl border border-border/40 bg-card/30 p-12 text-center">
            <p className="text-muted-foreground">
              No clips were generated for this job.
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
