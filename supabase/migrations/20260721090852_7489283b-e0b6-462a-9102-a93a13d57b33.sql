
-- ================================
-- ENUMS
-- ================================
CREATE TYPE public.app_role AS ENUM ('government', 'business');

CREATE TYPE public.haryana_district AS ENUM (
  'Ambala','Bhiwani','Charkhi Dadri','Faridabad','Fatehabad','Gurugram',
  'Hisar','Jhajjar','Jind','Kaithal','Karnal','Kurukshetra','Mahendragarh',
  'Nuh','Palwal','Panchkula','Panipat','Rewari','Rohtak','Sirsa','Sonipat','Yamunanagar'
);

CREATE TYPE public.cer_category AS ENUM (
  'Drinking Water','Sanitation','Education','Healthcare','Environment & Plantation',
  'Skill Development','Rural Infrastructure','Renewable Energy','Community Buildings',
  'Women Empowerment','Livelihood Development','Waste Management','Biodiversity Conservation',
  'Sports Infrastructure','Digital Infrastructure'
);

CREATE TYPE public.proposal_source AS ENUM ('government','business','community');
CREATE TYPE public.approval_status AS ENUM ('under_approval','approved','rejected');
CREATE TYPE public.project_status AS ENUM ('proposed','approved','assigned','in_progress','completed','archived');

CREATE TYPE public.milestone_kind AS ENUM (
  'Project Assigned','Site Handover','Work Started','Procurement Completed',
  'Construction Started','25% Complete','50% Complete','75% Complete',
  'Work Completed','Final Inspection','Project Closed'
);

CREATE TYPE public.verification_status AS ENUM ('pending','approved','rejected','info_requested');

-- ================================
-- PROFILES
-- ================================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  org_name TEXT,
  phone TEXT,
  district public.haryana_district,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles read all authenticated" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "profiles update own" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles insert own" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- ================================
-- USER ROLES
-- ================================
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "roles read own" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

-- ================================
-- BUSINESSES
-- ================================
CREATE TABLE public.businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  districts public.haryana_district[] NOT NULL DEFAULT '{}',
  contact_email TEXT,
  contact_phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.businesses TO authenticated;
GRANT ALL ON public.businesses TO service_role;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "businesses gov read all" ON public.businesses FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'government') OR owner_user_id = auth.uid());
CREATE POLICY "businesses owner manage" ON public.businesses FOR ALL TO authenticated
  USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
CREATE POLICY "businesses gov manage" ON public.businesses FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'government')) WITH CHECK (public.has_role(auth.uid(),'government'));

-- ================================
-- PROJECTS
-- ================================
CREATE SEQUENCE IF NOT EXISTS public.project_code_seq;

CREATE TABLE public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category public.cer_category NOT NULL,
  district public.haryana_district NOT NULL,
  village_town TEXT,
  gps_lat NUMERIC,
  gps_lng NUMERIC,
  estimated_budget NUMERIC NOT NULL DEFAULT 0,
  allocated_budget NUMERIC NOT NULL DEFAULT 0,
  proposal_source public.proposal_source NOT NULL DEFAULT 'government',
  approval_status public.approval_status NOT NULL DEFAULT 'under_approval',
  pending_department TEXT,
  project_status public.project_status NOT NULL DEFAULT 'proposed',
  government_department TEXT,
  expected_completion DATE,
  assigned_business_id UUID REFERENCES public.businesses(id) ON DELETE SET NULL,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  archived_at TIMESTAMPTZ
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects TO authenticated;
GRANT ALL ON public.projects TO service_role;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "projects gov full" ON public.projects FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'government'))
  WITH CHECK (public.has_role(auth.uid(),'government'));

CREATE POLICY "projects business read assigned" ON public.projects FOR SELECT TO authenticated
  USING (
    assigned_business_id IN (SELECT id FROM public.businesses WHERE owner_user_id = auth.uid())
  );

-- Trigger for project_code + updated_at
CREATE OR REPLACE FUNCTION public.set_project_code()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.project_code IS NULL OR NEW.project_code = '' THEN
    NEW.project_code := 'CER-HR-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.project_code_seq')::text, 5, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.tg_touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

CREATE TRIGGER projects_set_code BEFORE INSERT ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.set_project_code();
CREATE TRIGGER projects_touch BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.tg_touch_updated_at();

-- Archive when completed
CREATE OR REPLACE FUNCTION public.tg_projects_archive()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.project_status = 'completed' AND OLD.project_status <> 'completed' THEN
    NEW.archived_at := now();
    NEW.project_status := 'archived';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER projects_archive BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.tg_projects_archive();

-- ================================
-- PROGRESS UPDATES
-- ================================
CREATE TABLE public.progress_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  business_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  milestone public.milestone_kind NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  progress_percent INT NOT NULL DEFAULT 0,
  update_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  verification_status public.verification_status NOT NULL DEFAULT 'pending',
  verified_by UUID REFERENCES auth.users(id),
  verified_at TIMESTAMPTZ,
  verifier_comment TEXT,
  media_urls TEXT[] NOT NULL DEFAULT '{}'
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.progress_updates TO authenticated;
GRANT ALL ON public.progress_updates TO service_role;
ALTER TABLE public.progress_updates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "updates gov full" ON public.progress_updates FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'government'))
  WITH CHECK (public.has_role(auth.uid(),'government'));

CREATE POLICY "updates business read own project" ON public.progress_updates FOR SELECT TO authenticated
  USING (project_id IN (
    SELECT p.id FROM public.projects p
    JOIN public.businesses b ON p.assigned_business_id = b.id
    WHERE b.owner_user_id = auth.uid()
  ));

CREATE POLICY "updates business insert own project" ON public.progress_updates FOR INSERT TO authenticated
  WITH CHECK (
    business_user_id = auth.uid() AND
    project_id IN (
      SELECT p.id FROM public.projects p
      JOIN public.businesses b ON p.assigned_business_id = b.id
      WHERE b.owner_user_id = auth.uid()
    )
  );

-- ================================
-- NOTIFICATIONS
-- ================================
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif own" ON public.notifications FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "notif gov insert" ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'government'));

-- ================================
-- NEW USER TRIGGER — create profile, default role from metadata
-- ================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_role public.app_role;
BEGIN
  INSERT INTO public.profiles (id, full_name, org_name, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name',''),
    NEW.raw_user_meta_data->>'org_name',
    NEW.raw_user_meta_data->>'phone'
  );

  v_role := COALESCE((NEW.raw_user_meta_data->>'role')::public.app_role, 'business');
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, v_role)
    ON CONFLICT DO NOTHING;

  -- Auto-create a business record for business signups
  IF v_role = 'business' THEN
    INSERT INTO public.businesses (name, owner_user_id, contact_email)
    VALUES (
      COALESCE(NEW.raw_user_meta_data->>'org_name', NEW.raw_user_meta_data->>'full_name', 'My Company'),
      NEW.id,
      NEW.email
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
