-- A whole meal plan (about 28 dishes) plus corrections in one day: 40 photos per person, was 10.
-- The limit for all accounts together stays at 60.
CREATE OR REPLACE FUNCTION public.claim_ai_usage(p_kind text) RETURNS text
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
  WHEN 'photo' THEN v_user_limit := 40; v_global_limit := 60;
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
