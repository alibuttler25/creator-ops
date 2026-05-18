"""Custom exception hierarchy for the auto clipper pipeline."""

from __future__ import annotations


class ClipperError(Exception):
    """Base class for all pipeline errors."""


class InvalidURLError(ClipperError):
    """Raised when the supplied YouTube URL fails validation."""


class DownloadError(ClipperError):
    """Raised when video download via yt-dlp fails."""


class AudioExtractionError(ClipperError):
    """Raised when FFmpeg audio extraction fails."""


class TranscriptionError(ClipperError):
    """Raised when Whisper transcription fails."""


class ClipRenderError(ClipperError):
    """Raised when ffmpeg fails to render a clip from the source video."""


class DependencyMissingError(ClipperError):
    """Raised when an external dependency (ffmpeg, whisper, etc.) is missing."""
