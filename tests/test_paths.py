"""Tests for path/slug helpers."""

from __future__ import annotations

from pathlib import Path

from utils.paths import artifact_basename, slugify, with_extension


def test_slugify_replaces_spaces_and_specials() -> None:
    assert slugify("Hello, World!") == "Hello_World"


def test_slugify_handles_empty_and_whitespace() -> None:
    assert slugify("") == "untitled"
    assert slugify("   ") == "untitled"


def test_slugify_respects_max_length() -> None:
    assert slugify("a" * 200, max_length=10) == "a" * 10


def test_artifact_basename_includes_video_id_and_title() -> None:
    assert artifact_basename("abc12345678", "Hello World") == "abc12345678_Hello_World"


def test_artifact_basename_falls_back_to_video_id() -> None:
    assert artifact_basename("abc12345678", None) == "abc12345678"
    assert artifact_basename("abc12345678", "") == "abc12345678"


def test_with_extension_normalises_dot() -> None:
    p = with_extension(Path("/tmp"), "video", ".mp4")
    assert p == Path("/tmp/video.mp4")
    p2 = with_extension(Path("/tmp"), "video", "mp4")
    assert p2 == Path("/tmp/video.mp4")
