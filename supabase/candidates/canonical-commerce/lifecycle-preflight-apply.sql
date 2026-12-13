-- Candidate extension, install only after exact existing lifecycle and Commerce.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $extend$
DECLARE fn regprocedure:='gasbola_private.platform_club_suspension_preflight(uuid)'::regprocedure;
 baseline text:='464f714b678a6afe65ec8ae25b2c4eb2'; src text; definition text;
 anchor text:=') checks FROM public.clubs c';
 replacement text:=')||gasbola_private.commerce_lifecycle_obligations(c.id) checks FROM public.clubs c';
BEGIN
 SELECT prosrc,pg_get_functiondef(oid) INTO src,definition FROM pg_proc WHERE oid=fn;
 IF md5(src) IS DISTINCT FROM baseline OR to_regprocedure('gasbola_private.commerce_lifecycle_obligations(uuid)') IS NULL
  OR length(src)-length(replace(src,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'COMMERCE_PREFLIGHT_BASELINE_CHANGED'; END IF;
 EXECUTE replace(definition,anchor,replacement);
 IF (SELECT prosrc FROM pg_proc WHERE oid=fn) IS DISTINCT FROM replace(src,anchor,replacement) THEN RAISE EXCEPTION 'COMMERCE_PREFLIGHT_EXTENSION_MISMATCH'; END IF;
END $extend$;
COMMIT;
