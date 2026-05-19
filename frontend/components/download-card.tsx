import { Download, Clock, Film } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { ClipOutput } from "@/lib/types";
import { formatTime } from "@/lib/utils";

interface DownloadCardProps {
  clip: ClipOutput;
  fullUrl: string;
}

export function DownloadCard({ clip, fullUrl }: DownloadCardProps) {
  return (
    <Card className="overflow-hidden transition-colors hover:border-border">
      <div className="aspect-[9/16] max-h-64 bg-secondary/40 border-b border-border/40 flex items-center justify-center">
        <Film className="h-10 w-10 text-muted-foreground/40" />
      </div>
      <CardContent className="p-5">
        <div className="flex items-center gap-2 mb-3">
          <Badge variant="success">Ready</Badge>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            {formatTime(clip.duration)}
          </span>
        </div>
        <h3 className="text-base font-semibold leading-snug line-clamp-2 min-h-[3rem]">
          {clip.title}
        </h3>
        <Button asChild className="mt-4 w-full">
          <a href={fullUrl} download>
            <Download className="h-4 w-4" />
            Download MP4
          </a>
        </Button>
      </CardContent>
    </Card>
  );
}
