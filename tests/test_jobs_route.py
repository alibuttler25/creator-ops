"""Integration tests for the async job adapter routes.

We monkeypatch the worker spawn functions so the route layer is tested in
isolation (no real ffmpeg / yt-dlp / Whisper). The store roundtrips through
disk so the discriminated-union shape the frontend expects is exercised
end-to-end.
"""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import main as main_module
import services.jobs as jobs_module
import services.worker as worker_module
from services.jobs import CandidateEntry, JobStore


@pytest.fixture()
def isolated_app(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """Build a clean app instance with a temp jobs dir + no real worker."""
    jobs_dir = tmp_path / "jobs"
    jobs_dir.mkdir()

    # Point the module-level singleton at our temp dir. We can't replace
    # ``settings.clips_dir`` (Settings is frozen) but the workers are stubbed
    # below so the static-files mount never actually serves anything in tests.
    store = JobStore(jobs_dir)
    monkeypatch.setattr(jobs_module, "_default_store", store)

    # Stub out the actual workers so the routes can be tested without ffmpeg.
    spawned: dict[str, list] = {"process": [], "render": []}

    def fake_spawn_process(job_id: str, store=None):
        spawned["process"].append(job_id)

        class _T:
            def join(self_inner, timeout=None):  # noqa: ARG002
                return None

        return _T()

    def fake_spawn_render(job_id, clip_ids, *, store=None, vertical=True, captions=True):
        spawned["render"].append((job_id, list(clip_ids), vertical, captions))

        class _T:
            def join(self_inner, timeout=None):  # noqa: ARG002
                return None

        return _T()

    monkeypatch.setattr("routes.jobs.spawn_process_thread", fake_spawn_process)
    monkeypatch.setattr("routes.jobs.spawn_render_thread", fake_spawn_render)
    monkeypatch.setattr(worker_module, "spawn_process_thread", fake_spawn_process)
    monkeypatch.setattr(worker_module, "spawn_render_thread", fake_spawn_render)

    client = TestClient(main_module.create_app())
    client.spawned = spawned  # type: ignore[attr-defined]
    client.store = store  # type: ignore[attr-defined]
    return client


# --- /process ---------------------------------------------------------------


def test_process_creates_job_and_returns_id(isolated_app: TestClient):
    r = isolated_app.post(
        "/process", json={"url": "https://youtu.be/dQw4w9WgXcQ"}
    )
    assert r.status_code == 202
    body = r.json()
    assert "job_id" in body
    assert len(isolated_app.spawned["process"]) == 1  # type: ignore[attr-defined]
    assert isolated_app.spawned["process"][0] == body["job_id"]  # type: ignore[attr-defined]


def test_process_rejects_non_youtube_url(isolated_app: TestClient):
    r = isolated_app.post("/process", json={"url": "https://example.com/foo"})
    assert r.status_code == 422


def test_process_rejects_missing_body(isolated_app: TestClient):
    r = isolated_app.post("/process", json={})
    assert r.status_code == 422


# --- /status ----------------------------------------------------------------


def test_status_unknown_job_404(isolated_app: TestClient):
    r = isolated_app.get("/status/nope")
    assert r.status_code == 404


def test_status_returns_public_state(isolated_app: TestClient):
    job = isolated_app.store.create("https://youtu.be/abc")  # type: ignore[attr-defined]
    r = isolated_app.get(f"/status/{job.id}")
    assert r.status_code == 200
    body = r.json()
    assert body == {
        "job_id": job.id,
        "status": "processing",
        "stage": "downloading",
        "progress": None,
        "error": None,
        "downloads": None,
    }


# --- /clips/{id} ------------------------------------------------------------


def test_get_clips_returns_candidates(isolated_app: TestClient):
    store: JobStore = isolated_app.store  # type: ignore[attr-defined]
    job = store.create("https://youtu.be/abc")
    store.set_candidates(
        job.id,
        [
            CandidateEntry(
                id="clip-1", title="Hook", start=0.0, end=70.0, score=95, duration=70.0
            ),
            CandidateEntry(
                id="clip-2", title="Mid", start=80.0, end=150.0, score=80, duration=70.0
            ),
        ],
    )
    store.update(job.id, stage="done", status="completed")
    r = isolated_app.get(f"/clips/{job.id}")
    assert r.status_code == 200
    body = r.json()
    assert body["job_id"] == job.id
    assert [c["id"] for c in body["clips"]] == ["clip-1", "clip-2"]
    assert body["clips"][0]["score"] == 95


def test_get_clips_failed_job_returns_409(isolated_app: TestClient):
    store: JobStore = isolated_app.store  # type: ignore[attr-defined]
    job = store.create("https://youtu.be/abc")
    store.mark_failed(job.id, "download went boom")
    r = isolated_app.get(f"/clips/{job.id}")
    assert r.status_code == 409
    assert "boom" in r.json()["detail"]


# --- /render ----------------------------------------------------------------


def test_render_marks_job_rendering_and_spawns_worker(isolated_app: TestClient):
    store: JobStore = isolated_app.store  # type: ignore[attr-defined]
    job = store.create("https://youtu.be/abc")
    store.set_candidates(
        job.id,
        [
            CandidateEntry(id="clip-1", title="A", start=0, end=70, score=95, duration=70.0),
            CandidateEntry(id="clip-2", title="B", start=80, end=150, score=80, duration=70.0),
        ],
    )
    store.update(job.id, stage="done", status="completed")

    r = isolated_app.post(
        "/render", json={"job_id": job.id, "clip_ids": ["clip-1"]}
    )
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "processing"
    assert body["stage"] == "rendering"
    assert isolated_app.spawned["render"] == [  # type: ignore[attr-defined]
        (job.id, ["clip-1"], True, True),
    ]


def test_render_rejects_overcount(isolated_app: TestClient):
    store: JobStore = isolated_app.store  # type: ignore[attr-defined]
    job = store.create("https://youtu.be/abc")
    store.set_candidates(
        job.id,
        [
            CandidateEntry(id="clip-1", title="A", start=0, end=70, score=95, duration=70.0),
        ],
    )
    r = isolated_app.post(
        "/render", json={"job_id": job.id, "clip_ids": ["clip-1", "clip-2"]}
    )
    assert r.status_code == 422


def test_render_rejects_unknown_ids(isolated_app: TestClient):
    store: JobStore = isolated_app.store  # type: ignore[attr-defined]
    job = store.create("https://youtu.be/abc")
    store.set_candidates(
        job.id,
        [
            CandidateEntry(id="clip-1", title="A", start=0, end=70, score=95, duration=70.0),
        ],
    )
    r = isolated_app.post(
        "/render", json={"job_id": job.id, "clip_ids": ["nope"]}
    )
    assert r.status_code == 422
    assert "nope" in r.json()["detail"]


def test_render_rejects_empty_clip_ids(isolated_app: TestClient):
    store: JobStore = isolated_app.store  # type: ignore[attr-defined]
    job = store.create("https://youtu.be/abc")
    store.set_candidates(
        job.id,
        [CandidateEntry(id="clip-1", title="A", start=0, end=70, score=95, duration=70.0)],
    )
    r = isolated_app.post(
        "/render", json={"job_id": job.id, "clip_ids": []}
    )
    assert r.status_code == 422


def test_render_unknown_job_404(isolated_app: TestClient):
    r = isolated_app.post(
        "/render", json={"job_id": "missing", "clip_ids": ["clip-1"]}
    )
    assert r.status_code == 404
