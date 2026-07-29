
-- =========================================================
-- departments catalog
-- =========================================================
CREATE TABLE IF NOT EXISTS public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code public.cer_department NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  review_period_days int NOT NULL DEFAULT 7,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.departments TO anon, authenticated;
GRANT ALL ON public.departments TO service_role;

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "departments read all" ON public.departments;
CREATE POLICY "departments read all" ON public.departments
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "departments gov manage" ON public.departments;
CREATE POLICY "departments gov manage" ON public.departments
  FOR ALL TO authenticated
  USING (private.has_role(auth.uid(),'government'))
  WITH CHECK (private.has_role(auth.uid(),'government'));

DROP TRIGGER IF EXISTS trg_departments_touch ON public.departments;
CREATE TRIGGER trg_departments_touch BEFORE UPDATE ON public.departments
  FOR EACH ROW EXECUTE FUNCTION public.tg_touch_updated_at();

INSERT INTO public.departments (code, name, description) VALUES
  ('environment_forest','Environment, Forest & Wildlife','Environmental & forestry projects (plantation, biodiversity).'),
  ('rural_development','Rural Development','Rural infrastructure, livelihood, community buildings.'),
  ('urban_local_bodies','Urban Local Bodies','Sanitation & waste management in urban areas.'),
  ('public_health_engineering','Public Health Engineering','Drinking water supply and related infrastructure.'),
  ('education','Education','School and educational-infrastructure projects.'),
  ('health_family_welfare','Health & Family Welfare','Healthcare projects and facilities.'),
  ('renewable_energy','Renewable Energy','Solar, wind and other renewable-energy projects.'),
  ('women_child_development','Women & Child Development','Women empowerment and child welfare projects.'),
  ('skill_development','Skill Development & Industrial Training','Skill and livelihood-development programmes.'),
  ('sports_youth_affairs','Sports & Youth Affairs','Sports infrastructure and youth projects.')
ON CONFLICT (code) DO NOTHING;

-- profiles.department_id
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL;

-- =========================================================
-- Category -> department mapping
-- =========================================================
CREATE OR REPLACE FUNCTION public.department_for_category(_cat public.cer_category)
RETURNS public.cer_department LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _cat::text
    WHEN 'Drinking Water' THEN 'public_health_engineering'
    WHEN 'Sanitation' THEN 'urban_local_bodies'
    WHEN 'Education' THEN 'education'
    WHEN 'Healthcare' THEN 'health_family_welfare'
    WHEN 'Environment & Plantation' THEN 'environment_forest'
    WHEN 'Skill Development' THEN 'skill_development'
    WHEN 'Rural Infrastructure' THEN 'rural_development'
    WHEN 'Renewable Energy' THEN 'renewable_energy'
    WHEN 'Community Buildings' THEN 'rural_development'
    WHEN 'Women Empowerment' THEN 'women_child_development'
    WHEN 'Livelihood Development' THEN 'skill_development'
    WHEN 'Waste Management' THEN 'urban_local_bodies'
    WHEN 'Biodiversity Conservation' THEN 'environment_forest'
    WHEN 'Sports Infrastructure' THEN 'sports_youth_affairs'
    WHEN 'Digital Infrastructure' THEN 'rural_development'
    ELSE 'rural_development'
  END::public.cer_department
$$;

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS owning_department public.cer_department;

UPDATE public.projects
   SET owning_department = public.department_for_category(category)
 WHERE owning_department IS NULL;

CREATE OR REPLACE FUNCTION public.tg_projects_set_owning_department()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.owning_department IS NULL OR (TG_OP='UPDATE' AND NEW.category IS DISTINCT FROM OLD.category) THEN
    NEW.owning_department := public.department_for_category(NEW.category);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_projects_owning_dept ON public.projects;
CREATE TRIGGER trg_projects_owning_dept
  BEFORE INSERT OR UPDATE OF category ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.tg_projects_set_owning_department();

-- =========================================================
-- progress_updates: review deadline & auto flag
-- =========================================================
ALTER TABLE public.progress_updates
  ADD COLUMN IF NOT EXISTS review_deadline timestamptz,
  ADD COLUMN IF NOT EXISTS auto_approved boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.tg_updates_set_review_deadline()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_days int := 7;
BEGIN
  IF NEW.review_deadline IS NULL THEN
    SELECT d.review_period_days INTO v_days
      FROM public.projects p
      JOIN public.departments d ON d.code = p.owning_department
     WHERE p.id = NEW.project_id;
    NEW.review_deadline := COALESCE(NEW.created_at, now()) + make_interval(days => COALESCE(v_days,7));
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_updates_review_deadline ON public.progress_updates;
CREATE TRIGGER trg_updates_review_deadline
  BEFORE INSERT ON public.progress_updates
  FOR EACH ROW EXECUTE FUNCTION public.tg_updates_set_review_deadline();

UPDATE public.progress_updates
   SET review_deadline = created_at + interval '7 days'
 WHERE review_deadline IS NULL;

-- =========================================================
-- progress_update_reviews
-- =========================================================
CREATE TABLE IF NOT EXISTS public.progress_update_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  update_id uuid NOT NULL REFERENCES public.progress_updates(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  department_code public.cer_department NOT NULL,
  reviewer_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action public.review_action NOT NULL,
  title text,
  comments text,
  response_deadline date,
  media_urls text[] DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.progress_update_reviews TO authenticated;
GRANT ALL ON public.progress_update_reviews TO service_role;

ALTER TABLE public.progress_update_reviews ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION private.department_of(_user_id uuid)
RETURNS public.cer_department LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT d.code
    FROM public.profiles p
    JOIN public.departments d ON d.id = p.department_id
   WHERE p.id = _user_id
$$;

CREATE OR REPLACE FUNCTION private.is_department_member(_user_id uuid, _dept public.cer_department)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
      JOIN public.departments d ON d.id = p.department_id
     WHERE p.id = _user_id AND d.code = _dept
  )
$$;

-- =========================================================
-- RLS extensions
-- =========================================================
DROP POLICY IF EXISTS "projects dept read own dept" ON public.projects;
CREATE POLICY "projects dept read own dept" ON public.projects
  FOR SELECT TO authenticated
  USING (
    private.has_role(auth.uid(),'department')
    AND owning_department = private.department_of(auth.uid())
  );

DROP POLICY IF EXISTS "updates dept read own dept" ON public.progress_updates;
CREATE POLICY "updates dept read own dept" ON public.progress_updates
  FOR SELECT TO authenticated
  USING (
    private.has_role(auth.uid(),'department')
    AND project_id IN (
      SELECT id FROM public.projects
       WHERE owning_department = private.department_of(auth.uid())
    )
  );

DROP POLICY IF EXISTS "reviews dept insert own dept" ON public.progress_update_reviews;
CREATE POLICY "reviews dept insert own dept" ON public.progress_update_reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    private.has_role(auth.uid(),'department')
    AND department_code = private.department_of(auth.uid())
    AND reviewer_user_id = auth.uid()
    AND action IN ('objection','info_request','comment')
  );

DROP POLICY IF EXISTS "reviews read for stakeholders" ON public.progress_update_reviews;
CREATE POLICY "reviews read for stakeholders" ON public.progress_update_reviews
  FOR SELECT TO authenticated
  USING (
    private.has_role(auth.uid(),'government')
    OR (
      private.has_role(auth.uid(),'department')
      AND department_code = private.department_of(auth.uid())
    )
    OR project_id IN (
      SELECT p.id FROM public.projects p
        JOIN public.businesses b ON p.assigned_business_id = b.id
       WHERE b.owner_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "reviews gov manage" ON public.progress_update_reviews;
CREATE POLICY "reviews gov manage" ON public.progress_update_reviews
  FOR ALL TO authenticated
  USING (private.has_role(auth.uid(),'government'))
  WITH CHECK (private.has_role(auth.uid(),'government'));

DROP POLICY IF EXISTS "notif dept insert" ON public.notifications;
CREATE POLICY "notif dept insert" ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (private.has_role(auth.uid(),'department'));

DROP POLICY IF EXISTS "status hist dept read" ON public.project_status_history;
CREATE POLICY "status hist dept read" ON public.project_status_history
  FOR SELECT TO authenticated
  USING (
    private.has_role(auth.uid(),'department')
    AND project_id IN (
      SELECT id FROM public.projects
       WHERE owning_department = private.department_of(auth.uid())
    )
  );

DROP POLICY IF EXISTS "businesses dept read linked" ON public.businesses;
CREATE POLICY "businesses dept read linked" ON public.businesses
  FOR SELECT TO authenticated
  USING (
    private.has_role(auth.uid(),'department')
    AND id IN (
      SELECT assigned_business_id FROM public.projects
       WHERE assigned_business_id IS NOT NULL
         AND owning_department = private.department_of(auth.uid())
    )
  );

-- =========================================================
-- handle_new_user with department linkage
-- =========================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_role public.app_role;
  v_dept_code public.cer_department;
  v_dept_id uuid;
BEGIN
  v_role := COALESCE((NEW.raw_user_meta_data->>'role')::public.app_role, 'business');

  IF NEW.raw_user_meta_data ? 'department_code' AND NEW.raw_user_meta_data->>'department_code' <> '' THEN
    BEGIN
      v_dept_code := (NEW.raw_user_meta_data->>'department_code')::public.cer_department;
      SELECT id INTO v_dept_id FROM public.departments WHERE code = v_dept_code;
    EXCEPTION WHEN others THEN v_dept_id := NULL; END;
  END IF;

  INSERT INTO public.profiles (id, full_name, org_name, phone, department_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name',''),
    NEW.raw_user_meta_data->>'org_name',
    NEW.raw_user_meta_data->>'phone',
    v_dept_id
  );

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, v_role)
    ON CONFLICT DO NOTHING;

  IF v_role = 'business' THEN
    INSERT INTO public.businesses (name, owner_user_id, contact_email)
    VALUES (
      COALESCE(NEW.raw_user_meta_data->>'org_name', NEW.raw_user_meta_data->>'full_name', 'My Company'),
      NEW.id,
      NEW.email
    );
  END IF;

  RETURN NEW;
END $$;

-- =========================================================
-- Auto-approval sweeper + pg_cron
-- =========================================================
CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE OR REPLACE FUNCTION private.run_auto_approvals()
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record; n int := 0;
BEGIN
  FOR r IN
    SELECT u.id, u.project_id, u.business_user_id, p.owning_department
      FROM public.progress_updates u
      JOIN public.projects p ON p.id = u.project_id
     WHERE u.verification_status = 'pending'
       AND u.review_deadline IS NOT NULL
       AND u.review_deadline < now()
       AND NOT EXISTS (
         SELECT 1 FROM public.progress_update_reviews r2
          WHERE r2.update_id = u.id
            AND r2.action IN ('objection','info_request')
       )
  LOOP
    UPDATE public.progress_updates
       SET verification_status = 'auto_approved',
           auto_approved = true,
           verified_at = now(),
           verifier_comment = COALESCE(verifier_comment,'Reviewed – No Objection (automatic)')
     WHERE id = r.id;

    INSERT INTO public.progress_update_reviews
      (update_id, project_id, department_code, reviewer_user_id, action, title, comments)
    VALUES
      (r.id, r.project_id, r.owning_department, NULL, 'auto_approved',
       'Reviewed – No Objection', 'No objection raised within the review period.');

    IF r.business_user_id IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, type, project_id, message)
      VALUES (r.business_user_id, 'update_auto_approved', r.project_id,
              'Your progress update was automatically approved (no objection raised within review period).');
    END IF;

    n := n + 1;
  END LOOP;
  RETURN n;
END $$;

DO $$
DECLARE jid int;
BEGIN
  SELECT jobid INTO jid FROM cron.job WHERE jobname = 'cer_auto_approvals';
  IF jid IS NOT NULL THEN PERFORM cron.unschedule(jid); END IF;
  PERFORM cron.schedule('cer_auto_approvals','*/15 * * * *',$sql$SELECT private.run_auto_approvals();$sql$);
END $$;
