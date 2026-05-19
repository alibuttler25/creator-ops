import { Check, Loader2, Circle, AlertCircle } from "lucide-react";
import type { JobStage } from "@/lib/types";
import { STAGE_LABELS } from "@/lib/types";
import { cn } from "@/lib/utils";

type StageState = "pending" | "active" | "done" | "error";

interface ProgressCardProps {
  stage: JobStage;
  state: StageState;
}

const stateIcon = {
  pending: Circle,
  active: Loader2,
  done: Check,
  error: AlertCircle,
};

const stateRing = {
  pending: "border-border bg-secondary/30 text-muted-foreground",
  active: "border-primary/40 bg-primary/15 text-primary",
  done: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  error: "border-red-500/40 bg-red-500/15 text-red-300",
};

const labelTone = {
  pending: "text-muted-foreground",
  active: "text-foreground",
  done: "text-foreground",
  error: "text-red-300",
};

export function ProgressCard({ stage, state }: ProgressCardProps) {
  const Icon = stateIcon[state];
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-lg border border-border/40 bg-card/40 px-4 py-3 transition-colors",
        state === "active" && "border-primary/30",
      )}
    >
      <div
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-full border",
          stateRing[state],
        )}
      >
        <Icon
          className={cn(
            "h-4 w-4",
            state === "active" && "animate-spin",
          )}
        />
      </div>
      <div className="flex-1">
        <p className={cn("text-sm font-medium", labelTone[state])}>
          {STAGE_LABELS[stage]}
        </p>
      </div>
    </div>
  );
}
