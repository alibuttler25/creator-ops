"""Application configuration.

Centralizes runtime configuration in a single place. Values can be
overridden via environment variables to keep the local pipeline
configurable without code changes.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent


def _env_path(name: str, default: Path) -> Path:
    """Return a Path from an environment variable, falling back to a default."""
    raw = os.getenv(name)
    return Path(raw).expanduser().resolve() if raw else default


@dataclass(frozen=True)
class Settings:
    """Runtime settings for the auto clipper pipeline."""

    project_root: Path = PROJECT_ROOT
    downloads_dir: Path = field(
        default_factory=lambda: _env_path("DOWNLOADS_DIR", PROJECT_ROOT / "downloads")
    )
    audio_dir: Path = field(
        default_factory=lambda: _env_path("AUDIO_DIR", PROJECT_ROOT / "audio")
    )
    transcripts_dir: Path = field(
        default_factory=lambda: _env_path("TRANSCRIPTS_DIR", PROJECT_ROOT / "transcripts")
    )
    clips_dir: Path = field(
        default_factory=lambda: _env_path("CLIPS_DIR", PROJECT_ROOT / "clips")
    )

    whisper_model: str = os.getenv("WHISPER_MODEL", "base")
    whisper_device: str | None = os.getenv("WHISPER_DEVICE")  # e.g. "cpu" or "cuda"
    whisper_language: str | None = os.getenv("WHISPER_LANGUAGE")  # None = auto-detect

    video_format: str = os.getenv("VIDEO_FORMAT", "mp4")
    audio_format: str = os.getenv("AUDIO_FORMAT", "wav")
    audio_sample_rate: int = int(os.getenv("AUDIO_SAMPLE_RATE", "16000"))
    audio_channels: int = int(os.getenv("AUDIO_CHANNELS", "1"))

    # Clip rendering defaults. CRF 18 is visually transparent for libx264 and
    # is the standard setting for "preserve HD quality".
    clip_video_codec: str = os.getenv("CLIP_VIDEO_CODEC", "libx264")
    clip_audio_codec: str = os.getenv("CLIP_AUDIO_CODEC", "aac")
    clip_crf: int = int(os.getenv("CLIP_CRF", "18"))
    clip_preset: str = os.getenv("CLIP_PRESET", "medium")
    clip_audio_bitrate: str = os.getenv("CLIP_AUDIO_BITRATE", "192k")

    log_level: str = os.getenv("LOG_LEVEL", "INFO")

    def ensure_directories(self) -> None:
        """Make sure the working directories exist on disk."""
        for d in (
            self.downloads_dir,
            self.audio_dir,
            self.transcripts_dir,
            self.clips_dir,
        ):
            d.mkdir(parents=True, exist_ok=True)


settings = Settings()
settings.ensure_directories()
