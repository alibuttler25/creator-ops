"use client";

import type { Session, User } from "@supabase/supabase-js";
import { create } from "zustand";

import type { Workspace, WorkspaceMember } from "@/types/database";

export type WorkspaceWithRole = Workspace & { role: WorkspaceMember["role"] };

interface AuthState {
  session: Session | null;
  user: User | null;
  workspaces: WorkspaceWithRole[];
  activeWorkspaceId: string | null;
  isHydrated: boolean;

  setSession: (session: Session | null) => void;
  setWorkspaces: (workspaces: WorkspaceWithRole[]) => void;
  setActiveWorkspaceId: (id: string | null) => void;
  setHydrated: (hydrated: boolean) => void;
  reset: () => void;
}

const initialState = {
  session: null,
  user: null,
  workspaces: [] as WorkspaceWithRole[],
  activeWorkspaceId: null,
  isHydrated: false,
};

export const useAuthStore = create<AuthState>((set) => ({
  ...initialState,
  setSession: (session) => set({ session, user: session?.user ?? null }),
  setWorkspaces: (workspaces) =>
    set((state) => ({
      workspaces,
      activeWorkspaceId:
        state.activeWorkspaceId && workspaces.some((w) => w.id === state.activeWorkspaceId)
          ? state.activeWorkspaceId
          : (workspaces[0]?.id ?? null),
    })),
  setActiveWorkspaceId: (id) => set({ activeWorkspaceId: id }),
  setHydrated: (isHydrated) => set({ isHydrated }),
  reset: () => set({ ...initialState, isHydrated: true }),
}));

export const useActiveWorkspace = () => {
  const workspaces = useAuthStore((s) => s.workspaces);
  const activeId = useAuthStore((s) => s.activeWorkspaceId);
  return workspaces.find((w) => w.id === activeId) ?? null;
};
