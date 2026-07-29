
CREATE TYPE public.status_change_action AS ENUM (
  'approve','revert_to_under_approval','reject','request_modifications','assign','other'
);

CREATE TABLE public.project_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  action public.status_change_action NOT NULL,
  previous_approval_status public.approval_status,
  new_approval_status public.approval_status,
  previous_project_status public.project_status,
  new_project_status public.project_status,
  reason TEXT,
  remarks TEXT,
  officer_user_id UUID NOT NULL,
  officer_name TEXT NOT NULL,
  officer_department TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_psh_project ON public.project_status_history(project_id, created_at DESC);

GRANT SELECT, INSERT ON public.project_status_history TO authenticated;
GRANT ALL ON public.project_status_history TO service_role;

ALTER TABLE public.project_status_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Read status history for accessible projects"
  ON public.project_status_history
  FOR SELECT
  TO authenticated
  USING (
    private.has_role(auth.uid(), 'government')
    OR EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_status_history.project_id
        AND (
          p.created_by = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.businesses b
            WHERE b.id = p.assigned_business_id AND b.owner_user_id = auth.uid()
          )
        )
    )
  );

CREATE POLICY "Government inserts own status history entries"
  ON public.project_status_history
  FOR INSERT
  TO authenticated
  WITH CHECK (
    private.has_role(auth.uid(), 'government')
    AND officer_user_id = auth.uid()
  );
