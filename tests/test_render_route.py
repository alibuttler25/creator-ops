"""Tests for the /clips/render route."""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from main import app


@pytest.fixture()
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture(scope="module")
def source_video(tmp_path_factory: pytest.TempPathFactory) -> Path:
    if not shutil.which("ffmpeg"):
        pytest.skip("ffmpeg not available")
    out_dir = tmp_path_factory.mktemp("src")
    src = out_dir / "fixture.mp4"
    result = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "testsrc=duration=4:size=1280x720:rate=30",
            "-f",
            "lavfi",
            "-i",
            "anullsrc=channel_layout=stereo:sample_rate=48000",
            "-shortest",
            "-c:v",
            "libx264",
            "-crf",
            "23",
            "-c:a",
            "aac",
            str(src),
        ],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0 or not src.exists():
        pytest.skip("could not create fixture video")
    return src


def test_render_inline_clips(
    client: TestClient, source_video: Path, tmp_path: Path
) -> None:
    resp = client.post(
        "/clips/render",
        json={
            "video_path": str(source_video),
            "clips": [
                {"start": 0.5, "end": 2.0, "title": "First"},
                {"start": 2.0, "end": 3.5, "title": "Second"},
            ],
            "output_dir": str(tmp_path),
        },
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["rendered_count"] == 2
    assert body["failed_count"] == 0
    for rendered in body["rendered"]:
        assert Path(rendered["path"]).exists()
        assert Path(rendered["path"]).suffix == ".mp4"


def test_render_from_clips_file(
    client: TestClient, source_video: Path, tmp_path: Path
) -> None:
    clips_file = tmp_path / "demo.clips.json"
    clips_file.write_text(
        json.dumps([{"title": "Loaded", "start": 0.0, "end": 1.0, "score": 90}]),
        encoding="utf-8",
    )
    resp = client.post(
        "/clips/render",
        json={
            "video_path": str(source_video),
            "clips_path": str(clips_file),
            "output_dir": str(tmp_path),
        },
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["rendered_count"] == 1
    assert body["rendered"][0]["title"] == "Loaded"


def test_render_rejects_both_sources(
    client: TestClient, source_video: Path, tmp_path: Path
) -> None:
    resp = client.post(
        "/clips/render",
        json={
            "video_path": str(source_video),
            "clips": [{"start": 0.0, "end": 1.0}],
            "clips_path": "/tmp/whatever.json",
            "output_dir": str(tmp_path),
        },
    )
    assert resp.status_code == 422


def test_render_rejects_neither_source(
    client: TestClient, source_video: Path, tmp_path: Path
) -> None:
    resp = client.post(
        "/clips/render",
        json={"video_path": str(source_video), "output_dir": str(tmp_path)},
    )
    assert resp.status_code == 422


def test_render_rejects_bad_range(
    client: TestClient, source_video: Path, tmp_path: Path
) -> None:
    resp = client.post(
        "/clips/render",
        json={
            "video_path": str(source_video),
            "clips": [{"start": 5.0, "end": 1.0}],
            "output_dir": str(tmp_path),
        },
    )
    assert resp.status_code == 422


def test_render_missing_source_returns_422(
    client: TestClient, tmp_path: Path
) -> None:
    resp = client.post(
        "/clips/render",
        json={
            "video_path": str(tmp_path / "missing.mp4"),
            "clips": [{"start": 0.0, "end": 1.0}],
            "output_dir": str(tmp_path),
        },
    )
    assert resp.status_code == 422


def test_render_missing_clips_file_returns_422(
    client: TestClient, source_video: Path, tmp_path: Path
) -> None:
    resp = client.post(
        "/clips/render",
        json={
            "video_path": str(source_video),
            "clips_path": str(tmp_path / "missing.json"),
            "output_dir": str(tmp_path),
        },
    )
    assert resp.status_code == 422
