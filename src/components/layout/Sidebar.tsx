"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { LogOut } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { isActiveNav, NAV_ITEMS } from "@/components/layout/nav-config";
import { WorkspaceSwitcher } from "@/components/layout/WorkspaceSwitcher";
import { signOutClient } from "@/features/auth/sign-out";
import { cn } from "@/lib/utils";
import { useActiveWorkspace, useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";

const ROLE_LABELS = {
  owner: "Owner",
  manager: "Manager",
  creator: "Creator",
  editor: "Editor",
  uploader: "Uploader",
} as const;

interface SidebarProps {
  onNavigate?: () => void;
}

export function Sidebar({ onNavigate }: SidebarProps) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const activeWorkspace = useActiveWorkspace();
  const unreadCount = useNotificationStore((s) => s.unreadCount);

  const handleSignOut = async () => {
    try {
      await signOutClient();
      router.replace("/login");
    } catch {
      // toast handled by upstream callers; no-op here.
    }
  };

  const fullName =
    (user?.user_metadata?.full_name as string | undefined) ?? user?.email ?? "Account";
  const initial = fullName.trim()[0]?.toUpperCase() ?? "?";
  const avatarUrl = (user?.user_metadata?.avatar_url as string | undefined) ?? undefined;

  return (
    <aside className="flex h-full w-full flex-col bg-card">
      <div className="space-y-3 px-3 pb-3 pt-4">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-2 px-1 py-1 text-sm font-semibold tracking-tight"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            C
          </span>
          <span>CreatorOps</span>
        </Link>
        <WorkspaceSwitcher />
      </div>

      <Separator />

      <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = isActiveNav(pathname, item.href);
          const showBadge = item.showUnreadBadge && unreadCount > 0;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="flex-1 truncate">{item.label}</span>
              {showBadge ? (
                <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <Separator />

      <div className="space-y-3 px-3 py-4">
        <div className="flex items-center gap-3">
          <Avatar className="h-9 w-9">
            {avatarUrl ? <AvatarImage src={avatarUrl} alt={fullName} /> : null}
            <AvatarFallback>{initial}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium">{fullName}</span>
            {activeWorkspace ? (
              <Badge variant="muted" className="mt-0.5 w-fit">
                {ROLE_LABELS[activeWorkspace.role]}
              </Badge>
            ) : (
              <span className="truncate text-xs text-muted-foreground">{user?.email}</span>
            )}
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          className="w-full justify-start gap-2 text-sm"
          onClick={handleSignOut}
        >
          <LogOut className="h-4 w-4" />
          Log out
        </Button>
      </div>
    </aside>
  );
}
