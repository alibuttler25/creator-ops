"""Tests for the FFmpeg clip render service."""

from __future__ import annotations

import json
import shutil
import subprocess
import threading
from pathlib import Path
from typing import Any

import pytest

from services import clipper as clipper_service
from services.clipper import (
    ClipSpec,
    RenderResult,
    render_clips,
)
from utils.errors import ClipRenderError, DependencyMissingError


@pytest.fixture(scope="module")
def source_video(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """Generate a 5 second 1280x720 test pattern MP4 with silent stereo audio."""
    if not shutil.which("ffmpeg"):
        pytest.skip("ffmpeg not available")

    out_dir = tmp_path_factory.mktemp("src")
    src = out_dir / "fixture.mp4"
    cmd = [
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-f",
        "lavfi",
        "-i",
        "testsrc=duration=5:size=1280x720:rate=30",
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
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0 or not src.exists():
        pytest.skip(f"could not create fixture video: {result.stderr}")
    return src


def _probe_resolution(path: Path) -> tuple[int, int]:
    """Use ffprobe to read width/height. Falls back gracefully."""
    if not shutil.which("ffprobe"):
        pytest.skip("ffprobe not available")
    result = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=width,height,duration",
            "-of",
            "json",
            str(path),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    data = json.loads(result.stdout)
    stream = data["streams"][0]
    return int(stream["width"]), int(stream["height"])


def test_render_single_clip_writes_hd_mp4(
    source_video: Path, tmp_path: Path
) -> None:
    result = render_clips(
        source_video,
        [ClipSpec(start=1.0, end=3.0, title="Test clip")],
        output_dir=tmp_path,
    )
    assert isinstance(result, RenderResult)
    assert len(result.rendered) == 1
    rendered = result.rendered[0]
    assert rendered.path.exists()
    assert rendered.path.suffix == ".mp4"
    assert rendered.duration == pytest.approx(2.0, abs=0.05)
    assert rendered.title == "Test clip"
    # HD preserved (source is 1280x720).
    width, height = _probe_resolution(rendered.path)
    assert (width, height) == (1280, 720)


def test_render_multiple_clips_sequentially(
    source_video: Path, tmp_path: Path
) -> None:
    specs = [
        ClipSpec(start=0.5, end=2.0, title="First"),
        ClipSpec(start=2.0, end=3.5, title="Second"),
        ClipSpec(start=3.5, end=4.8, title="Third"),
    ]
    result = render_clips(source_video, specs, output_dir=tmp_path)
    assert len(result.rendered) == 3
    assert all(c.path.exists() for c in result.rendered)
    # Filenames sort in the order we submitted them (index prefix).
    names = sorted(c.path.name for c in result.rendered)
    assert names[0].startswith(f"{source_video.stem}__01__")
    assert names[1].startswith(f"{source_video.stem}__02__")
    assert names[2].startswith(f"{source_video.stem}__03__")


def test_render_accepts_dict_specs(
    source_video: Path, tmp_path: Path
) -> None:
    result = render_clips(
        source_video,
        [{"start": 1.0, "end": 2.0, "title": "Dict clip"}],
        output_dir=tmp_path,
    )
    assert len(result.rendered) == 1
    assert result.rendered[0].title == "Dict clip"


def test_render_uses_default_title_when_missing(
    source_video: Path, tmp_path: Path
) -> None:
    result = render_clips(
        source_video,
        [{"start": 0.0, "end": 1.5}],
        output_dir=tmp_path,
    )
    assert result.rendered[0].title == "clip_1"


def test_render_serializes_concurrent_calls(
    source_video: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The module-level lock must serialize concurrent ffmpeg invocations."""
    in_flight = 0
    peak = 0
    seen: list[int] = []
    counter_lock = threading.Lock()
    original = clipper_service._render_single

    def wrapped(*args: Any, **kwargs: Any):
        nonlocal in_flight, peak
        with counter_lock:
            in_flight += 1
            peak = max(peak, in_flight)
            seen.append(in_flight)
        try:
            return original(*args, **kwargs)
        finally:
            with counter_lock:
                in_flight -= 1

    monkeypatch.setattr(clipper_service, "_render_single", wrapped)

    threads = [
        threading.Thread(
            target=render_clips,
            args=(
                source_video,
                [ClipSpec(start=0.0 + i * 0.1, end=1.0 + i * 0.1, title=f"t{i}")],
            ),
            kwargs={"output_dir": tmp_path / f"out{i}"},
        )
        for i in range(3)
    ]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    assert peak == 1, f"expected serial execution, saw {peak} concurrent renders"
    assert seen, "no renders observed"


def test_render_with_vertical_writes_1080x1920_mp4(
    source_video: Path, tmp_path: Path
) -> None:
    """9:16 conversion: source 1280x720 -> rendered 1080x1920."""
    result = render_clips(
        source_video,
        [ClipSpec(start=0.5, end=2.5, title="vertical")],
        output_dir=tmp_path,
        vertical=True,
    )
    assert len(result.rendered) == 1
    width, height = _probe_resolution(result.rendered[0].path)
    assert (width, height) == (1080, 1920)


def test_render_with_captions_burns_subtitles(
    source_video: Path, tmp_path: Path
) -> None:
    """Captions: rendering with an SRT file completes without ffmpeg error."""
    srt_path = tmp_path / "cap.srt"
    srt_path.write_text(
        "1\n00:00:00,000 --> 00:00:02,000\nHello world.\n\n",
        encoding="utf-8",
    )
    result = render_clips(
        source_video,
        [ClipSpec(start=0.0, end=2.0, title="captioned")],
        output_dir=tmp_path,
        subtitles_paths=[srt_path],
    )
    assert len(result.rendered) == 1
    # The rendered clip must still exist and be non-empty.
    out_path = result.rendered[0].path
    assert out_path.exists()
    assert out_path.stat().st_size > 1024  # actual MP4, not a 262-byte stub


def test_render_with_captions_and_vertical_both_applied(
    source_video: Path, tmp_path: Path
) -> None:
    srt_path = tmp_path / "cap.srt"
    srt_path.write_text(
        "1\n00:00:00,000 --> 00:00:02,000\nVertical caption.\n\n",
        encoding="utf-8",
    )
    result = render_clips(
        source_video,
        [ClipSpec(start=0.0, end=2.0, title="combo")],
        output_dir=tmp_path,
        vertical=True,
        subtitles_paths=[srt_path],
    )
    assert len(result.rendered) == 1
    width, height = _probe_resolution(result.rendered[0].path)
    assert (width, height) == (1080, 1920)


def test_render_subtitles_paths_length_mismatch_raises(
    source_video: Path, tmp_path: Path
) -> None:
    """Mismatched subtitles_paths length is caught before ffmpeg runs."""
    with pytest.raises(ClipRenderError, match="length"):
        render_clips(
            source_video,
            [ClipSpec(0.0, 1.0), ClipSpec(1.0, 2.0)],
            output_dir=tmp_path,
            subtitles_paths=[None],  # only 1, but 2 clips
        )


def test_render_rejects_missing_source(tmp_path: Path) -> None:
    with pytest.raises(ClipRenderError):
        render_clips(tmp_path / "missing.mp4", [ClipSpec(0.0, 1.0)])


def test_render_rejects_empty_clip_list(source_video: Path, tmp_path: Path) -> None:
    with pytest.raises(ClipRenderError):
        render_clips(source_video, [], output_dir=tmp_path)


def test_render_rejects_invalid_spec(source_video: Path, tmp_path: Path) -> None:
    with pytest.raises(ClipRenderError):
        ClipSpec(start=-1.0, end=2.0)
    with pytest.raises(ClipRenderError):
        ClipSpec(start=2.0, end=1.0)
    with pytest.raises(ClipRenderError):
        render_clips(source_video, [{"start": "not-a-number", "end": 2.0}], output_dir=tmp_path)


def test_render_missing_ffmpeg(
    source_video: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(clipper_service.shutil, "which", lambda _bin: None)
    with pytest.raises(DependencyMissingError):
        render_clips(source_video, [ClipSpec(0.0, 1.0)], output_dir=tmp_path)


def test_render_fail_fast_aborts_remaining(
    source_video: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """When continue_on_error=False, the first ffmpeg failure raises."""

    class FakeCompleted:
        returncode = 1
        stderr = "ffmpeg blew up"
        stdout = ""

    def fake_run(*_args: Any, **_kwargs: Any) -> FakeCompleted:
        return FakeCompleted()

    monkeypatch.setattr(clipper_service.subprocess, "run", fake_run)
    with pytest.raises(ClipRenderError):
        render_clips(
            source_video,
            [ClipSpec(0.0, 1.0, title="a"), ClipSpec(1.0, 2.0, title="b")],
            output_dir=tmp_path,
        )


def test_render_continue_on_error_collects_failures(
    source_video: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    class FakeCompleted:
        returncode = 1
        stderr = "ffmpeg blew up"
        stdout = ""

    def fake_run(*_args: Any, **_kwargs: Any) -> FakeCompleted:
        return FakeCompleted()

    monkeypatch.setattr(clipper_service.subprocess, "run", fake_run)
    result = render_clips(
        source_video,
        [ClipSpec(0.0, 1.0, title="a"), ClipSpec(1.0, 2.0, title="b")],
        output_dir=tmp_path,
        continue_on_error=True,
    )
    assert result.rendered == []
    assert len(result.failed) == 2
    assert all("ffmpeg blew up" in f.error for f in result.failed)


def test_render_no_overwrite_protects_existing(
    source_video: Path, tmp_path: Path
) -> None:
    # First render succeeds.
    first = render_clips(
        source_video,
        [ClipSpec(start=0.0, end=1.0, title="same")],
        output_dir=tmp_path,
    )
    assert first.rendered
    # Second render with overwrite=False must refuse.
    with pytest.raises(ClipRenderError):
        render_clips(
            source_video,
            [ClipSpec(start=0.0, end=1.0, title="same")],
            output_dir=tmp_path,
            overwrite=False,
        )


def test_render_result_to_dict_round_trip(
    source_video: Path, tmp_path: Path
) -> None:
    result = render_clips(
        source_video,
        [ClipSpec(start=0.0, end=1.0, title="A title")],
        output_dir=tmp_path,
    )
    payload = result.to_dict()
    assert payload["rendered_count"] == 1
    assert payload["failed_count"] == 0
    assert payload["source"] == str(source_video)
    assert payload["rendered"][0]["title"] == "A title"
    assert payload["rendered"][0]["path"].endswith(".mp4")


def test_render_rejects_clip_end_past_source_duration(
    source_video: Path, tmp_path: Path
) -> None:
    """Clip ending past the source duration must raise (source is ~5s)."""
    with pytest.raises(ClipRenderError) as excinfo:
        render_clips(
            source_video,
            [ClipSpec(start=2.0, end=10.0, title="overshoot")],
            output_dir=tmp_path,
        )
    assert "exceeds source duration" in str(excinfo.value)


def test_render_rejects_clip_start_at_source_end(
    source_video: Path, tmp_path: Path
) -> None:
    """Clip starting at/past the source end must raise (source is ~5s)."""
    with pytest.raises(ClipRenderError) as excinfo:
        render_clips(
            source_video,
            [ClipSpec(start=20.0, end=25.0, title="past end")],
            output_dir=tmp_path,
        )
    assert "past source duration" in str(excinfo.value)


def test_render_continue_on_error_captures_out_of_bounds(
    source_video: Path, tmp_path: Path
) -> None:
    """Bounds failures must be captured in failed[] when continue_on_error."""
    result = render_clips(
        source_video,
        [
            ClipSpec(start=0.0, end=2.0, title="good"),
            ClipSpec(start=2.0, end=99.0, title="bad"),
        ],
        output_dir=tmp_path,
        continue_on_error=True,
    )
    assert len(result.rendered) == 1
    assert result.rendered[0].title == "good"
    assert len(result.failed) == 1
    assert result.failed[0].title == "bad"
    assert "exceeds source duration" in result.failed[0].error


def test_render_allows_clip_within_tolerance_of_source_end(
    source_video: Path, tmp_path: Path
) -> None:
    """Clip ending just slightly past source duration (within tolerance) must pass."""
    # Source is exactly 5s; ending at 5.05s is within the 0.1s tolerance.
    result = render_clips(
        source_video,
        [ClipSpec(start=4.0, end=5.05, title="edge")],
        output_dir=tmp_path,
    )
    assert len(result.rendered) == 1
    assert result.rendered[0].path.exists()
