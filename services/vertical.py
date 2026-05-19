"""9:16 vertical conversion helper.

Center-crop only — no AI face tracking, no advanced reframing, per spec.

We produce a 1080x1920 (FHD vertical) output by:

1. Cropping ``ih*9/16`` wide x ``ih`` tall from the source, centered. This
   takes a 9:16 slice from the middle of the frame regardless of source
   aspect (works for 16:9 landscape, 4:3, 1:1, even taller-than-9:16 sources
   where the crop becomes a no-op or padding case).
2. Scaling that slice to 1080x1920.

The single ffmpeg ``-vf`` filter that does both is:

    crop=ih*9/16:ih,scale=1080:1920,setsar=1

We also chain ``setsar=1`` so the output PAR is square (some players
otherwise show stretched pixels).

If the source is already narrower than 9:16 (vertical phone footage), the
``crop`` filter would crash because the requested width exceeds the frame.
We guard that case by clamping with ``min`` semantics — concretely we use a
``crop=`` expression that picks whichever is smaller (the 9:16 slice or the
original width), then ``pad`` to bring the frame back to 9:16 if it's now
shorter. For the MVP (which targets typical 16:9 YouTube content), the
simple ``ih*9/16:ih`` formula is the primary path.
"""

from __future__ import annotations

# Standard "vertical Reels/Shorts" output resolution.
VERTICAL_WIDTH = 1080
VERTICAL_HEIGHT = 1920


def vertical_filter_chain() -> str:
    """Return the ``-vf`` filter chain string that crops + scales to 9:16.

    The chain is robust against tall sources by using ``min(ih*9/16, iw)``
    as the crop width. ``scale`` and ``setsar`` finalize the output.
    """
    # min(ih*9/16, iw) avoids the "crop region exceeds source" error when
    # the source is already narrower than 9:16 (e.g. phone footage).
    return (
        "crop='min(ih*9/16,iw)':ih,"
        f"scale={VERTICAL_WIDTH}:{VERTICAL_HEIGHT}:force_original_aspect_ratio=decrease,"
        f"pad={VERTICAL_WIDTH}:{VERTICAL_HEIGHT}:(ow-iw)/2:(oh-ih)/2:black,"
        "setsar=1"
    )
