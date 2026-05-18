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
