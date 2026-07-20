-- =============================================================================
-- Fix: "Signed in, but not a panelist" while public.users already has panelist
-- Cause: public.users.id ≠ auth.users.id for the same email
-- =============================================================================

-- 1) Compare Auth id vs public.users id for your email
SELECT
  a.id AS auth_id,
  p.id AS public_users_id,
  a.id = p.id AS ids_match,
  a.email AS auth_email,
  p.email AS public_email,
  p.role
FROM auth.users a
FULL OUTER JOIN public.users p
  ON lower(trim(p.email)) = lower(trim(a.email))
WHERE lower(trim(coalesce(a.email, p.email))) = lower('vpnusaid@gmail.com');

-- 2) See if a second (wrong) users row was auto-created with role=user
SELECT * FROM public.users
WHERE lower(trim(email)) = lower('vpnusaid@gmail.com')
ORDER BY created_at;

-- 3a) RECOMMENDED: re-link panelist row to the CURRENT auth user id
--     (run after checking step 1 — uses the auth id for that email)
DELETE FROM public.users
WHERE lower(trim(email)) = lower('vpnusaid@gmail.com')
  AND id NOT IN (
    SELECT id FROM auth.users
    WHERE lower(trim(email)) = lower('vpnusaid@gmail.com')
  );

INSERT INTO public.users (id, email, role)
SELECT id, email, 'panelist'
FROM auth.users
WHERE lower(trim(email)) = lower('vpnusaid@gmail.com')
ON CONFLICT (id) DO UPDATE
  SET role = 'panelist',
      email = EXCLUDED.email;

-- 3b) ALSO update is_panelist() so email match works even if ids drift again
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

-- 4) Verify
SELECT
  a.id AS auth_id,
  p.id AS public_id,
  a.id = p.id AS ids_match,
  p.role
FROM auth.users a
JOIN public.users p ON p.id = a.id
WHERE lower(trim(a.email)) = lower('vpnusaid@gmail.com');
