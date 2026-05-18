"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";

import ClipList from "@/components/ClipList";
import DownloadList from "@/components/DownloadList";
import RenderButton from "@/components/RenderButton";
import { getClips, getStatus, renderClips } from "@/services/api";
import type { Clip, DownloadItem } from "@/types";

interface Props {
  params: Promise<{ job_id: string }>;
}

export default function ClipsPage({ params }: Props) {
  const { job_id } = use(params);
  const [clips, setClips] = useState<Clip[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { clips: data } = await getClips(job_id);
        if (!cancelled) setClips(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load clips.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [job_id]);

  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  async function onRender() {
    const ids = Array.from(selected);
    if (ids.length === 0 || ids.length > clips.length) return;
    setError(null);
    setRendering(true);
    try {
      await renderClips(job_id, ids);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start render.");
      setRendering(false);
      return;
    }
    pollRef.current = setInterval(async () => {
      try {
        const next = await getStatus(job_id);
        if (next.status === "completed" && next.downloads) {
          if (pollRef.current) clearInterval(pollRef.current);
          setDownloads(next.downloads);
          setRendering(false);
        } else if (next.status === "failed") {
          if (pollRef.current) clearInterval(pollRef.current);
          setError(next.error ?? "Rendering failed.");
          setRendering(false);
        }
      } catch (err) {
        if (pollRef.current) clearInterval(pollRef.current);
        setError(
          err instanceof Error ? err.message : "Lost connection to server.",
        );
        setRendering(false);
      }
    }, 5000);
  }

  return (
    <section className="space-y-6">
      <header className="flex items-baseline justify-between gap-3">
        <h1 className="text-2xl font-semibold">Detected Clips</h1>
        <span className="text-xs text-gray-500">Job: {job_id}</span>
      </header>
      {loading ? (
        <p className="text-sm text-gray-400">Loading clips…</p>
      ) : (
        <>
          <ClipList clips={clips} selectedIds={selected} onToggle={toggle} />
          <div className="flex flex-wrap items-center gap-3">
            <RenderButton
              selectedCount={selected.size}
              maxCount={clips.length}
              loading={rendering}
              onClick={onRender}
            />
            {rendering ? (
              <p className="text-sm text-gray-400">
                Rendering — this can take a few minutes.
              </p>
            ) : null}
          </div>
          <DownloadList items={downloads} />
        </>
      )}
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
    </section>
  );
}
