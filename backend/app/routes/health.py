"""Health and readiness endpoints."""
from __future__ import annotations

from fastapi import APIRouter

from app.config.settings import get_settings
from app.schemas.health import HealthResponse

router = APIRouter(tags=["health"])


def _build_response() -> HealthResponse:
    settings = get_settings()
    return HealthResponse(
        status="ok",
        app=settings.app_name,
        version=settings.version,
        environment=settings.environment,
    )


@router.get("/", response_model=HealthResponse, summary="Service root")
def root() -> HealthResponse:
    return _build_response()


@router.get("/health", response_model=HealthResponse, summary="Health probe")
def health() -> HealthResponse:
    return _build_response()
