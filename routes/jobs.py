"""Async job routes — the contract the Next.js frontend was built against.

* ``POST /process`` — kick off the analysis pipeline, return a ``job_id``.
* ``GET  /status/{job_id}`` — poll for progress.
* ``GET  /clips/{job_id}`` — fetch detected clip candidates.
* ``POST /render`` — start rendering selected clips (captions + 9:16).

These routes do **not** replace the existing synchronous ``/clips``,
``/clips/analyze``, ``/clips/render`` endpoints — they're an *adapter* on top
of the same services. Both interfaces stay supported.
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status

from core.logging_config import get_logger
from routes.schemas import (
    JobClipModel,
    JobClipsResponse,
    JobRenderRequest,
    JobStateResponse,
    ProcessRequest,
    ProcessResponse,
)
from services.jobs import JobNotFoundError, default_store
from services.worker import spawn_process_thread, spawn_render_thread
from utils.errors import ClipperError, InvalidURLError
from utils.validators import validate_youtube_url

logger = get_logger(__name__)
router = APIRouter(tags=["jobs"])


@router.post(
    "/process",
    response_model=ProcessResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Start an async analysis job for a YouTube URL.",
)
def start_process(payload: ProcessRequest) -> ProcessResponse:
    """Validate the URL, create a job record, and spawn a background worker."""
    try:
        canonical = validate_youtube_url(str(payload.url))
    except InvalidURLError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    store = default_store()
    job = store.create(url=canonical)
    spawn_process_thread(job.id, store=store)
    logger.info("Spawned process worker for job %s", job.id)
    return ProcessResponse(job_id=job.id)


@router.get(
    "/status/{job_id}",
    response_model=JobStateResponse,
    summary="Poll the current state of an analysis or render job.",
)
def get_status(job_id: str) -> JobStateResponse:
    try:
        job = default_store().get(job_id)
    except JobNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    state = job.public_state()
    return JobStateResponse(**state)


@router.get(
    "/clips/{job_id}",
    response_model=JobClipsResponse,
    summary="Return the detected clip candidates for a job.",
)
def list_clips(job_id: str) -> JobClipsResponse:
    try:
        job = default_store().get(job_id)
    except JobNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    if job.status == "failed":
        # Mirror what the frontend expects when polling — show the error.
        raise HTTPException(status_code=409, detail=job.error or "Job failed")
    clips = [
        JobClipModel(
            id=c.id,
            title=c.title,
            start=c.start,
            end=c.end,
            score=c.score,
            duration=c.duration,
        )
        for c in job.candidates
    ]
    return JobClipsResponse(job_id=job.id, clips=clips)


@router.post(
    "/render",
    response_model=JobStateResponse,
    summary="Render selected clips for a job (async).",
)
def start_render(payload: JobRenderRequest) -> JobStateResponse:
    store = default_store()
    try:
        job = store.get(payload.job_id)
    except JobNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    if not job.candidates:
        raise HTTPException(
            status_code=409,
            detail="No clip candidates available — wait for /status/{job_id} to complete.",
        )
    if not payload.clip_ids:
        raise HTTPException(status_code=422, detail="clip_ids must not be empty")
    if len(payload.clip_ids) > len(job.candidates):
        raise HTTPException(
            status_code=422,
            detail=(
                f"Requested {len(payload.clip_ids)} clips but only "
                f"{len(job.candidates)} were detected"
            ),
        )
    known_ids = {c.id for c in job.candidates}
    unknown = [cid for cid in payload.clip_ids if cid not in known_ids]
    if unknown:
        raise HTTPException(
            status_code=422,
            detail=f"Unknown clip ids: {unknown}",
        )

    # Transition the job synchronously so the frontend's *first* /status poll
    # (5s later) doesn't see the stale "completed/done" state from the
    # analysis phase.
    try:
        store.update(
            payload.job_id,
            status="processing",
            stage="rendering",
            downloads=None,
            error=None,
        )
    except ClipperError as exc:  # pragma: no cover - defensive
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    spawn_render_thread(
        payload.job_id,
        list(payload.clip_ids),
        store=store,
        vertical=payload.vertical,
        captions=payload.captions,
    )
    logger.info(
        "Spawned render worker for job %s (%d clip(s))",
        payload.job_id,
        len(payload.clip_ids),
    )
    job = store.get(payload.job_id)
    return JobStateResponse(**job.public_state())
