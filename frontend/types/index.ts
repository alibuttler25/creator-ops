export type JobStage =
  | "downloading"
  | "transcript"
  | "analysis"
  | "clip_detection"
  | "rendering"
  | "done";

export type JobStatus = "processing" | "completed" | "failed";

export interface DownloadItem {
  id?: string;
  title: string;
  url: string;
  filename?: string;
}

export interface JobState {
  job_id: string;
  status: JobStatus;
  stage: JobStage;
  progress?: number;
  error?: string;
  downloads?: DownloadItem[];
}

export interface Clip {
  id: string;
  title: string;
  start: number;
  end: number;
  score: number;
  duration?: number;
}

export interface ClipsResponse {
  job_id: string;
  clips: Clip[];
}

export interface ProcessResponse {
  job_id: string;
}
