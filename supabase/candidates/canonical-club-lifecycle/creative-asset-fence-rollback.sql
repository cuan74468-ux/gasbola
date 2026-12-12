BEGIN;
SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN IF EXISTS(SELECT 1 FROM public.clubs WHERE status='SUSPENDED') THEN RAISE EXCEPTION 'SUSPENDED_CLUBS_EXIST_DISABLE_AND_REPAIR_FORWARD'; END IF; END $guard$;
DROP TRIGGER aa_lifecycle_creative_asset_fence ON gasbola_private.creative_assets;
DROP FUNCTION gasbola_private.lifecycle_creative_asset_fence();
COMMIT;
