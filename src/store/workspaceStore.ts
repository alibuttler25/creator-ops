"use client";

import { create } from "zustand";

import type { Tables } from "@/types/database";

export type WorkspaceMemberWithUser = Tables<"workspace_members"> & {
  user: Pick<Tables<"users">, "id" | "full_name" | "email" | "avatar_url"> | null;
};

export interface WorkspaceSettings {
  defaultRole: Tables<"workspace_members">["role"];
  retentionDays: number;
  weeklyDigest: boolean;
}

const defaultSettings: WorkspaceSettings = {
  defaultRole: "creator",
  retentionDays: 30,
  weeklyDigest: true,
};

interface WorkspaceState {
  currentWorkspace: Tables<"workspaces"> | null;
  members: WorkspaceMemberWithUser[];
  settings: WorkspaceSettings;
  isLoadingMembers: boolean;

  setCurrentWorkspace: (workspace: Tables<"workspaces"> | null) => void;
  setMembers: (members: WorkspaceMemberWithUser[]) => void;
  setSettings: (patch: Partial<WorkspaceSettings>) => void;
  setLoadingMembers: (loading: boolean) => void;
  reset: () => void;
}

const initialState = {
  currentWorkspace: null,
  members: [] as WorkspaceMemberWithUser[],
  settings: defaultSettings,
  isLoadingMembers: false,
};

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  ...initialState,
  setCurrentWorkspace: (workspace) => set({ currentWorkspace: workspace }),
  setMembers: (members) => set({ members }),
  setSettings: (patch) =>
    set((state) => ({
      settings: { ...state.settings, ...patch },
    })),
  setLoadingMembers: (isLoadingMembers) => set({ isLoadingMembers }),
  reset: () => set(initialState),
}));
