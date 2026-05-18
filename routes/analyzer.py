"""Transcript analysis route — produces ranked clip candidates."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, status

from core.logging_config import get_logger
from routes.schemas import AnalyzeRequest, AnalyzeResponse, ClipCandidateModel
from services.analyzer import AnalysisError, analyze_transcript

logger = get_logger(__name__)
router = APIRouter(prefix="/clips", tags=["clips"])


@router.post(
    "/analyze",
    response_model=AnalyzeResponse,
    status_code=status.HTTP_200_OK,
    summary="Analyze a transcript JSON and return ranked clip candidates.",
)
def analyze(payload: AnalyzeRequest) -> AnalyzeResponse:
    """Run the transcript analyzer and return non-overlapping clip candidates."""
    source: dict[str, Any] | str = (
        payload.transcript_path if payload.transcript_path else payload.transcript  # type: ignore[assignment]
    )
    try:
        result = analyze_transcript(
            source,
            min_clip_seconds=payload.min_clip_seconds,
            max_clip_seconds=payload.max_clip_seconds,
            max_candidates=payload.max_candidates,
            save=payload.save,
        )
    except AnalysisError as exc:
        logger.warning("Analysis failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    candidates = [ClipCandidateModel(**c.to_dict()) for c in result.candidates]
    return AnalyzeResponse(
        candidates=candidates,
        output_path=str(result.output_path) if result.output_path else None,
        transcript_duration=result.transcript_duration,
        segment_count=result.metadata.get("segment_count"),
    )
