"use client";

import { create } from "zustand";

import type { Tables, TaskPriority, TaskStatus, TaskWorkflowStage } from "@/types/database";

export interface TaskFilters {
  status: TaskStatus[];
  priority: TaskPriority[];
  workflowStage: TaskWorkflowStage[];
  assigneeId: string | null;
}

const initialFilters: TaskFilters = {
  status: [],
  priority: [],
  workflowStage: [],
  assigneeId: null,
};

interface TaskState {
  tasks: Tables<"tasks">[];
  filters: TaskFilters;
  search: string;
  selectedTaskId: string | null;

  setTasks: (tasks: Tables<"tasks">[]) => void;
  upsertTask: (task: Tables<"tasks">) => void;
  removeTask: (id: string) => void;
  setFilters: (patch: Partial<TaskFilters>) => void;
  resetFilters: () => void;
  setSearch: (search: string) => void;
  setSelectedTaskId: (id: string | null) => void;
  reset: () => void;
}

const initialState = {
  tasks: [] as Tables<"tasks">[],
  filters: initialFilters,
  search: "",
  selectedTaskId: null as string | null,
};

export const useTaskStore = create<TaskState>((set) => ({
  ...initialState,
  setTasks: (tasks) => set({ tasks }),
  upsertTask: (task) =>
    set((state) => {
      const exists = state.tasks.some((t) => t.id === task.id);
      return {
        tasks: exists
          ? state.tasks.map((t) => (t.id === task.id ? task : t))
          : [task, ...state.tasks],
      };
    }),
  removeTask: (id) => set((state) => ({ tasks: state.tasks.filter((t) => t.id !== id) })),
  setFilters: (patch) => set((state) => ({ filters: { ...state.filters, ...patch } })),
  resetFilters: () => set({ filters: initialFilters }),
  setSearch: (search) => set({ search }),
  setSelectedTaskId: (selectedTaskId) => set({ selectedTaskId }),
  reset: () => set(initialState),
}));

export const selectFilteredTasks = (state: TaskState) => {
  const { tasks, filters, search } = state;
  const needle = search.trim().toLowerCase();

  return tasks.filter((task) => {
    if (filters.status.length > 0) {
      if (!task.status || !filters.status.includes(task.status)) return false;
    }
    if (filters.priority.length > 0) {
      if (!task.priority || !filters.priority.includes(task.priority)) return false;
    }
    if (filters.workflowStage.length > 0) {
      if (!task.workflow_stage || !filters.workflowStage.includes(task.workflow_stage)) {
        return false;
      }
    }
    if (filters.assigneeId && task.assigned_to !== filters.assigneeId) return false;
    if (needle) {
      const haystack = `${task.title} ${task.description ?? ""}`.toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
};
