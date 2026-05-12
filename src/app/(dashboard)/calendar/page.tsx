import { Calendar } from "lucide-react";

import { ComingSoon } from "@/components/shared/ComingSoon";

export const metadata = { title: "Calendar" };

export default function CalendarPage() {
  return (
    <ComingSoon
      title="Calendar"
      description="Deadlines, drops, and shoot days in week / month view."
      icon={Calendar}
    />
  );
}
