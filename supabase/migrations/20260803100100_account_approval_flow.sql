-- Account approval flow — part 2 of 2: admin-gated onboarding.
--
-- Before this change, handle_new_user() granted the requested role instantly on
-- signup — so anyone could self-register as 'government' and get full access.
-- Now every new signup lands in a 'pending' profile with NO role (RLS already
-- denies everything without a role). An admin approves/rejects via the
-- SECURITY DEFINER RPCs below, which assign the role (and create the business
-- record) only on approval. The bootstrap admin email is auto-approved on first
-- signup so there is a first approver.

-- ---------------------------------------------------------------------------
-- profiles: approval metadata (department_id already exists from an earlier
-- migration and is reused for department accounts)
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email          TEXT,
  ADD COLUMN IF NOT EXISTS status         public.account_status NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS requested_role public.app_role,
  ADD COLUMN IF NOT EXISTS reviewed_by    UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS reviewed_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS review_note    TEXT;

-- Users may edit only their own descriptive fields — never their own
-- status / role / review columns. Column-level privileges enforce this even
-- though the "profiles update own" RLS policy allows the row.
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (full_name, org_name, phone, district, department_id)
  ON public.profiles TO authenticated;

-- Admins can read every profile (needed for the review console). "profiles read
-- own or gov" already covers self + government; SELECT policies are OR'd.
DROP POLICY IF EXISTS "profiles read admin" ON public.profiles;
CREATE POLICY "profiles read admin" ON public.profiles FOR SELECT TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::public.app_role));

-- ---------------------------------------------------------------------------
-- Bootstrap admins: these emails are auto-approved as admin on signup, giving
-- the system a first approver. Kept in the private schema (not API-exposed).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS private.admin_bootstrap_emails (
  email TEXT PRIMARY KEY
);
INSERT INTO private.admin_bootstrap_emails (email) VALUES ('ravidv2000@gmail.com')
  ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- handle_new_user: pending by default; bootstrap admins auto-approved.
-- Preserves the department_code -> department_id mapping from the prior version.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_role      public.app_role;
  v_dept_code public.cer_department;
  v_dept_id   uuid;
  v_is_admin  boolean;
BEGIN
  v_role := COALESCE((NEW.raw_user_meta_data->>'role')::public.app_role, 'business');

  IF NEW.raw_user_meta_data ? 'department_code'
     AND NEW.raw_user_meta_data->>'department_code' <> '' THEN
    BEGIN
      v_dept_code := (NEW.raw_user_meta_data->>'department_code')::public.cer_department;
      SELECT id INTO v_dept_id FROM public.departments WHERE code = v_dept_code;
    EXCEPTION WHEN others THEN v_dept_id := NULL; END;
  END IF;

  v_is_admin := EXISTS (
    SELECT 1 FROM private.admin_bootstrap_emails e
    WHERE lower(e.email) = lower(NEW.email)
  );

  INSERT INTO public.profiles (
    id, email, full_name, org_name, phone, department_id, requested_role, status,
    reviewed_at
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.raw_user_meta_data->>'org_name',
    NEW.raw_user_meta_data->>'phone',
    v_dept_id,
    v_role,
    CASE WHEN v_is_admin THEN 'approved'::public.account_status
         ELSE 'pending'::public.account_status END,
    CASE WHEN v_is_admin THEN now() ELSE NULL END
  );

  IF v_is_admin THEN
    -- First approver: admin (for the console) + government (to use the portal).
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')      ON CONFLICT DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'government') ON CONFLICT DO NOTHING;
  END IF;
  -- Everyone else: no role, no business record, until an admin approves.

  RETURN NEW;
END $$;

-- ---------------------------------------------------------------------------
-- Admin-only approve / reject RPCs (authZ enforced in-database, not just in UI)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.approve_account(
  _target uuid,
  _role   public.app_role,
  _note   text DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_email text;
  v_org   text;
  v_name  text;
BEGIN
  IF NOT private.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only admins can approve accounts';
  END IF;
  IF _role = 'admin'::public.app_role THEN
    RAISE EXCEPTION 'The admin role cannot be granted through approval';
  END IF;

  UPDATE public.profiles
     SET status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(), review_note = _note
   WHERE id = _target;

  INSERT INTO public.user_roles (user_id, role) VALUES (_target, _role)
    ON CONFLICT DO NOTHING;

  IF _role = 'business'::public.app_role THEN
    SELECT email, org_name, full_name INTO v_email, v_org, v_name
      FROM public.profiles WHERE id = _target;
    IF NOT EXISTS (SELECT 1 FROM public.businesses WHERE owner_user_id = _target) THEN
      INSERT INTO public.businesses (name, owner_user_id, contact_email)
      VALUES (COALESCE(NULLIF(v_org, ''), NULLIF(v_name, ''), 'My Company'), _target, v_email);
    END IF;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.reject_account(_target uuid, _note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT private.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only admins can reject accounts';
  END IF;

  UPDATE public.profiles
     SET status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(), review_note = _note
   WHERE id = _target;

  -- Revoke any previously granted role (also covers suspending an active user).
  DELETE FROM public.user_roles WHERE user_id = _target;
END $$;

REVOKE ALL ON FUNCTION public.approve_account(uuid, public.app_role, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.approve_account(uuid, public.app_role, text) TO authenticated;
REVOKE ALL ON FUNCTION public.reject_account(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.reject_account(uuid, text) TO authenticated;
