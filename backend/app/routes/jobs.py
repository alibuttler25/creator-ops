"""Orchestration endpoints.

Wires existing services into an async pipeline:
    POST /process               start full analysis pipeline
    GET  /status/{job_id}       poll progress / outputs
    GET  /clips/{job_id}        list analyzed candidates
    POST /render                render selected clip indices
    GET  /clips/{job_id}/file/{index}  download final MP4
"""
from __future__ import annotations

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import FileResponse

from app.schemas.jobs import (
    ClipCandidateOut, ClipOutputOut, ClipsResponse, JobStatusResponse,
    ProcessRequest, ProcessResponse, RenderRequest, RenderResponse,
)
from app.services import youtube_downloader as ytd
from app.services.job_store import job_store
from app.services.pipeline import submit_analysis, submit_render
from app.utils.logger import get_logger

logger = get_logger(__name__)
router = APIRouter(tags=["jobs"])


def _to_status(state) -> JobStatusResponse:
    return JobStatusResponse(
        job_id=state.job_id, stage=state.stage, progress=state.progress,
        message=state.message or None, error=state.error,
        candidates=[ClipCandidateOut(**c.__dict__) for c in state.candidates] or None,
        outputs=[ClipOutputOut(index=o.index, title=o.title,
                               duration=o.duration, download_url=o.download_url)
                 for o in state.outputs] or None,
    )


@router.post("/process", response_model=ProcessResponse,
             summary="Start analysis pipeline for a YouTube URL")
def start(payload: ProcessRequest) -> ProcessResponse:
    url = payload.url.strip()
    if not ytd.is_valid_youtube_url(url):
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            f"Not a recognized YouTube URL: {url!r}")
    state = job_store.create(url)
    submit_analysis(state.job_id)
    logger.info("Started job %s for %s", state.job_id, url)
    return ProcessResponse(job_id=state.job_id)


@router.get("/status/{job_id}", response_model=JobStatusResponse,
            summary="Poll job status")
def status_endpoint(job_id: str) -> JobStatusResponse:
    state = job_store.get(job_id)
    if state is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Job not found")
    return _to_status(state)


@router.get("/clips/{job_id}", response_model=ClipsResponse,
            summary="List analyzed clip candidates")
def clips(job_id: str) -> ClipsResponse:
    state = job_store.get(job_id)
    if state is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Job not found")
    if state.stage in ("queued", "downloading", "extracting_audio",
                       "transcribing", "analyzing"):
        raise HTTPException(status.HTTP_409_CONFLICT,
                            f"Analysis still in progress: {state.stage}")
    return ClipsResponse(
        job_id=job_id,
        clips=[ClipCandidateOut(**c.__dict__) for c in state.candidates],
    )


@router.post("/render", response_model=RenderResponse,
             summary="Render selected clip indices")
def render(payload: RenderRequest) -> RenderResponse:
    state = job_store.get(payload.job_id)
    if state is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Job not found")
    if state.stage not in ("ready_for_selection", "complete", "failed"):
        raise HTTPException(status.HTTP_409_CONFLICT,
                            f"Job not ready for rendering: {state.stage}")
    valid = {c.index for c in state.candidates}
    bad = [i for i in payload.clip_indices if i not in valid]
    if bad:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            f"Invalid clip indices: {bad}")
    submit_render(payload.job_id, payload.clip_indices)
    return RenderResponse(job_id=payload.job_id)


@router.get("/clips/{job_id}/file/{index}",
            summary="Download a rendered clip MP4")
def download_clip(job_id: str, index: int):
    state = job_store.get(job_id)
    if state is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Job not found")
    match = next((o for o in state.outputs if o.index == index), None)
    if match is None or not match.local_path.is_file():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Clip file not ready")
    return FileResponse(
        path=str(match.local_path), media_type="video/mp4",
        filename=match.local_path.name,
    )
