"""FastAPI application factory.

Keep this file thin: only wiring, no business logic.
"""
from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config.paths import ensure_storage_dirs
from app.config.settings import get_settings
from app.routes import register_routes
from app.utils.logger import configure_logging, get_logger

# Local Next.js dev server origins. Production deploys should override
# via env if running the frontend on a different host.
_DEFAULT_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]


def create_app() -> FastAPI:
    """Build and return the FastAPI application instance."""
    settings = get_settings()

    # Side effects on startup: logging + storage layout.
    configure_logging(settings.log_level)
    ensure_storage_dirs()

    logger = get_logger(__name__)
    logger.info(
        "Starting %s v%s (env=%s)",
        settings.app_name, settings.version, settings.environment,
    )

    app = FastAPI(
        title=settings.app_name,
        version=settings.version,
        description="AI Auto Clipper — backend API",
        docs_url="/docs",
        redoc_url="/redoc",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=_DEFAULT_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_routes(app)
    return app
