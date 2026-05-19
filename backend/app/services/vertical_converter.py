"""Vertical converter.

Converts horizontal video to 9:16 by pure center-crop (no face tracking,
no dynamic reframing, no scaling filter). Output preserves source
vertical resolution: HD in = HD out. Re-encodes with libx264 veryfast.

Filter: ``crop=2*trunc(ih*9/32):ih,setsar=1``
  - keeps full source height
  - takes the middle 9/16 of the width
  - even-rounded width for libx264 compatibility
  - setsar=1 forces square pixels
"""
from __future__ import annotations

import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

from app.utils.logger import get_logger

logger = get_logger(__name__)

_FFMPEG_BIN = "ffmpeg"
_CROP_FILTER = "crop=2*trunc(ih*9/32):ih,setsar=1"


class VerticalError(Exception):
    """Base class for vertical converter failures."""

class MissingVideoError(VerticalError):
    """Input video does not exist."""

class FFmpegMissingError(VerticalError):
    """ffmpeg binary not found on PATH."""

class ConversionFailed(VerticalError):
    """ffmpeg exited non-zero or produced no output."""


@dataclass(frozen=True)
class VerticalResult:
    input_path: Path
    output_path: Path


def to_vertical(
    video_path: Path | str,
    output_path: Path | str | None = None,
) -> VerticalResult:
    """Convert a horizontal video to 9:16 by center-crop. Re-encodes via libx264."""
    src = Path(video_path).resolve()
    if not src.is_file():
        raise MissingVideoError(f"Video not found: {src}")
    if shutil.which(_FFMPEG_BIN) is None:
        raise FFmpegMissingError(f"{_FFMPEG_BIN!r} not found on PATH.")

    out = (Path(output_path).resolve() if output_path
           else src.with_name(f"{src.stem}.vertical.mp4"))
    out.parent.mkdir(parents=True, exist_ok=True)

    logger.info("Converting %s to 9:16 (center crop)", src.name)
    _run_ffmpeg(src, out)

    if not out.is_file() or out.stat().st_size == 0:
        raise ConversionFailed(f"Output missing or empty: {out}")
    logger.info("Converted %s -> %s (%d bytes)", src.name, out, out.stat().st_size)
    return VerticalResult(input_path=src, output_path=out)


def _run_ffmpeg(src: Path, dest: Path) -> None:
    """Center-crop to 9:16 and re-encode (libx264 veryfast); audio copied."""
    cmd = [
        _FFMPEG_BIN, "-nostdin", "-y", "-loglevel", "error", "-threads", "1",
        "-i", str(src),
        "-vf", _CROP_FILTER,
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
        "-pix_fmt", "yuv420p",
        "-c:a", "copy",
        "-movflags", "+faststart",
        str(dest),
    ]
    try:
        proc = subprocess.run(cmd, check=False, capture_output=True, text=True)
    except OSError as exc:
        raise ConversionFailed(f"ffmpeg invocation failed: {exc}") from exc
    if proc.returncode != 0:
        if dest.exists():
            try:
                dest.unlink()
            except OSError:
                pass
        tail = " | ".join((proc.stderr or "").strip().splitlines()[-3:]) or "(no stderr)"
        raise ConversionFailed(f"ffmpeg exited {proc.returncode}: {tail}")
