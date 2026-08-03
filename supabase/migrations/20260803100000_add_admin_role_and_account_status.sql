-- Account approval flow — part 1 of 2: enum additions.
--
-- New enum values cannot be referenced in the same transaction that adds them,
-- so the 'admin' role and the account_status type live in their own migration,
-- separate from the policies/functions in part 2 that use them.

ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'admin';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'account_status') THEN
    CREATE TYPE public.account_status AS ENUM ('pending', 'approved', 'rejected');
  END IF;
END $$;
