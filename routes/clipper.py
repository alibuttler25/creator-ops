"""Pipeline routes — kick off downloads + transcription from a YouTube URL."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status

from core.logging_config import get_logger
from routes.schemas import ClipRequest, ClipResponse
from services.pipeline import run_pipeline
from utils.errors import (
    AudioExtractionError,
    DependencyMissingError,
    DownloadError,
    InvalidURLError,
    TranscriptionError,
)

logger = get_logger(__name__)
router = APIRouter(prefix="/clips", tags=["clips"])


@router.post(
    "",
    response_model=ClipResponse,
    status_code=status.HTTP_200_OK,
    summary="Run the download + transcribe pipeline for a YouTube URL.",
)
def create_clip(payload: ClipRequest) -> ClipResponse:
    """Download a YouTube video, extract audio, and produce a Whisper transcript."""
    try:
        result = run_pipeline(
            str(payload.url),
            whisper_model=payload.whisper_model,
            language=payload.language,
        )
    except InvalidURLError as exc:
        logger.warning("Rejecting invalid URL: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc
    except DependencyMissingError as exc:
        logger.error("Missing dependency: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except DownloadError as exc:
        logger.error("Download failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
    except AudioExtractionError as exc:
        logger.error("Audio extraction failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc
    except TranscriptionError as exc:
        logger.error("Transcription failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc

    return ClipResponse(**result.to_dict())
