BEGIN;
SET LOCAL lock_timeout='5s';
-- Candidate only. No status changes, grants, policy changes, or production installation.
DO $guard$ BEGIN
 IF to_regprocedure('gasbola_private.platform_club_suspension_preflight(uuid)') IS NOT NULL OR to_regprocedure('public.get_platform_club_suspension_preflight(uuid)') IS NOT NULL THEN RAISE EXCEPTION 'SUSPENSION_PREFLIGHT_EXISTS'; END IF;
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.integration_admin_actor()'::regprocedure) IS DISTINCT FROM 'dbfde631806cda2afb88be03c4feabfe' THEN RAISE EXCEPTION 'PLATFORM_ADMIN_BASELINE_CHANGED'; END IF;
END $guard$;
CREATE FUNCTION gasbola_private.platform_club_suspension_preflight(p_club uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); result jsonb;
BEGIN
 IF p_club IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.clubs WHERE id=p_club AND workspace_kind='REGULAR') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 -- A missing dependency is an error, never an empty successful result.
 WITH scope AS (SELECT c.id,c.status,c.revision,c.public_showcase,c.admission_mode,EXISTS(SELECT 1 FROM gasbola_private.club_invite_codes i WHERE i.club_id=c.id) AS invite_exists,jsonb_build_object(
    'approvedOwners',(SELECT count(*) FROM public.club_memberships m WHERE m.club_id=c.id AND m.role='OWNER' AND m.status='APPROVED'),
    'pendingMemberships',(SELECT count(*) FROM public.club_memberships m WHERE m.club_id=c.id AND m.status='PENDING'),
    'pendingRoleRequests',(SELECT count(*) FROM gasbola_private.role_requests r WHERE r.club_id=c.id AND r.status='PENDING'),
    'unfinishedFixtures',(SELECT count(*) FROM public.match_fixtures f WHERE f.club_id=c.id AND f.status='SCHEDULED'),
    'openAgendas',(SELECT count(*) FROM public.club_agendas a WHERE a.club_id=c.id AND (a.status='OPEN' OR a.guest_open)),
    'openRegistrations',(SELECT count(*) FROM public.club_seasons s WHERE s.club_id=c.id AND s.registration_open),
    'activeGuests',(SELECT count(*) FROM public.agenda_guests g JOIN public.club_agendas a ON (a.club_id,a.id)=(g.club_id,g.agenda_id) WHERE g.club_id=c.id AND g.status IN ('PENDING','APPROVED') AND a.status='OPEN'),
    'pendingRecovery',(SELECT count(*) FROM gasbola_private.matchday_recovery_journal j WHERE j.club_id=c.id AND j.status='PENDING'),
    'openPaidOffers',(SELECT count(*) FROM gasbola_private.paid_mabar_offers o WHERE o.club_id=c.id AND o.closed_at IS NULL),
    'ordersToReview',(SELECT count(*) FROM gasbola_private.paid_mabar_orders o WHERE o.club_id=c.id AND o.status IN ('AWAITING_PAYMENT','CONFIRMED')),
    'activeProofIntents',(SELECT count(*) FROM gasbola_private.payment_proof_intents p WHERE p.club_id=c.id AND p.submitted_at IS NULL AND p.expires_at>statement_timestamp()),
    'unpaidDues',(SELECT count(*) FROM public.club_dues d WHERE d.club_id=c.id AND d.amount_idr>0 AND NOT EXISTS(SELECT 1 FROM public.club_cash_entries x WHERE x.club_id=c.id AND x.due_id=d.id AND x.entry_kind='DUES_PAYMENT' AND NOT EXISTS(SELECT 1 FROM public.club_cash_entries y WHERE y.reversal_of=x.id))),
    'unresolvedAiText',(SELECT count(*) FROM gasbola_private.ai_gateway_jobs j WHERE j.club_id=c.id AND j.status NOT IN ('SUCCEEDED','CANCELLED')),
    'unresolvedAiMedia',(SELECT count(*) FROM gasbola_private.ai_media_jobs j WHERE j.club_id=c.id AND j.state NOT IN ('IMPORTED','PROVIDER_FAILED','CANCELLED'))
) checks FROM public.clubs c WHERE c.workspace_kind='REGULAR' AND c.id=p_club)
 SELECT jsonb_build_object('contract','GASBOLA_PLATFORM_SUSPENSION_PREFLIGHT_V1','userId',actor,'clubId',id,'status',status,'revision',revision,'obligations',checks,'hasDetectedObligations',((checks->>'approvedOwners')::bigint<>1 OR EXISTS(SELECT 1 FROM jsonb_each_text(checks) kv WHERE kv.key<>'approvedOwners' AND kv.value::bigint>0)),'publicShowcase',public_showcase,'admissionMode',admission_mode,'inviteExists',invite_exists,'transitionEnabled',false)
 INTO result FROM scope;
 IF result IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 RETURN result;
END $body$;
CREATE FUNCTION public.get_platform_club_suspension_preflight(p_club uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $body$
 SELECT gasbola_private.platform_club_suspension_preflight(p_club);
$body$;
REVOKE ALL ON FUNCTION public.get_platform_club_suspension_preflight(uuid),gasbola_private.platform_club_suspension_preflight(uuid) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
