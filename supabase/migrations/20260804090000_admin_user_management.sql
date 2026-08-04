-- Admin user management: read all roles, edit any user, delete users.
-- Powers the User Management dashboard under Administration.

-- Admins can read every user's roles (for the table + role counts).
DROP POLICY IF EXISTS "roles read admin" ON public.user_roles;
CREATE POLICY "roles read admin" ON public.user_roles FOR SELECT TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::public.app_role));

-- Comprehensive edit of any user: profile fields + status + roles. Enum/uuid
-- inputs are passed as text ("" = unset) so the RPC has a simple, null-safe
-- signature. Roles are recomputed from (status, role, is_admin).
CREATE OR REPLACE FUNCTION public.admin_update_user(
  _target        uuid,
  _full_name     text,
  _org_name      text,
  _phone         text,
  _district      text,
  _department_id text,
  _status        text,
  _role          text,
  _is_admin      boolean
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_status public.account_status;
  v_role   public.app_role;
  v_email  text;
  v_name   text;
  v_org    text;
BEGIN
  IF NOT private.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only admins can manage users';
  END IF;
  IF _target = auth.uid() THEN
    RAISE EXCEPTION 'You cannot edit your own account here';
  END IF;
  IF NULLIF(_role, '') = 'admin' THEN
    RAISE EXCEPTION 'Use the admin toggle, not the role field, to grant admin';
  END IF;

  UPDATE public.profiles SET
    full_name     = COALESCE(_full_name, ''),
    org_name      = NULLIF(_org_name, ''),
    phone         = NULLIF(_phone, ''),
    district      = NULLIF(_district, '')::public.haryana_district,
    department_id = NULLIF(_department_id, '')::uuid,
    status        = COALESCE(NULLIF(_status, '')::public.account_status, status),
    reviewed_by   = auth.uid(),
    reviewed_at   = now()
  WHERE id = _target;

  SELECT status, email, full_name, org_name
    INTO v_status, v_email, v_name, v_org
    FROM public.profiles WHERE id = _target;

  -- Recompute the role set from scratch.
  DELETE FROM public.user_roles WHERE user_id = _target;

  IF v_status = 'approved'::public.account_status THEN
    v_role := NULLIF(_role, '')::public.app_role;
    IF v_role IS NOT NULL THEN
      INSERT INTO public.user_roles (user_id, role) VALUES (_target, v_role) ON CONFLICT DO NOTHING;
    END IF;
    IF _is_admin THEN
      INSERT INTO public.user_roles (user_id, role) VALUES (_target, 'admin'::public.app_role) ON CONFLICT DO NOTHING;
    END IF;
    IF v_role = 'business'::public.app_role
       AND NOT EXISTS (SELECT 1 FROM public.businesses WHERE owner_user_id = _target) THEN
      INSERT INTO public.businesses (name, owner_user_id, contact_email)
      VALUES (COALESCE(NULLIF(v_org, ''), NULLIF(v_name, ''), 'My Company'), _target, v_email);
    END IF;
  END IF;
  -- Non-approved users hold no roles, so RLS denies portal access.
END $$;

-- Permanently delete a user (cascades to profile, roles, businesses, etc.).
CREATE OR REPLACE FUNCTION public.admin_delete_user(_target uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT private.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only admins can delete users';
  END IF;
  IF _target = auth.uid() THEN
    RAISE EXCEPTION 'You cannot delete your own account';
  END IF;
  DELETE FROM auth.users WHERE id = _target;
END $$;

REVOKE ALL ON FUNCTION public.admin_update_user(uuid, text, text, text, text, text, text, text, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_user(uuid, text, text, text, text, text, text, text, boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_delete_user(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(uuid) TO authenticated;
