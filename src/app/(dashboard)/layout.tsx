import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthBootstrap } from "@/components/layout/AuthBootstrap";
import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: {
    default: "Dashboard — CreatorOps",
    template: "%s — CreatorOps",
  },
};

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=%2Fdashboard");
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <AuthBootstrap />
      <aside className="hidden w-60 shrink-0 border-r border-border md:block">
        <div className="fixed inset-y-0 left-0 w-60 border-r border-border bg-card">
          <Sidebar />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
