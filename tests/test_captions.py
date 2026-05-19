"""Tests for the caption (SRT) generator."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from services.captions import (
    cues_to_srt,
    load_transcript_segments,
    segments_in_window,
    srt_to_ffmpeg_path,
    write_srt,
)
from utils.errors import ClipRenderError


def _seg(start: float, end: float, text: str) -> dict:
    return {"start": start, "end": end, "text": text}


def test_segments_in_window_clamps_to_local_time():
    segments = [
        _seg(0.0, 5.0, "before"),
        _seg(10.0, 20.0, "first inside"),
        _seg(25.0, 35.0, "second straddles end"),
        _seg(40.0, 50.0, "after"),
    ]
    cues = segments_in_window(segments, clip_start=10.0, clip_end=30.0)
    assert len(cues) == 2
    assert cues[0].start == 0.0  # 10 - 10
    assert cues[0].end == 10.0  # 20 - 10
    assert cues[0].text == "first inside"
    # Straddle: 25..35 should clamp to 15..20 (clip-local).
    assert cues[1].start == 15.0
    assert cues[1].end == 20.0  # 30 - 10 (clamped at window end)
    assert cues[1].text == "second straddles end"


def test_segments_in_window_skips_empty_and_zero_width():
    segments = [
        {"start": 1.0, "end": 1.0, "text": "zero width"},
        {"start": 2.0, "end": 5.0, "text": "   "},  # whitespace only
        {"start": 6.0, "end": 8.0, "text": "ok"},
    ]
    cues = segments_in_window(segments, 0.0, 10.0)
    assert len(cues) == 1
    assert cues[0].text == "ok"


def test_segments_in_window_drops_out_of_range():
    segments = [
        _seg(0.0, 4.0, "before"),
        _seg(20.0, 25.0, "after"),
    ]
    assert segments_in_window(segments, clip_start=5.0, clip_end=15.0) == []


def test_segments_in_window_handles_zero_or_negative_window():
    segments = [_seg(0.0, 5.0, "x")]
    assert segments_in_window(segments, clip_start=10.0, clip_end=10.0) == []
    assert segments_in_window(segments, clip_start=10.0, clip_end=5.0) == []


def test_cues_to_srt_formats_correctly():
    cues = segments_in_window(
        [_seg(0.0, 3.5, "Hello world."), _seg(3.5, 7.123, "Second line.")],
        clip_start=0.0,
        clip_end=10.0,
    )
    out = cues_to_srt(cues)
    assert "1\n" in out
    assert "00:00:00,000 --> 00:00:03,500" in out
    assert "00:00:03,500 --> 00:00:07,123" in out
    assert "Hello world." in out
    assert "Second line." in out
    # Each cue is followed by a blank line.
    assert out.count("\n\n") >= 1


def test_cues_to_srt_wraps_long_text():
    long = "a " * 60  # ~120 chars
    cues = segments_in_window(
        [_seg(0.0, 5.0, long.strip())], clip_start=0.0, clip_end=10.0
    )
    out = cues_to_srt(cues)
    # The text section is at most 2 lines.
    body = out.split("00:00:00,000 --> 00:00:05,000\n", 1)[1].rstrip("\n")
    assert len(body.splitlines()) <= 2


def test_write_srt_creates_file_and_returns_path(tmp_path: Path):
    segments = [_seg(0.0, 3.0, "Hi there.")]
    target = tmp_path / "nested" / "clip.srt"
    result = write_srt(segments, clip_start=0.0, clip_end=5.0, out_path=target)
    assert result == target
    assert target.exists()
    contents = target.read_text(encoding="utf-8")
    assert "Hi there." in contents
    assert "00:00:00,000 --> 00:00:03,000" in contents


def test_write_srt_empty_window_writes_empty_file(tmp_path: Path):
    target = tmp_path / "empty.srt"
    write_srt([], 0.0, 5.0, target)
    assert target.exists()
    assert target.read_text(encoding="utf-8") == "\n"


def test_load_transcript_segments_returns_segments(tmp_path: Path):
    path = tmp_path / "transcript.json"
    path.write_text(
        json.dumps(
            {
                "segments": [
                    {"start": 0.0, "end": 1.0, "text": "Hello"},
                ]
            }
        ),
        encoding="utf-8",
    )
    segments = load_transcript_segments(path)
    assert len(segments) == 1
    assert segments[0]["text"] == "Hello"


def test_load_transcript_segments_missing_file_raises(tmp_path: Path):
    with pytest.raises(ClipRenderError, match="not found"):
        load_transcript_segments(tmp_path / "missing.json")


def test_load_transcript_segments_invalid_payload_raises(tmp_path: Path):
    path = tmp_path / "bad.json"
    path.write_text(json.dumps({"not_segments": []}), encoding="utf-8")
    with pytest.raises(ClipRenderError, match="segments"):
        load_transcript_segments(path)


def test_srt_to_ffmpeg_path_escapes_colons_in_paths(tmp_path: Path):
    # Colons in directory names would otherwise be interpreted by libavfilter
    # as a key/value separator.
    weird_dir = tmp_path / "with:colon"
    weird_dir.mkdir()
    weird = weird_dir / "x.srt"
    weird.write_text("\n", encoding="utf-8")
    out = srt_to_ffmpeg_path(weird)
    assert r"\:" in out
