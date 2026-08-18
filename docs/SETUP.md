# Supabase setup guide

This interview board uses the **same Supabase project** as
[lugvitc/recruitments](https://github.com/lugvitc/recruitments)
(apply form, slot booking, results).

Do not drop existing tables. `pnpm db:setup` only adds missing columns,
the notes table, role helpers, and RLS.

## 1. Run the app

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

Public URL + anon key live in `lib/config.ts` (already pointed at the
shared LUG project). After changing those for a **new** Supabase project,
run setup again (step 2).

## 2. Apply schema + RLS

You only need this once per Supabase project (and again when the SQL
changes). Never edit policies by hand in the dashboard.

### Option A — Prisma (recommended)

1. In Supabase: **Project Settings → Database → Database password**.
2. Create `.env` (see `.env.example`):

```bash
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.PROJECT_REF.supabase.co:5432/postgres
```

`PROJECT_REF` is the subdomain of the Supabase URL
(`thvwhbunursjkjbmzvsj` for the current project).

Or only set the password; the script builds the URL from `lib/config.ts`:

```bash
SUPABASE_DB_PASSWORD=YOUR_PASSWORD
```

3. Apply:

```bash
pnpm db:setup --admin you@example.com
```

That runs `supabase/schema.sql` (additive) and pre-assigns that email as
`admin` (they do not need to have signed in yet).

### Option B — SQL editor

Paste `supabase/schema.sql` into the Supabase SQL Editor and run it.
Then promote yourself:

```sql
UPDATE public.users
SET role = 'admin'
WHERE lower(email) = lower('you@example.com');
```

If no row exists yet, sign in once, then run the `UPDATE` again.

## 3. Auth redirect URLs

In Supabase **Authentication → URL configuration**, allow:

- `https://booking.lugvitc.tech/**`
- `https://booking.lugvitc.tech/auth/callback/**`
- `http://localhost:3000/**` (local)
- `http://localhost:3000/auth/callback/**` (local)

Shared **Site URL** can stay `https://join.lugvitc.tech` for recruitments.

## 4. Use the board

1. Sign in here with Google (same project as recruitments).
2. Open **Users**. Add an email as `panelist` or `admin` even if they have
   never signed in. They get that role the first time they sign in with
   that Google account. You can also change roles for people who already
   signed in.
3. Both roles use the board, see selected/shortlisted, and write notes.
   Only admins can shortlist or select.
4. Applicants keep using recruitments to apply and book slots (`bookslot`).

In-app copy of this: **How to use** at `/admin/setup/`.

## Roles

| Role | Board | Notes | See selected / shortlisted | Change selected / shortlisted | Change user roles |
| --- | --- | --- | --- | --- | --- |
| admin | yes | yes | yes | yes | yes |
| panelist | yes | yes | yes | no | no |
| user | no | no | no | no | no |

## What setup will not touch

Tables owned by [lugvitc/recruitments](https://github.com/lugvitc/recruitments):

- `applicants_archive`
- `bookedpvt`
- `levels`
- `stages`
- `tg`
- `penguin_contacts`
- `penguin_contacts_attempts`

Recruitments still works after setup:

- signed-in applicants can insert and read **their own** `applicants` rows
- signed-in users can list `slots`
- existing `bookslot` RPC is left in place (only created if missing)

## New Supabase project

1. Put URL + anon key in `lib/config.ts`.
2. Add redirect URLs (step 3).
3. Run `pnpm db:setup --admin you@example.com`.
4. Sign in once, re-run setup if you were not promoted yet.

Do not use `prisma db push` or `prisma migrate reset` on the live shared
database.
