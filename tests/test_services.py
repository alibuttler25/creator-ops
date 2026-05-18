"""Tests for service-layer error handling without invoking real binaries."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

from services import audio as audio_service
from services import downloader as downloader_service
from services import transcriber as transcriber_service
from utils.errors import (
    AudioExtractionError,
    DependencyMissingError,
    DownloadError,
    TranscriptionError,
)


def test_extract_audio_missing_video(tmp_path: Path) -> None:
    with pytest.raises(AudioExtractionError):
        audio_service.extract_audio(tmp_path / "missing.mp4")


def test_extract_audio_missing_ffmpeg(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    fake_video = tmp_path / "fake.mp4"
    fake_video.write_bytes(b"\x00")

    monkeypatch.setattr(audio_service.shutil, "which", lambda _bin: None)
    with pytest.raises(DependencyMissingError):
        audio_service.extract_audio(fake_video, output_dir=tmp_path)


def test_extract_audio_ffmpeg_failure(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    fake_video = tmp_path / "fake.mp4"
    fake_video.write_bytes(b"\x00")

    monkeypatch.setattr(audio_service.shutil, "which", lambda _bin: "/usr/bin/ffmpeg")

    class FakeCompleted:
        returncode = 1
        stderr = "boom"
        stdout = ""

    def fake_run(*_args, **_kwargs):
        return FakeCompleted()

    monkeypatch.setattr(audio_service.subprocess, "run", fake_run)
    with pytest.raises(AudioExtractionError):
        audio_service.extract_audio(fake_video, output_dir=tmp_path)


def test_download_video_propagates_yt_dlp_failures(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    class FakeYDL:
        def __init__(self, _opts):
            pass

        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, tb):
            return False

        def extract_info(self, *_a, **_kw):
            raise RuntimeError("yt-dlp went sideways")

        def prepare_filename(self, _info):  # pragma: no cover - never reached
            return ""

    fake_module = type(sys)("yt_dlp")
    fake_module.YoutubeDL = FakeYDL  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "yt_dlp", fake_module)

    with pytest.raises(DownloadError):
        downloader_service.download_video(
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            output_dir=tmp_path,
        )


def test_transcribe_audio_requires_existing_file(tmp_path: Path) -> None:
    with pytest.raises(TranscriptionError):
        transcriber_service.transcribe_audio(tmp_path / "missing.wav")
