-- Appended immediately before the existing onboarding transaction's final ROLLBACK.
-- Reuse its authenticated actors, club, member, agenda and receipts; no additional fixtures.
GRANT EXECUTE ON FUNCTION public.get_platform_club_suspension_preflight(uuid),gasbola_private.platform_club_suspension_preflight(uuid) TO authenticated;
SET LOCAL ROLE authenticated;
SELECT pg_temp.actor('16100000-0000-4000-8000-000000000003'::uuid);
DO $test$
DECLARE c uuid:='26100000-0000-4000-8000-000000000001'; r jsonb; checks jsonb;
BEGIN
 r:=public.get_platform_club_suspension_preflight(c);
 checks:=r->'obligations';
 IF r->>'contract' IS DISTINCT FROM 'GASBOLA_PLATFORM_SUSPENSION_PREFLIGHT_V1'
 OR r->>'userId' IS DISTINCT FROM '16100000-0000-4000-8000-000000000003'
 OR r->>'clubId' IS DISTINCT FROM c::text
 OR r->>'status' IS DISTINCT FROM 'APPROVED'
 OR r->>'transitionEnabled' IS DISTINCT FROM 'false'
 OR r->>'hasDetectedObligations' IS DISTINCT FROM 'true'
 OR checks->>'approvedOwners' IS DISTINCT FROM '1'
 OR checks->>'openAgendas' IS DISTINCT FROM '1'
 OR checks->>'pendingMemberships' IS DISTINCT FROM '0'
 OR checks->>'pendingRoleRequests' IS DISTINCT FROM '0'
 OR checks->>'pendingRecovery' IS DISTINCT FROM '0'
 OR checks->>'unresolvedAiText' IS DISTINCT FROM '0'
 OR checks->>'unresolvedAiMedia' IS DISTINCT FROM '0'
 OR checks->>'pendingUnscopedClubRecovery' IS DISTINCT FROM '0'
 OR (SELECT count(*) FROM jsonb_object_keys(checks))<>15
 THEN RAISE EXCEPTION 'SUSPENSION_PREFLIGHT_CONTRACT_MISMATCH: %',r; END IF;
 IF gasbola_private.platform_club_suspension_preflight(c) IS DISTINCT FROM r THEN RAISE EXCEPTION 'SUSPENSION_PREFLIGHT_WRAPPER_MISMATCH'; END IF;
 BEGIN
  PERFORM public.get_platform_club_suspension_preflight(NULL);
  RAISE EXCEPTION 'NULL_CLUB_ACCEPTED';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
  PERFORM public.get_platform_club_suspension_preflight('00000000-0000-4000-8000-000000000000'::uuid);
  RAISE EXCEPTION 'UNKNOWN_CLUB_ACCEPTED';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $test$;
SELECT pg_temp.actor('16100000-0000-4000-8000-000000000001'::uuid);
DO $test$
BEGIN
 BEGIN PERFORM public.get_platform_club_suspension_preflight('26100000-0000-4000-8000-000000000001'); RAISE EXCEPTION 'OWNER_PREFLIGHT_ACCEPTED'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM gasbola_private.platform_club_suspension_preflight('26100000-0000-4000-8000-000000000001'); RAISE EXCEPTION 'OWNER_PRIVATE_PREFLIGHT_ACCEPTED'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $test$;
RESET ROLE;
UPDATE gasbola_private.platform_admins SET active=false WHERE user_id='16100000-0000-4000-8000-000000000003';
SET LOCAL ROLE authenticated;
SELECT pg_temp.actor('16100000-0000-4000-8000-000000000003'::uuid);
DO $test$
BEGIN
 BEGIN PERFORM public.get_platform_club_suspension_preflight('26100000-0000-4000-8000-000000000001'); RAISE EXCEPTION 'REVOKED_ADMIN_PREFLIGHT_ACCEPTED'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $test$;
RESET ROLE;
-- Transaction ROLLBACK from the existing onboarding test also rolls back grants and admin revocation.
SELECT 'SUSPENSION_PREFLIGHT_AUTHENTICATED_EXISTING_ONBOARDING_PASS';
