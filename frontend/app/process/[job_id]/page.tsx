"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowLeft, ArrowRight } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ProgressCard } from "@/components/progress-card";
import { getStatus, ApiError } from "@/lib/api";
import type { JobStage, JobStatus } from "@/lib/types";
import { PROCESSING_STAGES } from "@/lib/types";

const RENDER_STAGES: JobStage[] = ["rendering", "captioning", "verticalizing", "complete"];
const POLL_MS = 5000;

type CardState = "pending" | "active" | "done" | "error";

function stateFor(stage: JobStage, current: JobStage | undefined, stages: JobStage[]): CardState {
  if (!current) return "pending";
  if (current === "failed") return "error";
  if (current === "complete") return "done";
  const ci = stages.indexOf(current);
  const si = stages.indexOf(stage);
  if (si < ci) return "done";
  if (si === ci) return "active";
  return "pending";
}

export default function ProcessPage() {
  const params = useParams<{ job_id: string }>();
  const router = useRouter();
  const search = useSearchParams();
  const phase = search.get("phase") === "render" ? "render" : "analyze";
  const jobId = params.job_id;
  const stages = phase === "render" ? RENDER_STAGES : PROCESSING_STAGES;

  const [status, setStatus] = useState<JobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function poll() {
      try {
        const s = await getStatus(jobId);
        if (cancelled) return;
        setStatus(s); setError(null);
        if (phase === "analyze" && s.stage === "ready_for_selection") {
          router.push(`/clips/${jobId}`); return;
        }
        if (phase === "render" && s.stage === "complete") {
          router.push(`/downloads/${jobId}`); return;
        }
        if (s.stage === "failed") return;
        timer = setTimeout(poll, POLL_MS);
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof ApiError
            ? err.status === 0
              ? "Backend isn't running. Start it with `python main.py`."
              : err.status === 404 ? "Job not found. It may have expired." : err.message
            : "Lost connection to backend.",
        );
        timer = setTimeout(poll, POLL_MS);
      }
    }
    poll();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [jobId, phase, router]);

  const headline = phase === "render" ? "Rendering your clips" : "Analyzing your video";
  const subhead = phase === "render"
    ? "We render sequentially to stay light on your machine."
    : "First run downloads the Whisper model — this may take a few minutes.";

  return (
    <>
      <Navbar />
      <main className="container py-12 sm:py-16">
        <div className="mx-auto max-w-2xl">
          <Button asChild variant="ghost" size="sm" className="mb-6">
            <Link href="/"><ArrowLeft className="h-4 w-4" />Back</Link>
          </Button>

          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">{headline}</h1>
          <p className="mt-2 text-muted-foreground">{subhead}</p>

          <div className="mt-8 rounded-xl border border-border/40 bg-card/40 p-6">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Progress</span>
              <span className="font-mono">{Math.round(status?.progress ?? 0)}%</span>
            </div>
            <Progress value={status?.progress ?? 0} className="mt-3" />
            {status?.message && (
              <p className="mt-3 text-sm text-muted-foreground">{status.message}</p>
            )}
          </div>

          <div className="mt-6 space-y-2">
            {stages.map((s) => (
              <ProgressCard key={s} stage={s} state={stateFor(s, status?.stage, stages)} />
            ))}
          </div>

          {status?.stage === "failed" && (
            <div className="mt-6 rounded-lg border border-red-500/30 bg-red-500/10 p-4 flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-red-300">Processing failed</p>
                <p className="mt-1 text-sm text-red-400/80">
                  {status.error ?? "An unexpected error occurred."}
                </p>
                <Button asChild variant="outline" size="sm" className="mt-3">
                  <Link href="/">Try another video</Link>
                </Button>
              </div>
            </div>
          )}

          {error && status?.stage !== "failed" && (
            <div className="mt-4 flex items-center gap-2 text-sm text-amber-400">
              <AlertCircle className="h-4 w-4" />
              {error} (will retry)
            </div>
          )}

          {phase === "analyze" && status?.stage === "ready_for_selection" && (
            <Button asChild size="lg" className="mt-6 w-full">
              <Link href={`/clips/${jobId}`}>
                See detected clips <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
