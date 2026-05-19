"""Uvicorn entrypoint for the AI Auto Clipper backend.

Run locally:
    python -m uvicorn main:app --reload
or simply:
    python main.py
"""
from __future__ import annotations

import uvicorn

from app import create_app
from app.config.settings import get_settings

# Module-level ASGI app — uvicorn / gunicorn target.
app = create_app()


def _run() -> None:
    settings = get_settings()
    uvicorn.run(
        "main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.reload,
        log_level=settings.log_level.lower(),
    )


if __name__ == "__main__":
    _run()
