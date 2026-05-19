"use client";

import { Clock, Flame, TrendingUp, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import type { ClipCandidate } from "@/lib/types";
import { formatTime, formatTimestamp, cn } from "@/lib/utils";

interface ClipCardProps {
  clip: ClipCandidate;
  selected: boolean;
  onToggle: (index: number) => void;
}

function scoreTier(score: number) {
  if (score >= 25) return { variant: "success" as const, label: "Top viral", icon: Flame };
  if (score >= 15) return { variant: "default" as const, label: "Strong", icon: TrendingUp };
  return { variant: "muted" as const, label: "Decent", icon: Sparkles };
}

export function ClipCard({ clip, selected, onToggle }: ClipCardProps) {
  const tier = scoreTier(clip.score);
  const Icon = tier.icon;
  return (
    <Card
      className={cn(
        "group cursor-pointer transition-colors",
        selected
          ? "border-primary/60 ring-1 ring-primary/30"
          : "hover:border-border",
      )}
      onClick={() => onToggle(clip.index)}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <Badge variant={tier.variant} className="flex items-center gap-1">
            <Icon className="h-3 w-3" />
            {tier.label} · {clip.score.toFixed(1)}
          </Badge>
          <Checkbox
            checked={selected}
            onCheckedChange={() => onToggle(clip.index)}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Select clip ${clip.index + 1}`}
          />
        </div>
        <h3 className="mt-3 text-base font-semibold leading-snug line-clamp-2 min-h-[3rem]">
          {clip.title}
        </h3>
        <div className="mt-4 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {formatTime(clip.duration)}
          </span>
          <span className="text-border">·</span>
          <span className="font-mono">
            {formatTimestamp(clip.start)} – {formatTimestamp(clip.end)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
