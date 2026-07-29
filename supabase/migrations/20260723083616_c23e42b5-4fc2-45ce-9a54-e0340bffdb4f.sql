
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'department';
ALTER TYPE public.verification_status ADD VALUE IF NOT EXISTS 'auto_approved';

DO $$ BEGIN
  CREATE TYPE public.cer_department AS ENUM (
    'environment_forest','rural_development','urban_local_bodies',
    'public_health_engineering','education','health_family_welfare',
    'renewable_energy','women_child_development','skill_development',
    'sports_youth_affairs'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.review_action AS ENUM (
    'objection','info_request','comment','auto_approved'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
