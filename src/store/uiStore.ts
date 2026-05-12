"use client";

import { create } from "zustand";

export type ModalName =
  | "command-palette"
  | "create-workspace"
  | "create-task"
  | "invite-member"
  | null;

interface UIState {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  modal: ModalName;
  globalLoading: boolean;

  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;
  toggleMobileNav: () => void;
  openModal: (modal: Exclude<ModalName, null>) => void;
  closeModal: () => void;
  setGlobalLoading: (loading: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarCollapsed: false,
  mobileNavOpen: false,
  modal: null,
  globalLoading: false,

  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
  setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
  toggleMobileNav: () => set((s) => ({ mobileNavOpen: !s.mobileNavOpen })),
  openModal: (modal) => set({ modal }),
  closeModal: () => set({ modal: null }),
  setGlobalLoading: (globalLoading) => set({ globalLoading }),
}));
