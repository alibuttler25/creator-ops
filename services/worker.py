"""Background workers that drive a job through the pipeline.

Two entry points:

* :func:`run_process_job` — handles the ``/process`` flow (download → audio →
  transcript → analysis → clip detection).
* :func:`run_render_job` — handles the ``/render`` flow (write SRTs, render
  the selected clips with optional captions + 9:16 conversion, populate
  ``downloads``).

Both functions are designed to run on a daemon thread spawned from the route
handler. They never raise — failures are caught and stored on the job record
so the frontend's status poll sees them.
"""

from __future__ import annotations

import os
import threading
from pathlib import Path

from core.config import settings
from core.logging_config import get_logger
from services.analyzer import analyze_transcript
from services.audio import extract_audio
from services.captions import load_transcript_segments, write_srt
from services.clipper import render_clips
from services.downloader import download_video
from services.jobs import (
    CandidateEntry,
    DownloadEntry,
    JobStore,
    default_store,
    make_candidate_entries,
)
from services.transcriber import transcribe_audio
from utils.errors import ClipperError
from utils.validators import validate_youtube_url

logger = get_logger(__name__)


# Mirror what the frontend's ``<a href={item.url}>`` will treat as an
# absolute URL. Lets the user point downloads at a different origin (e.g.
# behind a reverse proxy) without code edits.
_DEFAULT_BASE_URL = "http://localhost:8000"


def public_base_url() -> str:
    return os.getenv("PUBLIC_BASE_URL", _DEFAULT_BASE_URL)


# --- /process worker --------------------------------------------------------


def run_process_job(job_id: str, store: JobStore | None = None) -> None:
    """Drive the analysis half of the pipeline for ``job_id``."""
    s = store or default_store()
    try:
        job = s.get(job_id)
        url = validate_youtube_url(job.url)
        # stage 1: download
        logger.info("[job %s] stage=downloading url=%s", job_id, url)
        s.update(job_id, status="processing", stage="downloading", error=None)
        download = download_video(url)
        s.update(job_id, video_path=str(download.video_path))

        # stage 2: extract audio + transcribe
        logger.info("[job %s] stage=transcript", job_id)
        s.update(job_id, stage="transcript")
        audio = extract_audio(download.video_path)
        s.update(job_id, audio_path=str(audio.audio_path))
        transcription = transcribe_audio(
            audio.audio_path,
            extra_metadata={
                "source_url": url,
                "video_id": download.video_id,
                "title": download.title,
                "uploader": download.uploader,
                "video_duration_seconds": download.duration,
            },
        )
        s.update(job_id, transcript_path=str(transcription.transcript_path))

        # stage 3: analyze the transcript
        logger.info("[job %s] stage=analysis", job_id)
        s.update(job_id, stage="analysis")
        result = analyze_transcript(transcription.transcript_path)
        entries = make_candidate_entries(result.candidates)

        # stage 4: surface clip detection results to the frontend
        logger.info(
            "[job %s] stage=clip_detection candidates=%d", job_id, len(entries)
        )
        s.update(
            job_id,
            stage="clip_detection",
            candidates=entries,
            candidates_path=(
                str(result.output_path) if result.output_path is not None else None
            ),
        )

        # done — frontend redirects to /clips/{id}
        s.update(job_id, stage="done", status="completed")
        logger.info("[job %s] process pipeline complete", job_id)
    except Exception as exc:  # noqa: BLE001 - every failure must persist
        logger.exception("[job %s] process pipeline failed", job_id)
        try:
            s.mark_failed(job_id, _short_error(exc))
        except ClipperError:
            logger.exception("[job %s] also failed to persist failure", job_id)


# --- /render worker ---------------------------------------------------------


def run_render_job(
    job_id: str,
    clip_ids: list[str],
    *,
    store: JobStore | None = None,
    vertical: bool = True,
    captions: bool = True,
) -> None:
    """Render selected clips for an already-analyzed job."""
    s = store or default_store()
    try:
        job = s.get(job_id)
        if not job.video_path or not Path(job.video_path).exists():
            raise ClipperError("Source video for this job is missing on disk")
        if not job.candidates:
            raise ClipperError("No clip candidates available for this job")

        selected, missing = _select_candidates(job.candidates, clip_ids)
        if missing:
            raise ClipperError(f"Unknown clip ids: {sorted(missing)}")
        if not selected:
            raise ClipperError("No clip ids supplied")
        if len(selected) > len(job.candidates):
            # Mirror the spec: "user cannot request more than AI detected".
            raise ClipperError(
                f"Requested {len(selected)} clips but only "
                f"{len(job.candidates)} were detected"
            )

        # Per-job output dir so /files/{id}/{filename}.mp4 stays scoped.
        job_clips_dir = settings.clips_dir / job_id
        job_clips_dir.mkdir(parents=True, exist_ok=True)

        # Write per-clip SRTs (optional).
        subtitles_paths: list[Path | None] | None = None
        if captions and job.transcript_path:
            segments = load_transcript_segments(Path(job.transcript_path))
            subtitles_paths = []
            for entry in selected:
                srt_path = job_clips_dir / f"{entry.id}.srt"
                write_srt(segments, entry.start, entry.end, srt_path)
                subtitles_paths.append(srt_path)

        # Reset any previous downloads from a prior /render of this job and
        # mark the worker as live before the long ffmpeg invocations start.
        s.update(
            job_id,
            status="processing",
            stage="rendering",
            error=None,
            downloads=None,
        )

        result = render_clips(
            video_path=Path(job.video_path),
            clips=[
                {"start": c.start, "end": c.end, "title": c.title}
                for c in selected
            ],
            output_dir=job_clips_dir,
            vertical=vertical,
            subtitles_paths=subtitles_paths,
            continue_on_error=False,
        )

        base = public_base_url().rstrip("/")
        downloads = [
            DownloadEntry(
                id=entry.id,
                title=entry.title,
                filename=rendered.path.name,
                url=f"{base}/files/{job_id}/{rendered.path.name}",
            )
            for entry, rendered in zip(selected, result.rendered, strict=True)
        ]
        s.update(
            job_id,
            stage="done",
            status="completed",
            downloads=downloads,
        )
        logger.info(
            "[job %s] render complete: %d clip(s) rendered",
            job_id,
            len(downloads),
        )
    except Exception as exc:  # noqa: BLE001 - persist every failure
        logger.exception("[job %s] render failed", job_id)
        try:
            s.mark_failed(job_id, _short_error(exc))
        except ClipperError:
            logger.exception("[job %s] also failed to persist failure", job_id)


# --- Helpers ----------------------------------------------------------------


def spawn_process_thread(job_id: str, store: JobStore | None = None) -> threading.Thread:
    """Spawn a daemon thread running :func:`run_process_job`."""
    t = threading.Thread(
        target=run_process_job,
        args=(job_id, store),
        name=f"process-{job_id[:8]}",
        daemon=True,
    )
    t.start()
    return t


def spawn_render_thread(
    job_id: str,
    clip_ids: list[str],
    *,
    store: JobStore | None = None,
    vertical: bool = True,
    captions: bool = True,
) -> threading.Thread:
    """Spawn a daemon thread running :func:`run_render_job`."""
    t = threading.Thread(
        target=run_render_job,
        args=(job_id, clip_ids),
        kwargs={"store": store, "vertical": vertical, "captions": captions},
        name=f"render-{job_id[:8]}",
        daemon=True,
    )
    t.start()
    return t


def _select_candidates(
    candidates: list[CandidateEntry],
    clip_ids: list[str],
) -> tuple[list[CandidateEntry], set[str]]:
    """Pick candidates by id, preserving the order requested by the caller."""
    by_id = {c.id: c for c in candidates}
    selected: list[CandidateEntry] = []
    missing: set[str] = set()
    for cid in clip_ids:
        if cid in by_id:
            selected.append(by_id[cid])
        else:
            missing.add(cid)
    return selected, missing


def _short_error(exc: Exception) -> str:
    msg = str(exc) or exc.__class__.__name__
    return msg[:500] + ("…" if len(msg) > 500 else "")


# Re-exported for tests / route handlers.
__all__ = [
    "run_process_job",
    "run_render_job",
    "spawn_process_thread",
    "spawn_render_thread",
    "public_base_url",
]
