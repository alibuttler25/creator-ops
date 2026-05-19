"""Route registration entry point.

Each feature lives in its own module and is wired in here.
"""
from __future__ import annotations

from fastapi import FastAPI

from app.routes import downloader, health


def register_routes(app: FastAPI) -> None:
    """Wire all route modules into the FastAPI app."""
    app.include_router(health.router)
    app.include_router(downloader.router)
