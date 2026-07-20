# LUG Interview Admin

Panelist interview board for slot-based sessions. Static Next.js export + Supabase Auth (Google) + RLS. Deploys to **GitHub Pages**.

## Features

- **Google** sign-in only (panelist role required)
- Pure black UI (shadcn-style) with grid background
- Filter slots / applicants by department: **tech**, **management**, **media**
- Search by name, reg number, email, or slot text
- Currently open slots from timing like `21 Jul 2026, 10:00-10:15 PM`
- Mark applicants selected

## Local setup

```bash
pnpm install
cp .env.example .env.local
# set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY
pnpm dev
```

RLS: run `supabase/fix_users_rls.sql` if needed. Role: `public.users.role = 'panelist'`.

## Supabase Auth (shared project with join.lugvitc.tech)

- **Site URL** can stay `https://join.lugvitc.tech`
- Under **Authentication → URL configuration → Redirect URLs**, add:
  - `http://localhost:3000/auth/callback?next=%2Fadmin`
  - `http://localhost:3000/**`
  - Your GitHub Pages origin, e.g. `https://<user>.github.io/<repo>/**` and the `/auth/callback` URL
  - Custom domain wildcards if you use one

## GitHub Pages

1. Repo **Settings → Pages → Source**: GitHub Actions
2. Add repository secrets:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Optional repository variables:
   - `NEXT_PUBLIC_BASE_PATH` — e.g. `/lug-admin-slots` for project pages (omit for custom domain at root)
   - `NEXT_PUBLIC_SITE_URL` — full site origin (used as fallback; browser origin is preferred)
4. Push to `main` / `master` (workflow: `.github/workflows/deploy-pages.yml`)

Build output is the `out/` directory (static).

```bash
pnpm build   # writes ./out
```

## Slot timing format

```
21 Jul 2026, 10:00-10:15 PM
```

## Layout

```
app/admin/              # Search + open slots + day board
app/admin/slots/        # Slot detail (?id=)
app/auth/callback/      # Google OAuth client callback
lib/slot-time.ts        # Parse timing
lib/departments.ts      # tech | management | media
lib/data/interview.ts   # Fetch applicants + slots
```
