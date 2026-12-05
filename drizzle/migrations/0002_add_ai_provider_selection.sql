ALTER TABLE public.sentinel_settings
  ADD COLUMN ai_provider text NOT NULL DEFAULT 'gemini';

UPDATE public.sentinel_settings
SET ai_provider = 'adaption'
WHERE adaption_key_encrypted IS NOT NULL;

ALTER TABLE public.sentinel_settings
  ADD CONSTRAINT sentinel_settings_ai_provider_check
  CHECK (ai_provider IN ('adaption', 'gemini'));

COMMENT ON COLUMN public.sentinel_settings.adaption_key_encrypted IS 'DEPRECATED: Adaption now uses the server-only ADAPTION_API_KEY secret; retained for migration history and no longer read by the application.';