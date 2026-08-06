-- Advance a project through its lifecycle from progress updates.
-- Previously nothing moved a project past 'assigned', so it could never reach
-- in_progress / completed / archived.

-- First progress update on an assigned project -> mark it in progress.
CREATE OR REPLACE FUNCTION public.tg_project_in_progress()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.projects
     SET project_status = 'in_progress'
   WHERE id = NEW.project_id AND project_status = 'assigned';
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS project_in_progress ON public.progress_updates;
CREATE TRIGGER project_in_progress AFTER INSERT ON public.progress_updates
  FOR EACH ROW EXECUTE FUNCTION public.tg_project_in_progress();

-- Approving (or auto-approving) the "Project Closed" milestone completes the
-- project. The existing BEFORE-UPDATE archive trigger then flips it to archived.
CREATE OR REPLACE FUNCTION public.tg_project_complete_on_closeout()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
     AND NEW.verification_status IN ('approved', 'auto_approved')
     AND NEW.milestone::text = 'Project Closed'
  THEN
    UPDATE public.projects
       SET project_status = 'completed'
     WHERE id = NEW.project_id
       AND project_status NOT IN ('completed', 'archived');
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS project_complete_on_closeout ON public.progress_updates;
CREATE TRIGGER project_complete_on_closeout AFTER UPDATE ON public.progress_updates
  FOR EACH ROW EXECUTE FUNCTION public.tg_project_complete_on_closeout();
