"use server";

import { revalidatePath } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/slug";
import { workspaceSetupSchema, type WorkspaceSetupInput } from "@/features/auth/schemas";
import type { TablesInsert, Workspace } from "@/types/database";

export type CreateWorkspaceResult =
  | { ok: true; workspace: Workspace }
  | { ok: false; error: string };

/**
 * Create a workspace and add the calling user as its owner.
 *
 * RLS isn't permissive enough for a brand-new user to insert into
 * `workspaces` + `workspace_members` directly (no insert policy in the
 * spec), so this runs server-side with the service-role client after
 * authenticating the caller against their cookie-based session.
 */
export async function createWorkspaceAction(
  input: WorkspaceSetupInput,
): Promise<CreateWorkspaceResult> {
  const parsed = workspaceSetupSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid workspace input" };
  }

  const supabase = createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { ok: false, error: "You must be signed in to create a workspace." };
  }

  const admin = createAdminClient();

  // Ensure a `users` row exists. With email confirmation the auth user
  // may exist before the public profile row gets seeded by a trigger.
  const profile: TablesInsert<"users"> = {
    id: user.id,
    email: user.email ?? parsed.data.name,
    full_name:
      (user.user_metadata?.full_name as string | undefined) ?? user.email ?? parsed.data.name,
  };
  const { error: profileError } = await admin.from("users").upsert(profile, {
    onConflict: "id",
  });
  if (profileError) {
    return { ok: false, error: profileError.message };
  }

  const baseSlug = slugify(parsed.data.slug || parsed.data.name);
  const slug = await ensureUniqueSlug(admin, baseSlug);

  const workspaceRow: TablesInsert<"workspaces"> = {
    owner_id: user.id,
    name: parsed.data.name,
    slug,
  };

  const { data: workspace, error: workspaceError } = await admin
    .from("workspaces")
    .insert(workspaceRow)
    .select("*")
    .single();

  if (workspaceError || !workspace) {
    return { ok: false, error: workspaceError?.message ?? "Failed to create workspace" };
  }

  const memberRow: TablesInsert<"workspace_members"> = {
    workspace_id: workspace.id,
    user_id: user.id,
    role: "owner",
    invited_by: user.id,
  };

  const { error: memberError } = await admin.from("workspace_members").insert(memberRow);
  if (memberError) {
    // Best-effort rollback: remove the orphaned workspace.
    await admin.from("workspaces").delete().eq("id", workspace.id);
    return { ok: false, error: memberError.message };
  }

  await admin.from("activity_logs").insert({
    workspace_id: workspace.id,
    user_id: user.id,
    action: "workspace.created",
    target_type: "workspace",
    target_id: workspace.id,
    metadata: { team_size: parsed.data.teamSize, slug, name: parsed.data.name },
  });

  revalidatePath("/dashboard");
  return { ok: true, workspace };
}

async function ensureUniqueSlug(
  admin: ReturnType<typeof createAdminClient>,
  base: string,
): Promise<string> {
  const candidates = [base, ...Array.from({ length: 24 }, (_, i) => `${base}-${i + 2}`)];

  for (const candidate of candidates) {
    const { data, error } = await admin
      .from("workspaces")
      .select("id")
      .eq("slug", candidate)
      .maybeSingle();
    if (error) throw error;
    if (!data) return candidate;
  }

  // Extremely unlikely fallback: append a random suffix.
  return `${base}-${Math.random().toString(36).slice(2, 6)}`;
}
