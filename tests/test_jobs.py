"""Tests for the file-backed job store."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from services.jobs import (
    CandidateEntry,
    DownloadEntry,
    JobNotFoundError,
    JobStore,
    make_candidate_entries,
)
from utils.errors import ClipperError


def test_create_persists_initial_state(tmp_path: Path):
    store = JobStore(tmp_path)
    job = store.create("https://youtu.be/abc123")
    assert job.id
    assert job.status == "processing"
    assert job.stage == "downloading"
    assert job.error is None
    assert job.downloads is None
    on_disk = json.loads((tmp_path / f"{job.id}.json").read_text(encoding="utf-8"))
    assert on_disk["url"] == "https://youtu.be/abc123"
    assert on_disk["status"] == "processing"


def test_update_round_trip(tmp_path: Path):
    store = JobStore(tmp_path)
    job = store.create("https://youtu.be/abc")
    store.update(job.id, stage="analysis")
    fresh = store.get(job.id)
    assert fresh.stage == "analysis"
    assert fresh.status == "processing"


def test_update_validates_stage_and_status(tmp_path: Path):
    store = JobStore(tmp_path)
    job = store.create("https://youtu.be/abc")
    with pytest.raises(ClipperError, match="Invalid stage"):
        store.update(job.id, stage="bogus")
    with pytest.raises(ClipperError, match="Invalid status"):
        store.update(job.id, status="weird")


def test_update_rejects_unknown_fields(tmp_path: Path):
    store = JobStore(tmp_path)
    job = store.create("https://youtu.be/abc")
    with pytest.raises(ClipperError, match="Unknown job field"):
        store.update(job.id, mystery=42)


def test_set_candidates_and_downloads(tmp_path: Path):
    store = JobStore(tmp_path)
    job = store.create("https://youtu.be/abc")
    cands = [
        CandidateEntry(id="clip-1", title="Hook", start=0.0, end=70.0, score=95, duration=70.0),
        CandidateEntry(id="clip-2", title="Hook2", start=70.0, end=140.0, score=80, duration=70.0),
    ]
    store.set_candidates(job.id, cands)
    fresh = store.get(job.id)
    assert len(fresh.candidates) == 2
    assert fresh.candidates[0].id == "clip-1"

    store.set_downloads(
        job.id,
        [DownloadEntry(id="clip-1", title="Hook", url="http://x/1.mp4", filename="1.mp4")],
    )
    fresh = store.get(job.id)
    assert fresh.downloads is not None
    assert fresh.downloads[0].filename == "1.mp4"


def test_mark_failed_sets_error(tmp_path: Path):
    store = JobStore(tmp_path)
    job = store.create("https://youtu.be/abc")
    store.mark_failed(job.id, "ffmpeg crashed")
    fresh = store.get(job.id)
    assert fresh.status == "failed"
    assert fresh.error == "ffmpeg crashed"


def test_get_unknown_job_raises_404(tmp_path: Path):
    store = JobStore(tmp_path)
    with pytest.raises(JobNotFoundError):
        store.get("nope")


def test_list_returns_all_jobs(tmp_path: Path):
    store = JobStore(tmp_path)
    a = store.create("https://youtu.be/a")
    b = store.create("https://youtu.be/b")
    ids = {j.id for j in store.list()}
    assert {a.id, b.id} <= ids


def test_public_state_only_exposes_frontend_fields(tmp_path: Path):
    store = JobStore(tmp_path)
    job = store.create("https://youtu.be/x")
    state = job.public_state()
    assert set(state) == {"job_id", "status", "stage", "progress", "error", "downloads"}


def test_make_candidate_entries_assigns_stable_ids():
    class Stub:
        def __init__(self, title, start, end, score):
            self.title = title
            self.start = start
            self.end = end
            self.score = score

    raw = [Stub("First", 0, 70, 95), Stub("Second", 80, 150, 85)]
    entries = make_candidate_entries(raw)
    assert [e.id for e in entries] == ["clip-1", "clip-2"]
    assert entries[0].duration == 70.0
    assert entries[1].score == 85
