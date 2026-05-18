# Creator Ops — AI Auto Clipper (MVP)

Local FastAPI backend that powers the auto clipper MVP. It accepts a
YouTube URL, downloads the video with [yt-dlp](https://github.com/yt-dlp/yt-dlp),
extracts audio with FFmpeg, transcribes the audio with the
[Whisper](https://github.com/openai/whisper) `base` model, and saves the
transcript as JSON with timestamps.

This is the **local pipeline only** — no frontend, no SaaS features.

## Project layout

```
.
├── main.py                # FastAPI app factory + entrypoint
├── core/
│   ├── config.py          # Settings + directory bootstrap
│   └── logging_config.py  # Centralized logging
├── routes/
│   ├── clipper.py         # POST /clips
│   ├── analyzer.py        # POST /clips/analyze
│   ├── render.py          # POST /clips/render
│   ├── health.py          # GET /health
│   └── schemas.py         # Pydantic request/response models
├── services/
│   ├── downloader.py      # yt-dlp wrapper
│   ├── audio.py           # FFmpeg audio-extraction wrapper
│   ├── transcriber.py     # Whisper wrapper
│   ├── analyzer.py        # Transcript -> ranked clip candidates
│   ├── clipper.py         # FFmpeg clip renderer (sequential, HD-preserving)
│   └── pipeline.py        # Orchestration: download -> audio -> transcript
├── utils/
│   ├── errors.py          # Exception hierarchy
│   ├── paths.py           # Filename slugging helpers
│   └── validators.py      # YouTube URL validation
├── downloads/             # Output: downloaded MP4s
├── audio/                 # Intermediate: extracted audio (wav by default)
├── transcripts/           # Output: Whisper transcript JSON + *.clips.json
├── clips/                 # Output: rendered clip MP4s
└── tests/                 # Unit tests
```

## Requirements

- Python 3.10+
- [FFmpeg](https://ffmpeg.org/download.html) on `PATH`
- Disk space for downloaded videos and Whisper model weights (~140 MB for `base`)

## Install

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
# For development / tests:
pip install -r requirements-dev.txt
```

## Run

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Then:

- `GET http://localhost:8000/health` — service status
- `POST http://localhost:8000/clips` with `{"url": "https://www.youtube.com/watch?v=..."}` to run the full pipeline
- `POST http://localhost:8000/clips/analyze` with `{"transcript_path": "transcripts/foo.json"}` to score an existing transcript
- `POST http://localhost:8000/clips/render` to cut + export ranked clips as HD MP4s
- OpenAPI docs at `http://localhost:8000/docs`

### Example request

```bash
curl -X POST http://localhost:8000/clips \
  -H 'Content-Type: application/json' \
  -d '{"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"}'
```

Successful response:

```json
{
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "video_id": "dQw4w9WgXcQ",
  "title": "...",
  "video_path": "downloads/dQw4w9WgXcQ_....mp4",
  "audio_path": "audio/dQw4w9WgXcQ_....wav",
  "transcript_path": "transcripts/dQw4w9WgXcQ_....json",
  "language": "en",
  "duration_seconds": 213.0,
  "segment_count": 42,
  "whisper_model": "base"
}
```

The transcript JSON looks like:

```json
{
  "audio_file": "dQw4w9WgXcQ_....wav",
  "model": "base",
  "language": "en",
  "duration_seconds": 213.0,
  "text": "...",
  "segments": [
    {"id": 0, "start": 0.0, "end": 3.2, "text": "..."},
    {"id": 1, "start": 3.2, "end": 6.8, "text": "..."}
  ],
  "generated_at": "2024-01-01T00:00:00+00:00",
  "metadata": {
    "source_url": "...",
    "video_id": "...",
    "title": "...",
    "uploader": "...",
    "video_duration_seconds": 213.0
  }
}
```

### Analyze an existing transcript

Once a transcript JSON exists (either from the pipeline or supplied
externally), the analyzer scores it and returns ranked, non-overlapping
60–80 second clip candidates:

```bash
curl -X POST http://localhost:8000/clips/analyze \
  -H 'Content-Type: application/json' \
  -d '{"transcript_path": "transcripts/dQw4w9WgXcQ_....json"}'
```

The response (and the saved `<stem>.clips.json` file) follow this shape:

```json
[
  {"title": "Biggest creator mistake", "start": 120, "end": 190, "score": 92},
  {"title": "The secret to thumbnails", "start": 240, "end": 305, "score": 86}
]
```

Inline analysis (no file) is also supported by passing the transcript
body directly:

```bash
curl -X POST http://localhost:8000/clips/analyze \
  -H 'Content-Type: application/json' \
  -d '{"transcript": { ... whisper transcript ... }, "save": false}'
```

### Render clips to MP4

Once you have clip candidates (from the analyzer or by hand), the
renderer cuts them out of the source video with ffmpeg and writes
HD-preserving MP4s into `clips/`. **Rendering is strictly sequential** —
a module-level lock serializes ffmpeg invocations even across
concurrent requests.

```bash
curl -X POST http://localhost:8000/clips/render \
  -H 'Content-Type: application/json' \
  -d '{
    "video_path": "downloads/dQw4w9WgXcQ_....mp4",
    "clips_path": "transcripts/dQw4w9WgXcQ_....clips.json"
  }'
```

Or with inline clip specs:

```bash
curl -X POST http://localhost:8000/clips/render \
  -H 'Content-Type: application/json' \
  -d '{
    "video_path": "downloads/foo.mp4",
    "clips": [
      {"title": "Biggest creator mistake", "start": 120, "end": 190},
      {"title": "The secret to thumbnails", "start": 240, "end": 305}
    ]
  }'
```

Response:

```json
{
  "source": "downloads/foo.mp4",
  "rendered": [
    {
      "title": "Biggest creator mistake",
      "start": 120,
      "end": 190,
      "duration": 70.0,
      "path": "clips/foo__01__000120-000190__Biggest_creator_mistake.mp4",
      "rendered_in_seconds": 4.812
    }
  ],
  "failed": [],
  "rendered_count": 1,
  "failed_count": 0
}
```

The encoder defaults (`libx264`, `crf=18`, `preset=medium`, `aac@192k`)
preserve HD quality; tune via `CLIP_*` env vars or per-request fields.

## Configuration

All settings are read from environment variables with sensible defaults:

| Variable | Default | Purpose |
| --- | --- | --- |
| `DOWNLOADS_DIR` | `./downloads` | Where MP4s are saved |
| `AUDIO_DIR` | `./audio` | Where extracted audio is saved |
| `TRANSCRIPTS_DIR` | `./transcripts` | Where transcript JSON is saved |
| `WHISPER_MODEL` | `base` | Whisper model name |
| `WHISPER_DEVICE` | _unset_ | `cpu` or `cuda` (auto-detect when unset) |
| `WHISPER_LANGUAGE` | _unset_ | Force language code (auto-detect when unset) |
| `VIDEO_FORMAT` | `mp4` | Output container for yt-dlp |
| `AUDIO_FORMAT` | `wav` | Audio format for the intermediate file |
| `AUDIO_SAMPLE_RATE` | `16000` | Audio sample rate (Hz) |
| `AUDIO_CHANNELS` | `1` | Audio channels |
| `CLIPS_DIR` | `./clips` | Where rendered clip MP4s are saved |
| `CLIP_VIDEO_CODEC` | `libx264` | Encoder for clip renders |
| `CLIP_AUDIO_CODEC` | `aac` | Audio encoder for clip renders |
| `CLIP_CRF` | `18` | x264 CRF (lower = higher quality) |
| `CLIP_PRESET` | `medium` | x264 preset |
| `CLIP_AUDIO_BITRATE` | `192k` | Audio bitrate for clip renders |
| `LOG_LEVEL` | `INFO` | Logging level |

## Tests

```bash
pytest
```

The unit tests cover URL validation, path helpers, schemas, the FastAPI
error mapping, and the dependency-missing guards. Heavy integration paths
(yt-dlp + ffmpeg + Whisper) are intentionally not invoked in unit tests.
