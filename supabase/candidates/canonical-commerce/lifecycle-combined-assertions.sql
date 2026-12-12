-- Append only within the existing cumulative build-first rollback transaction.
-- Existing authenticated owner and platform admin; no new club or test database.
INSERT INTO gasbola_private.commerce_club_access(club_id,enabled) VALUES('26100000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $commerce_combined$
DECLARE c uuid:='26100000-0000-4000-8000-000000000001'; o uuid:='16100000-0000-4000-8000-000000000001'; adm uuid:='16100000-0000-4000-8000-000000000003'; offer uuid; q uuid; member_order uuid; pending_req uuid:=gen_random_uuid(); rev bigint; r jsonb;
BEGIN
 PERFORM pg_temp.actor(o);
 SELECT revision INTO STRICT rev FROM public.clubs WHERE id=c;
 BEGIN PERFORM public.get_platform_club_suspension_preflight(c); RAISE EXCEPTION 'COMMERCE_PREFLIGHT_OWNER_BYPASS'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF public.reserve_club_commerce(c,pending_req,'CREATE',NULL,0,'{"category":"MERCHANDISE","title":"Fixture pending","unitPrice":0,"capacity":1}')->>'state' IS DISTINCT FROM 'PENDING' THEN RAISE EXCEPTION 'LIFECYCLE_RESERVATION_FAILED'; END IF;
 PERFORM pg_temp.actor(adm);
 r:=public.get_platform_club_suspension_preflight(c);
 IF r->'obligations'->>'commercePendingRequests' IS DISTINCT FROM '1' OR r->>'hasDetectedObligations' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'LIFECYCLE_PENDING_NOT_DETECTED'; END IF;
 IF public.abandon_ineligible_club_commerce(c,'Check active reservation')->>'cleared' IS DISTINCT FROM '0' THEN RAISE EXCEPTION 'ADMIN_ABANDONED_ELIGIBLE'; END IF;
 BEGIN PERFORM public.transition_platform_club(c,gen_random_uuid(),rev,'SUSPEND','Pending Commerce reservation'); RAISE EXCEPTION 'PENDING_LIFECYCLE_BYPASS'; EXCEPTION WHEN object_not_in_prerequisite_state THEN IF SQLERRM<>'OBLIGATIONS_REVIEW_REQUIRED' THEN RAISE; END IF; END;
 PERFORM pg_temp.actor(o);
 IF public.recover_club_commerce(c,pending_req,true)->>'state' IS DISTINCT FROM 'ABANDONED' THEN RAISE EXCEPTION 'LIFECYCLE_PENDING_NOT_RESOLVED'; END IF;
 r:=public.manage_club_commerce(c,gen_random_uuid(),'CREATE',NULL,0,'{"category":"MERCHANDISE","title":"Fixture shirt","unitPrice":0,"capacity":1}');
 offer:=(r->>'id')::uuid;
 PERFORM public.manage_club_commerce(c,gen_random_uuid(),'PUBLISH',offer,1,'{}');
 r:=public.manage_club_commerce(c,gen_random_uuid(),'ORDER',offer,2,'{"quantity":1,"expectedUnitPrice":0}');
 q:=(r->>'id')::uuid;
 PERFORM pg_temp.actor(adm);
 r:=public.get_platform_club_suspension_preflight(c);
 IF r->'obligations'->>'commerceOpenOrders' IS DISTINCT FROM '1' OR r->'obligations'->>'commerceUnlinkedReceipts' IS DISTINCT FROM '0' OR r->>'hasDetectedObligations' IS DISTINCT FROM 'true' OR r->>'transitionEnabled' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'COMMERCE_PREFLIGHT_COUNTS: %',r; END IF;
 BEGIN PERFORM public.transition_platform_club(c,gen_random_uuid(),rev,'SUSPEND','Commerce pending'); RAISE EXCEPTION 'COMMERCE_TRANSITION_BYPASS';
 EXCEPTION WHEN object_not_in_prerequisite_state THEN IF SQLERRM<>'OBLIGATIONS_REVIEW_REQUIRED' THEN RAISE; END IF; END;
 PERFORM pg_temp.actor(o);
 PERFORM public.manage_club_commerce(c,gen_random_uuid(),'CANCEL',q,1,'{"reason":"Request withdrawn"}');
 PERFORM pg_temp.actor('16100000-0000-4000-8000-000000000002');
 r:=public.manage_club_commerce(c,gen_random_uuid(),'ORDER',offer,2,'{"quantity":1,"expectedUnitPrice":0}');
 member_order:=(r->>'id')::uuid;
 PERFORM public.manage_club_commerce(c,gen_random_uuid(),'CANCEL',member_order,1,'{"reason":"Member withdrew"}');
 PERFORM pg_temp.actor(adm);
 r:=public.get_platform_club_suspension_preflight(c);
 IF r->'obligations'->>'commerceOpenOrders' IS DISTINCT FROM '0' OR r->'obligations'->>'commerceUnlinkedReceipts' IS DISTINCT FROM '0' OR r->>'hasDetectedObligations' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'COMMERCE_PREFLIGHT_RESOLUTION: %',r; END IF;
 r:=public.transition_platform_club(c,gen_random_uuid(),rev,'SUSPEND','Commerce obligations resolved');
 IF r->>'status' IS DISTINCT FROM 'SUSPENDED' THEN RAISE EXCEPTION 'COMMERCE_COMBINED_SUSPEND'; END IF;
 PERFORM pg_temp.actor(o);
 BEGIN PERFORM public.get_club_commerce(c,0,0); RAISE EXCEPTION 'SUSPENDED_COMMERCE_READ'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 r:=public.get_suspended_club_history(c,'commerce',20,0);
 IF r->>'readOnly' IS DISTINCT FROM 'true' OR r->>'financeScope' IS DISTINCT FROM 'CLUB' OR r->>'total' IS DISTINCT FROM '2'
 OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'rows') x WHERE x->>'id'=q::text AND x->>'status'='CANCELLED')
 OR (r->'rows'->0) ? 'buyer_membership_id' OR (r->'rows'->0) ? 'entry_id' THEN RAISE EXCEPTION 'COMMERCE_OWNER_HISTORY: %',r; END IF;
 IF public.get_suspended_club_history(c,'commerce',20,2)->'rows' IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'COMMERCE_HISTORY_PAGINATION'; END IF;
 PERFORM pg_temp.actor('16100000-0000-4000-8000-000000000002');
 r:=public.get_suspended_club_history(c,'commerce',20,0);
 IF r->>'financeScope' IS DISTINCT FROM 'SELF' OR r->>'total' IS DISTINCT FROM '1' OR r->'rows'->0->>'id' IS DISTINCT FROM member_order::text OR r->'rows'->0->>'status' IS DISTINCT FROM 'CANCELLED' THEN RAISE EXCEPTION 'COMMERCE_MEMBER_HISTORY_LEAK'; END IF;
 PERFORM pg_temp.actor(adm);
 BEGIN PERFORM public.get_suspended_club_history(c,'commerce',20,0); RAISE EXCEPTION 'COMMERCE_ADMIN_HISTORY_BYPASS'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

 PERFORM pg_temp.actor(adm);
 r:=public.transition_platform_club(c,gen_random_uuid(),rev+1,'REACTIVATE','Commerce history retained');
 IF r->>'status' IS DISTINCT FROM 'APPROVED' OR r->>'publicShowcase' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'COMMERCE_COMBINED_REACTIVATION'; END IF;
 PERFORM pg_temp.actor(o);
 r:=public.get_club_commerce(c,0,0);
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'orders') x WHERE x->>'id'=q::text AND x->>'status'='CANCELLED') THEN RAISE EXCEPTION 'COMMERCE_HISTORY_LOST'; END IF;
END $commerce_combined$;
RESET ROLE;
SELECT 'CANONICAL_COMMERCE_COMBINED_PREFLIGHT_TRANSITION_PASS';

-- A disabled Commerce entitlement must not trap a durable pending intent.
SET LOCAL ROLE authenticated;
SELECT pg_temp.actor('16100000-0000-4000-8000-000000000001');
DO $admin_recovery$
DECLARE c uuid:='26100000-0000-4000-8000-000000000001'; req uuid:=gen_random_uuid(); payload jsonb:='{"category":"MERCHANDISE","title":"Disabled recovery","unitPrice":0,"capacity":1}';
BEGIN
 IF public.reserve_club_commerce(c,req,'CREATE',NULL,0,payload)->>'state' IS DISTINCT FROM 'PENDING' THEN RAISE EXCEPTION 'DISABLED_RESERVE'; END IF;
 PERFORM set_config('commerce.test.disabled_request',req::text,true);
 BEGIN PERFORM public.abandon_ineligible_club_commerce(c,'Owner denied'); RAISE EXCEPTION 'OWNER_ADMIN_RECOVERY_BYPASS'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $admin_recovery$;
RESET ROLE;
UPDATE gasbola_private.commerce_club_access SET enabled=false WHERE club_id='26100000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT pg_temp.actor('16100000-0000-4000-8000-000000000003');
DO $admin_cleanup$
DECLARE c uuid:='26100000-0000-4000-8000-000000000001'; r jsonb;
BEGIN
 r:=public.abandon_ineligible_club_commerce(c,'Entitlement revoked');
 IF r->>'cleared' IS DISTINCT FROM '1' OR r->>'paymentEnabled' IS DISTINCT FROM 'false' OR r->>'clubId' IS DISTINCT FROM c::text THEN RAISE EXCEPTION 'DISABLED_ADMIN_RECOVERY: %',r; END IF;
 IF public.abandon_ineligible_club_commerce(c,'Repeat cleanup')->>'cleared' IS DISTINCT FROM '0' THEN RAISE EXCEPTION 'ADMIN_CLEANUP_REPLAY'; END IF;
END $admin_cleanup$;
RESET ROLE;
DO $audit_check$
DECLARE c uuid:='26100000-0000-4000-8000-000000000001'; req uuid:=current_setting('commerce.test.disabled_request')::uuid; r jsonb;
BEGIN
 SELECT result INTO STRICT r FROM gasbola_private.commerce_receipts WHERE club_id=c AND request_id=req;
 IF r->>'state' IS DISTINCT FROM 'ABANDONED' OR r->>'resolution' IS DISTINCT FROM 'ACCESS_INELIGIBLE' OR r->>'resolvedBy' IS DISTINCT FROM '16100000-0000-4000-8000-000000000003' OR r->>'reason' IS DISTINCT FROM 'Entitlement revoked' OR r->>'resolvedAt' IS NULL THEN RAISE EXCEPTION 'ADMIN_RECOVERY_AUDIT'; END IF;
END $audit_check$;
UPDATE gasbola_private.commerce_club_access SET enabled=true WHERE club_id='26100000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT pg_temp.actor('16100000-0000-4000-8000-000000000001');
DO $late_replay$
DECLARE c uuid:='26100000-0000-4000-8000-000000000001'; req uuid:=current_setting('commerce.test.disabled_request')::uuid;
BEGIN
 IF public.recover_club_commerce(c,req,false)->>'state' IS DISTINCT FROM 'ABANDONED' THEN RAISE EXCEPTION 'ABANDONMENT_NOT_RECOVERABLE'; END IF;
 BEGIN PERFORM public.manage_club_commerce(c,req,'CREATE',NULL,0,'{"category":"MERCHANDISE","title":"Disabled recovery","unitPrice":0,"capacity":1}'); RAISE EXCEPTION 'ABANDONED_EXECUTED_AFTER_REENABLE'; EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'REQUEST_ABANDONED' THEN RAISE; END IF; END;
END $late_replay$;
RESET ROLE;
SELECT 'CANONICAL_COMMERCE_ADMIN_RECOVERY_PASS';
