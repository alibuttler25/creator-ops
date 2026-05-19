"""FFmpeg clip generation service.

Cuts time-ranged clips out of a source video while preserving HD quality.
Rendering is **strictly sequential** — a module-level lock serializes ffmpeg
invocations so two requests on the server never compete for CPU/disk.

Default encoder settings (configurable via env / Settings):

- ``libx264`` at ``crf=18`` ("visually transparent") with ``preset=medium``
- ``aac`` audio at ``192k``
- ``+faststart`` for web-friendly MP4s
- Output-side ``-to`` is converted to a duration via ``-t`` so the cut is
  frame-accurate even when ``-ss`` is placed before ``-i`` (which is much
  faster on long videos).
"""

from __future__ import annotations

import shutil
import subprocess
import time
from collections.abc import Iterable
from dataclasses import asdict, dataclass, field
from pathlib import Path
from threading import Lock
from typing import Any

from core.config import settings
from core.logging_config import get_logger
from services.vertical import vertical_filter_chain
from utils.errors import ClipRenderError, DependencyMissingError
from utils.paths import slugify

logger = get_logger(__name__)


# Module-level lock — every call to :func:`render_clips` waits on this so
# ffmpeg invocations are serialized across threads/requests.
_RENDER_LOCK = Lock()

# Float tolerance (seconds) for comparing clip ends against source duration.
_DURATION_TOLERANCE = 0.1


@dataclass(frozen=True)
class ClipSpec:
    """A single clip to render."""

    start: float
    end: float
    title: str | None = None

    def __post_init__(self) -> None:
        if self.start < 0:
            raise ClipRenderError(f"Clip start must be >= 0 (got {self.start})")
        if self.end <= self.start:
            raise ClipRenderError(
                f"Clip end must be > start (got start={self.start}, end={self.end})"
            )


@dataclass(frozen=True)
class RenderedClip:
    """The outcome of a single successful clip render."""

    title: str
    start: float
    end: float
    duration: float
    path: Path
    rendered_in_seconds: float

    def to_dict(self) -> dict[str, Any]:
        d = asdict(self)
        d["path"] = str(self.path)
        return d


@dataclass(frozen=True)
class FailedClip:
    """Captured failure for a single clip when continue_on_error is set."""

    title: str | None
    start: float
    end: float
    error: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True)
class RenderResult:
    """Aggregated outcome from rendering one or more clips."""

    source: Path
    rendered: list[RenderedClip] = field(default_factory=list)
    failed: list[FailedClip] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "source": str(self.source),
            "rendered": [c.to_dict() for c in self.rendered],
            "failed": [c.to_dict() for c in self.failed],
            "rendered_count": len(self.rendered),
            "failed_count": len(self.failed),
        }


# --- Public API --------------------------------------------------------------


def render_clips(
    video_path: Path | str,
    clips: Iterable[ClipSpec | dict[str, Any]],
    *,
    output_dir: Path | None = None,
    video_codec: str | None = None,
    audio_codec: str | None = None,
    crf: int | None = None,
    preset: str | None = None,
    audio_bitrate: str | None = None,
    overwrite: bool = True,
    continue_on_error: bool = False,
    vertical: bool = False,
    subtitles_paths: list[Path | None] | None = None,
) -> RenderResult:
    """Render each clip in ``clips`` sequentially from ``video_path``.

    Args:
        video_path: Path to the source video (MP4 or anything ffmpeg accepts).
        clips: An iterable of :class:`ClipSpec` or plain dicts with keys
            ``start``, ``end``, and optional ``title``.
        output_dir: Directory to save rendered MP4s. Defaults to
            ``settings.clips_dir``.
        video_codec / audio_codec / crf / preset / audio_bitrate: Override
            the encoder settings (defaults come from :mod:`core.config`).
        overwrite: If False, raise when a target file already exists.
        continue_on_error: If True, capture failed clips and keep going.
            If False, the first failure is re-raised as :class:`ClipRenderError`.
        vertical: When True, center-crop + scale each clip to a 9:16 1080x1920
            output. Uses :func:`services.vertical.vertical_filter_chain`.
        subtitles_paths: Optional list of ``.srt`` paths (one per clip, in
            order). Each non-None entry is burned into the matching clip via
            ffmpeg's ``subtitles`` filter. Pass ``None`` for clips that should
            stay without captions.

    Returns:
        A :class:`RenderResult` listing rendered clips (and failures if any).
    """
    source = Path(video_path)
    if not source.exists():
        raise ClipRenderError(f"Source video does not exist: {source}")

    ffmpeg = _ensure_ffmpeg()
    target_dir = (output_dir or settings.clips_dir)
    target_dir.mkdir(parents=True, exist_ok=True)

    normalized = _normalize_clip_specs(clips)
    if not normalized:
        raise ClipRenderError("No clips provided to render")

    if subtitles_paths is not None and len(subtitles_paths) != len(normalized):
        raise ClipRenderError(
            "subtitles_paths length must match clips length ("
            f"got {len(subtitles_paths)} vs {len(normalized)})"
        )

    # Probe the source duration once so we can reject clip ranges that fall
    # past the end of the video before invoking ffmpeg (which silently emits
    # 0-byte / truncated MP4s in that case).
    source_duration = _probe_source_duration(source)

    rendered: list[RenderedClip] = []
    failed: list[FailedClip] = []

    encoder = _EncoderConfig(
        video_codec=video_codec or settings.clip_video_codec,
        audio_codec=audio_codec or settings.clip_audio_codec,
        crf=crf if crf is not None else settings.clip_crf,
        preset=preset or settings.clip_preset,
        audio_bitrate=audio_bitrate or settings.clip_audio_bitrate,
    )

    # The lock guarantees only one ffmpeg invocation runs at a time even
    # across concurrent HTTP requests, satisfying the "sequential rendering
    # only" requirement.
    with _RENDER_LOCK:
        logger.info(
            "Rendering %d clip(s) from %s -> %s",
            len(normalized),
            source.name,
            target_dir,
        )
        for idx, spec in enumerate(normalized):
            try:
                _validate_spec_bounds(spec, source_duration)
                srt_path = (
                    subtitles_paths[idx] if subtitles_paths is not None else None
                )
                out = _render_single(
                    ffmpeg=ffmpeg,
                    source=source,
                    spec=spec,
                    index=idx,
                    target_dir=target_dir,
                    encoder=encoder,
                    overwrite=overwrite,
                    vertical=vertical,
                    subtitles_path=srt_path,
                )
                rendered.append(out)
            except ClipRenderError as exc:
                logger.error("Clip %d failed (%.2fs-%.2fs): %s", idx, spec.start, spec.end, exc)
                if not continue_on_error:
                    raise
                failed.append(
                    FailedClip(
                        title=spec.title,
                        start=spec.start,
                        end=spec.end,
                        error=str(exc),
                    )
                )

    logger.info(
        "Clip render complete: %d ok, %d failed",
        len(rendered),
        len(failed),
    )
    return RenderResult(source=source, rendered=rendered, failed=failed)


# --- Internals ---------------------------------------------------------------


@dataclass(frozen=True)
class _EncoderConfig:
    video_codec: str
    audio_codec: str
    crf: int
    preset: str
    audio_bitrate: str


def _ensure_ffmpeg() -> str:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise DependencyMissingError(
            "ffmpeg binary not found on PATH. Install ffmpeg before rendering clips."
        )
    return ffmpeg


def _probe_source_duration(source: Path) -> float | None:
    """Return the duration of ``source`` in seconds via ffprobe.

    Returns ``None`` if ffprobe is unavailable or the duration cannot be
    parsed — in that case bounds checking is skipped (best-effort).
    """
    ffprobe = shutil.which("ffprobe")
    if not ffprobe:
        logger.warning("ffprobe not on PATH; skipping clip range bounds check")
        return None
    cmd = [
        ffprobe,
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(source),
    ]
    try:
        completed = subprocess.run(  # noqa: S603 - controlled args
            cmd,
            check=False,
            capture_output=True,
            text=True,
        )
    except FileNotFoundError:  # pragma: no cover - shutil.which guards this
        return None
    if completed.returncode != 0:
        logger.warning(
            "ffprobe failed on %s (exit %d): %s",
            source.name,
            completed.returncode,
            (completed.stderr or "").strip(),
        )
        return None
    raw = (completed.stdout or "").strip()
    try:
        return float(raw)
    except ValueError:
        logger.warning("ffprobe returned non-numeric duration for %s: %r", source.name, raw)
        return None


def _validate_spec_bounds(spec: ClipSpec, source_duration: float | None) -> None:
    """Raise :class:`ClipRenderError` when ``spec`` falls outside the source."""
    if source_duration is None:
        return
    if spec.start >= source_duration:
        raise ClipRenderError(
            f"Clip start {spec.start:.2f}s is at or past source duration "
            f"({source_duration:.2f}s)"
        )
    if spec.end > source_duration + _DURATION_TOLERANCE:
        raise ClipRenderError(
            f"Clip end {spec.end:.2f}s exceeds source duration "
            f"({source_duration:.2f}s)"
        )


def _normalize_clip_specs(
    clips: Iterable[ClipSpec | dict[str, Any]],
) -> list[ClipSpec]:
    out: list[ClipSpec] = []
    for raw in clips:
        if isinstance(raw, ClipSpec):
            out.append(raw)
            continue
        if not isinstance(raw, dict):
            raise ClipRenderError(f"Unsupported clip entry: {raw!r}")
        try:
            start = float(raw["start"])
            end = float(raw["end"])
        except (KeyError, TypeError, ValueError) as exc:
            raise ClipRenderError(f"Clip entry missing start/end: {raw!r}") from exc
        title = raw.get("title")
        if title is not None and not isinstance(title, str):
            title = str(title)
        out.append(ClipSpec(start=start, end=end, title=title))
    return out


def _render_single(
    *,
    ffmpeg: str,
    source: Path,
    spec: ClipSpec,
    index: int,
    target_dir: Path,
    encoder: _EncoderConfig,
    overwrite: bool,
    vertical: bool = False,
    subtitles_path: Path | None = None,
) -> RenderedClip:
    title = spec.title or f"clip_{index + 1}"
    out_name = _clip_filename(source, spec, title, index)
    out_path = target_dir / out_name

    if out_path.exists() and not overwrite:
        raise ClipRenderError(f"Output already exists and overwrite=False: {out_path}")

    duration = spec.end - spec.start
    vf_chain = _build_vf_chain(vertical=vertical, subtitles_path=subtitles_path)
    cmd: list[str] = [
        ffmpeg,
        "-y" if overwrite else "-n",
        "-loglevel",
        "error",
        # Input-side seek (fast). For frame-accurate cuts at this position we
        # follow with `-t <duration>` instead of `-to` so the duration is
        # interpreted relative to the seek point.
        "-ss",
        f"{spec.start:.3f}",
        "-i",
        str(source),
        "-t",
        f"{duration:.3f}",
    ]
    if vf_chain:
        cmd.extend(["-vf", vf_chain])
    cmd.extend(
        [
            "-c:v",
            encoder.video_codec,
            "-crf",
            str(encoder.crf),
            "-preset",
            encoder.preset,
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            encoder.audio_codec,
            "-b:a",
            encoder.audio_bitrate,
            "-movflags",
            "+faststart",
            "-avoid_negative_ts",
            "make_zero",
            str(out_path),
        ]
    )

    logger.info(
        "[ffmpeg] clip %d/%s start=%.2fs end=%.2fs -> %s",
        index + 1,
        title,
        spec.start,
        spec.end,
        out_path.name,
    )
    started = time.monotonic()
    try:
        completed = subprocess.run(  # noqa: S603 - controlled args
            cmd,
            check=False,
            capture_output=True,
            text=True,
        )
    except FileNotFoundError as exc:  # pragma: no cover - shutil.which guards this
        raise DependencyMissingError("ffmpeg disappeared during invocation") from exc

    elapsed = time.monotonic() - started
    if completed.returncode != 0 or not out_path.exists():
        stderr = (completed.stderr or "").strip()
        raise ClipRenderError(
            f"ffmpeg failed (exit {completed.returncode}) for clip "
            f"{spec.start:.2f}-{spec.end:.2f}: {stderr or 'no output'}"
        )

    return RenderedClip(
        title=title,
        start=spec.start,
        end=spec.end,
        duration=duration,
        path=out_path,
        rendered_in_seconds=round(elapsed, 3),
    )


def _build_vf_chain(
    *, vertical: bool, subtitles_path: Path | None
) -> str | None:
    """Compose the ``-vf`` filter chain.

    Order matters: crop/scale first (so subtitles are sized for the final
    frame), then burn subtitles last. Returns ``None`` when no filter is
    needed (preserves the existing stream-copy-friendly behaviour).
    """
    parts: list[str] = []
    if vertical:
        parts.append(vertical_filter_chain())
    if subtitles_path is not None:
        # Lazy import to avoid a cycle (captions imports nothing from clipper).
        from services.captions import srt_to_ffmpeg_path

        parts.append(f"subtitles='{srt_to_ffmpeg_path(subtitles_path)}'")
    return ",".join(parts) if parts else None


def _clip_filename(
    source: Path,
    spec: ClipSpec,
    title: str,
    index: int,
) -> str:
    """Build a deterministic, filesystem-safe filename for a clip."""
    title_slug = slugify(title, max_length=50) or f"clip_{index + 1}"
    # Pad index so directory listings sort naturally.
    start_int = int(round(spec.start))
    end_int = int(round(spec.end))
    return f"{source.stem}__{index + 1:02d}__{start_int:06d}-{end_int:06d}__{title_slug}.mp4"
