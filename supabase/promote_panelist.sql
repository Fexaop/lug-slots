-- Run in Supabase SQL Editor (as project owner / service role).
-- Fixes: recruitment "Current Role: not found" / Access Denied for a staff user.
--
-- 1) Confirm they exist in Auth
SELECT id, email, created_at
FROM auth.users
WHERE lower(email) = lower('vpnusaid@gmail.com');

-- 2) See if public.users row is missing or wrong id
SELECT *
FROM public.users
WHERE lower(email) = lower('vpnusaid@gmail.com')
   OR id IN (
     SELECT id FROM auth.users WHERE lower(email) = lower('vpnusaid@gmail.com')
   );

-- 3) Create / promote panelist using the real auth.users id
INSERT INTO public.users (id, email, role)
SELECT id, email, 'panelist'
FROM auth.users
WHERE lower(email) = lower('vpnusaid@gmail.com')
ON CONFLICT (id) DO UPDATE
  SET role = 'panelist',
      email = EXCLUDED.email;

-- 4) Verify join auth ↔ public.users
SELECT
  u.id,
  u.email AS auth_email,
  p.email AS public_email,
  p.role
FROM auth.users u
LEFT JOIN public.users p ON p.id = u.id
WHERE lower(u.email) = lower('vpnusaid@gmail.com');

-- Expected: role = 'panelist' and public_email filled.
-- Then sign out + sign in again on the recruitment app.
