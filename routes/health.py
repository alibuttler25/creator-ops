"""Health-check route."""

from __future__ import annotations

from fastapi import APIRouter

from core.config import settings
from routes.schemas import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    """Return basic information about the running service."""
    return HealthResponse(
        status="ok",
        whisper_model=settings.whisper_model,
        downloads_dir=str(settings.downloads_dir),
        audio_dir=str(settings.audio_dir),
        transcripts_dir=str(settings.transcripts_dir),
        clips_dir=str(settings.clips_dir),
    )
