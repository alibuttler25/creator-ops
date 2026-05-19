"""Caption generation for rendered clips.

Lightweight only: takes the Whisper transcript segments, clips them to a time
window, offsets timestamps so the clip starts at ``00:00:00,000``, and writes
SubRip (``.srt``) files. The renderer then asks ffmpeg's ``subtitles`` filter
to burn the captions into the output. No animations, no GPU effects, no fancy
ASS styling — per the MVP spec.
"""

from __future__ import annotations

import json
from collections.abc import Iterable
from dataclasses import dataclass
from pathlib import Path

from core.logging_config import get_logger
from utils.errors import ClipRenderError

logger = get_logger(__name__)


# Single SRT max line width / lines per cue. Kept small so even narrow 9:16
# exports stay readable without overlap.
_MAX_LINE_CHARS = 42
_MAX_LINES = 2


@dataclass(frozen=True)
class CaptionCue:
    """One subtitle entry in clip-local time (start/end in seconds)."""

    start: float
    end: float
    text: str


def load_transcript_segments(transcript_path: Path) -> list[dict]:
    """Return the ``segments`` list from a transcript JSON file."""
    if not transcript_path.exists():
        raise ClipRenderError(f"Transcript file not found: {transcript_path}")
    try:
        data = json.loads(transcript_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:  # pragma: no cover - defensive
        raise ClipRenderError(f"Transcript JSON is invalid: {exc}") from exc
    segments = data.get("segments")
    if not isinstance(segments, list):
        raise ClipRenderError("Transcript has no 'segments' array")
    return segments


def segments_in_window(
    segments: Iterable[dict],
    clip_start: float,
    clip_end: float,
) -> list[CaptionCue]:
    """Return cues falling inside ``[clip_start, clip_end]`` in clip-local time.

    Segments that straddle the boundary are clamped. Segments outside the
    window are dropped. The returned cues all have ``start >= 0`` and
    ``end <= clip_end - clip_start``.
    """
    window = clip_end - clip_start
    if window <= 0:
        return []

    cues: list[CaptionCue] = []
    for seg in segments:
        try:
            seg_start = float(seg.get("start", 0.0))
            seg_end = float(seg.get("end", 0.0))
        except (TypeError, ValueError):
            continue
        text = str(seg.get("text", "")).strip()
        if not text:
            continue
        if seg_end <= clip_start or seg_start >= clip_end:
            continue
        # Clamp and shift into clip-local time.
        local_start = max(0.0, seg_start - clip_start)
        local_end = min(window, seg_end - clip_start)
        if local_end <= local_start:
            continue
        cues.append(CaptionCue(start=local_start, end=local_end, text=text))
    return cues


def cues_to_srt(cues: Iterable[CaptionCue]) -> str:
    """Serialise cues into a SubRip (.srt) payload."""
    parts: list[str] = []
    for idx, cue in enumerate(cues, start=1):
        parts.append(str(idx))
        parts.append(f"{_format_timestamp(cue.start)} --> {_format_timestamp(cue.end)}")
        parts.append(_wrap_text(cue.text))
        parts.append("")  # blank line between cues
    return "\n".join(parts).rstrip() + "\n"


def write_srt(
    segments: Iterable[dict],
    clip_start: float,
    clip_end: float,
    out_path: Path,
) -> Path:
    """Write an SRT file at ``out_path`` for the given transcript window.

    Returns the path. If no segments fall inside the window, an empty SRT
    (just a trailing newline) is written so ffmpeg's ``subtitles`` filter
    doesn't bail; the result is a clip with no captions burned in.
    """
    cues = segments_in_window(segments, clip_start, clip_end)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(cues_to_srt(cues), encoding="utf-8")
    logger.info(
        "Wrote %d caption cue(s) for window %.2fs-%.2fs -> %s",
        len(cues),
        clip_start,
        clip_end,
        out_path,
    )
    return out_path


# --- Internals --------------------------------------------------------------


def _format_timestamp(seconds: float) -> str:
    """Format ``HH:MM:SS,mmm`` per SRT spec."""
    if seconds < 0:
        seconds = 0.0
    total_ms = int(round(seconds * 1000))
    hours, rem = divmod(total_ms, 3_600_000)
    minutes, rem = divmod(rem, 60_000)
    secs, millis = divmod(rem, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}"


def _wrap_text(text: str) -> str:
    """Soft-wrap ``text`` into at most :data:`_MAX_LINES` lines.

    Uses a simple greedy word fit (no hyphenation). Lines past the cap are
    joined back onto the last line so we never lose words.
    """
    words = text.split()
    if not words:
        return ""
    lines: list[list[str]] = [[]]
    for word in words:
        line = lines[-1]
        line_len = sum(len(w) for w in line) + max(0, len(line) - 1)
        if line and line_len + 1 + len(word) > _MAX_LINE_CHARS and len(lines) < _MAX_LINES:
            lines.append([word])
        else:
            line.append(word)
    return "\n".join(" ".join(line) for line in lines)


def srt_to_ffmpeg_path(path: Path) -> str:
    """Escape ``path`` for the ``subtitles=`` ffmpeg filter.

    libavfilter parses commas, backslashes, single quotes, brackets, and the
    Windows drive-letter colon. We escape the most common ones; the worker
    writes SRT files into a job-specific subdirectory whose name is a UUID,
    so the path doesn't contain anything weirder than ``/`` and digits/letters.
    """
    raw = str(path.resolve())
    # In libavfilter, ``:`` is a key/value separator inside a filter, so it
    # must be escaped with a backslash, and the backslash itself in turn
    # must survive shell quoting (we hand the command to subprocess.run as a
    # list so no extra shell-level escaping is needed).
    escaped = raw.replace("\\", "\\\\").replace(":", r"\:").replace("'", r"\'")
    return escaped
