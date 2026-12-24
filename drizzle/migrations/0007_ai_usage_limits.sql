-- Daily limits for paid AI calls. Rows are written only by claim_ai_usage, so an account
-- cannot reset its own limit by deleting imports or photos.
CREATE TABLE public.ai_usage_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK (kind IN ('import','photo')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_usage_recent ON public.ai_usage_events(kind, created_at DESC);
ALTER TABLE public.ai_usage_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_usage_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.ai_usage_events TO service_role;

-- Returns 'ok' and records the call, or 'user_limit' / 'global_limit' and records nothing.
CREATE FUNCTION public.claim_ai_usage(p_kind text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
 v_owner uuid := auth.uid();
 v_user_limit integer;
 v_global_limit integer;
 v_since timestamptz := now() - interval '24 hours';
BEGIN
 IF v_owner IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
 CASE p_kind
  WHEN 'import' THEN v_user_limit := 3; v_global_limit := 20;
  WHEN 'photo' THEN v_user_limit := 10; v_global_limit := 60;
  ELSE RAISE EXCEPTION 'unknown kind';
 END CASE;
 -- One claim at a time, so parallel requests cannot pass the limit together.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('chaps_ai_usage'));
 IF (SELECT count(*) FROM public.ai_usage_events WHERE kind = p_kind AND owner_id = v_owner AND created_at > v_since) >= v_user_limit THEN
  RETURN 'user_limit';
 END IF;
 IF (SELECT count(*) FROM public.ai_usage_events WHERE kind = p_kind AND created_at > v_since) >= v_global_limit THEN
  RETURN 'global_limit';
 END IF;
 INSERT INTO public.ai_usage_events(owner_id, kind) VALUES (v_owner, p_kind);
 RETURN 'ok';
END; $$;
REVOKE ALL ON FUNCTION public.claim_ai_usage(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_ai_usage(text) TO authenticated;
