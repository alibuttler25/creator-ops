"use client";

import { useAuth } from "@/features/auth/hooks/useAuth";

/**
 * Subscribes to Supabase auth events for the dashboard tree. Renders
 * nothing — only mounted to wire `useAuth()` exactly once.
 */
export function AuthBootstrap() {
  useAuth();
  return null;
}
