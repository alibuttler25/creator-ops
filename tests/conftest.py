"""Shared pytest fixtures."""

from __future__ import annotations

from typing import Any

import pytest


def _seg(seg_id: int, start: float, end: float, text: str) -> dict[str, Any]:
    return {"id": seg_id, "start": start, "end": end, "text": text}


@pytest.fixture()
def sample_transcript() -> dict[str, Any]:
    """A ~3 minute transcript with two clearly viral regions and a quiet middle."""
    segments = [
        # Strong viral hook block around t=0..70 (first window candidate).
        _seg(0, 0.0, 6.5, "Let me tell you the biggest mistake every creator makes."),
        _seg(1, 6.5, 12.0, "Nobody talks about this, but it changes everything."),
        _seg(2, 12.0, 18.0, "The truth is, you're posting way too often."),
        _seg(3, 18.0, 24.0, "Here's why frequency hurts your reach in 2024."),
        _seg(4, 24.0, 31.0, "I'll show you exactly how I cut my schedule in half."),
        _seg(5, 31.0, 38.0, "First, audit the last thirty days of your posts."),
        _seg(6, 38.0, 45.0, "Second, identify which formats actually drove watch time."),
        _seg(7, 45.0, 52.0, "Third, kill everything else without hesitation."),
        _seg(8, 52.0, 60.0, "Watch this — my retention literally doubled."),
        _seg(9, 60.0, 68.0, "And the worst part? My old strategy was killing me."),
        # Quiet middle block (no hooks, low keyword density).
        _seg(10, 68.0, 76.0, "Anyway, that's the intro. Let's keep going."),
        _seg(11, 76.0, 84.0, "We have a lot of ground to cover today, okay."),
        _seg(12, 84.0, 92.0, "I want to walk through some basic ideas first."),
        _seg(13, 92.0, 100.0, "It's mostly setup, nothing crazy in this part."),
        _seg(14, 100.0, 108.0, "We'll get back to the spicy stuff in a minute."),
        _seg(15, 108.0, 116.0, "Just bear with me while I lay out the background."),
        _seg(16, 116.0, 124.0, "This part is honestly a bit boring."),
        _seg(17, 124.0, 132.0, "It's just context — feel free to skim."),
        _seg(18, 132.0, 140.0, "Okay, now let's keep moving forward."),
        # Second viral block (t=140..210).
        _seg(19, 140.0, 147.0, "Here's the secret nobody will tell you about thumbnails."),
        _seg(20, 147.0, 154.0, "Did you know nine out of ten viewers decide in two seconds?"),
        _seg(21, 154.0, 161.0, "The number one mistake is using your face every time."),
        _seg(22, 161.0, 168.0, "Imagine if your thumbnail told a story instead."),
        _seg(23, 168.0, 175.0, "I'll show you three ways to fix this today."),
        _seg(24, 175.0, 182.0, "First, lead with a clear emotion, not a logo."),
        _seg(25, 182.0, 189.0, "Second, never use more than five words of text."),
        _seg(26, 189.0, 196.0, "Third, always test two versions before you publish."),
        _seg(27, 196.0, 203.0, "Watch this — my click-through rate jumped 40%."),
        _seg(28, 203.0, 210.0, "The biggest reason creators fail is skipping these tests."),
    ]
    return {
        "audio_file": "demo.wav",
        "model": "base",
        "language": "en",
        "duration_seconds": 210.0,
        "text": " ".join(s["text"] for s in segments),
        "segments": segments,
        "generated_at": "2024-01-01T00:00:00+00:00",
    }


@pytest.fixture()
def short_transcript() -> dict[str, Any]:
    """A transcript shorter than the 60s minimum clip length."""
    segments = [
        _seg(0, 0.0, 10.0, "Quick intro."),
        _seg(1, 10.0, 30.0, "This is a very short transcript."),
    ]
    return {
        "audio_file": "tiny.wav",
        "segments": segments,
    }
