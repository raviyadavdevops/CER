-- "Close / Decline" an assigned project: the authority terminates it, the
-- business is unassigned, and it is marked Rejected (reopenable). Recorded in
-- the audit trail as its own action.
ALTER TYPE public.status_change_action ADD VALUE IF NOT EXISTS 'decline';
