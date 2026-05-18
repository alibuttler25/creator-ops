"""Audio extraction service backed by FFmpeg."""

from __future__ import annotations

import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

from core.config import settings
from core.logging_config import get_logger
from utils.errors import AudioExtractionError, DependencyMissingError

logger = get_logger(__name__)


@dataclass(frozen=True)
class AudioExtractionResult:
    """The outcome of a successful audio extraction."""

    audio_path: Path
    sample_rate: int
    channels: int
    format: str


def _ensure_ffmpeg() -> str:
    """Return the path to the ffmpeg binary or raise."""
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise DependencyMissingError(
            "ffmpeg binary not found on PATH. Install ffmpeg before running the pipeline."
        )
    return ffmpeg


def extract_audio(
    video_path: Path,
    output_dir: Path | None = None,
    audio_format: str | None = None,
    sample_rate: int | None = None,
    channels: int | None = None,
) -> AudioExtractionResult:
    """Extract audio from ``video_path`` into ``output_dir``.

    The audio is normalized to mono 16 kHz by default — settings tuned for the
    Whisper base model.
    """
    if not video_path.exists():
        raise AudioExtractionError(f"Video file does not exist: {video_path}")

    ffmpeg = _ensure_ffmpeg()
    target_dir = (output_dir or settings.audio_dir)
    target_dir.mkdir(parents=True, exist_ok=True)

    fmt = (audio_format or settings.audio_format).lstrip(".")
    sr = sample_rate or settings.audio_sample_rate
    ch = channels or settings.audio_channels
    out_path = target_dir / f"{video_path.stem}.{fmt}"

    cmd = [
        ffmpeg,
        "-y",
        "-loglevel",
        "error",
        "-i",
        str(video_path),
        "-vn",
        "-ac",
        str(ch),
        "-ar",
        str(sr),
    ]
    if fmt == "wav":
        cmd += ["-acodec", "pcm_s16le"]
    elif fmt in {"mp3"}:
        cmd += ["-acodec", "libmp3lame", "-q:a", "2"]
    elif fmt in {"m4a", "aac"}:
        cmd += ["-acodec", "aac", "-b:a", "192k"]
    cmd.append(str(out_path))

    logger.info("Extracting audio from %s -> %s", video_path.name, out_path.name)
    try:
        completed = subprocess.run(  # noqa: S603 - controlled args
            cmd,
            check=False,
            capture_output=True,
            text=True,
        )
    except FileNotFoundError as exc:  # pragma: no cover - shutil.which guards this
        raise DependencyMissingError("ffmpeg binary disappeared during invocation") from exc

    if completed.returncode != 0 or not out_path.exists():
        stderr = (completed.stderr or "").strip()
        raise AudioExtractionError(
            f"ffmpeg failed (exit {completed.returncode}): {stderr or 'no output'}"
        )

    logger.info("Audio extraction complete: %s", out_path)
    return AudioExtractionResult(
        audio_path=out_path,
        sample_rate=sr,
        channels=ch,
        format=fmt,
    )
