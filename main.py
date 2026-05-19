"""FastAPI entrypoint for the AI auto clipper MVP."""

from __future__ import annotations

import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from core.config import settings
from core.logging_config import configure_logging, get_logger
from routes.analyzer import router as analyzer_router
from routes.clipper import router as clipper_router
from routes.health import router as health_router
from routes.jobs import router as jobs_router
from routes.render import router as render_router
from utils.errors import ClipperError

configure_logging()
logger = get_logger(__name__)


@asynccontextmanager
async def _lifespan(_app: FastAPI) -> AsyncIterator[None]:
    settings.ensure_directories()
    logger.info(
        "Auto clipper API ready (model=%s, downloads=%s, audio=%s, transcripts=%s)",
        settings.whisper_model,
        settings.downloads_dir,
        settings.audio_dir,
        settings.transcripts_dir,
    )
    yield


def create_app() -> FastAPI:
    """Build and return the FastAPI application instance."""
    app = FastAPI(
        title="AI Auto Clipper API",
        description=(
            "Local MVP that downloads a YouTube video with yt-dlp, extracts audio "
            "with FFmpeg, and produces a Whisper transcript saved as JSON with "
            "timestamps."
        ),
        version="0.1.0",
        lifespan=_lifespan,
    )

    # CORS: let the Next.js dev server (and any user-specified origin) talk
    # to the API in dev. Tightened by setting CORS_ALLOW_ORIGINS in prod.
    allow_origins = os.getenv(
        "CORS_ALLOW_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[o.strip() for o in allow_origins.split(",") if o.strip()],
        allow_methods=["*"],
        allow_headers=["*"],
        allow_credentials=False,
    )

    app.include_router(health_router)
    app.include_router(jobs_router)
    app.include_router(clipper_router)
    app.include_router(analyzer_router)
    app.include_router(render_router)

    # Serve rendered clips so the frontend's <a download href={...}> works.
    # The worker stores files under settings.clips_dir/<job_id>/<file>.mp4
    # and writes URLs of the form /files/<job_id>/<file>.mp4.
    app.mount(
        "/files",
        StaticFiles(directory=str(settings.clips_dir)),
        name="files",
    )

    @app.exception_handler(ClipperError)
    async def _handle_clipper_error(_: Request, exc: ClipperError) -> JSONResponse:
        # Safety net for any ClipperError that escapes the route-level mapping.
        logger.error("Unhandled ClipperError: %s", exc)
        return JSONResponse(
            status_code=500,
            content={"error": exc.__class__.__name__, "detail": str(exc)},
        )

    return app


app = create_app()
