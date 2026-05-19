"""Pydantic schemas for the API surface."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field, HttpUrl, model_validator


class ClipRequest(BaseModel):
    """Request body for kicking off the pipeline."""

    url: HttpUrl = Field(..., description="The YouTube video URL to process.")
    whisper_model: str | None = Field(
        default=None,
        description="Override the Whisper model name. Defaults to the server setting (base).",
    )
    language: str | None = Field(
        default=None,
        description="Force a transcription language (ISO 639-1). Omit to auto-detect.",
    )


class ClipResponse(BaseModel):
    """Response body returned once the pipeline finishes."""

    url: str
    video_id: str
    title: str
    video_path: str
    audio_path: str
    transcript_path: str
    language: str
    duration_seconds: float | None = None
    segment_count: int
    whisper_model: str


class HealthResponse(BaseModel):
    """Lightweight health-check response."""

    status: str
    whisper_model: str
    downloads_dir: str
    audio_dir: str
    transcripts_dir: str
    clips_dir: str


class ErrorResponse(BaseModel):
    """Generic error payload."""

    error: str
    detail: str | None = None


class AnalyzeRequest(BaseModel):
    """Request body for the transcript analyzer.

    Exactly one of ``transcript_path`` or ``transcript`` must be supplied.
    """

    transcript_path: str | None = Field(
        default=None,
        description="Path to a transcript JSON file produced by the pipeline.",
    )
    transcript: dict[str, Any] | None = Field(
        default=None,
        description="An inline transcript JSON body (mutually exclusive with transcript_path).",
    )
    min_clip_seconds: float = Field(
        default=60.0,
        gt=0,
        description="Minimum clip length in seconds (default 60).",
    )
    max_clip_seconds: float = Field(
        default=80.0,
        gt=0,
        description="Maximum clip length in seconds (default 80).",
    )
    max_candidates: int = Field(
        default=10,
        gt=0,
        le=100,
        description="Maximum number of non-overlapping candidates to return.",
    )
    save: bool = Field(
        default=True,
        description="If true, persist the candidates JSON next to the transcript.",
    )

    @model_validator(mode="after")
    def _exactly_one_source(self) -> AnalyzeRequest:
        if bool(self.transcript_path) == bool(self.transcript):
            raise ValueError(
                "Provide exactly one of 'transcript_path' or 'transcript'."
            )
        if self.min_clip_seconds > self.max_clip_seconds:
            raise ValueError(
                "'min_clip_seconds' must be <= 'max_clip_seconds'."
            )
        return self


class ClipCandidateModel(BaseModel):
    """A single clip candidate in the analyzer response."""

    title: str
    start: int
    end: int
    score: int


class AnalyzeResponse(BaseModel):
    """Analyzer response payload."""

    candidates: list[ClipCandidateModel]
    output_path: str | None = None
    transcript_duration: float | None = None
    segment_count: int | None = None


class ClipSpecModel(BaseModel):
    """A single clip range to render."""

    start: float = Field(..., ge=0, description="Clip start in seconds.")
    end: float = Field(..., gt=0, description="Clip end in seconds (must be > start).")
    title: str | None = Field(default=None, description="Optional clip title.")

    @model_validator(mode="after")
    def _validate_range(self) -> ClipSpecModel:
        if self.end <= self.start:
            raise ValueError("'end' must be greater than 'start'.")
        return self


class RenderRequest(BaseModel):
    """Request body for the clip render endpoint.

    Exactly one of ``clips`` or ``clips_path`` must be supplied.
    """

    video_path: str = Field(..., description="Path to the source video file.")
    clips: list[ClipSpecModel] | None = Field(
        default=None,
        description="Inline list of clip specs (mutually exclusive with clips_path).",
    )
    clips_path: str | None = Field(
        default=None,
        description="Path to a clip candidates JSON file (typically a *.clips.json).",
    )
    output_dir: str | None = Field(
        default=None,
        description="Override output directory (defaults to settings.clips_dir).",
    )
    video_codec: str | None = Field(default=None)
    audio_codec: str | None = Field(default=None)
    crf: int | None = Field(default=None, ge=0, le=51)
    preset: str | None = Field(default=None)
    audio_bitrate: str | None = Field(default=None)
    overwrite: bool = Field(default=True)
    continue_on_error: bool = Field(default=False)

    @model_validator(mode="after")
    def _exactly_one_source(self) -> RenderRequest:
        has_inline = bool(self.clips)
        has_path = bool(self.clips_path)
        if has_inline == has_path:
            raise ValueError(
                "Provide exactly one of 'clips' or 'clips_path'."
            )
        return self


class RenderedClipModel(BaseModel):
    """A successfully rendered clip."""

    title: str
    start: float
    end: float
    duration: float
    path: str
    rendered_in_seconds: float


class FailedClipModel(BaseModel):
    """A clip that failed to render (only present when continue_on_error=True)."""

    title: str | None = None
    start: float
    end: float
    error: str


class RenderResponse(BaseModel):
    """Response from the clip render endpoint."""

    source: str
    rendered: list[RenderedClipModel]
    failed: list[FailedClipModel]
    rendered_count: int
    failed_count: int


# --- Async job adapter schemas ----------------------------------------------


class ProcessRequest(BaseModel):
    """Request body for ``POST /process``."""

    url: HttpUrl = Field(..., description="The YouTube video URL to process.")


class ProcessResponse(BaseModel):
    """Returned immediately from ``POST /process``."""

    job_id: str


class DownloadItemModel(BaseModel):
    """A downloadable rendered clip surfaced to the frontend."""

    id: str
    title: str
    url: str
    filename: str


class JobStateResponse(BaseModel):
    """Response shape for ``GET /status/{job_id}`` and ``POST /render``."""

    job_id: str
    status: str
    stage: str
    progress: int | None = None
    error: str | None = None
    downloads: list[DownloadItemModel] | None = None


class JobClipModel(BaseModel):
    """A clip candidate as returned by ``GET /clips/{job_id}``."""

    id: str
    title: str
    start: float
    end: float
    score: int
    duration: float


class JobClipsResponse(BaseModel):
    """Response shape for ``GET /clips/{job_id}``."""

    job_id: str
    clips: list[JobClipModel]


class JobRenderRequest(BaseModel):
    """Request body for the async ``POST /render`` route."""

    job_id: str = Field(..., min_length=1)
    clip_ids: list[str] = Field(default_factory=list)
    vertical: bool = Field(
        default=True,
        description="Convert each clip to a 9:16 vertical export (center crop).",
    )
    captions: bool = Field(
        default=True,
        description="Burn lightweight SRT captions into each clip.",
    )
