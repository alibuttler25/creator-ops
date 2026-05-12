import { Kanban } from "lucide-react";

import { ComingSoon } from "@/components/shared/ComingSoon";

export const metadata = { title: "Pipeline" };

export default function PipelinePage() {
  return (
    <ComingSoon
      title="Pipeline"
      description="Drag-and-drop board for the 8-stage creator workflow."
      icon={Kanban}
    />
  );
}
