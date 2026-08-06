-- In-app notifications for actionable events (no email). Trigger functions are
-- SECURITY DEFINER so they can insert notifications for any recipient (the
-- notifications table's RLS lets each user read/update only their own).

-- Business submits a progress update -> notify government + the owning department.
CREATE OR REPLACE FUNCTION public.tg_notify_update_submitted()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_code text;
  v_dept public.cer_department;
  v_msg  text;
BEGIN
  SELECT project_code, owning_department INTO v_code, v_dept
    FROM public.projects WHERE id = NEW.project_id;
  v_msg := 'New progress update submitted for ' || v_code || ' — review required.';

  INSERT INTO public.notifications (user_id, type, project_id, message)
  SELECT ur.user_id, 'update_submitted', NEW.project_id, v_msg
    FROM public.user_roles ur WHERE ur.role = 'government';

  INSERT INTO public.notifications (user_id, type, project_id, message)
  SELECT p.id, 'update_submitted', NEW.project_id, v_msg
    FROM public.profiles p
    JOIN public.user_roles ur ON ur.user_id = p.id AND ur.role = 'department'
    JOIN public.departments d ON d.id = p.department_id
   WHERE v_dept IS NOT NULL AND d.code = v_dept;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS notify_update_submitted ON public.progress_updates;
CREATE TRIGGER notify_update_submitted AFTER INSERT ON public.progress_updates
  FOR EACH ROW EXECUTE FUNCTION public.tg_notify_update_submitted();

-- Authority decision or business reply on a progress update.
CREATE OR REPLACE FUNCTION public.tg_notify_update_changed()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_code text;
BEGIN
  SELECT project_code INTO v_code FROM public.projects WHERE id = NEW.project_id;

  -- Decision -> notify the business that submitted the update.
  IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
     AND NEW.verification_status IN ('approved', 'rejected', 'info_requested') THEN
    INSERT INTO public.notifications (user_id, type, project_id, message)
    VALUES (
      NEW.business_user_id, 'update_reviewed', NEW.project_id,
      CASE NEW.verification_status
        WHEN 'approved' THEN 'Your progress update for ' || v_code || ' was approved.'
        WHEN 'rejected' THEN 'An objection was raised on your progress update for ' || v_code || '.'
        ELSE 'More information was requested on your progress update for ' || v_code || '.'
      END
    );
  END IF;

  -- Business responds -> notify government to review/close.
  IF NEW.business_response IS DISTINCT FROM OLD.business_response
     AND NEW.business_response IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, project_id, message)
    SELECT ur.user_id, 'update_response', NEW.project_id,
           'Business responded on ' || v_code || ' — review required.'
      FROM public.user_roles ur WHERE ur.role = 'government';
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS notify_update_changed ON public.progress_updates;
CREATE TRIGGER notify_update_changed AFTER UPDATE ON public.progress_updates
  FOR EACH ROW EXECUTE FUNCTION public.tg_notify_update_changed();

-- Project-level events: reassignment request, assignment, unassignment.
CREATE OR REPLACE FUNCTION public.tg_notify_project_changed()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_owner uuid;
BEGIN
  IF NEW.reassignment_requested_at IS NOT NULL AND OLD.reassignment_requested_at IS NULL THEN
    INSERT INTO public.notifications (user_id, type, project_id, message)
    SELECT ur.user_id, 'reassignment_requested', NEW.id,
           'Reassignment requested for ' || NEW.project_code || '.'
      FROM public.user_roles ur WHERE ur.role = 'government';
  END IF;

  IF NEW.assigned_business_id IS NOT NULL
     AND NEW.assigned_business_id IS DISTINCT FROM OLD.assigned_business_id THEN
    SELECT owner_user_id INTO v_owner FROM public.businesses WHERE id = NEW.assigned_business_id;
    IF v_owner IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, type, project_id, message)
      VALUES (v_owner, 'project_assigned', NEW.id,
              'Project ' || NEW.project_code || ' has been assigned to you.');
    END IF;
  END IF;

  IF OLD.assigned_business_id IS NOT NULL AND NEW.assigned_business_id IS NULL THEN
    SELECT owner_user_id INTO v_owner FROM public.businesses WHERE id = OLD.assigned_business_id;
    IF v_owner IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, type, project_id, message)
      VALUES (v_owner, 'project_unassigned', NEW.id,
              'Project ' || NEW.project_code || ' has been unassigned for reassignment.');
    END IF;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS notify_project_changed ON public.projects;
CREATE TRIGGER notify_project_changed AFTER UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.tg_notify_project_changed();
