"""Filesystem layout helpers.

Keeps storage-path logic out of business code so services can just ask
for `settings.downloads_dir` etc. without worrying about creation.
"""
from __future__ import annotations

from pathlib import Path
from typing import List

from app.config.settings import get_settings


def storage_dirs() -> List[Path]:
    """Return every directory the backend writes into at runtime."""
    s = get_settings()
    return [
        s.downloads_dir,
        s.audio_dir,
        s.transcripts_dir,
        s.clips_dir,
        s.logs_dir,
        s.temp_dir,
    ]


def ensure_storage_dirs() -> None:
    """Create all required storage directories (idempotent)."""
    for directory in storage_dirs():
        directory.mkdir(parents=True, exist_ok=True)
