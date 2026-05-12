import { CheckSquare } from "lucide-react";

import { ComingSoon } from "@/components/shared/ComingSoon";

export const metadata = { title: "Tasks" };

export default function TasksPage() {
  return (
    <ComingSoon
      title="Tasks"
      description="Task list with filters, search, assignees, and priorities."
      icon={CheckSquare}
    />
  );
}
