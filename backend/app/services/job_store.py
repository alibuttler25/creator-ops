"""In-memory job store with thread-safe immutable updates.

For MVP only — restarts lose state. SQLite persistence is a later
concern. Job state is a frozen dataclass; updates return a new copy.
"""
from __future__ import annotations

import threading
import uuid
from dataclasses import dataclass, field, replace
from pathlib import Path
from typing import Literal, Optional

JobStage = Literal[
    "queued", "downloading", "extracting_audio", "transcribing",
    "analyzing", "ready_for_selection", "rendering", "captioning",
    "verticalizing", "complete", "failed",
]


@dataclass(frozen=True)
class StoredCandidate:
    index: int
    title: str
    start: float
    end: float
    duration: float
    score: float


@dataclass(frozen=True)
class StoredOutput:
    index: int
    title: str
    duration: float
    local_path: Path
    download_url: str


@dataclass(frozen=True)
class JobState:
    job_id: str
    url: str
    stage: JobStage = "queued"
    progress: int = 0
    message: str = ""
    error: Optional[str] = None
    source_path: Optional[Path] = None
    audio_path: Optional[Path] = None
    transcript_path: Optional[Path] = None
    candidates: tuple[StoredCandidate, ...] = field(default_factory=tuple)
    outputs: tuple[StoredOutput, ...] = field(default_factory=tuple)


class JobStore:
    def __init__(self) -> None:
        self._jobs: dict[str, JobState] = {}
        self._lock = threading.RLock()

    def create(self, url: str) -> JobState:
        with self._lock:
            job_id = str(uuid.uuid4())
            state = JobState(job_id=job_id, url=url)
            self._jobs[job_id] = state
            return state

    def get(self, job_id: str) -> Optional[JobState]:
        with self._lock:
            return self._jobs.get(job_id)

    def update(self, job_id: str, **fields) -> JobState:
        with self._lock:
            current = self._jobs.get(job_id)
            if current is None:
                raise KeyError(job_id)
            updated = replace(current, **fields)
            self._jobs[job_id] = updated
            return updated


# Module-level singleton — survives across requests.
job_store = JobStore()
