import type { JobStage, JobStatus } from "@/types";

const STAGE_LABELS: Record<JobStage, string> = {
  downloading: "Downloading video",
  transcript: "Generating transcript",
  analysis: "Analyzing transcript",
  clip_detection: "Detecting clips",
  rendering: "Rendering clips",
  done: "Done",
};

const STAGE_ORDER: JobStage[] = [
  "downloading",
  "transcript",
  "analysis",
  "clip_detection",
  "rendering",
  "done",
];

interface Props {
  status: JobStatus;
  stage: JobStage;
  progress?: number;
  error?: string;
}

export default function ProgressStatus({
  status,
  stage,
  progress,
  error,
}: Props) {
  const fallback =
    Math.max(0, STAGE_ORDER.indexOf(stage) + 1) * (100 / STAGE_ORDER.length);
  const pct = Math.min(100, Math.max(0, progress ?? fallback));
  return (
    <div className="w-full space-y-3">
      <div className="flex items-center justify-between text-sm text-gray-300">
        <span>{STAGE_LABELS[stage] ?? stage}</span>
        <span className="text-gray-500">{Math.round(pct)}%</span>
      </div>
      <div className="h-2 w-full rounded bg-neutral-800">
        <div
          className="h-2 rounded bg-purple-600 transition-[width] duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-xs text-gray-500">Status: {status}</p>
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
    </div>
  );
}
