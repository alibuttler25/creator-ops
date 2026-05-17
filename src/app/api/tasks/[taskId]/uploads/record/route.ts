import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const bodySchema = z.object({
  fileName: z.string().min(1).max(255),
  fileUrl: z.string().min(1),
  fileType: z.string().min(1).max(255),
  fileSize: z.number().int().nonnegative(),
  expiresAt: z.string().datetime({ offset: true }).optional().nullable(),
});

interface RouteParams {
  params: { taskId: string };
}

export async function POST(req: Request, { params }: RouteParams) {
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

  const { data, error } = await supabase
    .from("task_uploads")
    .insert({
      task_id: task.id,
      workspace_id: task.workspace_id,
      uploaded_by: user.id,
      file_name: parsed.fileName,
      file_url: parsed.fileUrl,
      file_type: parsed.fileType,
      file_size: parsed.fileSize,
      expires_at: parsed.expiresAt ?? null,
    })
    .select("*")
    .single();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ upload: data });
}
