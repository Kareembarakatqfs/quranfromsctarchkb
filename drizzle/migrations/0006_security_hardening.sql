-- Security hardening: keep admin bootstrap tied to the confirmed owner account
-- and remove dangerous table privileges from client-facing roles.
BEGIN;

CREATE OR REPLACE FUNCTION public.grant_admin_to_owner_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL
     AND lower(coalesce(NEW.email, '')) = 'kareembarakatap@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin'::public.app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.grant_admin_to_owner_email() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created_grant_admin ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_confirmed_grant_admin ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_email_confirmed_grant_admin ON auth.users;

CREATE TRIGGER on_auth_user_confirmed_grant_admin
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.grant_admin_to_owner_email();

CREATE TRIGGER on_auth_user_email_confirmed_grant_admin
AFTER UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW
WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
EXECUTE FUNCTION public.grant_admin_to_owner_email();

-- Backfill only the exact, already-confirmed owner account if it exists.
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role
FROM auth.users
WHERE lower(coalesce(email, '')) = 'kareembarakatap@gmail.com'
  AND email_confirmed_at IS NOT NULL
ON CONFLICT (user_id, role) DO NOTHING;

-- Client roles do not need to truncate tables, create triggers, or add references.
-- Preserve normal CRUD grants, which are still constrained by the existing RLS policies.
REVOKE TRUNCATE, REFERENCES, TRIGGER
ON ALL TABLES IN SCHEMA public
FROM PUBLIC, anon, authenticated;

-- Apply the same restriction to tables created by future migrations.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES
FROM PUBLIC, anon, authenticated;

COMMIT;
