-- =============================================================================
-- Proper RLS for LUG recruitment + interview admin
-- Source of truth for staff: public.users.role = 'panelist'
--
-- Why this works (and "disable RLS" is not needed):
--   1. is_panelist() is SECURITY DEFINER → reads public.users bypassing RLS
--      (no recursion, no open table).
--   2. users: each auth user can only SELECT/INSERT their own row; cannot
--      set role to panelist themselves.
--   3. applicants / slots: only panelists can read/update via the apps.
--
-- Run once in Supabase SQL Editor as project owner.
-- Promote panelists only via SQL (or Dashboard) — never from the client.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 0. Ensure public.users shape (adjust if your columns differ)
--    Expected: id uuid PK → auth.users(id), email text, role text
-- ---------------------------------------------------------------------------
-- CREATE TABLE IF NOT EXISTS public.users (
--   id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
--   email text,
--   role text NOT NULL DEFAULT 'user'
-- );

-- ---------------------------------------------------------------------------
-- 1. is_panelist() — safe role check used by all other policies
-- ---------------------------------------------------------------------------
-- Match by auth.uid() OR by email (fixes panelist row whose id ≠ current auth id)
CREATE OR REPLACE FUNCTION public.is_panelist()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users u
    WHERE lower(trim(u.role)) = 'panelist'
      AND (
        u.id = auth.uid()
        OR (
          u.email IS NOT NULL
          AND lower(trim(u.email)) = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.is_panelist() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_panelist() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_panelist() TO anon;

-- ---------------------------------------------------------------------------
-- 2. public.users — enable RLS (keep table closed; not world-readable)
-- ---------------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Drop old loose policies if you re-run this script
DROP POLICY IF EXISTS "users_select_own" ON public.users;
DROP POLICY IF EXISTS "users_insert_own_as_user" ON public.users;
DROP POLICY IF EXISTS "users_select_all" ON public.users;
DROP POLICY IF EXISTS "users_all" ON public.users;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.users;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.users;

-- Anyone signed in can read ONLY their own row (middleware / auth callback)
CREATE POLICY "users_select_own"
  ON public.users
  FOR SELECT
  TO authenticated
  USING (id = auth.uid());

-- New Google/OAuth users may create their own row as role 'user' only
-- (cannot self-promote to panelist)
CREATE POLICY "users_insert_own_as_user"
  ON public.users
  FOR INSERT
  TO authenticated
  WITH CHECK (
    id = auth.uid()
    AND role = 'user'
  );

-- No UPDATE / DELETE policies for authenticated → clients cannot change roles.
-- Promote a panelist only in SQL Editor (service role / owner):
--
--   INSERT INTO public.users (id, email, role)
--   VALUES ('<auth-user-uuid>', 'you@example.com', 'panelist')
--   ON CONFLICT (id) DO UPDATE SET role = 'panelist', email = EXCLUDED.email;
--
-- Or:
--   UPDATE public.users SET role = 'panelist' WHERE email = 'you@example.com';

-- ---------------------------------------------------------------------------
-- 3. public.applicants — panelists shortlist + interview; form insert optional
-- ---------------------------------------------------------------------------
ALTER TABLE public.applicants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "applicants_panelist_select" ON public.applicants;
DROP POLICY IF EXISTS "applicants_panelist_update" ON public.applicants;
DROP POLICY IF EXISTS "applicants_anon_insert" ON public.applicants;
DROP POLICY IF EXISTS "applicants_authenticated_insert" ON public.applicants;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.applicants;
DROP POLICY IF EXISTS "Enable insert for all users" ON public.applicants;
DROP POLICY IF EXISTS "Enable update for all users" ON public.applicants;

-- lug-recruitment + lug-admin-slots: panelists list & open applications
CREATE POLICY "applicants_panelist_select"
  ON public.applicants
  FOR SELECT
  TO authenticated
  USING (public.is_panelist());

-- shortlisted (recruitment) + selected (interview admin)
CREATE POLICY "applicants_panelist_update"
  ON public.applicants
  FOR UPDATE
  TO authenticated
  USING (public.is_panelist())
  WITH CHECK (public.is_panelist());

-- Public application form (if it uses the anon key to INSERT).
-- Comment these out if applications go through a secure edge function / service role.
CREATE POLICY "applicants_anon_insert"
  ON public.applicants
  FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "applicants_authenticated_insert"
  ON public.applicants
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- 4. public.slots — interview admin reads slots
-- ---------------------------------------------------------------------------
ALTER TABLE public.slots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "slots_panelist_select" ON public.slots;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.slots;

CREATE POLICY "slots_panelist_select"
  ON public.slots
  FOR SELECT
  TO authenticated
  USING (public.is_panelist());

-- Optional: let panelists manage slots from SQL/dashboard only (no client write)

-- ---------------------------------------------------------------------------
-- 5. Table privileges (RLS alone is not enough — roles need GRANTs)
-- ---------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT ON public.users TO authenticated;

GRANT SELECT, UPDATE, INSERT ON public.applicants TO authenticated;
GRANT INSERT ON public.applicants TO anon;

GRANT SELECT ON public.slots TO authenticated;

-- ---------------------------------------------------------------------------
-- 6. Promote a panelist by email (run as project owner in SQL Editor)
--    Replace the email if needed. This is the fix for "Current Role: not found".
-- ---------------------------------------------------------------------------
/*
INSERT INTO public.users (id, email, role)
SELECT id, email, 'panelist'
FROM auth.users
WHERE lower(email) = lower('vpnusaid@gmail.com')
ON CONFLICT (id) DO UPDATE
  SET role = 'panelist',
      email = EXCLUDED.email;

-- Verify:
SELECT u.id, u.email AS auth_email, p.role
FROM auth.users u
LEFT JOIN public.users p ON p.id = u.id
WHERE lower(u.email) = lower('vpnusaid@gmail.com');
*/

-- ---------------------------------------------------------------------------
-- 7. Sanity checks (run after promoting yourself)
-- ---------------------------------------------------------------------------
-- SELECT public.is_panelist();  -- true when signed in as a panelist
-- SELECT * FROM public.users WHERE id = auth.uid();
-- SELECT count(*) FROM public.applicants;
-- SELECT * FROM public.slots;
