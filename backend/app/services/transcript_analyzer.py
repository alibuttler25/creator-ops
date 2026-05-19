"""Transcript analyzer.

Heuristic regex/math scoring of a transcript JSON; returns ranked
60-80s non-overlapping clips. Detects: hooks, emotion, story, controversy.
"""
from __future__ import annotations

import json
import re
from dataclasses import asdict, dataclass
from pathlib import Path

from app.utils.logger import get_logger

logger = get_logger(__name__)

_MIN_DURATION, _MAX_DURATION, _MAX_TITLE_LEN = 60.0, 80.0, 60

_PATTERNS = {
    "hook": re.compile(
        r"\?\s*$|\b(?:listen|imagine|wait|look|stop|believe me)\b"
        r"|\b\d+\s+(?:things|ways|reasons|secrets|tips|rules|steps|facts)\b"
        r"|\b(?:the truth is|nobody talks about|most people don'?t know|here'?s why)\b"
        r"|\b(?:amazing|incredible|shocking|mind[- ]blowing|crazy|insane)\b",
        re.IGNORECASE),
    "emotion": re.compile(
        r"\b(?:love|hate|scared|terrified|excited|happy|sad|angry|devastated|amazed)\b"
        r"|\b(?:crying|cried|laughed|broken|heartbroken|disgusted)\b"
        r"|\b(?:i felt|made me|i was so|it broke me)\b|!",
        re.IGNORECASE),
    "story": re.compile(
        r"\b(?:i remember|when i was|one day|it all started|so this happened|years ago)\b"
        r"|\b(?:yesterday|last week|back then|that night|that day)\b"
        r"|\b(?:he said|she said|he told me|she told me|i told her|i told him)\b",
        re.IGNORECASE),
    "controversy": re.compile(
        r"\b(?:wrong|false|lie|lying|fake|nonsense|ridiculous|bullshit)\b"
        r"|\b(?:i disagree|they'?re lying|stop doing|don'?t believe|nobody tells you)\b"
        r"|\b(?:actually|truth is|let me be clear|the reality is)\b",
        re.IGNORECASE),
}
_CATEGORY_WEIGHTS = {"hook": 1.5, "emotion": 1.2, "story": 1.0, "controversy": 1.3}


class AnalyzerError(Exception):
    """Base class for analyzer failures."""


class MissingTranscriptError(AnalyzerError):
    """Transcript file does not exist."""


class InvalidTranscriptError(AnalyzerError):
    """Transcript file is unreadable or malformed."""


@dataclass(frozen=True)
class ClipCandidate:
    title: str
    start: float
    end: float
    duration: float
    score: float


def analyze(transcript_path: Path | str, max_clips: int = 5) -> list[ClipCandidate]:
    """Analyze a transcript JSON; return top-N ranked, non-overlapping clips."""
    src = Path(transcript_path).resolve()
    if not src.is_file():
        raise MissingTranscriptError(f"Transcript not found: {src}")
    try:
        segments = json.loads(src.read_text(encoding="utf-8"))
        if not isinstance(segments, list):
            raise ValueError("root must be a list")
        candidates = _build_candidates(segments)
    except (json.JSONDecodeError, KeyError, ValueError, TypeError) as exc:
        raise InvalidTranscriptError(f"Bad transcript {src}: {exc}") from exc

    # Drop windows with zero viral signal — they aren't really "detected" clips.
    candidates = [c for c in candidates if c.score > 0]
    selected = _select_top_non_overlapping(candidates, max_clips)
    _persist(src, selected)
    logger.info("Analyzed %s -> %d candidates, %d selected",
                src.name, len(candidates), len(selected))
    return selected


def _score_clip(clip: list) -> float:
    """Weighted sum across categories; first-segment hook hits count double."""
    totals = {c: 0.0 for c in _PATTERNS}
    for idx, seg in enumerate(clip):
        for cat, pat in _PATTERNS.items():
            hits = len(pat.findall(seg["text"]))
            totals[cat] += hits
            if idx == 0 and cat == "hook":
                totals[cat] += hits  # bonus weight for hook at clip start
    return sum(totals[c] * _CATEGORY_WEIGHTS[c] for c in totals)


def _build_candidates(segments: list) -> list[ClipCandidate]:
    """One candidate per valid clip-start position; aligned to segment boundaries."""
    out: list[ClipCandidate] = []
    n = len(segments)
    for i in range(n):
        j, start_t = i, float(segments[i]["start"])
        while j < n and float(segments[j]["end"]) - start_t < _MIN_DURATION:
            j += 1
        if j >= n:
            break
        end_t = float(segments[j]["end"])
        duration = end_t - start_t
        if duration > _MAX_DURATION:
            continue
        clip = segments[i: j + 1]
        out.append(ClipCandidate(
            title=_make_title(clip),
            start=round(start_t, 3), end=round(end_t, 3),
            duration=round(duration, 3), score=round(_score_clip(clip), 3),
        ))
    return out


def _select_top_non_overlapping(cands: list[ClipCandidate], max_clips: int) -> list[ClipCandidate]:
    """Greedy: pick highest score, skip anything overlapping a kept clip."""
    selected: list[ClipCandidate] = []
    for c in sorted(cands, key=lambda x: x.score, reverse=True):
        if not any(c.start < s.end and s.start < c.end for s in selected):
            selected.append(c)
    return selected[:max_clips]


def _make_title(clip: list) -> str:
    """First segment text trimmed to first sentence + length cap."""
    text = (clip[0]["text"] if clip else "").strip()
    m = re.search(r"[.?!]", text)
    if m:
        text = text[: m.end()]
    if len(text) > _MAX_TITLE_LEN:
        text = text[:_MAX_TITLE_LEN].rsplit(" ", 1)[0] + "…"
    return text or "Clip"


def _persist(transcript_path: Path, clips: list[ClipCandidate]) -> Path:
    """Write candidates next to the transcript as <stem>.analysis.json."""
    out = transcript_path.with_suffix(".analysis.json")
    out.write_text(json.dumps([asdict(c) for c in clips], ensure_ascii=False, indent=2),
                   encoding="utf-8")
    return out
