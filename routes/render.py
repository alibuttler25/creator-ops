"""Clip render route — turns clip specs into MP4 files via ffmpeg."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, status

from core.logging_config import get_logger
from routes.schemas import (
    FailedClipModel,
    RenderedClipModel,
    RenderRequest,
    RenderResponse,
)
from services.clipper import render_clips
from utils.errors import ClipRenderError, DependencyMissingError

logger = get_logger(__name__)
router = APIRouter(prefix="/clips", tags=["clips"])


@router.post(
    "/render",
    response_model=RenderResponse,
    status_code=status.HTTP_200_OK,
    summary="Render one or more clips from a source video using ffmpeg.",
)
def render(payload: RenderRequest) -> RenderResponse:
    """Cut clips out of ``video_path`` and save HD MP4s to the clips directory."""
    if payload.clips is not None:
        specs: list[dict[str, Any]] = [
            {"start": c.start, "end": c.end, "title": c.title} for c in payload.clips
        ]
    else:
        try:
            specs = _load_clips_file(Path(payload.clips_path))  # type: ignore[arg-type]
        except ClipRenderError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=str(exc),
            ) from exc

    if not specs:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No clips found in request.",
        )

    try:
        result = render_clips(
            video_path=payload.video_path,
            clips=specs,
            output_dir=Path(payload.output_dir) if payload.output_dir else None,
            video_codec=payload.video_codec,
            audio_codec=payload.audio_codec,
            crf=payload.crf,
            preset=payload.preset,
            audio_bitrate=payload.audio_bitrate,
            overwrite=payload.overwrite,
            continue_on_error=payload.continue_on_error,
        )
    except DependencyMissingError as exc:
        logger.error("Missing dependency: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except ClipRenderError as exc:
        logger.error("Render failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    return RenderResponse(
        source=str(result.source),
        rendered=[RenderedClipModel(**c.to_dict()) for c in result.rendered],
        failed=[FailedClipModel(**c.to_dict()) for c in result.failed],
        rendered_count=len(result.rendered),
        failed_count=len(result.failed),
    )


def _load_clips_file(path: Path) -> list[dict[str, Any]]:
    """Load a clips JSON file produced by the analyzer."""
    if not path.exists():
        raise ClipRenderError(f"Clips file not found: {path}")
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise ClipRenderError(f"Clips JSON is invalid: {exc}") from exc

    if isinstance(raw, dict) and "candidates" in raw:
        raw = raw["candidates"]
    if not isinstance(raw, list):
        raise ClipRenderError("Clips JSON must be a list of clip objects.")

    specs: list[dict[str, Any]] = []
    for entry in raw:
        if not isinstance(entry, dict):
            raise ClipRenderError(f"Clip entry is not an object: {entry!r}")
        if "start" not in entry or "end" not in entry:
            raise ClipRenderError(f"Clip entry missing start/end: {entry!r}")
        specs.append(
            {
                "start": entry["start"],
                "end": entry["end"],
                "title": entry.get("title"),
            }
        )
    return specs
