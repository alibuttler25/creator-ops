"""Tests for the 9:16 conversion helper."""

from __future__ import annotations

from services.vertical import (
    VERTICAL_HEIGHT,
    VERTICAL_WIDTH,
    vertical_filter_chain,
)


def test_vertical_filter_chain_targets_1080_1920():
    chain = vertical_filter_chain()
    assert "1080" in chain
    assert "1920" in chain
    assert VERTICAL_WIDTH == 1080
    assert VERTICAL_HEIGHT == 1920


def test_vertical_filter_chain_is_a_single_string():
    chain = vertical_filter_chain()
    # Comma-separated filter graph -- crop, scale, pad, setsar in that order.
    parts = chain.split(",")
    assert any(p.startswith("crop=") for p in parts)
    assert any(p.startswith("scale=") for p in parts)
    assert any(p.startswith("pad=") for p in parts)
    assert any(p.startswith("setsar=") for p in parts)


def test_vertical_filter_chain_uses_min_to_guard_narrow_sources():
    chain = vertical_filter_chain()
    # Critical: crop expression must be guarded so it doesn't ask for more
    # width than the source has (e.g. phone footage that's already vertical).
    assert "min(ih*9/16,iw)" in chain
