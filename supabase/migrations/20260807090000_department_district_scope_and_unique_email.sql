-- 1) Department (officer) accounts can be restricted to a single district.
--    profiles.district = the officer's district; NULL means all districts.
-- 2) Enforce one account per email at the profiles layer (auth.users already
--    enforces email uniqueness for sign-up).

-- District of a user (private schema — not exposed on the API).
CREATE OR REPLACE FUNCTION private.district_of(_user_id uuid)
RETURNS public.haryana_district
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT district FROM public.profiles WHERE id = _user_id
$$;
REVOKE ALL ON FUNCTION private.district_of(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION private.district_of(uuid) TO authenticated, service_role;

-- Department read policies now also honour the officer's assigned district.
DROP POLICY IF EXISTS "projects dept read own dept" ON public.projects;
CREATE POLICY "projects dept read own dept" ON public.projects FOR SELECT TO authenticated
USING (
  private.has_role(auth.uid(), 'department')
  AND owning_department = private.department_of(auth.uid())
  AND (private.district_of(auth.uid()) IS NULL OR district = private.district_of(auth.uid()))
);

DROP POLICY IF EXISTS "updates dept read own dept" ON public.progress_updates;
CREATE POLICY "updates dept read own dept" ON public.progress_updates FOR SELECT TO authenticated
USING (
  private.has_role(auth.uid(), 'department')
  AND project_id IN (
    SELECT id FROM public.projects
     WHERE owning_department = private.department_of(auth.uid())
       AND (private.district_of(auth.uid()) IS NULL OR district = private.district_of(auth.uid()))
  )
);

DROP POLICY IF EXISTS "status hist dept read" ON public.project_status_history;
CREATE POLICY "status hist dept read" ON public.project_status_history FOR SELECT TO authenticated
USING (
  private.has_role(auth.uid(), 'department')
  AND project_id IN (
    SELECT id FROM public.projects
     WHERE owning_department = private.department_of(auth.uid())
       AND (private.district_of(auth.uid()) IS NULL OR district = private.district_of(auth.uid()))
  )
);

DROP POLICY IF EXISTS "businesses dept read linked" ON public.businesses;
CREATE POLICY "businesses dept read linked" ON public.businesses FOR SELECT TO authenticated
USING (
  private.has_role(auth.uid(), 'department')
  AND id IN (
    SELECT assigned_business_id FROM public.projects
     WHERE assigned_business_id IS NOT NULL
       AND owning_department = private.department_of(auth.uid())
       AND (private.district_of(auth.uid()) IS NULL OR district = private.district_of(auth.uid()))
  )
);

DROP POLICY IF EXISTS "reviews read for stakeholders" ON public.progress_update_reviews;
CREATE POLICY "reviews read for stakeholders" ON public.progress_update_reviews FOR SELECT TO authenticated
USING (
  private.has_role(auth.uid(), 'government')
  OR (
    private.has_role(auth.uid(), 'department')
    AND department_code = private.department_of(auth.uid())
    AND project_id IN (
      SELECT id FROM public.projects
       WHERE private.district_of(auth.uid()) IS NULL OR district = private.district_of(auth.uid())
    )
  )
  OR project_id IN (
    SELECT p.id FROM public.projects p
      JOIN public.businesses b ON p.assigned_business_id = b.id
     WHERE b.owner_user_id = auth.uid()
  )
);

-- One profile per email (case-insensitive).
CREATE UNIQUE INDEX IF NOT EXISTS profiles_email_unique
  ON public.profiles (lower(email)) WHERE email IS NOT NULL;
