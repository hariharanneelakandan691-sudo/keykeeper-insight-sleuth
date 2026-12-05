ALTER TABLE public.sentinel_live_incidents
  ADD COLUMN severity text,
  ADD COLUMN approved_by uuid,
  ADD COLUMN approved_via text,
  ADD COLUMN rejected_at timestamp with time zone,
  ADD COLUMN rejected_by uuid;

COMMENT ON COLUMN public.sentinel_live_incidents.severity IS 'Server-derived from telemetry: MAJOR, MINOR, or NULL for legacy incidents.';
COMMENT ON COLUMN public.sentinel_live_incidents.approved_by IS 'Signed-in user who approved recovery; NULL for automatic minor recovery.';
COMMENT ON COLUMN public.sentinel_live_incidents.approved_via IS 'Approval source: automatic_minor or signed_in_user.';

DROP INDEX IF EXISTS public.sentinel_one_active_incident;
CREATE UNIQUE INDEX sentinel_one_active_incident
  ON public.sentinel_live_incidents (user_id)
  WHERE status NOT IN ('resolved', 'rejected');

CREATE OR REPLACE FUNCTION public.sentinel_finish_live_investigation(
  incident_id uuid,
  owner_id uuid,
  investigation_ok boolean,
  result_diagnosis text,
  result_model text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE current_severity text;
BEGIN
  INSERT INTO public.sentinel_settings (user_id, pending_recovery)
    VALUES (owner_id, false)
    ON CONFLICT (user_id) DO NOTHING;
  PERFORM 1 FROM public.sentinel_settings WHERE user_id = owner_id FOR UPDATE;

  SELECT severity INTO current_severity
    FROM public.sentinel_live_incidents
    WHERE id = incident_id AND user_id = owner_id AND status = 'investigating'
    FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;

  IF current_severity = 'MINOR' AND investigation_ok THEN
    UPDATE public.sentinel_live_incidents SET
      status = 'recovery_pending', diagnosis = result_diagnosis, model = result_model,
      approved_at = now(), approved_by = NULL, approved_via = 'automatic_minor',
      rejected_at = NULL, rejected_by = NULL, execution_message = '', updated_at = now()
      WHERE id = incident_id;
    UPDATE public.sentinel_settings SET pending_recovery = true WHERE user_id = owner_id;
  ELSIF current_severity = 'MINOR' THEN
    UPDATE public.sentinel_live_incidents SET
      status = 'failed', diagnosis = result_diagnosis, model = result_model,
      approved_at = NULL, approved_by = NULL, approved_via = NULL, updated_at = now()
      WHERE id = incident_id;
  ELSE
    -- Major incidents stay manually approvable even when AI investigation fails.
    UPDATE public.sentinel_live_incidents SET
      status = 'ready', diagnosis = result_diagnosis, model = result_model,
      approved_at = NULL, approved_by = NULL, approved_via = NULL, updated_at = now()
      WHERE id = incident_id;
  END IF;
  RETURN true;
END
$function$;

REVOKE ALL ON FUNCTION public.sentinel_finish_live_investigation(uuid, uuid, boolean, text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sentinel_finish_live_investigation(uuid, uuid, boolean, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.sentinel_escalate_minor_incident(
  owner_id uuid,
  new_evidence jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE target_id uuid; previous_status text;
BEGIN
  INSERT INTO public.sentinel_settings (user_id, pending_recovery)
    VALUES (owner_id, false)
    ON CONFLICT (user_id) DO NOTHING;
  PERFORM 1 FROM public.sentinel_settings WHERE user_id = owner_id FOR UPDATE;

  SELECT id, status INTO target_id, previous_status
    FROM public.sentinel_live_incidents
    WHERE user_id = owner_id AND severity = 'MINOR' AND status NOT IN ('resolved', 'rejected')
    FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;

  UPDATE public.sentinel_live_incidents SET
    severity = 'MAJOR', evidence = new_evidence, status = 'investigating',
    diagnosis = CASE WHEN previous_status = 'investigating' THEN diagnosis ELSE '' END,
    model = CASE WHEN previous_status = 'investigating' THEN model ELSE '' END,
    investigation_expires_at = CASE WHEN previous_status = 'investigating' THEN investigation_expires_at ELSE now() + interval '2 minutes' END,
    approved_at = NULL, approved_by = NULL, approved_via = NULL,
    rejected_at = NULL, rejected_by = NULL, resolved_at = NULL,
    execution_reported_at = NULL,
    execution_message = CASE WHEN previous_status IN ('dispatched', 'verifying')
      THEN 'Severity escalated to MAJOR during automatic recovery. Any further recovery requires signed-in approval.'
      ELSE '' END,
    updated_at = now()
    WHERE id = target_id;
  UPDATE public.sentinel_settings SET pending_recovery = false WHERE user_id = owner_id;

  -- An already-running provider chain finishes once and reads the escalated severity atomically.
  IF previous_status = 'investigating' THEN RETURN NULL; END IF;
  RETURN target_id;
END
$function$;

REVOKE ALL ON FUNCTION public.sentinel_escalate_minor_incident(uuid, jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sentinel_escalate_minor_incident(uuid, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.sentinel_approve_live_recovery(incident_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE owner_id uuid := auth.uid(); changed uuid;
BEGIN
  IF owner_id IS NULL THEN RETURN false; END IF;
  PERFORM 1 FROM public.sentinel_settings WHERE user_id = owner_id FOR UPDATE;
  UPDATE public.sentinel_live_incidents SET
    status = 'recovery_pending', approved_at = now(), approved_by = owner_id,
    approved_via = 'signed_in_user', execution_message = '', updated_at = now()
    WHERE id = incident_id AND user_id = owner_id
      AND severity IS DISTINCT FROM 'MINOR'
      AND status IN ('ready', 'failed', 'recovery_failed')
    RETURNING id INTO changed;
  IF changed IS NULL THEN RETURN false; END IF;
  UPDATE public.sentinel_settings SET pending_recovery = true WHERE user_id = owner_id;
  RETURN true;
END
$function$;

CREATE OR REPLACE FUNCTION public.sentinel_reject_live_incident(incident_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE owner_id uuid := auth.uid(); changed uuid;
BEGIN
  IF owner_id IS NULL THEN RETURN false; END IF;
  PERFORM 1 FROM public.sentinel_settings WHERE user_id = owner_id FOR UPDATE;
  UPDATE public.sentinel_live_incidents SET
    status = 'rejected', rejected_at = now(), rejected_by = owner_id,
    execution_message = 'Rejected by a signed-in user. Closed with no further recovery action.',
    updated_at = now()
    WHERE id = incident_id AND user_id = owner_id
      AND severity IS DISTINCT FROM 'MINOR'
      AND status IN ('ready', 'failed', 'recovery_failed')
    RETURNING id INTO changed;
  IF changed IS NULL THEN RETURN false; END IF;
  UPDATE public.sentinel_settings SET pending_recovery = false WHERE user_id = owner_id;
  RETURN true;
END
$function$;

REVOKE ALL ON FUNCTION public.sentinel_reject_live_incident(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.sentinel_reject_live_incident(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.sentinel_consume_live_recovery(owner_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE pending boolean; command_id uuid;
BEGIN
  SELECT pending_recovery INTO pending FROM public.sentinel_settings WHERE user_id = owner_id FOR UPDATE;
  IF pending IS DISTINCT FROM true THEN RETURN NULL; END IF;
  UPDATE public.sentinel_live_incidents SET status = 'dispatched', dispatched_at = now(), updated_at = now()
    WHERE user_id = owner_id AND status = 'recovery_pending'
      AND (approved_via IN ('automatic_minor', 'signed_in_user') OR (approved_via IS NULL AND approved_at IS NOT NULL))
    RETURNING id INTO command_id;
  UPDATE public.sentinel_settings SET pending_recovery = false WHERE user_id = owner_id;
  RETURN command_id;
END
$function$;