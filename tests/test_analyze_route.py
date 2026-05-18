"""Tests for the /clips/analyze route."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from main import app


@pytest.fixture()
def client() -> TestClient:
    return TestClient(app)


def test_analyze_with_inline_transcript(
    client: TestClient, sample_transcript: dict[str, Any]
) -> None:
    resp = client.post(
        "/clips/analyze",
        json={"transcript": sample_transcript, "save": False},
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["candidates"]
    top = body["candidates"][0]
    assert set(top.keys()) == {"title", "start", "end", "score"}
    assert 60 <= (top["end"] - top["start"]) <= 80
    assert body["output_path"] is None


def test_analyze_with_transcript_path_saves_json(
    client: TestClient, sample_transcript: dict[str, Any], tmp_path: Path
) -> None:
    transcript_file = tmp_path / "demo.json"
    transcript_file.write_text(json.dumps(sample_transcript), encoding="utf-8")
    resp = client.post(
        "/clips/analyze",
        json={"transcript_path": str(transcript_file)},
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["output_path"], body
    out_path = Path(body["output_path"])
    assert out_path.exists()
    saved = json.loads(out_path.read_text(encoding="utf-8"))
    assert saved == body["candidates"]


def test_analyze_rejects_both_sources(
    client: TestClient, sample_transcript: dict[str, Any]
) -> None:
    resp = client.post(
        "/clips/analyze",
        json={
            "transcript_path": "/tmp/whatever.json",
            "transcript": sample_transcript,
        },
    )
    assert resp.status_code == 422


def test_analyze_rejects_neither_source(client: TestClient) -> None:
    resp = client.post("/clips/analyze", json={})
    assert resp.status_code == 422


def test_analyze_rejects_bad_bounds(
    client: TestClient, sample_transcript: dict[str, Any]
) -> None:
    resp = client.post(
        "/clips/analyze",
        json={
            "transcript": sample_transcript,
            "min_clip_seconds": 80,
            "max_clip_seconds": 60,
        },
    )
    assert resp.status_code == 422


def test_analyze_missing_file_returns_422(client: TestClient, tmp_path: Path) -> None:
    resp = client.post(
        "/clips/analyze",
        json={"transcript_path": str(tmp_path / "missing.json")},
    )
    assert resp.status_code == 422


def test_analyze_invalid_transcript_returns_422(client: TestClient) -> None:
    resp = client.post(
        "/clips/analyze",
        json={"transcript": {"audio_file": "x.wav"}},  # no segments
    )
    assert resp.status_code == 422
