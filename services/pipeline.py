"""High-level pipeline orchestration for the auto clipper MVP."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

from core.logging_config import get_logger
from services.audio import AudioExtractionResult, extract_audio
from services.downloader import DownloadResult, download_video
from services.transcriber import TranscriptionResult, transcribe_audio
from utils.validators import validate_youtube_url

logger = get_logger(__name__)


@dataclass(frozen=True)
class PipelineResult:
    """Aggregated artifacts produced by the local pipeline."""

    url: str
    video_id: str
    title: str
    video_path: Path
    audio_path: Path
    transcript_path: Path
    language: str
    duration_seconds: float | None
    segment_count: int
    whisper_model: str

    def to_dict(self) -> dict[str, Any]:
        data = asdict(self)
        # Cast Paths to strings for JSON serialisation.
        for key in ("video_path", "audio_path", "transcript_path"):
            data[key] = str(data[key])
        return data


def run_pipeline(
    url: str,
    whisper_model: str | None = None,
    language: str | None = None,
) -> PipelineResult:
    """Run the full ``download -> extract audio -> transcribe`` pipeline."""
    canonical_url = validate_youtube_url(url)
    logger.info("Pipeline starting for %s", canonical_url)

    download: DownloadResult = download_video(canonical_url)
    audio: AudioExtractionResult = extract_audio(download.video_path)
    transcription: TranscriptionResult = transcribe_audio(
        audio.audio_path,
        model_name=whisper_model,
        language=language,
        extra_metadata={
            "source_url": canonical_url,
            "video_id": download.video_id,
            "title": download.title,
            "uploader": download.uploader,
            "video_duration_seconds": download.duration,
        },
    )

    result = PipelineResult(
        url=canonical_url,
        video_id=download.video_id,
        title=download.title,
        video_path=download.video_path,
        audio_path=audio.audio_path,
        transcript_path=transcription.transcript_path,
        language=transcription.language,
        duration_seconds=transcription.duration or download.duration,
        segment_count=transcription.segment_count,
        whisper_model=transcription.model,
    )
    logger.info("Pipeline complete for %s -> %s", canonical_url, result.transcript_path)
    return result
