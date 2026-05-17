"use client";

import { create } from "zustand";

import type { TaskListFilters } from "@/services/taskService";

export type TaskView = "table" | "card";

const initialFilters: TaskListFilters = {
  status: [],
  priority: [],
  workflowStage: [],
  assigneeId: null,
  search: undefined,
  dueBefore: null,
  dueAfter: null,
};

interface TaskState {
  filters: TaskListFilters;
  search: string;
  selectedTaskId: string | null;
  view: TaskView;
  selectedIds: string[];

  setFilters: (next: TaskListFilters) => void;
  resetFilters: () => void;
  setSearch: (search: string) => void;
  setSelectedTaskId: (id: string | null) => void;
  setView: (view: TaskView) => void;
  setSelectedIds: (ids: string[]) => void;
  toggleSelected: (id: string) => void;
  clearSelected: () => void;
  reset: () => void;
}

const initialState = {
  filters: initialFilters,
  search: "",
  selectedTaskId: null as string | null,
  view: "table" as TaskView,
  selectedIds: [] as string[],
};

export const useTaskStore = create<TaskState>((set) => ({
  ...initialState,
  setFilters: (next) => set({ filters: next }),
  resetFilters: () => set({ filters: initialFilters }),
  setSearch: (search) => set({ search }),
  setSelectedTaskId: (selectedTaskId) => set({ selectedTaskId }),
  setView: (view) => set({ view }),
  setSelectedIds: (selectedIds) => set({ selectedIds }),
  toggleSelected: (id) =>
    set((state) => ({
      selectedIds: state.selectedIds.includes(id)
        ? state.selectedIds.filter((x) => x !== id)
        : [...state.selectedIds, id],
    })),
  clearSelected: () => set({ selectedIds: [] }),
  reset: () => set(initialState),
}));
