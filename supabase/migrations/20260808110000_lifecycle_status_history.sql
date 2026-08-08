-- Log the execution-lifecycle transitions (assigned, work in progress,
-- completed) into project_status_history, so the audit trail is continuous.
-- These moves happen via a direct update (assignment) or DB triggers
-- (in_progress / completed), none of which wrote history before.

-- New action values for the lifecycle transitions ('assign' already exists).
ALTER TYPE public.status_change_action ADD VALUE IF NOT EXISTS 'work_started';
ALTER TYPE public.status_change_action ADD VALUE IF NOT EXISTS 'completed';

-- Automatic transitions (trigger / cron) have no acting officer.
ALTER TABLE public.project_status_history ALTER COLUMN officer_user_id DROP NOT NULL;

CREATE OR REPLACE FUNCTION public.tg_log_project_status_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_action public.status_change_action;
  v_name text;
BEGIN
  IF NEW.project_status IS NOT DISTINCT FROM OLD.project_status THEN
    RETURN NEW;
  END IF;

  IF NEW.project_status = 'assigned' AND OLD.project_status <> 'assigned' THEN
    v_action := 'assign';
  ELSIF NEW.project_status = 'in_progress' AND OLD.project_status <> 'in_progress' THEN
    v_action := 'work_started';
  ELSIF NEW.project_status IN ('completed', 'archived')
        AND OLD.project_status NOT IN ('completed', 'archived') THEN
    v_action := 'completed';
  ELSE
    -- Approval-side moves (approve / revert / reopen / resubmit -> proposed)
    -- are already logged by the app. Nothing to record here.
    RETURN NEW;
  END IF;

  SELECT full_name INTO v_name FROM public.profiles WHERE id = auth.uid();

  INSERT INTO public.project_status_history (
    project_id, action,
    previous_approval_status, new_approval_status,
    previous_project_status, new_project_status,
    reason, remarks, officer_user_id, officer_name, officer_department
  ) VALUES (
    NEW.id, v_action,
    OLD.approval_status, NEW.approval_status,
    OLD.project_status, NEW.project_status,
    NULL, NULL, auth.uid(), COALESCE(v_name, 'System'), NULL
  );

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS log_project_status_change ON public.projects;
CREATE TRIGGER log_project_status_change
  AFTER UPDATE OF project_status ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.tg_log_project_status_change();
