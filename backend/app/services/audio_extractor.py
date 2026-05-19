"""Audio extraction service.

Pulls a Whisper-friendly WAV (16 kHz mono PCM s16le) out of a local MP4
via FFmpeg. Writes to a temp file under ``settings.temp_dir`` first,
moves it into ``settings.audio_dir`` on success, and cleans up the
temp file in all failure paths.

Tuned for low-spec systems: single-threaded ffmpeg, no video decoding
(``-vn``), quiet output, no interactive stdin. Uses subprocess only —
no extra Python deps.
"""
from __future__ import annotations

import os
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import List, Union

from app.config.settings import get_settings
from app.utils.logger import get_logger

logger = get_logger(__name__)

_FFMPEG_BIN = "ffmpeg"
_SAMPLE_RATE = 16_000  # Whisper-native rate
_CHANNELS = 1


class AudioExtractorError(Exception):
    """Base class for audio extraction failures."""


class MissingInputError(AudioExtractorError):
    """The input video file does not exist."""


class FFmpegMissingError(AudioExtractorError):
    """The ffmpeg binary is not available on PATH."""


class AudioExtractionFailed(AudioExtractorError):
    """ffmpeg exited non-zero or produced no usable output."""


@dataclass(frozen=True)
class AudioExtractionResult:
    input_path: Path
    output_path: Path
    sample_rate: int
    channels: int


def extract_wav(input_path: Union[Path, str]) -> AudioExtractionResult:
    """Extract a 16 kHz mono PCM WAV from ``input_path`` into the audio dir.

    Raises:
        MissingInputError: input file missing.
        FFmpegMissingError: ffmpeg binary unavailable.
        AudioExtractionFailed: ffmpeg failed or output missing/empty.
    """
    src = Path(input_path).resolve()
    if not src.is_file():
        raise MissingInputError(f"Input file not found: {src}")

    if shutil.which(_FFMPEG_BIN) is None:
        raise FFmpegMissingError(f"{_FFMPEG_BIN!r} not found on PATH.")

    settings = get_settings()
    settings.audio_dir.mkdir(parents=True, exist_ok=True)
    settings.temp_dir.mkdir(parents=True, exist_ok=True)

    output_path = settings.audio_dir / f"{src.stem}.wav"
    temp_path = settings.temp_dir / f"{src.stem}.partial.wav"

    try:
        _run_ffmpeg(src, temp_path)
        if not temp_path.is_file() or temp_path.stat().st_size == 0:
            raise AudioExtractionFailed(
                f"ffmpeg produced no output for {src.name}"
            )
        if output_path.exists():
            output_path.unlink()
        shutil.move(str(temp_path), str(output_path))
    finally:
        # Cleanup: ensure no leftover temp file regardless of outcome.
        if temp_path.exists():
            try:
                temp_path.unlink()
            except OSError:
                logger.warning("Could not remove temp file %s", temp_path)

    if not output_path.is_file() or output_path.stat().st_size == 0:
        raise AudioExtractionFailed(f"Output WAV missing or empty: {output_path}")

    logger.info(
        "Extracted audio %s -> %s (%d bytes)",
        src.name,
        output_path,
        output_path.stat().st_size,
    )
    return AudioExtractionResult(
        input_path=src,
        output_path=output_path,
        sample_rate=_SAMPLE_RATE,
        channels=_CHANNELS,
    )


def _run_ffmpeg(src: Path, dest: Path) -> None:
    """Invoke ffmpeg synchronously; raise AudioExtractionFailed on error."""
    cmd: List[str] = [
        _FFMPEG_BIN,
        "-nostdin",
        "-y",
        "-loglevel", "error",
        "-threads", "1",
        "-i", str(src),
        "-vn",
        "-ac", str(_CHANNELS),
        "-ar", str(_SAMPLE_RATE),
        "-c:a", "pcm_s16le",
        "-f", "wav",
        str(dest),
    ]
    logger.info("Running ffmpeg for %s", src.name)
    try:
        proc = subprocess.run(
            cmd,
            check=False,
            capture_output=True,
            text=True,
        )
    except OSError as exc:
        raise AudioExtractionFailed(f"ffmpeg invocation failed: {exc}") from exc

    if proc.returncode != 0:
        stderr_lines = proc.stderr.strip().splitlines() if proc.stderr else []
        tail = " | ".join(stderr_lines[-3:]) or "(no stderr)"
        # Best-effort cleanup of half-written output before bubbling up.
        if dest.exists():
            try:
                os.unlink(dest)
            except OSError:
                pass
        raise AudioExtractionFailed(f"ffmpeg exited {proc.returncode}: {tail}")
