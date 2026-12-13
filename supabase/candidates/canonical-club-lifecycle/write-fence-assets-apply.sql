BEGIN;
SET LOCAL lock_timeout='5s';
-- GROUP identity BEGIN
DO $fence$
DECLARE rel text;
BEGIN
 FOREACH rel IN ARRAY ARRAY['gasbola_private.identity_media_slots'] LOOP
  IF to_regclass(rel) IS NULL THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_TABLE_MISSING: %',rel; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass(rel) AND attname='club_id' AND atttypid='uuid'::regtype AND NOT attisdropped) THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_SCOPE_CHANGED: %',rel; END IF;
  IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass(rel) AND tgname='aa_lifecycle_write_fence') THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_EXISTS: %',rel; END IF;
  EXECUTE format('CREATE TRIGGER aa_lifecycle_write_fence BEFORE INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_club_row_fence()',to_regclass(rel));
 END LOOP;
END $fence$;
-- GROUP identity END
-- GROUP business BEGIN
DO $fence$
DECLARE rel text;
BEGIN
 FOREACH rel IN ARRAY ARRAY['gasbola_private.club_business_drafts'] LOOP
  IF to_regclass(rel) IS NULL THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_TABLE_MISSING: %',rel; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass(rel) AND attname='club_id' AND atttypid='uuid'::regtype AND NOT attisdropped) THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_SCOPE_CHANGED: %',rel; END IF;
  IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass(rel) AND tgname='aa_lifecycle_write_fence') THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_EXISTS: %',rel; END IF;
  EXECUTE format('CREATE TRIGGER aa_lifecycle_write_fence BEFORE INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_club_row_fence()',to_regclass(rel));
 END LOOP;
END $fence$;
-- GROUP business END
-- GROUP commercial BEGIN
DO $fence$
DECLARE rel text;
BEGIN
 FOREACH rel IN ARRAY ARRAY['gasbola_private.club_merchant_reference_registry',
 'gasbola_private.club_merchant_reviews',
 'gasbola_private.club_merchant_submissions',
 'gasbola_private.dana_referral_requests'] LOOP
  IF to_regclass(rel) IS NULL THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_TABLE_MISSING: %',rel; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass(rel) AND attname='club_id' AND atttypid='uuid'::regtype AND NOT attisdropped) THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_SCOPE_CHANGED: %',rel; END IF;
  IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass(rel) AND tgname='aa_lifecycle_write_fence') THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_EXISTS: %',rel; END IF;
  EXECUTE format('CREATE TRIGGER aa_lifecycle_write_fence BEFORE INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_club_row_fence()',to_regclass(rel));
 END LOOP;
END $fence$;
-- GROUP commercial END
-- GROUP creative BEGIN
DO $fence$
DECLARE rel text;
BEGIN
 FOREACH rel IN ARRAY ARRAY['gasbola_private.creative_projects'] LOOP
  IF to_regclass(rel) IS NULL THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_TABLE_MISSING: %',rel; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass(rel) AND attname='club_id' AND atttypid='uuid'::regtype AND NOT attisdropped) THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_SCOPE_CHANGED: %',rel; END IF;
  IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass(rel) AND tgname='aa_lifecycle_write_fence') THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_EXISTS: %',rel; END IF;
  EXECUTE format('CREATE TRIGGER aa_lifecycle_write_fence BEFORE INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_club_row_fence()',to_regclass(rel));
 END LOOP;
END $fence$;
-- GROUP creative END
-- GROUP squad BEGIN
DO $fence$
DECLARE rel text;
BEGIN
 FOREACH rel IN ARRAY ARRAY['gasbola_private.squad_logo_slots'] LOOP
  IF to_regclass(rel) IS NULL THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_TABLE_MISSING: %',rel; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass(rel) AND attname='club_id' AND atttypid='uuid'::regtype AND NOT attisdropped) THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_SCOPE_CHANGED: %',rel; END IF;
  IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass(rel) AND tgname='aa_lifecycle_write_fence') THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_EXISTS: %',rel; END IF;
  EXECUTE format('CREATE TRIGGER aa_lifecycle_write_fence BEFORE INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_club_row_fence()',to_regclass(rel));
 END LOOP;
END $fence$;
-- GROUP squad END
COMMIT;
