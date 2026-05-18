"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { processVideo } from "@/services/api";

const YT_RE = /^(https?:\/\/)?(www\.|m\.)?(youtube\.com|youtu\.be)\/.+/i;

export default function URLInput() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const value = url.trim();
    if (!YT_RE.test(value)) {
      setError("Please enter a valid YouTube URL.");
      return;
    }
    setLoading(true);
    try {
      const { job_id } = await processVideo(value);
      router.push(`/process/${job_id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the job.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full flex-col gap-3">
      <label htmlFor="yt-url" className="text-sm text-gray-300">
        YouTube URL
      </label>
      <input
        id="yt-url"
        type="url"
        required
        placeholder="https://www.youtube.com/watch?v=..."
        value={url}
        onChange={(event) => setUrl(event.target.value)}
        disabled={loading}
        className="w-full rounded-md border border-neutral-700 bg-neutral-900 px-4 py-3 text-gray-100 focus:border-purple-500 focus:outline-none"
      />
      <button
        type="submit"
        disabled={loading}
        className="rounded-md bg-purple-600 px-5 py-3 font-medium text-white hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Starting…" : "Analyze"}
      </button>
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
    </form>
  );
}
