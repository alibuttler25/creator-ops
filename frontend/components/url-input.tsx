"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ArrowRight, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { startJob, ApiError } from "@/lib/api";

const YT_RE =
  /^https?:\/\/(?:[\w-]+\.)*(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|v\/|live\/)|youtu\.be\/)[\w-]{6,}/i;

export function URLInput() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!YT_RE.test(url.trim())) {
      setError("That doesn't look like a YouTube URL.");
      return;
    }
    setLoading(true);
    try {
      const { job_id } = await startJob(url.trim());
      router.push(`/process/${job_id}`);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.status === 503
            ? "Backend can't reach the internet."
            : err.status === 0
              ? "Backend isn't running. Start it with `python main.py`."
              : err.message
          : "Something went wrong. Please try again.";
      setError(msg);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="w-full max-w-2xl mx-auto">
      <div className="flex flex-col sm:flex-row gap-2">
        <Input
          type="url"
          placeholder="https://youtu.be/..."
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={loading}
          className="flex-1 h-12 sm:h-14 text-base"
          aria-label="YouTube URL"
          aria-invalid={!!error}
        />
        <Button
          type="submit"
          size="lg"
          disabled={loading || url.trim().length === 0}
          className="h-12 sm:h-14 px-6 text-base"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Starting…
            </>
          ) : (
            <>
              Analyze Video
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>
      </div>
      {error && (
        <div className="mt-3 flex items-center gap-2 text-sm text-red-400">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}
    </form>
  );
}
