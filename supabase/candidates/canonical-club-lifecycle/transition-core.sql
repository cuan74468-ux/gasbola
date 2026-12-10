BEGIN;
SET LOCAL lock_timeout='5s';
-- WIP transition core: keep fenced. No status constraint expansion or activation.
-- Do not ship until all writer paths are serialized and lifecycle CI is complete.
DO $guard$ BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.integration_admin_actor()'::regprocedure) IS DISTINCT FROM 'dbfde631806cda2afb88be03c4feabfe'
 OR (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.platform_club_suspension_preflight(uuid)'::regprocedure) IS DISTINCT FROM '464f714b678a6afe65ec8ae25b2c4eb2'
 OR (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.request_club(uuid,uuid,text,text,text,text,integer,text,text,text)'::regprocedure) IS DISTINCT FROM 'c923f60c452e16c9fc98365ae2f0ac6b'
 OR (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.matchday_recovery_reserve(text,jsonb)'::regprocedure) IS DISTINCT FROM '945e8006acae245811837ff78b320588'
 OR (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.matchday_recovery_execute(text,jsonb)'::regprocedure) IS DISTINCT FROM 'b203affcf172652cb5f86780fde93c0b'
 THEN RAISE EXCEPTION 'CLUB_LIFECYCLE_BASELINE_CHANGED'; END IF;
 IF to_regprocedure('gasbola_private.transition_platform_club(uuid,uuid,bigint,text,text)') IS NOT NULL OR to_regprocedure('public.transition_platform_club(uuid,uuid,bigint,text,text)') IS NOT NULL THEN RAISE EXCEPTION 'CLUB_LIFECYCLE_EXISTS'; END IF;
END $guard$;
CREATE FUNCTION gasbola_private.transition_platform_club(p_club uuid,p_request uuid,p_revision bigint,p_action text,p_reason text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); c public.clubs%ROWTYPE; prior gasbola_private.attendance_requests%ROWTYPE; intent jsonb; previous jsonb; receipt jsonb; preflight jsonb; target text; why text:=btrim(p_reason); invites_revoked integer;
BEGIN
 IF p_club IS NULL OR p_request IS NULL OR p_revision IS NULL OR p_revision<0 OR p_action IS NULL OR p_action NOT IN ('SUSPEND','REACTIVATE') OR why IS NULL OR char_length(why) NOT BETWEEN 3 AND 180 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 PERFORM 1 FROM gasbola_private.platform_admins WHERE user_id=actor AND active FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||':platform-club-lifecycle:'||p_request::text,0));
 intent:=jsonb_build_object('action','PLATFORM_CLUB_'||p_action,'club',p_club,'revision',p_revision,'reason',why);
 SELECT * INTO prior FROM gasbola_private.attendance_requests WHERE actor_id=actor AND request_id=p_request;
 IF FOUND THEN
  IF prior.club_id<>p_club OR prior.payload IS DISTINCT FROM intent OR prior.result IS NULL THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
  RETURN prior.result;
 END IF;
 -- Acquire the same recovery gate exclusively before the club row, never wait on active operations.
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'READ_COMMITTED_REQUIRED' USING ERRCODE='55000'; END IF;
 IF NOT pg_try_advisory_xact_lock(20261210,1801) THEN RAISE EXCEPTION 'RECOVERY_BUSY' USING ERRCODE='55P03'; END IF;
 SELECT * INTO c FROM public.clubs WHERE id=p_club AND workspace_kind='REGULAR' FOR UPDATE NOWAIT;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF c.revision<>p_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001'; END IF;
 IF (p_action='SUSPEND' AND c.status<>'APPROVED') OR (p_action='REACTIVATE' AND c.status<>'SUSPENDED') THEN RAISE EXCEPTION 'INVALID_STATE' USING ERRCODE='55000'; END IF;
 -- Do not cancel or discard existing obligations. Recheck inside this transaction.
 -- Club-row lock alone is NOT a completed writer fence; activation remains prohibited.
 preflight:=gasbola_private.platform_club_suspension_preflight(c.id);
 IF preflight->'obligations'->>'approvedOwners' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'OWNER_REVIEW_REQUIRED' USING ERRCODE='55000'; END IF;
 IF p_action='SUSPEND' AND ((preflight->>'hasDetectedObligations') IS DISTINCT FROM 'false'
 OR EXISTS(SELECT 1 FROM gasbola_private.player_link_claims k WHERE k.club_id=c.id AND (k.status='CLAIMED' OR (k.status='ISSUED' AND k.expires_at>statement_timestamp())))) THEN RAISE EXCEPTION 'OBLIGATIONS_REVIEW_REQUIRED' USING ERRCODE='55000'; END IF;
 target:=CASE WHEN p_action='SUSPEND' THEN 'SUSPENDED' ELSE 'APPROVED' END;
 previous:=jsonb_build_object('status',c.status,'revision',c.revision,'publicShowcase',c.public_showcase,'admissionMode',c.admission_mode);
 INSERT INTO gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) VALUES(actor,p_request,p_club,intent) ON CONFLICT(actor_id,request_id) DO NOTHING;
 IF NOT FOUND THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
 -- Revoke old invitation credential, never restore it or public consent automatically.
 DELETE FROM gasbola_private.club_invite_codes WHERE club_id=p_club;
 GET DIAGNOSTICS invites_revoked=ROW_COUNT;
 UPDATE public.clubs SET status=target,revision=revision+1,public_showcase=false,admission_mode='CLOSED' WHERE id=p_club RETURNING * INTO c;
 receipt:=jsonb_build_object('contract','GASBOLA_PLATFORM_CLUB_LIFECYCLE_V1','userId',actor,'clubId',c.id,'requestId',p_request,'action',p_action,'revision',c.revision,'status',c.status,'previous',previous,'publicShowcase',c.public_showcase,'admissionMode',c.admission_mode,'invitesRevoked',invites_revoked);
 UPDATE gasbola_private.attendance_requests SET result=receipt WHERE actor_id=actor AND request_id=p_request;
 RETURN receipt;
END $body$;
CREATE FUNCTION public.transition_platform_club(p_club uuid,p_request uuid,p_revision bigint,p_action text,p_reason text)
RETURNS jsonb LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path='' AS $body$
 SELECT gasbola_private.transition_platform_club(p_club,p_request,p_revision,p_action,p_reason);
$body$;
REVOKE ALL ON FUNCTION public.transition_platform_club(uuid,uuid,bigint,text,text),gasbola_private.transition_platform_club(uuid,uuid,bigint,text,text) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
