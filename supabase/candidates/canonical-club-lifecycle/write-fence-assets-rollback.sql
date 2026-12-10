BEGIN;
SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN IF EXISTS(SELECT 1 FROM public.clubs WHERE status='SUSPENDED') THEN RAISE EXCEPTION 'SUSPENDED_CLUBS_EXIST_DISABLE_AND_REPAIR_FORWARD'; END IF; END $guard$;
DO $fence$
DECLARE rel text;
BEGIN
 FOREACH rel IN ARRAY ARRAY['gasbola_private.identity_media_slots',
 'gasbola_private.club_business_drafts',
 'gasbola_private.creative_projects',
 'gasbola_private.club_merchant_reference_registry',
 'gasbola_private.club_merchant_reviews',
 'gasbola_private.club_merchant_submissions',
 'gasbola_private.dana_referral_requests',
 'gasbola_private.squad_logo_slots'] LOOP
  IF to_regclass(rel) IS NULL THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_TABLE_MISSING: %',rel; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass(rel) AND attname='club_id' AND atttypid='uuid'::regtype AND NOT attisdropped) THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_SCOPE_CHANGED: %',rel; END IF;
  EXECUTE format('DROP TRIGGER aa_lifecycle_write_fence ON %s',to_regclass(rel));
 END LOOP;
END $fence$;
COMMIT;
