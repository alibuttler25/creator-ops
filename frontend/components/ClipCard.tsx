import type { Clip } from "@/types";

interface Props {
  clip: Clip;
  selected: boolean;
  onToggle: (id: string) => void;
}

function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const remainder = (safe % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
}

export default function ClipCard({ clip, selected, onToggle }: Props) {
  const duration = Math.max(
    0,
    Math.round(clip.duration ?? clip.end - clip.start),
  );
  const wrapper = selected
    ? "border-purple-500 bg-neutral-800"
    : "border-neutral-800 bg-neutral-900 hover:border-neutral-700";

  return (
    <label
      className={`block cursor-pointer rounded-lg border p-4 transition-colors ${wrapper}`}
    >
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onToggle(clip.id)}
          className="mt-1 h-4 w-4 accent-purple-500"
        />
        <div className="flex-1">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-medium text-gray-100">{clip.title}</h3>
            <span className="text-sm text-purple-300">{clip.score}</span>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            {formatTime(clip.start)} → {formatTime(clip.end)} · {duration}s
          </p>
        </div>
      </div>
    </label>
  );
}
