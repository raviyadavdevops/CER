-- The officer's question/objection and the business reply were each stored in a
-- single column (verifier_comment / business_response), so only the LAST
-- exchange survived. Add a thread array that accumulates every message, and
-- have the business reply RPC append to it instead of overwriting.

ALTER TABLE public.progress_updates
  ADD COLUMN IF NOT EXISTS review_thread jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Business reply: append to the thread (keep the single columns for compat).
CREATE OR REPLACE FUNCTION public.respond_to_review(_update_id uuid, _response text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_name text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.progress_updates u
      JOIN public.projects p ON p.id = u.project_id
      JOIN public.businesses b ON b.id = p.assigned_business_id
     WHERE u.id = _update_id AND b.owner_user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Only the assigned business can respond to this update';
  END IF;

  SELECT COALESCE(NULLIF(org_name, ''), NULLIF(full_name, ''), 'Business')
    INTO v_name
    FROM public.profiles WHERE id = auth.uid();

  UPDATE public.progress_updates
     SET business_response = _response,
         business_responded_at = now(),
         review_thread = review_thread || jsonb_build_object(
           'role', 'business',
           'kind', 'response',
           'author', COALESCE(v_name, 'Business'),
           'message', _response,
           'at', now()
         )
   WHERE id = _update_id;
END $$;

REVOKE ALL ON FUNCTION public.respond_to_review(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.respond_to_review(uuid, text) TO authenticated;
