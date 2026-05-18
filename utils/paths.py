"""Path helpers for naming pipeline artifacts."""

from __future__ import annotations

import re
from pathlib import Path

_SLUG_RE = re.compile(r"[^A-Za-z0-9._-]+")


def slugify(value: str, max_length: int = 80) -> str:
    """Return a filesystem-safe slug for ``value``."""
    if not value:
        return "untitled"
    slug = _SLUG_RE.sub("_", value.strip()).strip("._-")
    return (slug or "untitled")[:max_length]


def artifact_basename(video_id: str, title: str | None) -> str:
    """Build a stable base filename combining the video id and title slug."""
    title_part = slugify(title or "", max_length=60)
    if title_part and title_part != "untitled":
        return f"{video_id}_{title_part}"
    return video_id


def with_extension(directory: Path, basename: str, extension: str) -> Path:
    """Return ``directory/basename.extension`` as a :class:`Path`."""
    ext = extension.lstrip(".")
    return directory / f"{basename}.{ext}"
