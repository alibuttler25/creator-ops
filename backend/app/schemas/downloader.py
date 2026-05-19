"""Schemas for the downloader endpoint."""
from __future__ import annotations

from pydantic import BaseModel, Field


class DownloadRequest(BaseModel):
    url: str = Field(..., description="YouTube URL to download.", min_length=1)


class DownloadResponse(BaseModel):
    url: str
    video_id: str
    title: str
    duration_seconds: float
    file_path: str
