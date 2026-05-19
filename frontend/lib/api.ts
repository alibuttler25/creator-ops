import axios, { AxiosError } from "axios";
import type {
  ClipsResponse,
  JobStatus,
  ProcessResponse,
  RenderRequest,
  RenderResponse,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

const api = axios.create({
  baseURL: API_BASE,
  timeout: 60_000,
  headers: { "Content-Type": "application/json" },
});

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

function unwrap(err: unknown): never {
  if (err instanceof AxiosError) {
    const status = err.response?.status ?? 0;
    const detail =
      (err.response?.data as { detail?: string } | undefined)?.detail ??
      err.message;
    throw new ApiError(status, detail);
  }
  throw err;
}

export async function startJob(url: string): Promise<ProcessResponse> {
  try {
    const r = await api.post<ProcessResponse>("/process", { url });
    return r.data;
  } catch (e) {
    unwrap(e);
  }
}

export async function getStatus(jobId: string): Promise<JobStatus> {
  try {
    const r = await api.get<JobStatus>(`/status/${jobId}`);
    return r.data;
  } catch (e) {
    unwrap(e);
  }
}

export async function getClips(jobId: string): Promise<ClipsResponse> {
  try {
    const r = await api.get<ClipsResponse>(`/clips/${jobId}`);
    return r.data;
  } catch (e) {
    unwrap(e);
  }
}

export async function renderClips(req: RenderRequest): Promise<RenderResponse> {
  try {
    const r = await api.post<RenderResponse>("/render", req);
    return r.data;
  } catch (e) {
    unwrap(e);
  }
}

export function downloadUrl(jobId: string, index: number): string {
  return `${API_BASE}/clips/${jobId}/file/${index}`;
}
