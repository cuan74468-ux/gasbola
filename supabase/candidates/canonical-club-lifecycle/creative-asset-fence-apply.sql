BEGIN;
SET LOCAL lock_timeout='5s';
-- Candidate only. Guard metadata with derived parent scope; never manipulate storage.objects.
DO $guard$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='gasbola_private.creative_assets'::regclass AND conname='creative_assets_project_id_fkey' AND confrelid='gasbola_private.creative_projects'::regclass AND confdeltype='r') THEN RAISE EXCEPTION 'CREATIVE_ASSET_PARENT_CHANGED'; END IF;
END $guard$;
CREATE FUNCTION gasbola_private.lifecycle_creative_asset_fence()
RETURNS trigger LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
DECLARE old_project uuid; new_project uuid; pid uuid; cid uuid; club_status text;
BEGIN
 IF TG_OP<>'INSERT' THEN old_project:=OLD.project_id; END IF;
 IF TG_OP<>'DELETE' THEN new_project:=NEW.project_id; END IF;
 IF NOT pg_try_advisory_xact_lock_shared(20261210,1801) THEN RAISE EXCEPTION 'CLUB_LIFECYCLE_BUSY' USING ERRCODE='55P03'; END IF;
 FOR pid IN SELECT DISTINCT x FROM unnest(ARRAY[old_project,new_project]) x WHERE x IS NOT NULL ORDER BY x LOOP
  SELECT p.club_id INTO cid FROM gasbola_private.creative_projects p WHERE p.id=pid FOR SHARE NOWAIT;
  IF NOT FOUND THEN RAISE EXCEPTION 'CREATIVE_PROJECT_SCOPE_MISSING' USING ERRCODE='23503'; END IF;
  IF cid IS NOT NULL THEN
   SELECT c.status INTO club_status FROM public.clubs c WHERE c.id=cid FOR KEY SHARE NOWAIT;
   IF NOT FOUND THEN RAISE EXCEPTION 'CLUB_SCOPE_MISSING' USING ERRCODE='23503'; END IF;
   IF club_status='SUSPENDED' THEN RAISE EXCEPTION 'CLUB_SUSPENDED_READ_ONLY' USING ERRCODE='42501'; END IF;
  END IF;
 END LOOP;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $body$;
REVOKE ALL ON FUNCTION gasbola_private.lifecycle_creative_asset_fence() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER aa_lifecycle_creative_asset_fence BEFORE INSERT OR UPDATE OR DELETE ON gasbola_private.creative_assets FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_creative_asset_fence();
COMMIT;
