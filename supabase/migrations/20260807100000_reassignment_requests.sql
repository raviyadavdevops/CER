-- Business-initiated reassignment requests.
-- A project's assigned business can request reassignment; government resolves it
-- by unassigning the project (reopening it for allocation).

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS reassignment_requested_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reassignment_reason TEXT;

-- The assigned business requests reassignment of its own project.
CREATE OR REPLACE FUNCTION public.request_reassignment(_project_id uuid, _reason text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.projects p
      JOIN public.businesses b ON b.id = p.assigned_business_id
     WHERE p.id = _project_id AND b.owner_user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Only the assigned business can request reassignment for this project';
  END IF;
  UPDATE public.projects
     SET reassignment_requested_at = now(),
         reassignment_reason = _reason
   WHERE id = _project_id;
END $$;

-- Government resolves the request: unassign and reopen the project for allocation.
CREATE OR REPLACE FUNCTION public.resolve_reassignment(_project_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT private.has_role(auth.uid(), 'government') THEN
    RAISE EXCEPTION 'Only government users can resolve reassignment requests';
  END IF;
  UPDATE public.projects
     SET assigned_business_id = NULL,
         project_status = 'approved',
         reassignment_requested_at = NULL,
         reassignment_reason = NULL
   WHERE id = _project_id;
END $$;

REVOKE ALL ON FUNCTION public.request_reassignment(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.request_reassignment(uuid, text) TO authenticated;
REVOKE ALL ON FUNCTION public.resolve_reassignment(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.resolve_reassignment(uuid) TO authenticated;
