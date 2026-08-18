-- LUG interview admin + lugvitc/recruitments schema + RLS
-- ADDITIVE ONLY. This file must never drop tables, columns, or data.
--
-- Same Supabase project as https://github.com/lugvitc/recruitments
-- (apply form, slot booking, results). Do not touch:
--   applicants_archive, bookedpvt, levels, stages, tg,
--   penguin_contacts, penguin_contacts_attempts
--
-- Recruitments needs:
--   applicants INSERT (signed-in applicant)
--   applicants SELECT own rows by email (apply / book / results)
--   slots SELECT for every signed-in user (book page)
--   public.bookslot(slot_id, applicant) RPC
--
-- Apply with:  pnpm db:setup
-- Or paste this file into the Supabase SQL editor.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables this app needs. CREATE IF NOT EXISTS keeps existing definitions.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  role text NOT NULL DEFAULT 'user',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.applicants (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text,
  email text,
  contact text,
  regno text,
  dep text,
  shortlisted boolean,
  selected boolean,
  formdata jsonb,
  slot bigint,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.slots (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dep text,
  timing text,
  capacity integer NOT NULL DEFAULT 0
);

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS role text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

ALTER TABLE public.applicants ADD COLUMN IF NOT EXISTS shortlisted boolean;
ALTER TABLE public.applicants ADD COLUMN IF NOT EXISTS selected boolean;
ALTER TABLE public.applicants ALTER COLUMN shortlisted SET DEFAULT false;
ALTER TABLE public.applicants ALTER COLUMN selected SET DEFAULT false;
ALTER TABLE public.applicants ADD COLUMN IF NOT EXISTS slot bigint;
ALTER TABLE public.applicants ADD COLUMN IF NOT EXISTS shortlisted_by uuid;
ALTER TABLE public.applicants ADD COLUMN IF NOT EXISTS shortlisted_by_email text;
ALTER TABLE public.applicants ADD COLUMN IF NOT EXISTS shortlisted_at timestamptz;
ALTER TABLE public.applicants ADD COLUMN IF NOT EXISTS selected_by uuid;
ALTER TABLE public.applicants ADD COLUMN IF NOT EXISTS selected_by_email text;
ALTER TABLE public.applicants ADD COLUMN IF NOT EXISTS selected_at timestamptz;

UPDATE public.users SET role = 'user' WHERE role IS NULL;
UPDATE public.users SET created_at = now() WHERE created_at IS NULL;

-- Notes table. Created only if missing. applicant_id type matches applicants.id.
DO $$
DECLARE
  applicant_id_type text;
BEGIN
  SELECT c.data_type INTO applicant_id_type
  FROM information_schema.columns c
  WHERE c.table_schema = 'public'
    AND c.table_name = 'applicants'
    AND c.column_name = 'id';

  IF applicant_id_type IS NULL THEN
    RAISE NOTICE 'public.applicants not found; skipping applicant_notes';
    RETURN;
  END IF;

  IF to_regclass('public.applicant_notes') IS NOT NULL THEN
    RETURN;
  END IF;

  IF applicant_id_type = 'uuid' THEN
    CREATE TABLE public.applicant_notes (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      applicant_id uuid NOT NULL REFERENCES public.applicants(id) ON DELETE CASCADE,
      author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
      author_email text,
      content text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  ELSIF applicant_id_type = 'integer' THEN
    CREATE TABLE public.applicant_notes (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      applicant_id integer NOT NULL REFERENCES public.applicants(id) ON DELETE CASCADE,
      author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
      author_email text,
      content text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  ELSE
    CREATE TABLE public.applicant_notes (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      applicant_id bigint NOT NULL REFERENCES public.applicants(id) ON DELETE CASCADE,
      author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
      author_email text,
      content text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS applicant_notes_applicant_id_idx
  ON public.applicant_notes (applicant_id);
CREATE INDEX IF NOT EXISTS applicant_notes_created_at_idx
  ON public.applicant_notes (created_at DESC);
CREATE INDEX IF NOT EXISTS users_role_idx ON public.users (role);
CREATE INDEX IF NOT EXISTS applicants_dep_idx ON public.applicants (dep);

-- Pre-assign admin/panelist by email before the person ever signs in.
CREATE TABLE IF NOT EXISTS public.staff_emails (
  email text PRIMARY KEY,
  role text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid
);

ALTER TABLE public.staff_emails ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE public.staff_emails ADD COLUMN IF NOT EXISTS role text;
ALTER TABLE public.staff_emails ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();
ALTER TABLE public.staff_emails ADD COLUMN IF NOT EXISTS created_by uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'staff_emails_role_check'
  ) THEN
    ALTER TABLE public.staff_emails
      ADD CONSTRAINT staff_emails_role_check
      CHECK (lower(trim(role)) IN ('admin', 'panelist'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS staff_emails_role_idx ON public.staff_emails (role);

-- ---------------------------------------------------------------------------
-- Role helpers. SECURITY DEFINER avoids users-table RLS recursion.
-- Match staff_emails (pre-assigned) then public.users (signed-in).
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.jwt_email()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT lower(trim(coalesce(auth.jwt() ->> 'email', '')));
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT lower(trim(s.role))
      FROM public.staff_emails s
      WHERE public.jwt_email() <> ''
        AND lower(trim(s.email)) = public.jwt_email()
      LIMIT 1
    ),
    (
      SELECT lower(trim(u.role))
      FROM public.users u
      WHERE u.id = auth.uid()
         OR (
           u.email IS NOT NULL
           AND public.jwt_email() <> ''
           AND lower(trim(u.email)) = public.jwt_email()
         )
      ORDER BY CASE WHEN u.id = auth.uid() THEN 0 ELSE 1 END
      LIMIT 1
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() IN ('admin', 'panelist');
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() = 'admin';
$$;

CREATE OR REPLACE FUNCTION public.has_any_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users WHERE lower(trim(role)) = 'admin'
  ) OR EXISTS (
    SELECT 1 FROM public.staff_emails WHERE lower(trim(role)) = 'admin'
  );
$$;

-- Copy a pre-assigned staff_emails role onto public.users for this login.
CREATE OR REPLACE FUNCTION public.claim_staff_role()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  mail text;
  assigned text;
  uid uuid;
BEGIN
  uid := auth.uid();
  mail := public.jwt_email();
  IF uid IS NULL OR mail = '' THEN
    RETURN NULL;
  END IF;

  SELECT lower(trim(s.role)) INTO assigned
  FROM public.staff_emails s
  WHERE lower(trim(s.email)) = mail
  LIMIT 1;

  IF assigned IS NULL THEN
    INSERT INTO public.users (id, email, role)
    VALUES (uid, mail, 'user')
    ON CONFLICT (id) DO UPDATE
      SET email = EXCLUDED.email;
    RETURN (
      SELECT role FROM public.users WHERE id = uid LIMIT 1
    );
  END IF;

  INSERT INTO public.users (id, email, role)
  VALUES (uid, mail, assigned)
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        role = EXCLUDED.role;

  RETURN assigned;
END;
$$;

-- Backward compatible: old policies call is_panelist(). Treat admin as staff
-- so leftover panelist policies still let admins read the board.
CREATE OR REPLACE FUNCTION public.is_panelist()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_staff();
$$;

ALTER FUNCTION public.jwt_email() OWNER TO postgres;
ALTER FUNCTION public.current_user_role() OWNER TO postgres;
ALTER FUNCTION public.is_staff() OWNER TO postgres;
ALTER FUNCTION public.is_admin() OWNER TO postgres;
ALTER FUNCTION public.has_any_admin() OWNER TO postgres;
ALTER FUNCTION public.is_panelist() OWNER TO postgres;
ALTER FUNCTION public.claim_staff_role() OWNER TO postgres;

REVOKE ALL ON FUNCTION public.jwt_email() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_staff() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_any_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_panelist() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.claim_staff_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.jwt_email() TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.has_any_admin() TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.is_panelist() TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.claim_staff_role() TO authenticated, service_role;

-- True for dashboard SQL / Prisma / psql as the database owner.
-- current_setting('role') is often 'none' for a postgres login (no SET ROLE),
-- so we also check session_user / current_user.
CREATE OR REPLACE FUNCTION public.is_privileged_db_role()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT
    lower(current_user) IN ('postgres', 'supabase_admin', 'service_role')
    OR lower(session_user) IN ('postgres', 'supabase_admin', 'service_role')
    OR current_setting('role', true) IN ('service_role', 'postgres', 'supabase_admin');
$$;

ALTER FUNCTION public.is_privileged_db_role() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.is_privileged_db_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_privileged_db_role() TO postgres, service_role;

-- ---------------------------------------------------------------------------
-- Protect selection/shortlist columns. Does not remove existing UPDATE
-- policies used by the other project (e.g. interview slot booking).
-- service_role / postgres can still write those columns.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.protect_selection_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_privileged_db_role() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
     AND (
       NEW.shortlisted IS DISTINCT FROM OLD.shortlisted
       OR NEW.selected IS DISTINCT FROM OLD.selected
       OR NEW.shortlisted_by IS DISTINCT FROM OLD.shortlisted_by
       OR NEW.selected_by IS DISTINCT FROM OLD.selected_by
       OR NEW.shortlisted_by_email IS DISTINCT FROM OLD.shortlisted_by_email
       OR NEW.selected_by_email IS DISTINCT FROM OLD.selected_by_email
       OR NEW.shortlisted_at IS DISTINCT FROM OLD.shortlisted_at
       OR NEW.selected_at IS DISTINCT FROM OLD.selected_at
     )
     AND NOT public.is_admin()
  THEN
    RAISE EXCEPTION 'Only admins can update selection or shortlist fields'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_selection_columns ON public.applicants;
CREATE TRIGGER protect_selection_columns
  BEFORE UPDATE ON public.applicants
  FOR EACH ROW
  EXECUTE PROCEDURE public.protect_selection_columns();

-- Users cannot change roles unless they are already an admin.
CREATE OR REPLACE FUNCTION public.protect_user_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_privileged_db_role() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
     AND NEW.role IS DISTINCT FROM OLD.role
  THEN
    IF public.is_admin() THEN
      RETURN NEW;
    END IF;

    -- First login: claim a pre-assigned staff_emails role for your own row.
    IF NEW.id = auth.uid()
       AND EXISTS (
         SELECT 1
         FROM public.staff_emails s
         WHERE lower(trim(s.email)) = lower(trim(coalesce(NEW.email, '')))
           AND lower(trim(s.role)) = lower(trim(NEW.role))
       )
    THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Only admins can change user roles'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_user_role ON public.users;
CREATE TRIGGER protect_user_role
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE PROCEDURE public.protect_user_role();

-- ---------------------------------------------------------------------------
-- RLS: users. Existing policies on this table are replaced because older
-- ones recurse (42P17). The users TABLE itself is never dropped.
-- Policies on every other table are added if missing, not replaced.
-- ---------------------------------------------------------------------------

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applicants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_emails ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF to_regclass('public.applicant_notes') IS NOT NULL THEN
    ALTER TABLE public.applicant_notes ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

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

CREATE POLICY users_select_own
  ON public.users
  FOR SELECT
  TO authenticated
  USING (id = (SELECT auth.uid()));

CREATE POLICY users_select_staff
  ON public.users
  FOR SELECT
  TO authenticated
  USING (public.is_staff());

CREATE POLICY users_insert_own
  ON public.users
  FOR INSERT
  TO authenticated
  WITH CHECK (
    id = (SELECT auth.uid())
    AND lower(trim(role)) IN ('user', 'applicant')
  );

CREATE POLICY users_update_own
  ON public.users
  FOR UPDATE
  TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY users_insert_claimed_staff
  ON public.users
  FOR INSERT
  TO authenticated
  WITH CHECK (
    id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.staff_emails s
      WHERE lower(trim(s.email)) = lower(trim(email))
        AND lower(trim(s.role)) = lower(trim(role))
    )
  );

CREATE POLICY users_update_admin
  ON public.users
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'staff_emails'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.staff_emails', r.policyname);
  END LOOP;
END $$;

CREATE POLICY staff_emails_select_admin
  ON public.staff_emails
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY staff_emails_insert_admin
  ON public.staff_emails
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY staff_emails_update_admin
  ON public.staff_emails
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY staff_emails_delete_admin
  ON public.staff_emails
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Applicants / slots: add policies if missing. Do not drop other
-- policies (lugvitc/recruitments apply + bookslot).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'applicants'
      AND policyname = 'applicants_select_staff'
  ) THEN
    CREATE POLICY applicants_select_staff
      ON public.applicants
      FOR SELECT
      TO authenticated
      USING (public.is_staff());
  END IF;

  -- apply.tsx / book.tsx / results.tsx: applicant reads own rows
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'applicants'
      AND policyname = 'applicants_select_own_email'
  ) THEN
    CREATE POLICY applicants_select_own_email
      ON public.applicants
      FOR SELECT
      TO authenticated
      USING (
        email IS NOT NULL
        AND auth.jwt() ->> 'email' IS NOT NULL
        AND lower(trim(email)) = lower(trim(auth.jwt() ->> 'email'))
      );
  END IF;

  -- apply.tsx: insert own application(s)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'applicants'
      AND policyname = 'applicants_insert_own_email'
  ) THEN
    CREATE POLICY applicants_insert_own_email
      ON public.applicants
      FOR INSERT
      TO authenticated
      WITH CHECK (
        email IS NOT NULL
        AND auth.jwt() ->> 'email' IS NOT NULL
        AND lower(trim(email)) = lower(trim(auth.jwt() ->> 'email'))
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'applicants'
      AND policyname = 'applicants_update_admin'
  ) THEN
    CREATE POLICY applicants_update_admin
      ON public.applicants
      FOR UPDATE
      TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'applicants'
      AND policyname = 'applicants_update_staff_non_selection'
  ) THEN
    CREATE POLICY applicants_update_staff_non_selection
      ON public.applicants
      FOR UPDATE
      TO authenticated
      USING (public.is_staff())
      WITH CHECK (public.is_staff());
  END IF;

  -- book.tsx lists every slot for the signed-in applicant
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'slots'
      AND policyname = 'slots_select_authenticated'
  ) THEN
    CREATE POLICY slots_select_authenticated
      ON public.slots
      FOR SELECT
      TO authenticated
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'slots'
      AND policyname = 'slots_select_staff'
  ) THEN
    CREATE POLICY slots_select_staff
      ON public.slots
      FOR SELECT
      TO authenticated
      USING (public.is_staff());
  END IF;
END $$;

-- Notes policies are fully owned by this app. Recreate only those.
DO $$
DECLARE
  r record;
BEGIN
  IF to_regclass('public.applicant_notes') IS NULL THEN
    RETURN;
  END IF;

  FOR r IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'applicant_notes'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.applicant_notes', r.policyname);
  END LOOP;
END $$;

DO $$
BEGIN
  IF to_regclass('public.applicant_notes') IS NULL THEN
    RETURN;
  END IF;

  CREATE POLICY applicant_notes_select_staff
    ON public.applicant_notes
    FOR SELECT
    TO authenticated
    USING (public.is_staff());

  CREATE POLICY applicant_notes_insert_staff
    ON public.applicant_notes
    FOR INSERT
    TO authenticated
    WITH CHECK (
      public.is_staff()
      AND author_id = (SELECT auth.uid())
    );

  CREATE POLICY applicant_notes_update_own
    ON public.applicant_notes
    FOR UPDATE
    TO authenticated
    USING (author_id = (SELECT auth.uid()) AND public.is_staff())
    WITH CHECK (author_id = (SELECT auth.uid()) AND public.is_staff());

  CREATE POLICY applicant_notes_delete_own
    ON public.applicant_notes
    FOR DELETE
    TO authenticated
    USING (author_id = (SELECT auth.uid()) AND public.is_staff());

  CREATE POLICY applicant_notes_delete_admin
    ON public.applicant_notes
    FOR DELETE
    TO authenticated
    USING (public.is_admin());
END $$;

GRANT USAGE ON SCHEMA public TO authenticated, anon;

GRANT SELECT, INSERT, UPDATE ON public.users TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_emails TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.applicants TO authenticated;
GRANT SELECT ON public.slots TO authenticated;

DO $$
BEGIN
  IF to_regclass('public.applicants_id_seq') IS NOT NULL THEN
    EXECUTE 'GRANT USAGE, SELECT ON SEQUENCE public.applicants_id_seq TO authenticated';
  END IF;
  IF to_regclass('public.applicant_notes') IS NOT NULL THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.applicant_notes TO authenticated';
    IF to_regclass('public.applicant_notes_id_seq') IS NOT NULL THEN
      EXECUTE 'GRANT USAGE, SELECT ON SEQUENCE public.applicant_notes_id_seq TO authenticated';
    END IF;
  END IF;
END $$;

-- lugvitc/recruitments book.tsx calls rpc('bookslot', { slot_id, applicant }).
-- Create only if missing so a live implementation is never replaced.
DO $$
DECLARE
  r record;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'bookslot'
  ) THEN
    FOR r IN
      SELECT pg_get_function_identity_arguments(p.oid) AS args
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = 'bookslot'
    LOOP
      EXECUTE format(
        'GRANT EXECUTE ON FUNCTION public.bookslot(%s) TO authenticated',
        r.args
      );
    END LOOP;
    RETURN;
  END IF;

  EXECUTE $fn$
    CREATE FUNCTION public.bookslot(slot_id bigint, applicant bigint)
    RETURNS boolean
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $body$
    DECLARE
      app_email text;
      app_dep text;
      app_slot bigint;
      app_shortlisted boolean;
      sl_dep text;
      sl_cap integer;
      jwt_email text;
    BEGIN
      jwt_email := lower(trim(coalesce(auth.jwt() ->> 'email', '')));

      SELECT a.email, a.dep, a.slot, a.shortlisted
      INTO app_email, app_dep, app_slot, app_shortlisted
      FROM public.applicants a
      WHERE a.id = applicant
      FOR UPDATE;

      IF NOT FOUND THEN
        RETURN false;
      END IF;
      IF app_slot IS NOT NULL THEN
        RETURN false;
      END IF;
      IF app_shortlisted IS NOT TRUE THEN
        RETURN false;
      END IF;
      IF jwt_email = '' OR lower(trim(coalesce(app_email, ''))) <> jwt_email THEN
        IF NOT public.is_staff() THEN
          RETURN false;
        END IF;
      END IF;

      SELECT s.dep, s.capacity
      INTO sl_dep, sl_cap
      FROM public.slots s
      WHERE s.id = slot_id
      FOR UPDATE;

      IF NOT FOUND THEN
        RETURN false;
      END IF;
      IF sl_dep IS DISTINCT FROM app_dep THEN
        RETURN false;
      END IF;
      IF sl_cap IS NULL OR sl_cap <= 0 THEN
        RETURN false;
      END IF;

      UPDATE public.slots SET capacity = capacity - 1 WHERE id = slot_id;
      UPDATE public.applicants SET slot = slot_id WHERE id = applicant;
      RETURN true;
    END;
    $body$;
  $fn$;

  ALTER FUNCTION public.bookslot(bigint, bigint) OWNER TO postgres;
  REVOKE ALL ON FUNCTION public.bookslot(bigint, bigint) FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION public.bookslot(bigint, bigint) TO authenticated, service_role;
END $$;
