import { Settings } from "lucide-react";

import { ComingSoon } from "@/components/shared/ComingSoon";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <ComingSoon
      title="Settings"
      description="Profile, workspace, billing, and security preferences."
      icon={Settings}
    />
  );
}
