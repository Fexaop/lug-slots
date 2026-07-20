# LUG Interview Admin

Panelist interview board for slot-based sessions. Static Next.js export + Supabase Auth (Google) + RLS. Hosted at **https://booking.lugvitc.tech**.

## Features

- **Google** sign-in only (panelist role required)
- Pure black UI with grid background
- Filter by department: **tech**, **management**, **media**
- Stat views: slots, booked, selected, no-slot
- Mark applicants selected

## Config

Public constants are hardcoded in **`lib/config.ts`** (anon key is public; protect data with RLS):

- Supabase URL + anon key
- `SITE_URL` = `https://booking.lugvitc.tech`

## Local setup

```bash
pnpm install
pnpm dev
```

RLS: run `supabase/fix_users_rls.sql` if needed. Role: `public.users.role = 'panelist'`.

## Supabase Auth redirect URLs

- `https://booking.lugvitc.tech/**`
- `https://booking.lugvitc.tech/auth/callback/**`
- `http://localhost:3000/**` (local)

Shared project **Site URL** can stay `https://join.lugvitc.tech` if needed.

## Deploy (GitHub Pages)

1. Pages → Source: **GitHub Actions**
2. Point custom domain **booking.lugvitc.tech** at the site
3. Push to `main` / `master`

```bash
pnpm build   # writes ./out
```

## Slot timing format

```
21 Jul 2026, 10:00-10:15 PM
```
