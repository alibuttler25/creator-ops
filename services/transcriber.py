"""Transcription service backed by OpenAI Whisper."""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from threading import Lock
from typing import Any

from core.config import settings
from core.logging_config import get_logger
from utils.errors import DependencyMissingError, TranscriptionError

logger = get_logger(__name__)


_MODEL_CACHE: dict[str, Any] = {}
_MODEL_LOCK = Lock()


@dataclass(frozen=True)
class TranscriptionResult:
    """The outcome of a successful transcription run."""

    transcript_path: Path
    language: str
    duration: float | None
    segment_count: int
    model: str


def _load_whisper():
    try:
        import whisper  # type: ignore
    except ImportError as exc:  # pragma: no cover - import guard
        raise DependencyMissingError(
            "openai-whisper is not installed. Run `pip install -r requirements.txt`."
        ) from exc
    return whisper


def _get_model(model_name: str, device: str | None):
    """Load (and cache) a Whisper model."""
    cache_key = f"{model_name}|{device or 'auto'}"
    with _MODEL_LOCK:
        cached = _MODEL_CACHE.get(cache_key)
        if cached is not None:
            return cached
        whisper = _load_whisper()
        logger.info("Loading Whisper model %r (device=%s)", model_name, device or "auto")
        try:
            model = whisper.load_model(model_name, device=device) if device else whisper.load_model(model_name)
        except Exception as exc:  # noqa: BLE001
            raise TranscriptionError(f"Failed to load Whisper model {model_name!r}: {exc}") from exc
        _MODEL_CACHE[cache_key] = model
        return model


def transcribe_audio(
    audio_path: Path,
    output_dir: Path | None = None,
    model_name: str | None = None,
    language: str | None = None,
    device: str | None = None,
    extra_metadata: dict[str, Any] | None = None,
) -> TranscriptionResult:
    """Transcribe ``audio_path`` with Whisper and write a JSON file with timestamps."""
    if not audio_path.exists():
        raise TranscriptionError(f"Audio file does not exist: {audio_path}")

    target_dir = (output_dir or settings.transcripts_dir)
    target_dir.mkdir(parents=True, exist_ok=True)

    resolved_model = model_name or settings.whisper_model
    resolved_lang = language or settings.whisper_language
    resolved_device = device or settings.whisper_device

    model = _get_model(resolved_model, resolved_device)

    logger.info("Transcribing %s with Whisper %s", audio_path.name, resolved_model)
    try:
        result = model.transcribe(
            str(audio_path),
            language=resolved_lang,
            verbose=False,
            fp16=False,
        )
    except Exception as exc:  # noqa: BLE001
        raise TranscriptionError(f"Whisper transcription failed: {exc}") from exc

    segments = [
        {
            "id": seg.get("id"),
            "start": float(seg.get("start", 0.0)),
            "end": float(seg.get("end", 0.0)),
            "text": (seg.get("text") or "").strip(),
        }
        for seg in result.get("segments", [])
    ]

    duration = segments[-1]["end"] if segments else None

    payload: dict[str, Any] = {
        "audio_file": audio_path.name,
        "model": resolved_model,
        "language": result.get("language", resolved_lang or "unknown"),
        "duration_seconds": duration,
        "text": (result.get("text") or "").strip(),
        "segments": segments,
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }
    if extra_metadata:
        payload["metadata"] = extra_metadata

    transcript_path = target_dir / f"{audio_path.stem}.json"
    try:
        transcript_path.write_text(
            json.dumps(payload, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
    except OSError as exc:
        raise TranscriptionError(f"Failed to write transcript JSON: {exc}") from exc

    logger.info(
        "Transcript saved: %s (%d segments, language=%s)",
        transcript_path,
        len(segments),
        payload["language"],
    )

    return TranscriptionResult(
        transcript_path=transcript_path,
        language=str(payload["language"]),
        duration=duration,
        segment_count=len(segments),
        model=resolved_model,
    )
