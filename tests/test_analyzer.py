"""Tests for the transcript analyzer service."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from services.analyzer import (
    AnalysisError,
    ClipCandidate,
    analyze_transcript,
)


def test_returns_non_empty_ranked_candidates(sample_transcript: dict[str, Any]) -> None:
    result = analyze_transcript(sample_transcript)
    assert result.candidates, "expected at least one clip candidate"
    # Scores are sorted descending.
    scores = [c.score for c in result.candidates]
    assert scores == sorted(scores, reverse=True)
    # The top candidate should be confidently scored.
    assert result.candidates[0].score >= 80


def test_candidates_obey_length_constraints(sample_transcript: dict[str, Any]) -> None:
    result = analyze_transcript(sample_transcript)
    for c in result.candidates:
        duration = c.end - c.start
        assert 60 <= duration <= 80, f"clip {c} violates 60-80s constraint"


def test_candidates_are_non_overlapping(sample_transcript: dict[str, Any]) -> None:
    result = analyze_transcript(sample_transcript)
    sorted_by_start = sorted(result.candidates, key=lambda c: c.start)
    for prev, curr in zip(sorted_by_start, sorted_by_start[1:], strict=False):
        assert curr.start >= prev.end, f"overlap detected: {prev} vs {curr}"


def test_candidate_shape_matches_spec(sample_transcript: dict[str, Any]) -> None:
    """The serialized shape must match the example in the issue exactly."""
    result = analyze_transcript(sample_transcript)
    payload = result.to_payload()
    assert isinstance(payload, list)
    assert payload, "expected at least one candidate"
    first = payload[0]
    assert set(first.keys()) == {"title", "start", "end", "score"}
    assert isinstance(first["title"], str) and first["title"]
    assert isinstance(first["start"], int)
    assert isinstance(first["end"], int)
    assert isinstance(first["score"], int)


def test_top_candidate_anchors_on_strong_hook(sample_transcript: dict[str, Any]) -> None:
    """The viral opening should beat the quiet middle block."""
    result = analyze_transcript(sample_transcript)
    top = result.candidates[0]
    # The first viral block runs from t=0 to ~68, the second from ~140 to ~210.
    # Top candidate must anchor on one of those, not the dead middle.
    assert top.start < 70 or top.start >= 140, top
    # The quiet middle (68..140) should never be the top candidate.
    assert not (68 <= top.start < 140), top


def test_title_is_clean_and_short(sample_transcript: dict[str, Any]) -> None:
    result = analyze_transcript(sample_transcript)
    top = result.candidates[0]
    assert len(top.title) <= 80
    # Title starts with a capital letter (no leading filler).
    assert top.title[0].isupper() or top.title[0].isdigit(), top.title


def test_max_candidates_limit(sample_transcript: dict[str, Any]) -> None:
    result = analyze_transcript(sample_transcript, max_candidates=1)
    assert len(result.candidates) == 1


def test_accepts_transcript_path(
    sample_transcript: dict[str, Any], tmp_path: Path
) -> None:
    transcript_file = tmp_path / "demo.json"
    transcript_file.write_text(json.dumps(sample_transcript), encoding="utf-8")
    result = analyze_transcript(transcript_file)
    # Auto-saved next to the source file.
    assert result.output_path is not None
    assert result.output_path.exists()
    saved = json.loads(result.output_path.read_text(encoding="utf-8"))
    assert saved == [c.to_dict() for c in result.candidates]
    assert result.output_path.name == "demo.clips.json"


def test_can_skip_save(sample_transcript: dict[str, Any], tmp_path: Path) -> None:
    transcript_file = tmp_path / "demo.json"
    transcript_file.write_text(json.dumps(sample_transcript), encoding="utf-8")
    result = analyze_transcript(transcript_file, save=False)
    assert result.output_path is None


def test_explicit_output_path(
    sample_transcript: dict[str, Any], tmp_path: Path
) -> None:
    out = tmp_path / "clips.json"
    result = analyze_transcript(sample_transcript, output_path=out)
    assert result.output_path == out
    assert out.exists()


def test_short_transcript_returns_empty(short_transcript: dict[str, Any]) -> None:
    result = analyze_transcript(short_transcript)
    assert result.candidates == []
    assert result.metadata.get("reason") == "transcript_too_short"


def test_missing_segments_raises(tmp_path: Path) -> None:
    with pytest.raises(AnalysisError):
        analyze_transcript({"audio_file": "x.wav"})


def test_missing_file_raises(tmp_path: Path) -> None:
    with pytest.raises(AnalysisError):
        analyze_transcript(tmp_path / "does-not-exist.json")


def test_invalid_json_raises(tmp_path: Path) -> None:
    bad = tmp_path / "bad.json"
    bad.write_text("{not json", encoding="utf-8")
    with pytest.raises(AnalysisError):
        analyze_transcript(bad)


def test_invalid_bounds_raise(sample_transcript: dict[str, Any]) -> None:
    with pytest.raises(AnalysisError):
        analyze_transcript(sample_transcript, min_clip_seconds=-1)
    with pytest.raises(AnalysisError):
        analyze_transcript(sample_transcript, min_clip_seconds=80, max_clip_seconds=60)


def test_clip_candidate_to_dict_round_trip() -> None:
    c = ClipCandidate(title="Biggest creator mistake", start=120, end=190, score=92)
    assert c.to_dict() == {
        "title": "Biggest creator mistake",
        "start": 120,
        "end": 190,
        "score": 92,
    }
