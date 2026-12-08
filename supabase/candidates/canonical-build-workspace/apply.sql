BEGIN;
SET LOCAL lock_timeout='5s';
CREATE OR REPLACE FUNCTION gasbola_private.business_draft_actor(p_club uuid,p_write boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=gasbola_private.workspace_read_actor();
BEGIN
 IF gasbola_private.migrated_demo_snapshot()->>'available'='true' THEN RAISE EXCEPTION 'DEMO_READ_ONLY' USING ERRCODE='42501';END IF;
 IF p_write THEN
 PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status IN ('APPROVED','PENDING') AND m.user_id=actor AND m.role='OWNER' AND m.status=c.status FOR SHARE OF c,m;
 ELSE
 PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status IN ('APPROVED','PENDING') AND m.user_id=actor AND m.role='OWNER' AND m.status=c.status;
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN actor;
END $$;
COMMIT;
