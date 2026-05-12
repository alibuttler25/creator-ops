"use client";

import { create } from "zustand";

import type { Tables } from "@/types/database";

interface NotificationState {
  notifications: Tables<"notifications">[];
  unreadCount: number;
  isLoading: boolean;

  setNotifications: (notifications: Tables<"notifications">[]) => void;
  setUnreadCount: (count: number) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  prependNotification: (notification: Tables<"notifications">) => void;
  setLoading: (loading: boolean) => void;
  reset: () => void;
}

const computeUnread = (notifications: Tables<"notifications">[]) =>
  notifications.reduce((acc, n) => acc + (n.read_status ? 0 : 1), 0);

const initialState = {
  notifications: [] as Tables<"notifications">[],
  unreadCount: 0,
  isLoading: false,
};

export const useNotificationStore = create<NotificationState>((set) => ({
  ...initialState,
  setNotifications: (notifications) =>
    set({ notifications, unreadCount: computeUnread(notifications) }),
  setUnreadCount: (unreadCount) => set({ unreadCount }),
  markAsRead: (id) =>
    set((state) => {
      const notifications = state.notifications.map((n) =>
        n.id === id ? { ...n, read_status: true } : n,
      );
      return { notifications, unreadCount: computeUnread(notifications) };
    }),
  markAllAsRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read_status: true })),
      unreadCount: 0,
    })),
  prependNotification: (notification) =>
    set((state) => {
      const notifications = [notification, ...state.notifications];
      return { notifications, unreadCount: computeUnread(notifications) };
    }),
  setLoading: (isLoading) => set({ isLoading }),
  reset: () => set(initialState),
}));
