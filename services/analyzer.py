"""Transcript analysis: detect viral moments and produce clip candidates.

Given a Whisper-style transcript JSON (segments with ``start``/``end``/``text``),
this module scores each segment for "viral potential", builds non-overlapping
60-80 second windows around the strongest segments, and ranks them.

The public entrypoint is :func:`analyze_transcript`. The output matches the
shape requested in the spec::

    [
      {"title": "Biggest creator mistake", "start": 120, "end": 190, "score": 92},
      ...
    ]
"""

from __future__ import annotations

import json
import re
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

from core.config import settings
from core.logging_config import get_logger
from utils.errors import ClipperError

logger = get_logger(__name__)


# --- Scoring knobs -----------------------------------------------------------

# Hook phrases — patterns that grab attention. Each tuple is ``(weight, regex)``.
# Higher weight = stronger hook. Patterns are compiled case-insensitively.
HOOK_PATTERNS: list[tuple[float, re.Pattern[str]]] = [
    (6.0, re.compile(r"\bthe (?:biggest|worst|number one|#1) (?:mistake|problem|issue|reason)\b", re.I)),
    (6.0, re.compile(r"\bnobody (?:talks about|tells you|mentions)\b", re.I)),
    (5.5, re.compile(r"\bthe (?:truth|secret) (?:is|about)\b", re.I)),
    (5.0, re.compile(r"\b(?:here'?s|this is) (?:why|how|the thing|what)\b", re.I)),
    (5.0, re.compile(r"\bi(?:'?ll| will) (?:show|tell) you\b", re.I)),
    (5.0, re.compile(r"\blet me (?:tell|show) you\b", re.I)),
    (5.0, re.compile(r"\b(?:watch|wait until you see) this\b", re.I)),
    (4.5, re.compile(r"\b(?:you won'?t believe|you'?ll never believe)\b", re.I)),
    (4.5, re.compile(r"\b(?:imagine|what) if\b", re.I)),
    (4.0, re.compile(r"\bdid you know\b", re.I)),
    (4.0, re.compile(r"\bthe (?:best|easiest|fastest|simplest) way to\b", re.I)),
    (4.0, re.compile(r"\b(?:the (?:reason|problem|answer)) (?:is|why)\b", re.I)),
    (3.5, re.compile(r"\b(?:three|3|five|5|seven|7|ten|10)\s+(?:things|ways|reasons|steps|mistakes|tips|secrets|rules)\b", re.I)),
    (3.5, re.compile(r"\b(?:first(?:ly)?|second(?:ly)?|third(?:ly)?|finally|lastly)\b", re.I)),
    (3.0, re.compile(r"\b(?:why|how) (?:do|does|are|is|can|should)\b", re.I)),
    (3.0, re.compile(r"\b(?:never|always) (?:do|use|say|trust|believe|forget)\b", re.I)),
    (2.5, re.compile(r"\b(?:the|my|your) (?:#1|number one|favorite|go[- ]?to)\b", re.I)),
]

# Single-word viral signals — keyword density bumps the per-segment score.
VIRAL_KEYWORDS: dict[str, float] = {
    # Hot/dramatic
    "secret": 1.5, "truth": 1.2, "mistake": 1.5, "warning": 1.2, "fail": 1.0,
    "wrong": 1.0, "biggest": 1.2, "worst": 1.2, "best": 1.0, "crazy": 1.2,
    "insane": 1.5, "shocking": 1.5, "unbelievable": 1.5, "wild": 1.0,
    # Second-person hooks
    "you": 0.2, "your": 0.2, "everyone": 0.6, "nobody": 0.8, "anyone": 0.5,
    # Emphasis
    "actually": 0.6, "literally": 0.6, "honestly": 0.5, "seriously": 0.5,
    "always": 0.5, "never": 0.7, "every": 0.4,
    # Lists / authority
    "step": 0.5, "rule": 0.5, "tip": 0.5, "reason": 0.5, "lesson": 0.5,
}

# Common filler words we strip when generating clip titles.
TITLE_FILLERS = {
    "um", "uh", "uhh", "uhm", "you", "know", "like", "so", "well",
    "okay", "ok", "right", "basically", "literally", "actually",
}

_WORD_RE = re.compile(r"[A-Za-z']+")
_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+")


# --- Data classes ------------------------------------------------------------


class AnalysisError(ClipperError):
    """Raised when transcript analysis fails."""


@dataclass(frozen=True)
class ClipCandidate:
    """A single ranked clip candidate."""

    title: str
    start: int
    end: int
    score: int

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True)
class AnalysisResult:
    """The full analyzer output."""

    candidates: list[ClipCandidate]
    output_path: Path | None = None
    transcript_duration: float | None = None
    metadata: dict[str, Any] = field(default_factory=dict)

    def to_payload(self) -> list[dict[str, Any]]:
        return [c.to_dict() for c in self.candidates]


@dataclass
class _ScoredSegment:
    """Internal: a transcript segment plus its computed score components."""

    index: int
    start: float
    end: float
    text: str
    score: float
    hook_weight: float
    question: bool
    exclamation: bool

    @property
    def duration(self) -> float:
        return max(0.0, self.end - self.start)


@dataclass
class _Window:
    """Internal: a candidate clip window spanning ``start_idx..end_idx``."""

    start_idx: int
    end_idx: int
    start: float
    end: float
    raw_score: float
    title: str

    @property
    def duration(self) -> float:
        return self.end - self.start


# --- Loading / validation ----------------------------------------------------


def _load_transcript(transcript: dict[str, Any] | str | Path) -> dict[str, Any]:
    """Accept a transcript dict or a path to one and return the dict."""
    if isinstance(transcript, dict):
        return transcript
    path = Path(transcript)
    if not path.exists():
        raise AnalysisError(f"Transcript file not found: {path}")
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise AnalysisError(f"Transcript JSON is invalid: {exc}") from exc


def _extract_segments(transcript: dict[str, Any]) -> list[dict[str, Any]]:
    segments = transcript.get("segments")
    if not isinstance(segments, list) or not segments:
        raise AnalysisError("Transcript has no 'segments' array")
    cleaned: list[dict[str, Any]] = []
    for raw in segments:
        if not isinstance(raw, dict):
            continue
        try:
            start = float(raw.get("start", 0.0))
            end = float(raw.get("end", 0.0))
        except (TypeError, ValueError):
            continue
        text = str(raw.get("text", "")).strip()
        if end < start or not text:
            continue
        cleaned.append({"start": start, "end": end, "text": text})
    if not cleaned:
        raise AnalysisError("Transcript contains no usable segments")
    return cleaned


# --- Scoring -----------------------------------------------------------------


def _score_segment(index: int, seg: dict[str, Any]) -> _ScoredSegment:
    """Compute a viral-potential score for a single transcript segment."""
    text = seg["text"]
    lower = text.lower()
    duration = max(0.001, float(seg["end"]) - float(seg["start"]))

    # Hook contribution.
    hook_weight = 0.0
    for weight, pattern in HOOK_PATTERNS:
        if pattern.search(text):
            hook_weight += weight

    # Viral keyword density (per ~10 words to avoid rewarding noise).
    words = _WORD_RE.findall(lower)
    keyword_score = 0.0
    if words:
        for w in words:
            keyword_score += VIRAL_KEYWORDS.get(w, 0.0)

    # Speaking density rewards information-rich segments without rewarding
    # raw length (which the window-builder already cares about).
    wps = len(words) / duration
    density_bonus = 0.0
    if wps >= 2.0:
        density_bonus = min(2.0, (wps - 2.0) * 0.6)

    question = "?" in text
    exclamation = "!" in text
    punctuation_bonus = (1.2 if question else 0.0) + (0.8 if exclamation else 0.0)

    raw = hook_weight + keyword_score + density_bonus + punctuation_bonus

    return _ScoredSegment(
        index=index,
        start=float(seg["start"]),
        end=float(seg["end"]),
        text=text,
        score=raw,
        hook_weight=hook_weight,
        question=question,
        exclamation=exclamation,
    )


def _build_windows(
    segments: list[_ScoredSegment],
    min_seconds: float,
    max_seconds: float,
) -> list[_Window]:
    """Build every valid 60-80s window anchored on each segment start."""
    windows: list[_Window] = []
    n = len(segments)
    if n == 0:
        return windows

    total_duration = segments[-1].end - segments[0].start
    if total_duration < min_seconds:
        # Hard length constraint — nothing valid to return.
        return []

    for i in range(n):
        anchor = segments[i]
        # Greedily extend until we'd exceed max_seconds.
        end_idx = i
        for j in range(i, n):
            seg = segments[j]
            span = seg.end - anchor.start
            if span > max_seconds:
                break
            end_idx = j
        # Walk backwards if the last extension overshot min_seconds requirement.
        span = segments[end_idx].end - anchor.start
        if span < min_seconds:
            continue
        window = _make_window(segments, i, end_idx)
        if window is not None:
            windows.append(window)
    return windows


def _make_window(
    segments: list[_ScoredSegment],
    start_idx: int,
    end_idx: int,
) -> _Window | None:
    if start_idx > end_idx:
        return None
    span = segments[end_idx].end - segments[start_idx].start
    if span <= 0:
        return None

    # Sum of segment scores, with a bonus for hooks in the first 2 segments
    # (the moment a viewer decides whether to keep watching).
    raw_score = 0.0
    for k in range(start_idx, end_idx + 1):
        seg = segments[k]
        weight = 1.3 if k - start_idx < 2 else 1.0
        raw_score += seg.score * weight

    # Length normalisation: a longer window naturally accrues more raw score,
    # so divide by duration and rescale to "score per 10 seconds" so different
    # window lengths in [60, 80] are comparable.
    raw_score = (raw_score / span) * 10.0

    title = _generate_title(segments, start_idx, end_idx)
    return _Window(
        start_idx=start_idx,
        end_idx=end_idx,
        start=segments[start_idx].start,
        end=segments[end_idx].end,
        raw_score=raw_score,
        title=title,
    )


# --- Title generation --------------------------------------------------------


def _generate_title(
    segments: list[_ScoredSegment],
    start_idx: int,
    end_idx: int,
) -> str:
    """Derive a short, human-readable title for a window."""
    # Prefer the highest-hook-weight segment for the title source.
    span_segments = segments[start_idx : end_idx + 1]
    source = max(span_segments, key=lambda s: (s.hook_weight, s.score))
    text = source.text.strip()
    if not text:
        text = " ".join(s.text for s in span_segments).strip()

    # Use the first sentence we can find.
    sentence = _SENTENCE_SPLIT_RE.split(text, maxsplit=1)[0].strip()
    if not sentence:
        sentence = text

    # Strip leading fillers.
    tokens = sentence.split()
    while tokens and tokens[0].strip(",.!?").lower() in TITLE_FILLERS:
        tokens.pop(0)
    if not tokens:
        tokens = sentence.split()

    title = " ".join(tokens[:9]).rstrip(",;:")
    title = re.sub(r"\s+", " ", title).strip(" .!?,-")
    if not title:
        title = "Clip candidate"
    title = title[:80].rstrip()
    return title[:1].upper() + title[1:]


# --- Non-overlap selection + normalisation -----------------------------------


def _select_non_overlapping(windows: list[_Window], limit: int) -> list[_Window]:
    """Greedy selection: highest-scoring window first, skip overlaps."""
    selected: list[_Window] = []
    for window in sorted(windows, key=lambda w: -w.raw_score):
        if len(selected) >= limit:
            break
        if any(_overlaps(window, picked) for picked in selected):
            continue
        selected.append(window)
    selected.sort(key=lambda w: -w.raw_score)
    return selected


def _overlaps(a: _Window, b: _Window) -> bool:
    return not (a.end <= b.start or b.end <= a.start)


def _normalise_scores(windows: list[_Window]) -> list[ClipCandidate]:
    if not windows:
        return []
    max_raw = max(w.raw_score for w in windows)
    candidates: list[ClipCandidate] = []
    for w in windows:
        if max_raw <= 0:
            score = 0
        else:
            # Anchor the top window near 95, the rest scale down proportionally
            # with a floor of 10 so even weak candidates remain useful.
            score = int(round((w.raw_score / max_raw) * 95))
            score = max(10, min(100, score))
        candidates.append(
            ClipCandidate(
                title=w.title,
                start=int(round(w.start)),
                end=int(round(w.end)),
                score=score,
            )
        )
    return candidates


# --- Public entrypoint -------------------------------------------------------


def analyze_transcript(
    transcript: dict[str, Any] | str | Path,
    *,
    min_clip_seconds: float = 60.0,
    max_clip_seconds: float = 80.0,
    max_candidates: int = 10,
    output_path: Path | None = None,
    output_dir: Path | None = None,
    save: bool | None = None,
) -> AnalysisResult:
    """Analyze a transcript and return ranked clip candidates.

    Args:
        transcript: A transcript dict (as produced by
            :func:`services.transcriber.transcribe_audio`) or a path to one.
        min_clip_seconds / max_clip_seconds: Clip length bounds in seconds.
        max_candidates: Maximum number of non-overlapping candidates to return.
        output_path: Explicit output file. Takes precedence over ``output_dir``.
        output_dir: Directory to write the candidates JSON in (default:
            ``settings.transcripts_dir``). Filename is derived from
            ``transcript['audio_file']`` if available.

    Returns:
        An :class:`AnalysisResult` containing the ranked candidates.
    """
    if min_clip_seconds <= 0 or max_clip_seconds <= 0:
        raise AnalysisError("Clip length bounds must be positive")
    if min_clip_seconds > max_clip_seconds:
        raise AnalysisError("min_clip_seconds cannot exceed max_clip_seconds")
    if max_candidates <= 0:
        raise AnalysisError("max_candidates must be positive")

    data = _load_transcript(transcript)
    segments_raw = _extract_segments(data)
    scored = [_score_segment(i, s) for i, s in enumerate(segments_raw)]

    windows = _build_windows(scored, min_clip_seconds, max_clip_seconds)
    if not windows:
        logger.warning(
            "No clip windows could be built (transcript too short for %.1fs minimum)",
            min_clip_seconds,
        )
        result = AnalysisResult(
            candidates=[],
            output_path=None,
            transcript_duration=scored[-1].end if scored else None,
            metadata={"reason": "transcript_too_short"},
        )
        return result

    selected = _select_non_overlapping(windows, max_candidates)
    candidates = _normalise_scores(selected)

    # Default save behavior: write to disk if the caller gave us either an
    # explicit destination or a transcript file path to derive one from.
    if save is None:
        should_save = (
            output_path is not None
            or output_dir is not None
            or isinstance(transcript, (str, Path))
        )
    else:
        should_save = save

    written_path: Path | None = None
    if should_save:
        written_path = _write_candidates(
            candidates=candidates,
            transcript_source=transcript,
            transcript_data=data,
            output_path=output_path,
            output_dir=output_dir,
        )

    logger.info(
        "Analysis complete: %d candidates from %d segments (top score=%s)",
        len(candidates),
        len(scored),
        candidates[0].score if candidates else "n/a",
    )

    return AnalysisResult(
        candidates=candidates,
        output_path=written_path,
        transcript_duration=scored[-1].end if scored else None,
        metadata={
            "segment_count": len(scored),
            "window_count": len(windows),
            "selected_count": len(candidates),
        },
    )


def _write_candidates(
    *,
    candidates: list[ClipCandidate],
    transcript_source: dict[str, Any] | str | Path,
    transcript_data: dict[str, Any],
    output_path: Path | None,
    output_dir: Path | None,
) -> Path:
    """Persist clip candidates to disk and return the resulting path."""
    if output_path is not None:
        target = Path(output_path)
    else:
        directory = Path(output_dir) if output_dir is not None else settings.transcripts_dir
        directory.mkdir(parents=True, exist_ok=True)
        stem = _derive_stem(transcript_source, transcript_data)
        target = directory / f"{stem}.clips.json"

    target.parent.mkdir(parents=True, exist_ok=True)
    payload = [c.to_dict() for c in candidates]
    try:
        target.write_text(
            json.dumps(payload, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
    except OSError as exc:
        raise AnalysisError(f"Failed to write clip candidates JSON: {exc}") from exc
    logger.info("Saved %d clip candidates -> %s", len(candidates), target)
    return target


def _derive_stem(
    transcript_source: dict[str, Any] | str | Path,
    transcript_data: dict[str, Any],
) -> str:
    if isinstance(transcript_source, (str, Path)):
        return Path(transcript_source).stem
    audio_file = transcript_data.get("audio_file")
    if isinstance(audio_file, str) and audio_file:
        return Path(audio_file).stem
    return "transcript"
