"""Caption service.

Burns transcript captions into video via FFmpeg subtitles filter (SRT).
Readable static style (white, black outline, bottom-center), libx264
veryfast re-encode, audio passthrough. No animations, no GPU effects.
"""
from __future__ import annotations

import json
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

from app.config.settings import get_settings
from app.utils.logger import get_logger

logger = get_logger(__name__)

_FFMPEG_BIN = "ffmpeg"
_SUB_STYLE = ("Fontsize=22,Bold=-1,PrimaryColour=&H00FFFFFF&,OutlineColour=&H00000000&,"
              "BorderStyle=1,Outline=2,Shadow=0,Alignment=2,MarginV=40")


class CaptionError(Exception):
    """Base class for caption service failures."""

class MissingVideoError(CaptionError):
    """Input video does not exist."""

class MissingTranscriptError(CaptionError):
    """Transcript file missing or unreadable."""

class FFmpegMissingError(CaptionError):
    """ffmpeg binary not found on PATH."""

class CaptionFailed(CaptionError):
    """ffmpeg exited non-zero or produced no output."""


@dataclass(frozen=True)
class CaptionResult:
    video_path: Path
    output_path: Path
    subtitle_count: int


def burn_captions(
    video_path: Path | str,
    transcript_path: Path | str,
    output_path: Path | str | None = None,
    *,
    clip_window: tuple[float, float] | None = None,
) -> CaptionResult:
    """Burn captions into video. clip_window=(start,end) shifts/filters segments."""
    src = Path(video_path).resolve()
    if not src.is_file():
        raise MissingVideoError(f"Video not found: {src}")
    tx = Path(transcript_path).resolve()
    if not tx.is_file():
        raise MissingTranscriptError(f"Transcript not found: {tx}")
    try:
        segments = json.loads(tx.read_text(encoding="utf-8"))
        if not isinstance(segments, list):
            raise ValueError("root must be a list")
    except (json.JSONDecodeError, ValueError) as exc:
        raise MissingTranscriptError(f"Bad transcript {tx}: {exc}") from exc
    if shutil.which(_FFMPEG_BIN) is None:
        raise FFmpegMissingError(f"{_FFMPEG_BIN!r} not found on PATH.")

    settings = get_settings()
    settings.temp_dir.mkdir(parents=True, exist_ok=True)
    out = Path(output_path).resolve() if output_path else src.with_name(f"{src.stem}.captioned.mp4")
    out.parent.mkdir(parents=True, exist_ok=True)

    srt_path = settings.temp_dir / f"{src.stem}.srt"
    count = _write_srt(srt_path, segments, clip_window)
    logger.info("Burning %d subtitle(s) into %s", count, src.name)
    try:
        _run_ffmpeg(src, srt_path, out)
    finally:
        if srt_path.exists():
            try:
                srt_path.unlink()
            except OSError:
                logger.warning("Could not remove temp SRT %s", srt_path)
    if not out.is_file() or out.stat().st_size == 0:
        raise CaptionFailed(f"Output missing or empty: {out}")
    logger.info("Captioned %s -> %s (%d bytes)", src.name, out, out.stat().st_size)
    return CaptionResult(video_path=src, output_path=out, subtitle_count=count)


def _write_srt(path: Path, segments: list, window: tuple[float, float] | None) -> int:
    """Write SRT, optionally shifting/filtering by a (start, end) window."""
    ws, we = (window[0], window[1]) if window else (0.0, None)
    lines: list[str] = []
    idx = 0
    for seg in segments:
        try:
            s, e = float(seg["start"]) - ws, float(seg["end"]) - ws
            text = str(seg["text"]).strip()
        except (KeyError, ValueError, TypeError):
            continue
        if not text or e <= 0 or (we is not None and s >= we - ws):
            continue
        s = max(0.0, s)
        if we is not None:
            e = min(we - ws, e)
        idx += 1
        lines.extend([str(idx), f"{_fmt_time(s)} --> {_fmt_time(e)}", text, ""])
    path.write_text("\n".join(lines), encoding="utf-8")
    return idx


def _fmt_time(t: float) -> str:
    """Format seconds as SRT timestamp HH:MM:SS,mmm."""
    if t < 0:
        t = 0.0
    h, rem = divmod(t, 3600)
    m, s = divmod(rem, 60)
    ms = int(round((s - int(s)) * 1000))
    if ms == 1000:
        ms, s = 0, int(s) + 1
    return f"{int(h):02d}:{int(m):02d}:{int(s):02d},{ms:03d}"


def _run_ffmpeg(src: Path, srt: Path, dest: Path) -> None:
    """Burn SRT into video: re-encode video (libx264 veryfast), copy audio."""
    srt_esc = str(srt).replace("\\", "\\\\").replace(":", r"\:")
    vf = f"subtitles={srt_esc}:force_style='{_SUB_STYLE}'"
    cmd = [
        _FFMPEG_BIN, "-nostdin", "-y", "-loglevel", "error", "-threads", "1",
        "-i", str(src), "-vf", vf,
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
        "-pix_fmt", "yuv420p", "-c:a", "copy",
        "-movflags", "+faststart", str(dest),
    ]
    try:
        proc = subprocess.run(cmd, check=False, capture_output=True, text=True)
    except OSError as exc:
        raise CaptionFailed(f"ffmpeg invocation failed: {exc}") from exc
    if proc.returncode != 0:
        if dest.exists():
            try:
                dest.unlink()
            except OSError:
                pass
        tail = " | ".join((proc.stderr or "").strip().splitlines()[-3:]) or "(no stderr)"
        raise CaptionFailed(f"ffmpeg exited {proc.returncode}: {tail}")
