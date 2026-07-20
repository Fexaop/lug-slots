-- =============================================================================
-- FIX: login works with RLS OFF, fails with RLS ON for public.users
--
-- Cause: with RLS enabled, SELECT on public.users is denied unless a policy
-- allows it. Auth must not depend on reading users via the client if policies
-- are wrong — use is_panelist() (SECURITY DEFINER) instead.
--
-- Run this whole file once in Supabase SQL Editor (project owner).
-- =============================================================================

-- 1) Role check that NEVER hits RLS (reads users as function owner)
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
          AND auth.jwt() ->> 'email' IS NOT NULL
          AND lower(trim(u.email)) = lower(trim(auth.jwt() ->> 'email'))
        )
      )
  );
$$;

ALTER FUNCTION public.is_panelist() OWNER TO postgres;

REVOKE ALL ON FUNCTION public.is_panelist() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_panelist() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_panelist() TO anon;
GRANT EXECUTE ON FUNCTION public.is_panelist() TO service_role;

-- 2) Clean policies on public.users (SELECT own row only)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'users'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.users', r.policyname);
  END LOOP;
END $$;

-- Use (select auth.uid()) so the planner evaluates once and matches uuid correctly
CREATE POLICY "users_select_own"
  ON public.users
  FOR SELECT
  TO authenticated
  USING (id = (SELECT auth.uid()));

-- Optional: allow first-time insert as non-panelist only (recruitment callback)
CREATE POLICY "users_insert_own_user_role"
  ON public.users
  FOR INSERT
  TO authenticated
  WITH CHECK (
    id = (SELECT auth.uid())
    AND lower(trim(role)) IN ('user', 'applicant')
  );

-- No client UPDATE/DELETE of roles

-- 3) Grants (policies do nothing without these)
GRANT USAGE ON SCHEMA public TO authenticated, anon;
GRANT SELECT, INSERT ON public.users TO authenticated;

-- 4) Applicants / slots still use is_panelist() — re-assert policies if needed
ALTER TABLE public.applicants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "applicants_panelist_select" ON public.applicants;
CREATE POLICY "applicants_panelist_select"
  ON public.applicants FOR SELECT TO authenticated
  USING (public.is_panelist());

DROP POLICY IF EXISTS "applicants_panelist_update" ON public.applicants;
CREATE POLICY "applicants_panelist_update"
  ON public.applicants FOR UPDATE TO authenticated
  USING (public.is_panelist())
  WITH CHECK (public.is_panelist());

DROP POLICY IF EXISTS "slots_panelist_select" ON public.slots;
CREATE POLICY "slots_panelist_select"
  ON public.slots FOR SELECT TO authenticated
  USING (public.is_panelist());

GRANT SELECT, UPDATE ON public.applicants TO authenticated;
GRANT SELECT ON public.slots TO authenticated;

-- 5) Quick test (run while signed in as panelist via SQL is hard;
--    from the app after this: login should work with RLS ON)
-- SELECT public.is_panelist();  -- as authenticated JWT via client
