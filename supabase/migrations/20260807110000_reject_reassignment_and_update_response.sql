-- 1) Government can REJECT (decline) a reassignment request without unassigning
--    the project — the business stays assigned and the request flag is cleared.
CREATE OR REPLACE FUNCTION public.reject_reassignment(_project_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT private.has_role(auth.uid(), 'government') THEN
    RAISE EXCEPTION 'Only government users can reject reassignment requests';
  END IF;
  UPDATE public.projects
     SET reassignment_requested_at = NULL,
         reassignment_reason = NULL
   WHERE id = _project_id;
END $$;

REVOKE ALL ON FUNCTION public.reject_reassignment(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.reject_reassignment(uuid) TO authenticated;

-- 2) Business can respond to an objection / information request on its progress
--    update. The authority then reviews the response and closes it (approve).
ALTER TABLE public.progress_updates
  ADD COLUMN IF NOT EXISTS business_response TEXT,
  ADD COLUMN IF NOT EXISTS business_responded_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.respond_to_review(_update_id uuid, _response text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.progress_updates u
      JOIN public.projects p ON p.id = u.project_id
      JOIN public.businesses b ON b.id = p.assigned_business_id
     WHERE u.id = _update_id AND b.owner_user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Only the assigned business can respond to this update';
  END IF;
  UPDATE public.progress_updates
     SET business_response = _response,
         business_responded_at = now()
   WHERE id = _update_id;
END $$;

REVOKE ALL ON FUNCTION public.respond_to_review(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.respond_to_review(uuid, text) TO authenticated;
