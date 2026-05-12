import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Dashboard" };

const STATS = [
  { label: "Active tasks", value: "—" },
  { label: "In review", value: "—" },
  { label: "Awaiting upload", value: "—" },
  { label: "Completed this week", value: "—" },
];

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STATS.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="pb-2">
              <CardDescription>{stat.label}</CardDescription>
              <CardTitle className="text-3xl">{stat.value}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Live metrics arrive with the dashboard feature.
            </CardContent>
          </Card>
        ))}
      </section>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Welcome to CreatorOps</CardTitle>
          <CardDescription>
            Sidebar, header, workspace switching, and TanStack Query are wired up. Real metrics, the
            pipeline board, and analytics are next.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
