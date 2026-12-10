BEGIN;
SET LOCAL lock_timeout='5s';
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
  IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass(rel) AND tgname='aa_lifecycle_write_fence') THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_EXISTS: %',rel; END IF;
  EXECUTE format('CREATE TRIGGER aa_lifecycle_write_fence BEFORE INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_club_row_fence()',to_regclass(rel));
 END LOOP;
END $fence$;
COMMIT;
