# Creator Ops — Frontend

Lightweight Next.js 15 frontend MVP for the AI Auto Clipper. Paste a
YouTube URL, watch a progress bar, pick the AI-detected clips you want,
and download the rendered MP4s.

## Stack

- Next.js 15 (App Router) + React 19
- TypeScript
- Tailwind CSS 3
- Axios

No auth, payments, analytics, or backend code lives here.

## Structure

```
frontend/
├── app/
│   ├── layout.tsx
│   ├── page.tsx                 # Home
│   ├── process/[job_id]/page.tsx
│   └── clips/[job_id]/page.tsx
├── components/
│   ├── URLInput.tsx
│   ├── ProgressStatus.tsx
│   ├── ClipCard.tsx
│   ├── ClipList.tsx
│   ├── RenderButton.tsx
│   └── DownloadList.tsx
├── services/
│   └── api.ts
└── types/
    └── index.ts
```

## Develop

```bash
cd frontend
npm install
npm run dev
```

App boots on http://localhost:3000 and calls the backend at
`NEXT_PUBLIC_API_BASE_URL` (defaults to `http://localhost:8000`).

Expected backend contract:

| Method | Path                 | Purpose                                 |
| ------ | -------------------- | --------------------------------------- |
| POST   | `/process`           | `{ url }` → `{ job_id }`                |
| GET    | `/status/{job_id}`   | Job state + stage + optional downloads  |
| GET    | `/clips/{job_id}`    | Detected clip list                      |
| POST   | `/render`            | `{ job_id, clip_ids }` → job state      |

## Build

```bash
npm run lint
npm run build
```
