"""YouTube video downloader service.

URL validation, outbound connectivity check, MP4 download (max 1080p)
into the configured downloads dir, one outer retry, structured errors.

Tuned for CPU-only / low-spec systems: sequential fragments, small HTTP
chunks, no GPU. yt-dlp is imported lazily so this module stays cheap.
"""
from __future__ import annotations

import re
import socket
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Optional, Tuple

from app.config.settings import get_settings
from app.utils.logger import get_logger

logger = get_logger(__name__)

_YOUTUBE_URL_RE = re.compile(
    r"^https?://(?:[\w-]+\.)*"
    r"(?:youtube\.com/(?:watch\?v=|shorts/|embed/|v/|live/)|youtu\.be/)"
    r"[\w\-]{6,}",
    re.IGNORECASE,
)
_INTERNET_PROBE: Tuple[str, int] = ("8.8.8.8", 53)
_INTERNET_TIMEOUT_S = 3.0


class DownloaderError(Exception):
    """Base class for downloader failures."""


class InvalidYouTubeURL(DownloaderError):
    """The provided URL is not a recognized YouTube link."""


class NoInternetConnection(DownloaderError):
    """No outbound connectivity available."""


class DownloadFailed(DownloaderError):
    """yt-dlp failed (after the single allowed retry)."""


@dataclass(frozen=True)
class DownloadResult:
    url: str
    video_id: str
    title: str
    duration_seconds: float
    file_path: Path


def is_valid_youtube_url(url: str) -> bool:
    """Return True iff `url` looks like a YouTube video URL."""
    return bool(url) and _YOUTUBE_URL_RE.match(url) is not None


def check_internet(
    host: Tuple[str, int] = _INTERNET_PROBE,
    timeout: float = _INTERNET_TIMEOUT_S,
) -> bool:
    """Quick TCP probe to verify outbound connectivity."""
    try:
        with socket.create_connection(host, timeout=timeout):
            return True
    except OSError:
        return False


def download(url: str) -> DownloadResult:
    """Download `url` as MP4 (<=1080p) into the configured downloads dir.

    Raises:
        InvalidYouTubeURL: malformed or non-YouTube URL.
        NoInternetConnection: outbound connectivity probe failed.
        DownloadFailed: yt-dlp failed twice in a row.
    """
    if not is_valid_youtube_url(url):
        raise InvalidYouTubeURL(f"Not a recognized YouTube URL: {url!r}")
    if not check_internet():
        raise NoInternetConnection("No outbound internet connectivity.")

    settings = get_settings()
    options = _build_ydl_options(settings.downloads_dir, settings.temp_dir)
    info = _run_with_one_retry(url, options)
    return DownloadResult(
        url=url,
        video_id=str(info.get("id", "")),
        title=str(info.get("title", "")),
        duration_seconds=float(info.get("duration") or 0.0),
        file_path=Path(info["_resolved_path"]),
    )


def _build_ydl_options(downloads_dir: Path, temp_dir: Path) -> dict[str, Any]:
    """yt-dlp options tuned for low-spec / CPU-only machines."""
    return {
        # Prefer pre-merged MP4 (no ffmpeg needed); fall back to merging.
        "format": (
            "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]"
            "/best[height<=1080][ext=mp4]"
            "/best[height<=1080]"
        ),
        "merge_output_format": "mp4",
        "outtmpl": "%(id)s.%(ext)s",
        "paths": {"home": str(downloads_dir), "temp": str(temp_dir)},
        "noplaylist": True,
        "restrictfilenames": True,
        "quiet": True,
        "no_warnings": True,
        "concurrent_fragment_downloads": 1,  # low-spec friendly
        "http_chunk_size": 1024 * 1024,      # 1 MB chunks
        "retries": 1,                        # outer retry handles failures
        "fragment_retries": 1,
    }


def _run_with_one_retry(url: str, options: dict[str, Any]) -> dict[str, Any]:
    """Execute yt-dlp; retry exactly once on failure."""
    # Lazy import keeps module import cheap and testable without yt-dlp.
    from yt_dlp import YoutubeDL
    from yt_dlp.utils import DownloadError

    last_error: Optional[Exception] = None
    for attempt in (1, 2):
        try:
            with YoutubeDL(options) as ydl:
                info = ydl.extract_info(url, download=True)
                resolved = Path(ydl.prepare_filename(info))
                if resolved.suffix.lower() != ".mp4":
                    resolved = resolved.with_suffix(".mp4")
                if not resolved.exists():
                    raise DownloadFailed(
                        f"yt-dlp reported success but file missing: {resolved}"
                    )
                info["_resolved_path"] = str(resolved)
                logger.info("Downloaded %s -> %s", url, resolved)
                return info
        except (DownloadError, OSError) as exc:
            last_error = exc
            logger.warning(
                "Download attempt %d failed for %s: %s", attempt, url, exc
            )

    raise DownloadFailed(f"Download failed after retry: {last_error}") from last_error
