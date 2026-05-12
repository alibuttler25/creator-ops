import { Users } from "lucide-react";

import { ComingSoon } from "@/components/shared/ComingSoon";

export const metadata = { title: "Team" };

export default function TeamPage() {
  return (
    <ComingSoon
      title="Team"
      description="Members, roles, invitations, and reputation scoring."
      icon={Users}
    />
  );
}
