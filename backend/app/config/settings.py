"""Environment-driven application settings (pydantic v2).

All tunable knobs live here. Override via environment variables or a
`.env` file at `backend/.env` (see `.env.example`).
"""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/  (resolved at import time)
BACKEND_ROOT: Path = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Runtime configuration loaded from env / .env."""

    model_config = SettingsConfigDict(
        env_file=BACKEND_ROOT / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # --- App identity ---
    app_name: str = "AI Auto Clipper"
    version: str = "0.1.0"
    environment: str = "development"

    # --- HTTP server ---
    host: str = "127.0.0.1"
    port: int = 8000
    reload: bool = True

    # --- Logging ---
    log_level: str = "INFO"
    log_to_file: bool = True

    # --- Storage roots (relative to backend/) ---
    downloads_dir: Path = BACKEND_ROOT / "downloads"
    audio_dir: Path = BACKEND_ROOT / "audio"
    transcripts_dir: Path = BACKEND_ROOT / "transcripts"
    clips_dir: Path = BACKEND_ROOT / "clips"
    logs_dir: Path = BACKEND_ROOT / "logs"
    temp_dir: Path = BACKEND_ROOT / "temp"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return a cached Settings instance (loaded once per process)."""
    return Settings()
