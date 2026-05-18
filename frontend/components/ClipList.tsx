import type { Clip } from "@/types";

import ClipCard from "./ClipCard";

interface Props {
  clips: Clip[];
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
}

export default function ClipList({ clips, selectedIds, onToggle }: Props) {
  if (clips.length === 0) {
    return <p className="text-sm text-gray-400">No clips detected.</p>;
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {clips.map((clip) => (
        <ClipCard
          key={clip.id}
          clip={clip}
          selected={selectedIds.has(clip.id)}
          onToggle={onToggle}
        />
      ))}
    </div>
  );
}
