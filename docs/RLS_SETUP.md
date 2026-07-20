# Proper RLS setup (recruitment + interview admin)

## Problem you hit

| Approach | Result |
| --- | --- |
| RLS on `applicants` with no panelist policies | Shortlist UI empty / updates fail |
| RLS off on `applicants` / `users` | Works, but anyone with the anon key can read/write everything |
| App checks `public.users` but RLS blocks reading `users` | Middleware thinks nobody is a panelist |
| RLS **on** `users` → login fails; RLS **off** → works | Missing SELECT policy/grants, or app SELECTs `users` under RLS |

### Fix when RLS on `users` breaks login

1. Run [`../supabase/fix_users_rls.sql`](../supabase/fix_users_rls.sql) in the SQL Editor (with RLS **left ON**).
2. This app gates access with **`is_panelist()` only** (SECURITY DEFINER — does not need a client SELECT on `users`).
3. Keep RLS on. Do not leave `users` open in production.

## Correct model

```
auth.users  (Supabase Auth)
     │
     ▼ id
public.users  (role: 'user' | 'panelist')  ← source of truth for staff
     │
     │  is_panelist() SECURITY DEFINER
     ▼
RLS on applicants / slots  → only panelists SELECT/UPDATE
```

**Do not** leave `applicants` or `users` with RLS disabled in production.

## One-time SQL

Prefer the focused fix (login + panelist + grants):

[`../supabase/fix_users_rls.sql`](../supabase/fix_users_rls.sql)

Full install (optional / older):

[`../supabase/rls_panelist_setup.sql`](../supabase/rls_panelist_setup.sql)

That script:

1. Creates `public.is_panelist()` (reads `users` **bypassing** RLS — no recursion)
2. Enables RLS on `users`, `applicants`, `slots`
3. Lets every signed-in user **read/insert only their own** `users` row as `role = 'user'`
4. Lets **panelists** SELECT/UPDATE `applicants` and SELECT `slots`
5. Optionally allows **anon INSERT** on `applicants` for a public apply form

## Promote a panelist (SQL only)

After they have signed in once (so a `users` row may exist):

```sql
-- By auth user id
UPDATE public.users
SET role = 'panelist'
WHERE id = '<uuid-from-auth-users>';

-- Or by email
UPDATE public.users
SET role = 'panelist'
WHERE email = 'panelist@example.com';

-- First-time insert if row missing
INSERT INTO public.users (id, email, role)
VALUES ('<uuid>', 'panelist@example.com', 'panelist')
ON CONFLICT (id) DO UPDATE SET role = 'panelist';
```

Clients **cannot** set `role = 'panelist'` (INSERT policy forces `'user'`; no UPDATE policy).

## What each app needs

### lug-recruitment

| Action | Table | Policy |
| --- | --- | --- |
| Middleware / auth: load role | `users` SELECT own | `users_select_own` |
| Create row on first login | `users` INSERT own as `user` | `users_insert_own_as_user` |
| List / open applicants | `applicants` SELECT | `applicants_panelist_select` |
| Shortlist / reject | `applicants` UPDATE | `applicants_panelist_update` |

No code change required if it already queries `users.role === 'panelist'`.

### lug-admin-slots

| Action | Table | Policy |
| --- | --- | --- |
| Login gate | `users` SELECT own | same |
| List slots | `slots` SELECT | `slots_panelist_select` |
| List applicants | `applicants` SELECT | same |
| Mark selected | `applicants` UPDATE | same |

App role check uses **`public.users`**, not JWT app_metadata.

### Public apply form (if any)

- Uses **anon** key + `applicants_anon_insert`, **or**
- Edge Function / server with **service role** (never expose service role to the browser)

If the form only needs INSERT, do **not** give anon SELECT on applicants.

## Verify

As a panelist (SQL Editor → role “authenticated” is harder; use the apps or):

```sql
SELECT public.is_panelist();
SELECT count(*) FROM public.applicants;
```

As a normal user: those should fail / return empty under RLS when using the anon key + their JWT.

## What not to do

- ❌ Disable RLS on `applicants` to “make shortlist work”
- ❌ Put service role key in `NEXT_PUBLIC_*`
- ❌ Allow `UPDATE public.users` from the client
- ❌ Policy `USING (true)` on SELECT applicants for `anon`
