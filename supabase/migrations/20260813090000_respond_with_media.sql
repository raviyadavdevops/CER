-- A proponent answering an objection almost always needs to show something —
-- the re-shot photo, the corrected invoice. Until now respond_to_review took
-- text only, and the business has no UPDATE policy on progress_updates, so
-- there was no way to attach evidence to a reply at all: the proponent had to
-- file a whole new progress update just to upload one photo.
--
-- Adds a media argument. The files land in the update's media_urls (so the
-- gallery on the update shows everything ever attached to it) AND on the
-- thread entry itself (so it stays clear which reply they arrived with).

CREATE OR REPLACE FUNCTION public.respond_to_review(
  _update_id uuid,
  _response text,
  _media text[] DEFAULT '{}'
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_name text;
  v_media text[] := COALESCE(_media, '{}');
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
         -- Append, never replace: the gallery is the full history of evidence
         -- on this update, across the original filing and every reply.
         media_urls = media_urls || v_media,
         review_thread = review_thread || jsonb_build_object(
           'role', 'business',
           'kind', 'response',
           'author', COALESCE(v_name, 'Business'),
           'message', _response,
           'media', to_jsonb(v_media),
           'at', now()
         )
   WHERE id = _update_id;
END $$;

-- The 2-arg signature is a separate function once the 3rd arg has a default,
-- so drop it explicitly — otherwise a 2-arg call is ambiguous and errors.
DROP FUNCTION IF EXISTS public.respond_to_review(uuid, text);

REVOKE ALL ON FUNCTION public.respond_to_review(uuid, text, text[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.respond_to_review(uuid, text, text[]) TO authenticated;
