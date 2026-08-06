-- Fix: the previous migration redefined "businesses dept read linked" to
-- subquery public.projects directly, which recreated a projects <-> businesses
-- RLS cycle ("infinite recursion detected in policy for relation projects") and
-- broke every projects query. Move the projects lookup back into a SECURITY
-- DEFINER helper (which bypasses RLS, so no cycle) and fold district scoping in.

CREATE OR REPLACE FUNCTION private.business_linked_to_department(_business_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.assigned_business_id = _business_id
      AND p.owning_department = private.department_of(_user_id)
      AND (private.district_of(_user_id) IS NULL OR p.district = private.district_of(_user_id))
  );
$$;

DROP POLICY IF EXISTS "businesses dept read linked" ON public.businesses;
CREATE POLICY "businesses dept read linked" ON public.businesses FOR SELECT TO authenticated
USING (
  private.has_role(auth.uid(), 'department')
  AND private.business_linked_to_department(id, auth.uid())
);
