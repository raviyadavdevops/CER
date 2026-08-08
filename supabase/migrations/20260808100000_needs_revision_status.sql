-- "Request modifications" now moves a proposal into a distinct review state
-- instead of silently logging a note. Add the enum value so the app can set it.
-- (Rejected proposals stay 'rejected' but become reopenable + visible in the UI.)
ALTER TYPE public.approval_status ADD VALUE IF NOT EXISTS 'needs_revision';

-- New audit-trail actions: reopen a rejected proposal, resubmit a revised one.
ALTER TYPE public.status_change_action ADD VALUE IF NOT EXISTS 'reopen';
ALTER TYPE public.status_change_action ADD VALUE IF NOT EXISTS 'resubmit';
