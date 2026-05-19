"""Schemas for the orchestration endpoints."""
from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field


class ProcessRequest(BaseModel):
    url: str = Field(..., min_length=1)


class ProcessResponse(BaseModel):
    job_id: str


class RenderRequest(BaseModel):
    job_id: str
    clip_indices: list[int] = Field(..., min_length=1)


class RenderResponse(BaseModel):
    job_id: str
    status: str = "rendering"


class ClipCandidateOut(BaseModel):
    index: int
    title: str
    start: float
    end: float
    duration: float
    score: float


class ClipOutputOut(BaseModel):
    index: int
    title: str
    duration: float
    download_url: str


class ClipsResponse(BaseModel):
    job_id: str
    clips: list[ClipCandidateOut]


class JobStatusResponse(BaseModel):
    job_id: str
    stage: str
    progress: int
    message: Optional[str] = None
    error: Optional[str] = None
    candidates: Optional[list[ClipCandidateOut]] = None
    outputs: Optional[list[ClipOutputOut]] = None
