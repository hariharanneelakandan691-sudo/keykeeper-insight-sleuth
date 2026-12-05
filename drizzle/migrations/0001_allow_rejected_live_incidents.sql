ALTER TABLE public.sentinel_live_incidents DROP CONSTRAINT sentinel_live_incidents_status_check;
ALTER TABLE public.sentinel_live_incidents ADD CONSTRAINT sentinel_live_incidents_status_check
  CHECK (status IN ('investigating', 'ready', 'failed', 'recovery_pending', 'dispatched', 'verifying', 'recovery_failed', 'resolved', 'rejected'));