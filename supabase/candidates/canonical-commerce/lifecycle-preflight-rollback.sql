-- Remove the extension before Commerce rollback; refuse unexpected definitions.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $restore$
DECLARE fn regprocedure:='gasbola_private.platform_club_suspension_preflight(uuid)'::regprocedure;
 baseline text:='464f714b678a6afe65ec8ae25b2c4eb2'; src text; definition text;
 anchor text:=') checks FROM public.clubs c';
 replacement text:=')||gasbola_private.commerce_lifecycle_obligations(c.id) checks FROM public.clubs c';
BEGIN
 SELECT prosrc,pg_get_functiondef(oid) INTO src,definition FROM pg_proc WHERE oid=fn;
 IF length(src)-length(replace(src,replacement,''))<>length(replacement)
  OR md5(replace(src,replacement,anchor)) IS DISTINCT FROM baseline THEN RAISE EXCEPTION 'COMMERCE_PREFLIGHT_ROLLBACK_BASELINE_CHANGED'; END IF;
 EXECUTE replace(definition,replacement,anchor);
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid=fn) IS DISTINCT FROM baseline THEN RAISE EXCEPTION 'COMMERCE_PREFLIGHT_ROLLBACK_MISMATCH'; END IF;
END $restore$;
COMMIT;
