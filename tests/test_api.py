"""Tests for the FastAPI surface — focused on routing + error mapping."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from main import app
from services import pipeline as pipeline_module
from services.pipeline import PipelineResult
from utils.errors import DependencyMissingError, DownloadError, TranscriptionError


@pytest.fixture()
def client() -> TestClient:
    return TestClient(app)


def _fake_result() -> PipelineResult:
    return PipelineResult(
        url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        video_id="dQw4w9WgXcQ",
        title="Test Video",
        video_path=Path("downloads/test.mp4"),
        audio_path=Path("audio/test.wav"),
        transcript_path=Path("transcripts/test.json"),
        language="en",
        duration_seconds=12.34,
        segment_count=3,
        whisper_model="base",
    )


def test_health_endpoint(client: TestClient) -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["whisper_model"]
    assert body["downloads_dir"]
    assert body["audio_dir"]
    assert body["transcripts_dir"]
    assert body["clips_dir"]


def test_create_clip_success(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    captured: dict[str, Any] = {}

    def fake_run(url: str, whisper_model: str | None = None, language: str | None = None):
        captured["url"] = url
        captured["whisper_model"] = whisper_model
        captured["language"] = language
        return _fake_result()

    monkeypatch.setattr("routes.clipper.run_pipeline", fake_run)

    resp = client.post(
        "/clips",
        json={"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"},
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["video_id"] == "dQw4w9WgXcQ"
    assert body["segment_count"] == 3
    assert body["transcript_path"] == "transcripts/test.json"
    assert captured["url"].startswith("https://www.youtube.com/")


def test_create_clip_rejects_non_youtube(client: TestClient) -> None:
    resp = client.post("/clips", json={"url": "https://vimeo.com/123"})
    # Pydantic's HttpUrl will accept the URL, but our validator rejects it.
    assert resp.status_code == 422
    body = resp.json()
    assert "detail" in body


def test_create_clip_dependency_missing_returns_503(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fake_run(*_args: Any, **_kwargs: Any) -> PipelineResult:
        raise DependencyMissingError("ffmpeg not found")

    monkeypatch.setattr("routes.clipper.run_pipeline", fake_run)
    resp = client.post(
        "/clips",
        json={"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"},
    )
    assert resp.status_code == 503
    assert "ffmpeg" in resp.json()["detail"]


def test_create_clip_download_error_returns_502(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fake_run(*_args: Any, **_kwargs: Any) -> PipelineResult:
        raise DownloadError("network exploded")

    monkeypatch.setattr("routes.clipper.run_pipeline", fake_run)
    resp = client.post(
        "/clips",
        json={"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"},
    )
    assert resp.status_code == 502
    assert "network exploded" in resp.json()["detail"]


def test_create_clip_transcription_error_returns_500(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fake_run(*_args: Any, **_kwargs: Any) -> PipelineResult:
        raise TranscriptionError("whisper crashed")

    monkeypatch.setattr("routes.clipper.run_pipeline", fake_run)
    resp = client.post(
        "/clips",
        json={"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"},
    )
    assert resp.status_code == 500
    assert "whisper" in resp.json()["detail"]


def test_pipeline_result_to_dict_serialises_paths() -> None:
    result = _fake_result()
    data = result.to_dict()
    assert data["video_path"] == "downloads/test.mp4"
    assert data["audio_path"] == "audio/test.wav"
    assert data["transcript_path"] == "transcripts/test.json"


def test_pipeline_module_exposes_run_pipeline() -> None:
    # Sanity check that the module wiring is intact.
    assert callable(pipeline_module.run_pipeline)
