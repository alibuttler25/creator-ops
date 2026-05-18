"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useRef, useState } from "react";

import ProgressStatus from "@/components/ProgressStatus";
import { getStatus } from "@/services/api";
import type { JobState } from "@/types";

interface Props {
  params: Promise<{ job_id: string }>;
}

export default function ProcessingPage({ params }: Props) {
  const { job_id } = use(params);
  const router = useRouter();
  const [state, setState] = useState<JobState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stopped = useRef(false);

  useEffect(() => {
    stopped.current = false;

    async function poll() {
      try {
        const next = await getStatus(job_id);
        if (stopped.current) return;
        setState(next);
        if (next.status === "completed") {
          stopped.current = true;
          router.push(`/clips/${job_id}`);
        } else if (next.status === "failed") {
          stopped.current = true;
          setError(next.error ?? "Processing failed.");
        }
      } catch (err) {
        if (stopped.current) return;
        setError(
          err instanceof Error ? err.message : "Could not reach the server.",
        );
      }
    }

    poll();
    const interval = setInterval(poll, 5000);
    return () => {
      stopped.current = true;
      clearInterval(interval);
    };
  }, [job_id, router]);

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Processing</h1>
        <p className="text-sm text-gray-500">Job: {job_id}</p>
      </header>
      {state ? (
        <ProgressStatus
          status={state.status}
          stage={state.stage}
          progress={state.progress}
          error={state.error}
        />
      ) : (
        <p className="text-sm text-gray-400">Connecting…</p>
      )}
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
    </section>
  );
}
