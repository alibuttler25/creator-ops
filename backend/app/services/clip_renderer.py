"""Clip renderer.

Sequentially renders selected clip windows from a source MP4 into
standalone MP4 clips in settings.clips_dir via FFmpeg stream copy.

- HD preserved: no re-encoding (-c copy), source bitrate retained.
- Low-spec friendly: -threads 1, sequential for-loop, no parallelism.
- Web-friendly output: -movflags +faststart.
- Per-clip errors are collected; the batch keeps going so one bad clip
  doesn't kill the rest.
"""
from __future__ import annotations

import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import List, Tuple, Union

from app.config.settings import get_settings
from app.utils.logger import get_logger

logger = get_logger(__name__)

_FFMPEG_BIN = "ffmpeg"


class RendererError(Exception):
    """Base class for renderer failures."""


class MissingSourceError(RendererError):
    """Source MP4 does not exist."""


class FFmpegMissingError(RendererError):
    """ffmpeg binary not found on PATH."""


@dataclass(frozen=True)
class ClipSpec:
    start: float
    end: float
    title: str = ""


@dataclass(frozen=True)
class RenderedClip:
    spec: ClipSpec
    output_path: Path
    duration: float


@dataclass(frozen=True)
class RenderBatchResult:
    source_path: Path
    rendered: List[RenderedClip]
    failed: List[Tuple[ClipSpec, str]]


def render_clips(source_path: Union[Path, str], clips: List[ClipSpec]) -> RenderBatchResult:
    """Render each clip sequentially. Returns successes and per-clip failures."""
    src = Path(source_path).resolve()
    if not src.is_file():
        raise MissingSourceError(f"Source MP4 not found: {src}")
    if shutil.which(_FFMPEG_BIN) is None:
        raise FFmpegMissingError(f"{_FFMPEG_BIN!r} not found on PATH.")

    settings = get_settings()
    settings.clips_dir.mkdir(parents=True, exist_ok=True)

    rendered: List[RenderedClip] = []
    failed: List[Tuple[ClipSpec, str]] = []
    total = len(clips)
    logger.info("Rendering %d clip(s) from %s", total, src.name)

    for idx, spec in enumerate(clips, 1):
        if not (0 <= spec.start < spec.end):
            failed.append((spec, f"invalid timestamps: start={spec.start} end={spec.end}"))
            logger.warning("[%d/%d] skipped invalid clip start=%s end=%s",
                           idx, total, spec.start, spec.end)
            continue
        out = settings.clips_dir / f"{src.stem}_clip_{idx:02d}.mp4"
        try:
            _run_ffmpeg(src, spec, out)
            rendered.append(RenderedClip(
                spec=spec, output_path=out, duration=spec.end - spec.start,
            ))
            logger.info("[%d/%d] rendered %s (%d bytes)",
                        idx, total, out.name, out.stat().st_size)
        except RendererError as exc:
            failed.append((spec, str(exc)))
            logger.warning("[%d/%d] failed: %s -> %s", idx, total, out.name, exc)

    logger.info("Done: %d/%d clip(s) rendered from %s",
                len(rendered), total, src.name)
    return RenderBatchResult(source_path=src, rendered=rendered, failed=failed)


def _run_ffmpeg(src: Path, spec: ClipSpec, dest: Path) -> None:
    """Stream-copy clip [start, end) from src to dest (HD preserved)."""
    duration = spec.end - spec.start
    cmd = [
        _FFMPEG_BIN,
        "-nostdin", "-y", "-loglevel", "error", "-threads", "1",
        # -ss before -i: fast input seek (snaps to nearest keyframe);
        # required for stream copy since we can't re-encode an inter-frame.
        "-ss", f"{spec.start}",
        "-i", str(src),
        "-t", f"{duration}",
        "-c", "copy",
        "-avoid_negative_ts", "make_zero",
        "-movflags", "+faststart",
        str(dest),
    ]
    try:
        proc = subprocess.run(cmd, check=False, capture_output=True, text=True)
    except OSError as exc:
        raise RendererError(f"ffmpeg invocation failed: {exc}") from exc

    if proc.returncode != 0:
        if dest.exists():
            try:
                dest.unlink()
            except OSError:
                pass
        stderr_lines = (proc.stderr or "").strip().splitlines()
        tail = " | ".join(stderr_lines[-3:]) or "(no stderr)"
        raise RendererError(f"ffmpeg exited {proc.returncode}: {tail}")

    if not dest.is_file() or dest.stat().st_size == 0:
        raise RendererError(f"output missing or empty: {dest}")
