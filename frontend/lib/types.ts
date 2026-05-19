// Mirrors the backend orchestration contract.

export type JobStage =
  | "queued"
  | "downloading"
  | "extracting_audio"
  | "transcribing"
  | "analyzing"
  | "ready_for_selection"
  | "rendering"
  | "captioning"
  | "verticalizing"
  | "complete"
  | "failed";

export interface ClipCandidate {
  index: number;
  title: string;
  start: number;
  end: number;
  duration: number;
  score: number;
}

export interface ClipOutput {
  index: number;
  title: string;
  duration: number;
  download_url: string;
}

export interface JobStatus {
  job_id: string;
  stage: JobStage;
  progress: number;
  message?: string | null;
  error?: string | null;
  candidates?: ClipCandidate[];
  outputs?: ClipOutput[];
}

export interface ClipsResponse {
  job_id: string;
  clips: ClipCandidate[];
}

export interface ProcessRequest {
  url: string;
}

export interface ProcessResponse {
  job_id: string;
}

export interface RenderRequest {
  job_id: string;
  clip_indices: number[];
}

export interface RenderResponse {
  job_id: string;
  status: "rendering";
}

export const STAGE_LABELS: Record<JobStage, string> = {
  queued: "Queued",
  downloading: "Downloading video",
  extracting_audio: "Extracting audio",
  transcribing: "Generating transcript",
  analyzing: "Analyzing transcript",
  ready_for_selection: "Preparing results",
  rendering: "Rendering clips",
  captioning: "Burning captions",
  verticalizing: "Converting to 9:16",
  complete: "Complete",
  failed: "Failed",
};

export const PROCESSING_STAGES: JobStage[] = [
  "downloading",
  "transcribing",
  "analyzing",
  "ready_for_selection",
];
