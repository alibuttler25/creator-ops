"""YouTube video download service backed by yt-dlp."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

from core.config import settings
from core.logging_config import get_logger
from utils.errors import DependencyMissingError, DownloadError
from utils.paths import artifact_basename

logger = get_logger(__name__)


@dataclass(frozen=True)
class DownloadResult:
    """The outcome of a successful video download."""

    video_id: str
    title: str
    duration: float | None
    uploader: str | None
    video_path: Path
    info: dict[str, Any]


def _load_yt_dlp():
    try:
        import yt_dlp  # type: ignore
    except ImportError as exc:  # pragma: no cover - import guard
        raise DependencyMissingError(
            "yt-dlp is not installed. Run `pip install -r requirements.txt`."
        ) from exc
    return yt_dlp


def download_video(
    url: str,
    output_dir: Path | None = None,
    video_format: str | None = None,
) -> DownloadResult:
    """Download ``url`` and return metadata about the saved file.

    The video is saved into ``output_dir`` (defaulting to ``settings.downloads_dir``)
    as ``<video_id>_<slug_title>.<video_format>``.
    """
    yt_dlp = _load_yt_dlp()
    target_dir = (output_dir or settings.downloads_dir)
    target_dir.mkdir(parents=True, exist_ok=True)

    fmt = (video_format or settings.video_format).lstrip(".")

    # yt-dlp will substitute %(id)s/%(title)s; we re-resolve the path after
    # download because some titles produce non-ASCII characters that we want
    # to slugify ourselves for downstream artifacts.
    outtmpl = str(target_dir / "%(id)s_%(title).80B.%(ext)s")

    ydl_opts: dict[str, Any] = {
        "outtmpl": outtmpl,
        "format": f"bv*[ext={fmt}]+ba[ext=m4a]/b[ext={fmt}]/best",
        "merge_output_format": fmt,
        "noprogress": True,
        "quiet": True,
        "no_warnings": True,
        "restrictfilenames": True,
        "windowsfilenames": True,
        "noplaylist": True,
        "logger": _YtDlpLogger(logger),
    }

    logger.info("Starting yt-dlp download: %s", url)
    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=True)
            if info is None:
                raise DownloadError("yt-dlp returned no info for the supplied URL")
            # For playlists yt-dlp returns a dict with "entries"; we forbid that earlier
            # via noplaylist=True but stay defensive.
            if "entries" in info and isinstance(info["entries"], list) and info["entries"]:
                info = info["entries"][0]
            downloaded_path = Path(ydl.prepare_filename(info))
    except DownloadError:
        raise
    except Exception as exc:  # noqa: BLE001 - convert any yt-dlp error
        raise DownloadError(f"yt-dlp failed to download {url}: {exc}") from exc

    # yt-dlp can switch the extension when merging; the file with .<fmt> wins.
    final_path = downloaded_path
    if final_path.suffix.lstrip(".").lower() != fmt:
        candidate = final_path.with_suffix(f".{fmt}")
        if candidate.exists():
            final_path = candidate

    if not final_path.exists():
        raise DownloadError(
            f"yt-dlp reported success but file is missing: {final_path}"
        )

    # Rename to our slug-based artifact name for downstream consistency.
    basename = artifact_basename(info.get("id", "video"), info.get("title"))
    renamed = final_path.with_name(f"{basename}{final_path.suffix}")
    if renamed != final_path:
        try:
            final_path.replace(renamed)
            final_path = renamed
        except OSError as exc:
            logger.warning("Could not rename %s -> %s: %s", final_path, renamed, exc)

    logger.info("Download complete: %s", final_path)
    return DownloadResult(
        video_id=str(info.get("id", "")),
        title=str(info.get("title", "")),
        duration=info.get("duration"),
        uploader=info.get("uploader"),
        video_path=final_path,
        info={k: info.get(k) for k in ("id", "title", "duration", "uploader", "webpage_url")},
    )


class _YtDlpLogger:
    """Adapter that routes yt-dlp log messages through our logger."""

    def __init__(self, target):
        self._log = target

    def debug(self, msg: str) -> None:
        if msg.startswith("[debug]"):
            self._log.debug(msg)
        else:
            self._log.info(msg)

    def info(self, msg: str) -> None:
        self._log.info(msg)

    def warning(self, msg: str) -> None:
        self._log.warning(msg)

    def error(self, msg: str) -> None:
        self._log.error(msg)
