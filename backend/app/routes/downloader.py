"""YouTube download endpoint.

Workflow:
    POST /process  ->  download MP4 and return its on-disk path.
"""
from __future__ import annotations

from fastapi import APIRouter, HTTPException, status

from app.schemas.downloader import DownloadRequest, DownloadResponse
from app.services import youtube_downloader as ytd
from app.utils.logger import get_logger

logger = get_logger(__name__)

router = APIRouter(tags=["downloader"])


@router.post(
    "/process",
    response_model=DownloadResponse,
    summary="Download a YouTube video as MP4 (max 1080p)",
)
def process(payload: DownloadRequest) -> DownloadResponse:
    url = payload.url.strip()
    logger.info("Process request for %s", url)

    try:
        result = ytd.download(url)
    except ytd.InvalidYouTubeURL as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    except ytd.NoInternetConnection as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)) from exc
    except ytd.DownloadFailed as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(exc)) from exc

    return DownloadResponse(
        url=result.url,
        video_id=result.video_id,
        title=result.title,
        duration_seconds=result.duration_seconds,
        file_path=str(result.file_path),
    )
