import { NextResponse } from "next/server";
import { z } from "zod";

import { r2IsConfigured } from "@/lib/r2/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const bodySchema = z.object({
  fileName: z.string().min(1).max(255),
  contentType: z.string().min(1).max(255),
  fileSize: z.number().int().nonnegative().max(2_000_000_000),
});

interface RouteParams {
  params: { taskId: string };
}

export async function POST(req: Request, { params }: RouteParams) {
  if (!r2IsConfigured()) {
    return NextResponse.json(
      { enabled: false, reason: "R2 storage is not configured on this deployment." },
      { status: 503 },
    );
  }

  const supabase = createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(await req.json());
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid request body";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const { data: task, error: taskError } = await supabase
    .from("tasks")
    .select("id, workspace_id")
    .eq("id", params.taskId)
    .maybeSingle();
  if (taskError || !task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const { presignUpload } = await import("@/lib/r2/presign");
  const safeName = parsed.fileName.replace(/[^a-zA-Z0-9_.-]/g, "_");
  const key = `workspaces/${task.workspace_id}/tasks/${task.id}/${Date.now()}-${safeName}`;

  try {
    const uploadUrl = await presignUpload({
      key,
      contentType: parsed.contentType,
    });
    return NextResponse.json({
      enabled: true,
      uploadUrl,
      key,
      bucket: process.env.R2_BUCKET_NAME,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to presign upload";
    return NextResponse.json({ enabled: false, error: message }, { status: 500 });
  }
}
