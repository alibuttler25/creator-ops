"use client";

import { createClient } from "@/lib/supabase/client";
import { useAuthStore } from "@/store/authStore";

export async function signOutClient() {
  const supabase = createClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  useAuthStore.getState().reset();
}
