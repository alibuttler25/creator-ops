"""Input validation helpers."""

from __future__ import annotations

import re
from urllib.parse import urlparse

from utils.errors import InvalidURLError

_YOUTUBE_HOSTS = {
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "music.youtube.com",
    "youtu.be",
    "www.youtu.be",
}

_VIDEO_ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]{11}$")


def validate_youtube_url(url: str) -> str:
    """Validate that ``url`` looks like a YouTube video URL.

    Returns the canonical URL on success. Raises :class:`InvalidURLError`
    when validation fails.
    """
    if not isinstance(url, str) or not url.strip():
        raise InvalidURLError("URL must be a non-empty string")

    candidate = url.strip()
    parsed = urlparse(candidate)
    if parsed.scheme not in {"http", "https"}:
        raise InvalidURLError("URL must start with http:// or https://")
    if parsed.hostname is None or parsed.hostname.lower() not in _YOUTUBE_HOSTS:
        raise InvalidURLError("URL must point to a youtube.com or youtu.be host")

    # Light sanity-check on the video id (yt-dlp does deeper validation later).
    host = parsed.hostname.lower()
    if host == "youtu.be" or host == "www.youtu.be":
        vid = parsed.path.lstrip("/").split("/")[0]
    else:
        if parsed.path.startswith("/watch"):
            from urllib.parse import parse_qs

            vid = parse_qs(parsed.query).get("v", [""])[0]
        elif parsed.path.startswith(("/shorts/", "/embed/", "/v/")):
            vid = parsed.path.split("/")[2] if len(parsed.path.split("/")) > 2 else ""
        else:
            vid = ""

    if vid and not _VIDEO_ID_PATTERN.match(vid):
        raise InvalidURLError(f"Invalid YouTube video id: {vid!r}")

    return candidate
