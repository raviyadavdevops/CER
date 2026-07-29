
-- 1) Move has_role to a private schema to remove it from the exposed API
CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

ALTER FUNCTION public.has_role(uuid, public.app_role) SET SCHEMA private;
REVOKE ALL ON FUNCTION private.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated, service_role;

-- 2) Restrict profile visibility
DROP POLICY IF EXISTS "profiles read all authenticated" ON public.profiles;
CREATE POLICY "profiles read own or gov"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id OR private.has_role(auth.uid(), 'government'::public.app_role));

-- 3) Allow project creators to read their own submitted projects
CREATE POLICY "projects creator read"
  ON public.projects FOR SELECT TO authenticated
  USING (created_by = auth.uid());

-- 4) Scope project-media reads by ownership / assignment / government role
DROP POLICY IF EXISTS "project-media read authenticated" ON storage.objects;
CREATE POLICY "project-media scoped read"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'project-media'
    AND (
      owner = auth.uid()
      OR (storage.foldername(name))[1] = auth.uid()::text
      OR private.has_role(auth.uid(), 'government'::public.app_role)
      OR EXISTS (
        SELECT 1
        FROM public.projects p
        JOIN public.businesses b ON b.id = p.assigned_business_id
        WHERE b.owner_user_id = auth.uid()
          AND p.id::text = (storage.foldername(name))[2]
      )
    )
  );
