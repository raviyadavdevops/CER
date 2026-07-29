
CREATE OR REPLACE FUNCTION private.business_linked_to_department(_business_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.assigned_business_id = _business_id
      AND p.owning_department = private.department_of(_user_id)
  );
$$;

DROP POLICY IF EXISTS "businesses dept read linked" ON public.businesses;
CREATE POLICY "businesses dept read linked" ON public.businesses
FOR SELECT
USING (
  private.has_role(auth.uid(), 'department'::app_role)
  AND private.business_linked_to_department(id, auth.uid())
);
