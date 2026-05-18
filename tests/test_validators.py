"""Tests for YouTube URL validation."""

from __future__ import annotations

import pytest

from utils.errors import InvalidURLError
from utils.validators import validate_youtube_url


@pytest.mark.parametrize(
    "url",
    [
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        "http://youtube.com/watch?v=dQw4w9WgXcQ",
        "https://youtu.be/dQw4w9WgXcQ",
        "https://www.youtube.com/shorts/dQw4w9WgXcQ",
        "https://m.youtube.com/watch?v=dQw4w9WgXcQ",
    ],
)
def test_validate_youtube_url_accepts_valid_urls(url: str) -> None:
    assert validate_youtube_url(url) == url


@pytest.mark.parametrize(
    "url",
    [
        "",
        "   ",
        "ftp://youtube.com/watch?v=dQw4w9WgXcQ",
        "https://vimeo.com/12345",
        "not a url",
        "https://www.youtube.com/watch?v=tooshort",
    ],
)
def test_validate_youtube_url_rejects_invalid_urls(url: str) -> None:
    with pytest.raises(InvalidURLError):
        validate_youtube_url(url)


def test_validate_youtube_url_rejects_non_string() -> None:
    with pytest.raises(InvalidURLError):
        validate_youtube_url(None)  # type: ignore[arg-type]
