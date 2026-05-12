import { Bell } from "lucide-react";

import { ComingSoon } from "@/components/shared/ComingSoon";

export const metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return (
    <ComingSoon
      title="Notifications"
      description="Mentions, approvals, deadlines, and workflow alerts."
      icon={Bell}
    />
  );
}
