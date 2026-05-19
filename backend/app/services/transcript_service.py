"""Transcript service.

faster-whisper INT8 transcription tuned for 8 GB systems. Streams
segments to avoid memory spikes. Writes transcripts/<stem>.json (list
of {text,start,end}) and transcripts/<stem>.txt (one segment per line).
Env: WHISPER_MODEL_SIZE (tiny|base), WHISPER_COMPUTE_TYPE, WHISPER_CPU_THREADS.
"""
from __future__ import annotations

import json
import os
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Union

from app.config.settings import get_settings
from app.utils.logger import get_logger

logger = get_logger(__name__)

_ALLOWED_MODELS = ("tiny", "base")
_DEFAULT_MODEL = "base"
_DEFAULT_COMPUTE_TYPE = "int8"
_DEFAULT_CPU_THREADS = 2

_model_cache: dict = {}


class TranscriptError(Exception):
    """Base class for transcript service failures."""


class MissingAudioError(TranscriptError):
    """The input WAV file does not exist."""


class WhisperUnavailable(TranscriptError):
    """faster-whisper is not installed."""


class TranscriptionFailed(TranscriptError):
    """Whisper raised during decoding."""


@dataclass(frozen=True)
class TranscriptSegment:
    text: str
    start: float
    end: float


@dataclass(frozen=True)
class TranscriptResult:
    audio_path: Path
    json_path: Path
    txt_path: Path
    language: str
    duration: float
    segments: list[TranscriptSegment]


def transcribe(audio_path: Union[Path, str]) -> TranscriptResult:
    """Transcribe a WAV file; write JSON + TXT into the transcripts dir."""
    src = Path(audio_path).resolve()
    if not src.is_file():
        raise MissingAudioError(f"Audio file not found: {src}")

    settings = get_settings()
    settings.transcripts_dir.mkdir(parents=True, exist_ok=True)
    json_path = settings.transcripts_dir / f"{src.stem}.json"
    txt_path = settings.transcripts_dir / f"{src.stem}.txt"

    segments, language, duration = _run_whisper(src)
    _write_json(json_path, segments)
    _write_txt(txt_path, segments)

    logger.info("Transcribed %s -> %d segments, lang=%s, duration=%.1fs",
                src.name, len(segments), language, duration)
    return TranscriptResult(
        audio_path=src, json_path=json_path, txt_path=txt_path,
        language=language, duration=duration, segments=segments,
    )


def _get_model():
    """Return a cached WhisperModel keyed by (size, compute_type, threads)."""
    try:
        from faster_whisper import WhisperModel
    except ImportError as exc:
        raise WhisperUnavailable(
            "faster-whisper not installed. Run: pip install faster-whisper"
        ) from exc

    size = os.environ.get("WHISPER_MODEL_SIZE", _DEFAULT_MODEL).lower()
    if size not in _ALLOWED_MODELS:
        logger.warning("Whisper model %r not allowed (tiny/base only); using %r",
                       size, _DEFAULT_MODEL)
        size = _DEFAULT_MODEL
    compute_type = os.environ.get("WHISPER_COMPUTE_TYPE", _DEFAULT_COMPUTE_TYPE)
    threads = int(os.environ.get("WHISPER_CPU_THREADS", str(_DEFAULT_CPU_THREADS)))

    key = (size, compute_type, threads)
    if key not in _model_cache:
        logger.info("Loading Whisper model size=%s compute_type=%s threads=%d",
                    size, compute_type, threads)
        _model_cache[key] = WhisperModel(
            size, device="cpu", compute_type=compute_type,
            cpu_threads=threads, num_workers=1,
        )
    return _model_cache[key]


def _run_whisper(audio_path: Path):
    """Run inference; return (segments, language, duration)."""
    model = _get_model()
    try:
        segments_iter, info = model.transcribe(
            str(audio_path),
            beam_size=1,                       # greedy: fast + low memory
            vad_filter=True,                   # skip silence
            condition_on_previous_text=False,  # avoid context accumulation
        )
        segments: list[TranscriptSegment] = []
        for seg in segments_iter:
            text = seg.text.strip()
            if not text:
                continue
            segments.append(TranscriptSegment(
                text=text, start=float(seg.start), end=float(seg.end),
            ))
    except Exception as exc:
        raise TranscriptionFailed(
            f"Whisper failed for {audio_path.name}: {exc}"
        ) from exc
    return segments, str(info.language), float(info.duration)


def _write_json(path: Path, segments: list[TranscriptSegment]) -> None:
    payload = [asdict(s) for s in segments]
    with path.open("w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)


def _write_txt(path: Path, segments: list[TranscriptSegment]) -> None:
    with path.open("w", encoding="utf-8") as f:
        for seg in segments:
            f.write(seg.text + "\n")
