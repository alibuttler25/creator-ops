"""Pipeline orchestration.

Runs the 7 existing services in sequence and updates job state at
each stage. Single-threaded executor enforces sequential rendering
across all jobs (architecture rule). Existing services unchanged.
"""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from typing import Sequence

from app.services import (
    audio_extractor as ax,
    caption_service as cs,
    clip_renderer as cr,
    transcript_analyzer as ta,
    transcript_service as ts,
    vertical_converter as vc,
    youtube_downloader as ytd,
)
from app.services.job_store import (
    JobState, StoredCandidate, StoredOutput, job_store,
)
from app.utils.logger import get_logger

logger = get_logger(__name__)

# max_workers=1 → sequential across the entire backend, satisfies
# "sequential rendering only" + protects 8 GB RAM target.
_executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="pipeline")


def submit_analysis(job_id: str) -> None:
    _executor.submit(_run_analysis, job_id)


def submit_render(job_id: str, indices: Sequence[int]) -> None:
    _executor.submit(_run_render, job_id, list(indices))


def _fail(job_id: str, exc: Exception, stage: str) -> None:
    logger.exception("Job %s failed at %s", job_id, stage)
    job_store.update(job_id, stage="failed", error=f"{stage}: {exc}")


def _run_analysis(job_id: str) -> None:
    state = job_store.get(job_id)
    if state is None:
        return
    try:
        job_store.update(job_id, stage="downloading", progress=5,
                         message="Validating URL and connection")
        d = ytd.download(state.url)
        job_store.update(job_id, source_path=d.file_path,
                         stage="extracting_audio", progress=25,
                         message="Extracting audio")
        a = ax.extract_wav(d.file_path)
        job_store.update(job_id, audio_path=a.output_path,
                         stage="transcribing", progress=45,
                         message="Generating transcript (Whisper)")
        t = ts.transcribe(a.output_path)
        job_store.update(job_id, transcript_path=t.json_path,
                         stage="analyzing", progress=80,
                         message="Scoring viral moments")
        clips = ta.analyze(t.json_path, max_clips=10)
        candidates = tuple(
            StoredCandidate(
                index=i, title=c.title, start=c.start, end=c.end,
                duration=c.duration, score=c.score,
            ) for i, c in enumerate(clips)
        )
        job_store.update(job_id, candidates=candidates,
                         stage="ready_for_selection", progress=100,
                         message=f"Found {len(candidates)} clip(s)")
    except Exception as exc:
        _fail(job_id, exc, "analysis")


def _run_render(job_id: str, indices: list[int]) -> None:
    state = job_store.get(job_id)
    if state is None or state.source_path is None or state.transcript_path is None:
        _fail(job_id, RuntimeError("job not ready"), "render-precheck")
        return
    selected = [c for c in state.candidates if c.index in indices]
    if not selected:
        _fail(job_id, ValueError("no clips selected"), "render-precheck")
        return
    try:
        job_store.update(job_id, stage="rendering", progress=10,
                         message=f"Rendering {len(selected)} clip(s)")
        specs = [cr.ClipSpec(start=c.start, end=c.end, title=c.title) for c in selected]
        rb = cr.render_clips(state.source_path, specs)

        job_store.update(job_id, stage="captioning", progress=50,
                         message="Burning captions")
        captioned: list = []
        for spec_idx, rendered in enumerate(rb.rendered):
            cap = cs.burn_captions(
                rendered.output_path, state.transcript_path,
                clip_window=(selected[spec_idx].start, selected[spec_idx].end),
            )
            captioned.append((selected[spec_idx], cap.output_path))

        job_store.update(job_id, stage="verticalizing", progress=80,
                         message="Converting to 9:16")
        outputs: list[StoredOutput] = []
        for cand, cap_path in captioned:
            v = vc.to_vertical(cap_path)
            outputs.append(StoredOutput(
                index=cand.index, title=cand.title, duration=cand.duration,
                local_path=v.output_path,
                download_url=f"/clips/{job_id}/file/{cand.index}",
            ))

        job_store.update(job_id, outputs=tuple(outputs),
                         stage="complete", progress=100,
                         message=f"{len(outputs)} clip(s) ready")
    except Exception as exc:
        _fail(job_id, exc, "render")
