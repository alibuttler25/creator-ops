"use client";

import { useCallback, useEffect, useMemo } from "react";

import { createClient } from "@/lib/supabase/client";
import { useAuthStore, type WorkspaceWithRole } from "@/store/authStore";
import type { Database } from "@/types/database";

type SupabaseClient = ReturnType<typeof createClient>;

const SITE_URL =
  typeof window !== "undefined" ? window.location.origin : (process.env.NEXT_PUBLIC_SITE_URL ?? "");

async function loadWorkspaces(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("workspace_members")
    .select("role, workspace:workspaces(*)")
    .eq("user_id", userId);

  if (error) throw error;

  type Row = {
    role: Database["public"]["Tables"]["workspace_members"]["Row"]["role"];
    workspace: Database["public"]["Tables"]["workspaces"]["Row"] | null;
  };

  return ((data ?? []) as unknown as Row[])
    .filter((row): row is Row & { workspace: NonNullable<Row["workspace"]> } =>
      Boolean(row.workspace),
    )
    .map<WorkspaceWithRole>((row) => ({ ...row.workspace, role: row.role }));
}

/**
 * Authentication facade. Wires Supabase auth events into the Zustand
 * `authStore`, loads workspaces on session change, and exposes helpers
 * for the login/signup/forgot-password forms.
 */
export function useAuth() {
  const supabase = useMemo(() => createClient(), []);

  const session = useAuthStore((s) => s.session);
  const user = useAuthStore((s) => s.user);
  const workspaces = useAuthStore((s) => s.workspaces);
  const activeWorkspaceId = useAuthStore((s) => s.activeWorkspaceId);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  const setSession = useAuthStore((s) => s.setSession);
  const setWorkspaces = useAuthStore((s) => s.setWorkspaces);
  const setHydrated = useAuthStore((s) => s.setHydrated);
  const reset = useAuthStore((s) => s.reset);

  useEffect(() => {
    let cancelled = false;

    const sync = async (incoming: typeof session) => {
      if (cancelled) return;
      setSession(incoming ?? null);
      if (incoming?.user) {
        try {
          const ws = await loadWorkspaces(supabase, incoming.user.id);
          if (!cancelled) setWorkspaces(ws);
        } catch (err) {
          console.error("Failed to load workspaces", err);
          if (!cancelled) setWorkspaces([]);
        }
      } else if (!cancelled) {
        setWorkspaces([]);
      }
      if (!cancelled) setHydrated(true);
    };

    supabase.auth
      .getSession()
      .then(({ data }) => sync(data.session))
      .catch((err) => {
        console.error("Failed to fetch initial session", err);
        if (!cancelled) setHydrated(true);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, next) => {
      void sync(next);
    });

    return () => {
      cancelled = true;
      subscription.subscription.unsubscribe();
    };
  }, [supabase, setSession, setWorkspaces, setHydrated]);

  const signInWithPassword = useCallback(
    async (email: string, password: string) => {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return data;
    },
    [supabase],
  );

  const signUpWithPassword = useCallback(
    async (input: { email: string; password: string; fullName: string }) => {
      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password,
        options: {
          data: { full_name: input.fullName },
          emailRedirectTo: SITE_URL ? `${SITE_URL}/auth/callback` : undefined,
        },
      });
      if (error) throw error;
      return data;
    },
    [supabase],
  );

  const signInWithGoogle = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: SITE_URL ? `${SITE_URL}/auth/callback` : undefined,
        queryParams: { access_type: "offline", prompt: "consent" },
      },
    });
    if (error) throw error;
  }, [supabase]);

  const requestPasswordReset = useCallback(
    async (email: string) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: SITE_URL ? `${SITE_URL}/auth/callback?type=recovery` : undefined,
      });
      if (error) throw error;
    },
    [supabase],
  );

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    reset();
  }, [supabase, reset]);

  return {
    supabase,
    session,
    user,
    workspaces,
    activeWorkspaceId,
    isHydrated,
    isAuthenticated: !!session,
    signInWithPassword,
    signUpWithPassword,
    signInWithGoogle,
    requestPasswordReset,
    signOut,
  };
}
