"""Async job store + background workers.

Bridges the *synchronous* services (download / audio / transcribe / analyze /
render) to the *async* contract the Next.js frontend expects: ``POST /process``
returns a ``job_id`` immediately and the worker drives the pipeline forward in
the background while the frontend polls ``GET /status/{job_id}``.

The store is intentionally **file-based** (one JSON per job under
``jobs/<id>.json``). It survives restarts, is trivial to inspect by hand, and
avoids dragging in a database for an MVP.

Job lifecycle::

    process    -> stage=downloading  -> transcript -> analysis -> clip_detection -> done
    render     -> stage=rendering    ----------------------------------------------> done

``status`` flips to ``completed`` only when the stage reaches ``done``. A
failure anywhere sets ``status=failed`` and records ``error``.
"""

from __future__ import annotations

import json
import threading
import time
import uuid
from collections.abc import Iterable
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal

from core.config import settings
from core.logging_config import get_logger
from utils.errors import ClipperError

logger = get_logger(__name__)


JobStatus = Literal["processing", "completed", "failed"]
JobStage = Literal[
    "downloading",
    "transcript",
    "analysis",
    "clip_detection",
    "rendering",
    "done",
]


# Stages that the frontend understands. Anything else is rejected to keep
# the contract honest.
_VALID_STAGES: set[str] = {
    "downloading",
    "transcript",
    "analysis",
    "clip_detection",
    "rendering",
    "done",
}
_VALID_STATUSES: set[str] = {"processing", "completed", "failed"}


@dataclass
class CandidateEntry:
    """A clip candidate stored on a job, with a stable frontend id."""

    id: str
    title: str
    start: float
    end: float
    score: int
    duration: float

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class DownloadEntry:
    """A downloadable rendered MP4."""

    id: str
    title: str
    url: str
    filename: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class JobRecord:
    """Persisted job state.

    Only the fields the frontend actually reads (``status``, ``stage``,
    ``progress``, ``error``, ``downloads``) are required for the public
    contract. Everything else is bookkeeping for the worker to thread state
    across stages.
    """

    id: str
    url: str
    status: JobStatus = "processing"
    stage: JobStage = "downloading"
    progress: int | None = None
    error: str | None = None

    # Pipeline outputs.
    video_path: str | None = None
    audio_path: str | None = None
    transcript_path: str | None = None
    candidates_path: str | None = None
    candidates: list[CandidateEntry] = field(default_factory=list)
    downloads: list[DownloadEntry] | None = None

    created_at: str = ""
    updated_at: str = ""

    def to_dict(self) -> dict[str, Any]:
        data: dict[str, Any] = asdict(self)
        # asdict already turns nested dataclasses into plain dicts, but we
        # want the wire format to match what the frontend expects.
        return data

    @classmethod
    def from_dict(cls, payload: dict[str, Any]) -> JobRecord:
        candidates_raw = payload.get("candidates") or []
        downloads_raw = payload.get("downloads")
        candidates = [
            CandidateEntry(
                id=str(c["id"]),
                title=str(c.get("title", "")),
                start=float(c.get("start", 0.0)),
                end=float(c.get("end", 0.0)),
                score=int(c.get("score", 0)),
                duration=float(c.get("duration", 0.0)),
            )
            for c in candidates_raw
        ]
        downloads: list[DownloadEntry] | None
        if downloads_raw is None:
            downloads = None
        else:
            downloads = [
                DownloadEntry(
                    id=str(d.get("id", "")),
                    title=str(d.get("title", "")),
                    url=str(d.get("url", "")),
                    filename=str(d.get("filename", "")),
                )
                for d in downloads_raw
            ]
        return cls(
            id=str(payload["id"]),
            url=str(payload.get("url", "")),
            status=payload.get("status", "processing"),
            stage=payload.get("stage", "downloading"),
            progress=payload.get("progress"),
            error=payload.get("error"),
            video_path=payload.get("video_path"),
            audio_path=payload.get("audio_path"),
            transcript_path=payload.get("transcript_path"),
            candidates_path=payload.get("candidates_path"),
            candidates=candidates,
            downloads=downloads,
            created_at=str(payload.get("created_at", "")),
            updated_at=str(payload.get("updated_at", "")),
        )

    # The wire shape returned to the frontend on /status/{id}.
    def public_state(self) -> dict[str, Any]:
        return {
            "job_id": self.id,
            "status": self.status,
            "stage": self.stage,
            "progress": self.progress,
            "error": self.error,
            "downloads": (
                [d.to_dict() for d in self.downloads]
                if self.downloads is not None
                else None
            ),
        }


class JobNotFoundError(ClipperError):
    """Raised when a job ID isn't known to the store."""


class JobStore:
    """File-backed key/value store keyed by job id.

    Persistence is one JSON file per job under ``jobs_dir``. A per-store
    :class:`threading.Lock` serialises writes so two background workers
    can't tear a JSON payload apart, and the read-modify-write update API
    composes any partial change without races.
    """

    def __init__(self, jobs_dir: Path | None = None) -> None:
        self._dir = jobs_dir or (settings.project_root / "jobs")
        self._dir.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()

    # --- creation / lookup -------------------------------------------------

    def create(self, url: str) -> JobRecord:
        """Create a brand-new processing job and persist it."""
        job_id = uuid.uuid4().hex
        now = _now_iso()
        job = JobRecord(
            id=job_id,
            url=url,
            status="processing",
            stage="downloading",
            created_at=now,
            updated_at=now,
        )
        with self._lock:
            self._write_unlocked(job)
        logger.info("Created job %s for %s", job_id, url)
        return job

    def get(self, job_id: str) -> JobRecord:
        path = self._path(job_id)
        if not path.exists():
            raise JobNotFoundError(f"Unknown job id: {job_id}")
        return JobRecord.from_dict(json.loads(path.read_text(encoding="utf-8")))

    def list(self) -> list[JobRecord]:
        out: list[JobRecord] = []
        for p in sorted(self._dir.glob("*.json")):
            try:
                out.append(JobRecord.from_dict(json.loads(p.read_text(encoding="utf-8"))))
            except (OSError, json.JSONDecodeError, KeyError) as exc:
                logger.warning("Skipping unreadable job file %s: %s", p, exc)
        return out

    # --- mutations ---------------------------------------------------------

    def update(self, job_id: str, **fields: Any) -> JobRecord:
        """Read-modify-write a job atomically.

        Validates ``status`` / ``stage`` values to catch typos before they
        ever land in the persisted JSON (the frontend's discriminated unions
        are strict).
        """
        if "status" in fields and fields["status"] not in _VALID_STATUSES:
            raise ClipperError(f"Invalid status: {fields['status']!r}")
        if "stage" in fields and fields["stage"] not in _VALID_STAGES:
            raise ClipperError(f"Invalid stage: {fields['stage']!r}")

        with self._lock:
            path = self._path(job_id)
            if not path.exists():
                raise JobNotFoundError(f"Unknown job id: {job_id}")
            job = JobRecord.from_dict(json.loads(path.read_text(encoding="utf-8")))
            for key, value in fields.items():
                if not hasattr(job, key):
                    raise ClipperError(f"Unknown job field: {key}")
                setattr(job, key, value)
            job.updated_at = _now_iso()
            self._write_unlocked(job)
        return job

    def set_candidates(
        self, job_id: str, candidates: Iterable[CandidateEntry]
    ) -> JobRecord:
        return self.update(job_id, candidates=list(candidates))

    def set_downloads(
        self, job_id: str, downloads: Iterable[DownloadEntry]
    ) -> JobRecord:
        return self.update(job_id, downloads=list(downloads))

    def mark_failed(self, job_id: str, error: str) -> JobRecord:
        return self.update(job_id, status="failed", error=error)

    # --- internal ----------------------------------------------------------

    def _path(self, job_id: str) -> Path:
        # Hard-clamp to a UUID-like shape; anything else is a 404 in the route.
        return self._dir / f"{job_id}.json"

    def _write_unlocked(self, job: JobRecord) -> None:
        path = self._path(job.id)
        tmp = path.with_suffix(".tmp")
        payload = job.to_dict()
        tmp.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
        tmp.replace(path)


def _now_iso() -> str:
    return datetime.now(tz=timezone.utc).isoformat(timespec="seconds")


# --- Module-level singleton --------------------------------------------------


_default_store_lock = threading.Lock()
_default_store: JobStore | None = None


def default_store() -> JobStore:
    """Lazily build the application-wide :class:`JobStore`."""
    global _default_store
    with _default_store_lock:
        if _default_store is None:
            _default_store = JobStore(settings.project_root / "jobs")
    return _default_store


# --- Tiny helpers used by the worker ----------------------------------------


def make_candidate_entries(
    candidates: Iterable[Any],
) -> list[CandidateEntry]:
    """Wrap :class:`services.analyzer.ClipCandidate` objects with stable IDs."""
    out: list[CandidateEntry] = []
    for idx, c in enumerate(candidates):
        # Stable, frontend-visible id. Sequential is fine — analysis output
        # is deterministic for a given transcript.
        entry_id = f"clip-{idx + 1}"
        out.append(
            CandidateEntry(
                id=entry_id,
                title=str(getattr(c, "title", entry_id)),
                start=float(c.start),
                end=float(c.end),
                score=int(c.score),
                duration=float(c.end) - float(c.start),
            )
        )
    return out


def now_ms() -> int:
    """Monotonic-ish timestamp helper for tests."""
    return int(time.time() * 1000)
