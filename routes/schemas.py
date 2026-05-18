"""Pydantic schemas for the API surface."""

from __future__ import annotations

from pydantic import BaseModel, Field, HttpUrl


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
