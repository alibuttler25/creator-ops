# CreatorOps

Workflow coordination and operations management platform for creator teams and content agencies.

## Tech Stack

- **Frontend:** Next.js 14 (App Router) + TypeScript
- **Styling:** Tailwind CSS + shadcn/ui
- **State:** Zustand + TanStack Query
- **Forms:** React Hook Form + Zod
- **Drag & Drop:** dnd-kit
- **Backend:** Supabase (auth, Postgres, realtime, edge functions)
- **Storage:** Cloudflare R2 (temporary uploads only — persisted media lives in Supabase Storage)
- **Email:** Resend
- **Deployment:** Vercel

## Getting Started

```bash
npm install
cp .env.example .env.local
# fill in env values
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

- `npm run dev` — start the Next.js dev server
- `npm run build` — production build
- `npm run start` — run the production build
- `npm run lint` — ESLint
- `npm run typecheck` — TypeScript without emit
- `npm run format` / `npm run format:check` — Prettier

## Environment Variables

See [`.env.example`](./.env.example) for the full list. All variables are validated at startup
via [`src/lib/env.ts`](./src/lib/env.ts).

## Database

Schema lives in [`supabase/migrations/`](./supabase/migrations). Apply with the
[Supabase CLI](https://supabase.com/docs/guides/cli):

```bash
supabase db push
```

The matching TypeScript types live in [`src/types/database.ts`](./src/types/database.ts).
Regenerate after changing the schema:

```bash
supabase gen types typescript --project-id <id> --schema public > src/types/database.ts
```

## Folder Structure

```
src/
├── app/                  # Next.js App Router (auth + dashboard route groups)
├── components/
│   ├── ui/               # shadcn/ui primitives
│   ├── layout/           # Sidebar, Header, MobileNav
│   └── shared/           # Reusable cross-feature components
├── features/             # Feature slices (auth, tasks, workflows, …)
├── hooks/                # Cross-feature React hooks
├── lib/
│   ├── supabase/         # Browser / server / admin / middleware clients
│   ├── r2/               # Cloudflare R2 (S3-compatible) client + presigning
│   ├── env.ts            # Zod-validated environment variables
│   └── utils.ts          # `cn` + small helpers
├── services/             # API-facing service modules
├── store/                # Zustand stores
├── types/                # Shared TypeScript types
└── utils/                # Pure utility functions
```
