# AI Auto Clipper MVP

## Goal

Build a lightweight AI auto clipper SaaS MVP.

Main workflow:

```
Paste YouTube URL
        ↓
Download video
        ↓
Generate transcript
        ↓
Analyze transcript
        ↓
Detect best clip candidates
        ↓
User selects clips
        ↓
Render selected clips only
        ↓
Generate captions
        ↓
Convert to 9:16
        ↓
Export MP4 clips
```

---

## Architecture Rules

- Analysis and rendering are separate
- Analyze once only
- Render only selected clips
- Sequential rendering only
- No parallel rendering
- Optimize for low-spec systems
- CPU-only compatible
- No GPU dependency

---

## Tech Stack

**Frontend**
- Next.js
- Tailwind
- Axios

**Backend**
- FastAPI
- yt-dlp
- FFmpeg
- Whisper
- SQLite

---

## Important Constraints

- 8GB RAM target
- No dedicated GPU
- Lightweight architecture
- Avoid overengineering
- Avoid giant files
- Components under 150 lines
- Modular architecture only

---

## Rendering Rules

- Sequential batch rendering only
- No multiprocessing
- No GPU rendering

---

## Caption Rules

- Lightweight subtitles only
- No animated captions
- No heavy effects

---

## 9:16 Rules

- Center crop only
- No face tracking
- No advanced reframing

---

## AI Analysis Rules

Detect:
- hooks
- storytelling
- emotional moments
- controversy
- curiosity

Clip length: **60–80 seconds**

Avoid:
- overlapping clips
- incomplete sentences
- silence gaps

---

## Current Project Status

**Completed**
- Backend foundation (FastAPI app, config, logging, storage layout)

**In Progress**
- _none_

**Pending**
- youtube_downloader.py (yt-dlp)
- transcript service (Whisper)
- analysis service
- rendering pipeline (FFmpeg)
- caption + 9:16 conversion
- frontend (Next.js)
