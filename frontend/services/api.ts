import axios from "axios";

import type {
  ClipsResponse,
  JobState,
  ProcessResponse,
} from "@/types";

const baseURL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

const http = axios.create({ baseURL, timeout: 15000 });

export async function processVideo(url: string): Promise<ProcessResponse> {
  const { data } = await http.post<ProcessResponse>("/process", { url });
  return data;
}

export async function getStatus(jobId: string): Promise<JobState> {
  const { data } = await http.get<JobState>(`/status/${jobId}`);
  return data;
}

export async function getClips(jobId: string): Promise<ClipsResponse> {
  const { data } = await http.get<ClipsResponse>(`/clips/${jobId}`);
  return data;
}

export async function renderClips(
  jobId: string,
  clipIds: string[],
): Promise<JobState> {
  const { data } = await http.post<JobState>("/render", {
    job_id: jobId,
    clip_ids: clipIds,
  });
  return data;
}
