# Noteworthy

A SaaS notes dashboard where users register, log in, and manage personal notes. Includes an admin panel for managing all users and platform stats.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/notes-app run dev` — run the frontend (port 25135)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, TailwindCSS, shadcn/ui, wouter, TanStack Query
- API: Express 5
- Auth & Storage: Supabase (auth + database)
- Validation: Zod (`zod/v4`)
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — single source of truth for all API contracts
- `lib/api-client-react/src/generated/` — generated React Query hooks (do not edit)
- `lib/api-zod/src/generated/` — generated Zod schemas (do not edit)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/api-server/src/middlewares/auth.ts` — Supabase JWT auth middleware
- `artifacts/api-server/src/lib/supabase.ts` — Supabase admin client
- `artifacts/notes-app/src/` — React frontend
- `artifacts/notes-app/src/lib/AuthContext.tsx` — Supabase auth context + useAuth hook
- `artifacts/notes-app/src/pages/` — App pages (login, register, notes, note-detail, admin)

## Architecture decisions

- Supabase auth is handled on the **frontend** via the Supabase JS client; the backend validates JWTs using the Supabase admin SDK (`getUser(token)`)
- The backend uses `supabaseAdmin` (service role key) to bypass RLS for all DB queries; security is enforced at the API layer by verifying the JWT and filtering by `user_id`
- Admin detection: `app_metadata.role === 'admin'` on the Supabase user object; set this via the Supabase dashboard or admin API
- API auth tokens flow via `setAuthTokenGetter` in `lib/api-client-react/src/custom-fetch.ts` — configured in `artifacts/notes-app/src/lib/api-fetch.ts`
- The `notes` table must be created in Supabase manually (see Gotchas)

## Product

- Users can register and log in with email/password
- Each user sees only their own notes (create, edit, delete, pin)
- Note detail page with auto-save (1s debounce)
- Dashboard stats: total notes, pinned, created this week
- Admin panel: view all users, note counts, last sign-in, delete accounts

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- **Supabase `notes` table must be created manually.** Run this SQL in the Supabase SQL editor:

```sql
CREATE TABLE notes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  pinned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX notes_user_id_idx ON notes(user_id);
```

- **To make a user an admin**, run this in the Supabase SQL editor:
```sql
UPDATE auth.users
SET raw_app_meta_data = raw_app_meta_data || '{"role": "admin"}'
WHERE email = 'your-admin@example.com';
```

- **Required secrets**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- After any OpenAPI spec change, always run codegen before touching backend or frontend code

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
