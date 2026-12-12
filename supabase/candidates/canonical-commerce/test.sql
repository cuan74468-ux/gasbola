-- Existing isolated recovery CI DB only. All fixture data rolled back.
BEGIN;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM gasbola_private.commerce_club_access) OR has_table_privilege('authenticated','gasbola_private.commerce_orders','SELECT,INSERT,UPDATE,DELETE') OR has_function_privilege('anon','public.manage_club_commerce(uuid,uuid,text,uuid,bigint,jsonb)','EXECUTE') OR has_function_privilege('service_role','public.manage_club_commerce(uuid,uuid,text,uuid,bigint,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'COMMERCE_DEFAULT_OFF_OR_ACL'; END IF;
END $$;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES
 ('19100000-0000-4000-8000-000000000001','authenticated','authenticated','commerce-owner@example.invalid',false),
 ('19100000-0000-4000-8000-000000000002','authenticated','authenticated','commerce-member@example.invalid',false),
 ('19100000-0000-4000-8000-000000000003','authenticated','authenticated','commerce-outsider@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES
 ('29100000-0000-4000-8000-000000000001','19100000-0000-4000-8000-000000000001',now()+interval '1 hour'),
 ('29100000-0000-4000-8000-000000000002','19100000-0000-4000-8000-000000000002',now()+interval '1 hour'),
 ('29100000-0000-4000-8000-000000000003','19100000-0000-4000-8000-000000000003',now()+interval '1 hour'),
 ('29100000-0000-4000-8000-000000000004','19100000-0000-4000-8000-000000000002',now()+interval '1 hour');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind) VALUES
 ('39100000-0000-4000-8000-000000000001','Commerce fixture','FUTSAL','APPROVED','REGULAR');
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES
 ('49100000-0000-4000-8000-000000000001','39100000-0000-4000-8000-000000000001','19100000-0000-4000-8000-000000000001','OWNER','APPROVED'),
 ('49100000-0000-4000-8000-000000000002','39100000-0000-4000-8000-000000000001','19100000-0000-4000-8000-000000000002','MEMBER','APPROVED');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000001","session_id":"29100000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.get_club_commerce('39100000-0000-4000-8000-000000000001',0,0); RAISE EXCEPTION 'DEFAULT_OFF_FAILED'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'COMMERCE_DISABLED' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
INSERT INTO gasbola_private.commerce_club_access(club_id,enabled) VALUES('39100000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE c uuid:='39100000-0000-4000-8000-000000000001'; r jsonb; replay jsonb; offer uuid; payload jsonb:='{"category":"MERCHANDISE","title":"Jersey","unitPrice":25000,"capacity":2}'; req uuid:=gen_random_uuid();
BEGIN
 r:=public.manage_club_commerce(c,req,'CREATE',NULL,0,payload);
 replay:=public.manage_club_commerce(c,req,'CREATE',NULL,0,payload);
 IF r IS DISTINCT FROM replay OR r->>'status'<>'DRAFT' THEN RAISE EXCEPTION 'CREATE_REPLAY'; END IF;
 BEGIN PERFORM public.manage_club_commerce(c,req,'CREATE',NULL,0,payload||'{"capacity":3}'); RAISE EXCEPTION 'CONFLICT_ACCEPTED'; EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'REQUEST_CONFLICT' THEN RAISE; END IF; END;
 offer:=(r->>'id')::uuid;
 PERFORM public.manage_club_commerce(c,gen_random_uuid(),'EDIT',offer,1,payload);
 r:=public.manage_club_commerce(c,gen_random_uuid(),'PUBLISH',offer,2,'{}');
 IF r->>'status'<>'ACTIVE' THEN RAISE EXCEPTION 'PUBLISH'; END IF;
 PERFORM set_config('commerce.test.offer',offer::text,true);
END $$;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000002","session_id":"29100000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$
DECLARE c uuid:='39100000-0000-4000-8000-000000000001'; offer uuid:=current_setting('commerce.test.offer')::uuid; r jsonb; q uuid; req uuid:=gen_random_uuid(); payload jsonb:='{"quantity":2,"expectedUnitPrice":25000}';
BEGIN
 BEGIN PERFORM public.manage_club_commerce(c,gen_random_uuid(),'ARCHIVE',offer,3,'{}'); RAISE EXCEPTION 'MEMBER_ARCHIVE'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.manage_club_commerce(c,gen_random_uuid(),'ORDER',offer,2,payload); RAISE EXCEPTION 'STALE_ACCEPTED'; EXCEPTION WHEN serialization_failure THEN NULL; END;
 IF public.recover_club_commerce(c,req,false)->>'state' IS DISTINCT FROM 'ABSENT' THEN RAISE EXCEPTION 'RECOVERY_ABSENT'; END IF;
 IF public.reserve_club_commerce(c,req,'ORDER',offer,3,payload)->>'state' IS DISTINCT FROM 'PENDING' THEN RAISE EXCEPTION 'RESERVATION_NOT_PENDING'; END IF;
 IF public.recover_club_commerce(c,req,false)->>'state' IS DISTINCT FROM 'PENDING' THEN RAISE EXCEPTION 'RECOVERY_PENDING'; END IF;
 -- A different authenticated session of the same actor can discover and execute the exact intent.
 PERFORM set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000002","session_id":"29100000-0000-4000-8000-000000000004","is_anonymous":false}',true);
 IF public.get_pending_club_commerce(c)->'pending' IS DISTINCT FROM jsonb_build_object('op','COMMAND','clubId',c,'requestId',req,'action','ORDER','target',offer,'expected',3,'payload',payload) THEN RAISE EXCEPTION 'CROSS_DEVICE_INTENT'; END IF;
 BEGIN PERFORM public.reserve_club_commerce(c,gen_random_uuid(),'ORDER',offer,3,payload); RAISE EXCEPTION 'SECOND_RESERVATION_ACCEPTED'; EXCEPTION WHEN object_not_in_prerequisite_state THEN IF SQLERRM<>'COMMERCE_RECOVERY_REQUIRED' THEN RAISE; END IF; END;
 BEGIN PERFORM public.manage_club_commerce(c,gen_random_uuid(),'ORDER',offer,3,payload); RAISE EXCEPTION 'PENDING_BYPASS'; EXCEPTION WHEN object_not_in_prerequisite_state THEN IF SQLERRM<>'COMMERCE_RECOVERY_REQUIRED' THEN RAISE; END IF; END;
 BEGIN PERFORM public.manage_club_commerce(c,req,'ORDER',offer,3,payload||'{"quantity":1}'); RAISE EXCEPTION 'PENDING_CONFLICT_ACCEPTED'; EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'REQUEST_CONFLICT' THEN RAISE; END IF; END;

 r:=public.manage_club_commerce(c,req,'ORDER',offer,3,payload);
 IF public.recover_club_commerce(c,req,true)->'receipt' IS DISTINCT FROM r OR public.recover_club_commerce(c,req,false)->>'state' IS DISTINCT FROM 'COMMITTED' THEN RAISE EXCEPTION 'RECOVERY_COMMITTED'; END IF;
 IF r->>'status'<>'UNPAID' OR r->>'amount'<>'50000' OR r IS DISTINCT FROM public.manage_club_commerce(c,req,'ORDER',offer,3,payload) THEN RAISE EXCEPTION 'ORDER_SNAPSHOT'; END IF;
 q:=(r->>'id')::uuid;
 BEGIN PERFORM public.manage_club_commerce(c,gen_random_uuid(),'ORDER',offer,3,payload); RAISE EXCEPTION 'OVERBOOK'; EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'CAPACITY_UNAVAILABLE' THEN RAISE; END IF; END;
 r:=public.get_club_commerce(c,0,0);
 IF r->'offers'->0->>'remaining'<>'0' OR r->'orders'->0->>'invoice_status'<>'UNPAID' OR r->>'manage'<>'false' THEN RAISE EXCEPTION 'PROJECTION'; END IF;
 IF r->'exceptions' IS DISTINCT FROM 'null'::jsonb OR r->'ledger' IS DISTINCT FROM 'null'::jsonb OR r->'summary' IS DISTINCT FROM 'null'::jsonb OR r->'orders'->0->'receipt_state' IS DISTINCT FROM 'null'::jsonb OR r->'orders'->0->'receipt_entry_id' IS DISTINCT FROM 'null'::jsonb OR r->'orders'->0->>'cancel_blocked' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'MEMBER_RECEIPT_PRIVACY'; END IF;
 r:=public.manage_club_commerce(c,gen_random_uuid(),'CANCEL',q,1,'{"reason":"Tidak jadi"}');
 IF r->>'status'<>'CANCELLED' THEN RAISE EXCEPTION 'CANCEL'; END IF;
 r:=public.get_club_commerce(c,0,0);
 IF r->'offers'->0->>'remaining'<>'2' OR r->'orders'->0->>'invoice_status'<>'CANCELLED' THEN RAISE EXCEPTION 'CAPACITY_RELEASE'; END IF;
 req:=gen_random_uuid();
 IF public.get_pending_club_commerce(c)->'pending' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'COMMITTED_INTENT_STILL_PENDING'; END IF;
 IF public.reserve_club_commerce(c,req,'ORDER',offer,3,payload)->>'state' IS DISTINCT FROM 'PENDING' THEN RAISE EXCEPTION 'ABANDON_RESERVATION'; END IF;
 IF public.recover_club_commerce(c,req,true)->>'state' IS DISTINCT FROM 'ABANDONED' OR public.recover_club_commerce(c,req,false)->>'state' IS DISTINCT FROM 'ABANDONED' THEN RAISE EXCEPTION 'RECOVERY_TOMBSTONE'; END IF;
 BEGIN PERFORM public.manage_club_commerce(c,req,'ORDER',offer,3,payload); RAISE EXCEPTION 'DELAYED_REQUEST_ACCEPTED'; EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'REQUEST_ABANDONED' THEN RAISE; END IF; END;
 PERFORM set_config('commerce.test.abandoned',req::text,true);
END $$;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000003","session_id":"29100000-0000-4000-8000-000000000003","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.get_club_commerce('39100000-0000-4000-8000-000000000001',0,0); RAISE EXCEPTION 'OUTSIDER_READ'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE; END IF; END;
 BEGIN PERFORM public.recover_club_commerce('39100000-0000-4000-8000-000000000001',current_setting('commerce.test.abandoned')::uuid,true); RAISE EXCEPTION 'OUTSIDER_RECOVERY'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.club_cash_entries WHERE club_id='39100000-0000-4000-8000-000000000001') OR (SELECT count(*) FROM gasbola_private.commerce_orders WHERE club_id='39100000-0000-4000-8000-000000000001')<>1 THEN RAISE EXCEPTION 'LEDGER_MUTATION_OR_DUPLICATE'; END IF;
END $$;
-- Actual finance RPC: a single manual income, link, fulfillment, reversal.
-- Use the existing finance journal reserve/execute contract; direct mutation must remain denied.
DO $finance_acl$ BEGIN
 IF has_function_privilege('authenticated','public.manage_club_finance(uuid,uuid,text,jsonb)','EXECUTE') OR has_function_privilege('authenticated','gasbola_private.finance_mutate(uuid,uuid,text,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'DIRECT_FINANCE_ACL'; END IF;
END $finance_acl$;
CREATE SCHEMA zz_commerce_finance_test;
REVOKE ALL ON SCHEMA zz_commerce_finance_test FROM PUBLIC;
GRANT USAGE ON SCHEMA zz_commerce_finance_test TO authenticated;
CREATE FUNCTION zz_commerce_finance_test.receipt(p_club uuid,p_request uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $body$
 SELECT result FROM gasbola_private.finance_requests WHERE club_id=p_club AND actor_id=auth.uid() AND request_id=p_request
$body$;
REVOKE ALL ON FUNCTION zz_commerce_finance_test.receipt(uuid,uuid) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION zz_commerce_finance_test.receipt(uuid,uuid) TO authenticated;
CREATE FUNCTION zz_commerce_finance_test.call_ledger(p_club uuid,p_request uuid,p_action text,p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $body$
DECLARE a jsonb:=jsonb_build_object('p_club',p_club,'p_request',p_request,'p_action',p_action,'p_payload',p_payload);j jsonb;result jsonb;
BEGIN
 j:=public.matchday_recovery_reserve('manage_club_finance',a);
 IF j->>'requestId' IS DISTINCT FROM p_request::text OR j->>'status' NOT IN ('PENDING','COMMITTED') THEN RAISE EXCEPTION 'FINANCE_RESERVE_FAILED';END IF;
 j:=public.matchday_recovery_execute('manage_club_finance',a);
 IF j->>'status'='FAILED' THEN RAISE EXCEPTION 'FINANCE_DOMAIN_REJECTED' USING ERRCODE='55000';END IF;
 IF j->>'status' IS DISTINCT FROM 'COMMITTED' OR j->>'requestId' IS DISTINCT FROM p_request::text THEN RAISE EXCEPTION 'FINANCE_COMMIT_FAILED';END IF;
 result:=zz_commerce_finance_test.receipt(p_club,p_request);IF jsonb_typeof(result) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'FINANCE_RECEIPT_MISSING';END IF;RETURN result;
END $body$;
REVOKE ALL ON FUNCTION zz_commerce_finance_test.call_ledger(uuid,uuid,text,jsonb) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION zz_commerce_finance_test.call_ledger(uuid,uuid,text,jsonb) TO authenticated;

INSERT INTO public.club_dues_cycles(id,club_id,starts_on,ends_on,fee_idr,goalkeeper_free,created_by)
VALUES('69100000-0000-4000-8000-000000000001','39100000-0000-4000-8000-000000000001','2026-12-01','2026-12-31',0,false,'19100000-0000-4000-8000-000000000001');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000001","session_id":"29100000-0000-4000-8000-000000000001","is_anonymous":false}',true);
-- This rollback fixture uses one transaction, unlike separate HTTP requests.
-- Canonical ledger defaults to transaction_timestamp(); preserve the production
-- chronology guard by aligning only this fixture's order timestamp.
DO $settlement_order$
DECLARE r jsonb;
BEGIN
 r:=public.manage_club_commerce('39100000-0000-4000-8000-000000000001',gen_random_uuid(),'ORDER',current_setting('commerce.test.offer')::uuid,3,'{"quantity":1,"expectedUnitPrice":25000}');
 PERFORM set_config('commerce.test.settlement_order',r->>'id',true);
END $settlement_order$;
RESET ROLE;
UPDATE gasbola_private.commerce_orders SET created_at=transaction_timestamp()
 WHERE club_id='39100000-0000-4000-8000-000000000001' AND id=current_setting('commerce.test.settlement_order')::uuid;
SET LOCAL ROLE authenticated;
DO $settlement_test$
DECLARE c uuid:='39100000-0000-4000-8000-000000000001'; offer uuid:=current_setting('commerce.test.offer')::uuid; q uuid:=current_setting('commerce.test.settlement_order')::uuid; e uuid; r jsonb; req uuid:=gen_random_uuid(); p jsonb;
BEGIN
 BEGIN PERFORM public.manage_club_commerce(c,gen_random_uuid(),'FULFILL',q,1,'{"note":"Barang diserahkan"}'); RAISE EXCEPTION 'UNPAID_FULFILLMENT'; EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'INVALID_STATE' THEN RAISE; END IF; END;
 r:=zz_commerce_finance_test.call_ledger(c,gen_random_uuid(),'INCOME',jsonb_build_object('cycle','69100000-0000-4000-8000-000000000001','amount',25000,'title','Commerce '||q::text));
 e:=(r->>'entryId')::uuid;p:=jsonb_build_object('entryId',e);
 r:=public.get_club_commerce(c,0,0);
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'orders') x WHERE x->>'id'=q::text AND x->>'receipt_state'='ELIGIBLE' AND x->>'receipt_entry_id'=e::text AND x->>'cancel_blocked'='true') THEN RAISE EXCEPTION 'AUTHORITATIVE_RECEIPT'; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'summary') x WHERE x->>'category'='MERCHANDISE' AND x->>'active_orders'='1' AND x->>'cancelled_orders'='1' AND x->>'order_value'='25000' AND x->>'linked_receipts'='0' AND x->>'open_invoice_value'='25000') THEN RAISE EXCEPTION 'UNLINKED_SUMMARY'; END IF;
 IF public.get_club_commerce(c,50,50)->'summary' IS DISTINCT FROM r->'summary' THEN RAISE EXCEPTION 'SUMMARY_PAGE_DEPENDENCE'; END IF;
 IF r->'exceptions'->>'receipt_count' IS DISTINCT FROM '1' OR r->'exceptions'->>'link_required_count' IS DISTINCT FROM '1' OR r->'exceptions'->'receipts'->0->>'reason' IS DISTINCT FROM 'LINK_REQUIRED' THEN RAISE EXCEPTION 'RECEIPT_QUEUE_LINK'; END IF;
 IF r->'ledger'->>'cash_in' IS DISTINCT FROM '25000' OR r->'ledger'->>'cash_balance' IS DISTINCT FROM '25000' OR r->'ledger'->>'unattributed_receipts' IS DISTINCT FROM '25000' OR r->'ledger'->>'commerce_receipts' IS DISTINCT FROM '0' OR r->'ledger'->>'reconciled' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'UNLINKED_LEDGER'; END IF;
 IF public.get_club_commerce(c,50,50)->'ledger' IS DISTINCT FROM r->'ledger' THEN RAISE EXCEPTION 'LEDGER_PAGE_DEPENDENCE'; END IF;
 r:=public.manage_club_commerce(c,req,'LINK_RECEIPT',q,1,p);
 IF r->>'revision' IS DISTINCT FROM '2' OR r IS DISTINCT FROM public.manage_club_commerce(c,req,'LINK_RECEIPT',q,1,p) THEN RAISE EXCEPTION 'LINK_REPLAY'; END IF;
 r:=public.get_club_commerce(c,0,0);
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'orders') x WHERE x->>'id'=q::text AND x->>'invoice_status'='PAID' AND x->>'settlement_state'='RECORDED') THEN RAISE EXCEPTION 'PAYMENT_PROJECTION'; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'summary') x WHERE x->>'category'='MERCHANDISE' AND x->>'linked_receipts'='25000' AND x->>'open_invoice_value'='0') THEN RAISE EXCEPTION 'LINKED_SUMMARY'; END IF;
 IF r->'exceptions'->>'receipt_count' IS DISTINCT FROM '0' OR r->'exceptions'->>'paid_unfulfilled_count' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'RECEIPT_QUEUE_SETTLED'; END IF;
 IF r->'ledger'->>'cash_in' IS DISTINCT FROM '25000' OR r->'ledger'->>'cash_balance' IS DISTINCT FROM '25000' OR r->'ledger'->>'commerce_receipts' IS DISTINCT FROM '25000' OR r->'ledger'->>'unattributed_receipts' IS DISTINCT FROM '0' OR r->'ledger'->>'net_receipts' IS DISTINCT FROM '25000' OR r->'ledger'->>'reconciled' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'LINKED_LEDGER_DOUBLE_COUNT'; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'orders') x WHERE x->>'id'=q::text AND x->>'receipt_state'='NOT_APPLICABLE' AND x->'receipt_entry_id'='null'::jsonb) THEN RAISE EXCEPTION 'LINKED_RECEIPT_PROJECTION'; END IF;
 BEGIN PERFORM public.manage_club_commerce(c,gen_random_uuid(),'CANCEL',q,2,'{"reason":"Tidak jadi"}'); RAISE EXCEPTION 'PAID_CANCEL'; EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'INVALID_STATE' THEN RAISE; END IF; END;
 PERFORM public.manage_club_commerce(c,gen_random_uuid(),'FULFILL',q,2,'{"note":"Barang diserahkan"}');
 PERFORM zz_commerce_finance_test.call_ledger(c,gen_random_uuid(),'REVERSE',jsonb_build_object('entry',e,'reason','Koreksi penerimaan'));
 r:=public.get_club_commerce(c,0,0);
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'orders') x WHERE x->>'id'=q::text AND x->>'invoice_status'='UNPAID' AND x->>'settlement_state'='REVERSED' AND x->>'fulfilled_at' IS NOT NULL) THEN RAISE EXCEPTION 'REVERSAL_PROJECTION'; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'summary') x WHERE x->>'category'='MERCHANDISE' AND x->>'linked_receipts'='0' AND x->>'open_invoice_value'='25000' AND x->>'fulfilled_orders'='1') THEN RAISE EXCEPTION 'REVERSED_SUMMARY'; END IF;
 IF r->'exceptions'->>'receipt_count' IS DISTINCT FROM '0' OR r->'exceptions'->>'fulfilled_unpaid_count' IS DISTINCT FROM '1' OR r->'exceptions'->>'fulfilled_unpaid_value' IS DISTINCT FROM '25000' THEN RAISE EXCEPTION 'RECEIPT_QUEUE_REVERSED'; END IF;
 IF r->'ledger'->>'cash_in' IS DISTINCT FROM '25000' OR r->'ledger'->>'cash_out' IS DISTINCT FROM '25000' OR r->'ledger'->>'cash_balance' IS DISTINCT FROM '0' OR r->'ledger'->>'net_receipts' IS DISTINCT FROM '0' OR r->'ledger'->>'net_expense' IS DISTINCT FROM '0' OR r->'ledger'->>'correction_count' IS DISTINCT FROM '1' OR r->'ledger'->>'reconciled' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'REVERSED_LEDGER'; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'orders') x WHERE x->>'id'=q::text AND x->>'receipt_state'='NONE' AND x->>'cancel_blocked'='true') THEN RAISE EXCEPTION 'REVERSED_RECEIPT_PROJECTION'; END IF;
 BEGIN PERFORM public.manage_club_commerce(c,gen_random_uuid(),'CANCEL',q,3,'{"reason":"Tidak jadi"}'); RAISE EXCEPTION 'FULFILLED_CANCEL'; EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'INVALID_STATE' THEN RAISE; END IF; END;
END $settlement_test$;
RESET ROLE;
DO $settlement_verify$ BEGIN
 IF (SELECT count(*) FROM public.club_cash_entries WHERE club_id='39100000-0000-4000-8000-000000000001')<>2
 OR (SELECT count(*) FROM gasbola_private.commerce_settlement_links WHERE club_id='39100000-0000-4000-8000-000000000001')<>1
 OR (SELECT sum(CASE WHEN direction='IN' THEN amount_idr ELSE -amount_idr END) FROM public.club_cash_entries WHERE club_id='39100000-0000-4000-8000-000000000001')<>0 THEN RAISE EXCEPTION 'SETTLEMENT_LEDGER_DUPLICATE'; END IF;
END $settlement_verify$;
-- Exercise actual membership and expense journal actions in the same rollback fixture.
INSERT INTO public.club_players(id,club_id,membership_id,display_name,position) VALUES
 ('59100000-0000-4000-8000-000000000001','39100000-0000-4000-8000-000000000001','49100000-0000-4000-8000-000000000002','Commerce member','FW');
SET LOCAL ROLE authenticated;
DO $cross_domain$
DECLARE c uuid:='39100000-0000-4000-8000-000000000001'; cy uuid; d uuid; payment uuid; expense uuid; r jsonb; l jsonb;
BEGIN
 r:=zz_commerce_finance_test.call_ledger(c,gen_random_uuid(),'CREATE_CYCLE','{"start":"2027-01-01","end":"2027-01-31","fee":20000,"goalkeeperFree":false}');
 cy:=(r->>'cycleId')::uuid;
 SELECT id INTO STRICT d FROM public.club_dues WHERE club_id=c AND cycle_id=cy AND player_id='59100000-0000-4000-8000-000000000001';
 l:=public.get_club_commerce(c,0,0)->'ledger';
 IF l->>'open_dues_count' IS DISTINCT FROM '1' OR l->>'open_dues_value' IS DISTINCT FROM '20000' OR l->>'net_receipts' IS DISTINCT FROM '0' THEN RAISE EXCEPTION 'DUES_NOT_CASH'; END IF;
 r:=zz_commerce_finance_test.call_ledger(c,gen_random_uuid(),'PAY_DUE',jsonb_build_object('due',d));payment:=(r->>'entryId')::uuid;
 r:=zz_commerce_finance_test.call_ledger(c,gen_random_uuid(),'EXPENSE',jsonb_build_object('cycle',cy,'amount',5000,'title','Operating expense'));expense:=(r->>'entryId')::uuid;
 l:=public.get_club_commerce(c,0,0)->'ledger';
 IF l->>'membership_receipts' IS DISTINCT FROM '20000' OR l->>'open_dues_value' IS DISTINCT FROM '0' OR l->>'net_expense' IS DISTINCT FROM '5000' OR l->>'cash_balance' IS DISTINCT FROM '15000' OR l->>'reconciled' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'CROSS_DOMAIN_LEDGER'; END IF;
 PERFORM zz_commerce_finance_test.call_ledger(c,gen_random_uuid(),'REVERSE',jsonb_build_object('entry',expense,'reason','Expense correction'));
 PERFORM zz_commerce_finance_test.call_ledger(c,gen_random_uuid(),'REVERSE',jsonb_build_object('entry',payment,'reason','Dues correction'));
 l:=public.get_club_commerce(c,0,0)->'ledger';
 IF l->>'membership_receipts' IS DISTINCT FROM '0' OR l->>'open_dues_count' IS DISTINCT FROM '1' OR l->>'open_dues_value' IS DISTINCT FROM '20000' OR l->>'net_expense' IS DISTINCT FROM '0' OR l->>'cash_balance' IS DISTINCT FROM '0' OR l->>'correction_count' IS DISTINCT FROM '3' OR l->>'reconciled' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'CROSS_DOMAIN_REVERSAL'; END IF;
END $cross_domain$;
DO $exception_queue$
DECLARE c uuid:='39100000-0000-4000-8000-000000000001'; cy uuid; q uuid:=current_setting('commerce.test.settlement_order')::uuid; a uuid; b uuid; r jsonb; ex jsonb;
BEGIN
 SELECT id INTO STRICT cy FROM public.club_dues_cycles WHERE club_id=c AND starts_on='2027-01-01';
 r:=zz_commerce_finance_test.call_ledger(c,gen_random_uuid(),'INCOME',jsonb_build_object('cycle',cy,'amount',24000,'title','Commerce '||q::text)); a:=(r->>'entryId')::uuid;
 ex:=public.get_club_commerce(c,0,0)->'exceptions';
 IF ex->'receipts'->0->>'reason' IS DISTINCT FROM 'RECEIPT_MISMATCH' THEN RAISE EXCEPTION 'MISMATCH_NOT_FLAGGED'; END IF;
 r:=zz_commerce_finance_test.call_ledger(c,gen_random_uuid(),'INCOME',jsonb_build_object('cycle',cy,'amount',25000,'title','Commerce '||q::text)); b:=(r->>'entryId')::uuid;
 ex:=public.get_club_commerce(c,0,0)->'exceptions';
 IF ex->>'receipt_count' IS DISTINCT FROM '2' OR ex->>'receipt_review_count' IS DISTINCT FROM '2' OR (SELECT count(*) FROM jsonb_array_elements(ex->'receipts') x WHERE x->>'reason'='DUPLICATE_REFERENCE')<>2 THEN RAISE EXCEPTION 'DUPLICATE_NOT_FLAGGED'; END IF;
 PERFORM zz_commerce_finance_test.call_ledger(c,gen_random_uuid(),'REVERSE',jsonb_build_object('entry',a,'reason','Incorrect receipt'));
 ex:=public.get_club_commerce(c,0,0)->'exceptions';
 IF ex->>'receipt_count' IS DISTINCT FROM '1' OR ex->>'link_required_count' IS DISTINCT FROM '1' OR ex->'receipts'->0->>'id' IS DISTINCT FROM b::text THEN RAISE EXCEPTION 'DUPLICATE_CORRECTION'; END IF;
 PERFORM zz_commerce_finance_test.call_ledger(c,gen_random_uuid(),'INCOME',jsonb_build_object('cycle',cy,'amount',5000,'title','Sponsor receipt'));
 PERFORM zz_commerce_finance_test.call_ledger(c,gen_random_uuid(),'INCOME',jsonb_build_object('cycle',cy,'amount',1000,'title','Commerce 00000000-0000-4000-8000-000000000099'));
 ex:=public.get_club_commerce(c,0,0)->'exceptions';
 IF ex->>'receipt_count' IS DISTINCT FROM '3' OR ex->>'receipt_value' IS DISTINCT FROM '31000' OR ex->>'receipt_review_count' IS DISTINCT FROM '1' OR ex->>'link_required_count' IS DISTINCT FROM '1' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(ex->'receipts') x WHERE x->>'reason'='UNATTRIBUTED') OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(ex->'receipts') x WHERE x->>'reason'='UNKNOWN_ORDER') THEN RAISE EXCEPTION 'UNATTRIBUTED_QUEUE'; END IF;
 IF public.get_club_commerce(c,50,50)->'exceptions' IS DISTINCT FROM ex THEN RAISE EXCEPTION 'EXCEPTION_PAGE_DEPENDENCE'; END IF;
END $exception_queue$;
RESET ROLE;
-- Exercise Commerce's additional guard in the existing disposable fixture.
-- Expanding the constraint here is test-only; no lifecycle grant or production activation.
ALTER TABLE public.clubs DROP CONSTRAINT clubs_status_check;
ALTER TABLE public.clubs ADD CONSTRAINT clubs_status_check CHECK (status IN ('PENDING','APPROVED','REJECTED','ARCHIVED','SUSPENDED'));
DO $lifecycle_guard$
DECLARE c uuid:='39100000-0000-4000-8000-000000000001';
BEGIN
 UPDATE gasbola_private.commerce_club_access SET enabled=false WHERE club_id=c;
 BEGIN UPDATE public.clubs SET status='SUSPENDED' WHERE id=c; RAISE EXCEPTION 'DISABLED_COMMERCE_OBLIGATION_BYPASS';
 EXCEPTION WHEN object_not_in_prerequisite_state THEN IF SQLERRM<>'COMMERCE_OBLIGATIONS_REVIEW_REQUIRED' THEN RAISE; END IF; END;
 UPDATE gasbola_private.commerce_club_access SET enabled=true WHERE club_id=c;
END $lifecycle_guard$;
SET LOCAL ROLE authenticated;
DO $resolve_obligations$
DECLARE c uuid:='39100000-0000-4000-8000-000000000001'; q uuid:=current_setting('commerce.test.settlement_order')::uuid; e uuid; unknown uuid;
BEGIN
 SELECT (x->>'id')::uuid INTO STRICT e FROM jsonb_array_elements(public.get_club_commerce(c,0,0)->'exceptions'->'receipts') x WHERE x->>'reason'='LINK_REQUIRED';
 SELECT (x->>'id')::uuid INTO STRICT unknown FROM jsonb_array_elements(public.get_club_commerce(c,0,0)->'exceptions'->'receipts') x WHERE x->>'reason'='UNKNOWN_ORDER';
 PERFORM public.manage_club_commerce(c,gen_random_uuid(),'LINK_RECEIPT',q,3,jsonb_build_object('entryId',e));
 PERFORM set_config('commerce.test.unknown_receipt',unknown::text,true);
END $resolve_obligations$;
RESET ROLE;
DO $unlinked_guard$
DECLARE c uuid:='39100000-0000-4000-8000-000000000001';
BEGIN
 BEGIN UPDATE public.clubs SET status='SUSPENDED' WHERE id=c; RAISE EXCEPTION 'UNKNOWN_RECEIPT_BYPASS';
 EXCEPTION WHEN object_not_in_prerequisite_state THEN IF SQLERRM<>'COMMERCE_OBLIGATIONS_REVIEW_REQUIRED' THEN RAISE; END IF; END;
END $unlinked_guard$;
SET LOCAL ROLE authenticated;
SELECT zz_commerce_finance_test.call_ledger('39100000-0000-4000-8000-000000000001',gen_random_uuid(),'REVERSE',jsonb_build_object('entry',current_setting('commerce.test.unknown_receipt')::uuid,'reason','Incorrect reference'));
RESET ROLE;
DO $closed_guard$
DECLARE c uuid:='39100000-0000-4000-8000-000000000001'; q uuid:=current_setting('commerce.test.settlement_order')::uuid; snapshot jsonb; current_row jsonb;
BEGIN
 SELECT to_jsonb(o) INTO snapshot FROM gasbola_private.commerce_orders o WHERE id=q;
 UPDATE public.clubs SET status='SUSPENDED' WHERE id=c;
 BEGIN UPDATE gasbola_private.commerce_orders SET revision=revision+1 WHERE id=q; RAISE EXCEPTION 'SUSPENDED_COMMERCE_WRITE';
 EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'COMMERCE_CLUB_READ_ONLY' THEN RAISE; END IF; END;
 BEGIN DELETE FROM gasbola_private.commerce_settlement_links WHERE order_id=q; RAISE EXCEPTION 'SUSPENDED_LINK_DELETE';
 EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'COMMERCE_CLUB_READ_ONLY' THEN RAISE; END IF; END;
 BEGIN UPDATE gasbola_private.commerce_club_access SET enabled=false WHERE club_id=c; RAISE EXCEPTION 'SUSPENDED_ACCESS_WRITE';
 EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'COMMERCE_CLUB_READ_ONLY' THEN RAISE; END IF; END;
 UPDATE public.clubs SET status='APPROVED' WHERE id=c;
 SELECT to_jsonb(o) INTO current_row FROM gasbola_private.commerce_orders o WHERE id=q;
 IF current_row IS DISTINCT FROM snapshot OR (SELECT count(*) FROM gasbola_private.commerce_settlement_links WHERE order_id=q)<>2 THEN RAISE EXCEPTION 'REACTIVATION_HISTORY_CHANGED'; END IF;
END $closed_guard$;
-- Independent reporting remains available without enabling the catalogue.
UPDATE gasbola_private.commerce_club_access SET enabled=false WHERE club_id='39100000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000001","session_id":"29100000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $finance_report$
DECLARE c uuid:='39100000-0000-4000-8000-000000000001'; cy uuid; first jsonb; second jsonb; empty_page jsonb;
BEGIN
 SELECT id INTO STRICT cy FROM public.club_dues_cycles WHERE club_id=c AND starts_on='2027-01-01';
 FOR i IN 1..50 LOOP
  PERFORM zz_commerce_finance_test.call_ledger(c,gen_random_uuid(),'INCOME',jsonb_build_object('cycle',cy,'amount',100,'title','Independent receipt '||i));
 END LOOP;
 first:=public.get_club_business_finance(c,0); second:=public.get_club_business_finance(c,50); empty_page:=public.get_club_business_finance(c,100);
 IF first->>'contract' IS DISTINCT FROM 'GASBOLA_BUSINESS_FINANCE_V1' OR first->>'offset' IS DISTINCT FROM '0' OR first->>'paymentEnabled' IS DISTINCT FROM 'false'
 OR first->'exceptions'->>'receipt_count' IS DISTINCT FROM '51' OR first->'exceptions'->>'receipt_value' IS DISTINCT FROM '10000'
 OR jsonb_array_length(first->'exceptions'->'receipts')<>50 OR first->'exceptions'->>'more_receipts' IS DISTINCT FROM 'true'
 OR second->>'offset' IS DISTINCT FROM '50' OR jsonb_array_length(second->'exceptions'->'receipts')<>1 OR second->'exceptions'->>'more_receipts' IS DISTINCT FROM 'false'
 OR jsonb_array_length(empty_page->'exceptions'->'receipts')<>0 OR empty_page->'exceptions'->>'more_receipts' IS DISTINCT FROM 'false'
 OR first->'ledger' IS DISTINCT FROM second->'ledger' OR first->'summary' IS DISTINCT FROM second->'summary'
 OR first->'attribution' IS DISTINCT FROM second->'attribution'
 OR first->'attribution' IS DISTINCT FROM '{"membership":"JOURNAL_LINKED","commerce":"JOURNAL_LINKED","openMabar":"EXTERNAL_EVIDENCE_ONLY","sponsorship":"NOT_JOURNAL_LINKED","competition":"NOT_JOURNAL_LINKED","includedInCash":false,"externalEvents":{"verified_count":0,"verified_value":0,"refund_count":0,"refund_value":0,"late_received_count":0,"late_received_value":0,"late_refund_count":0,"late_refund_value":0}}'::jsonb
 OR EXISTS(SELECT 1 FROM jsonb_array_elements(first->'exceptions'->'receipts') x JOIN jsonb_array_elements(second->'exceptions'->'receipts') y ON x->>'id'=y->>'id')
 OR first->'ledger'->>'reconciled' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'INDEPENDENT_REPORT_PAGINATION'; END IF;
 BEGIN PERFORM public.get_club_commerce(c,0,0); RAISE EXCEPTION 'REPORT_ACTIVATED_COMMERCE'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'COMMERCE_DISABLED' THEN RAISE; END IF; END;
 BEGIN PERFORM public.get_club_business_finance(c,-1); RAISE EXCEPTION 'REPORT_INVALID_OFFSET'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END $finance_report$;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000002","session_id":"29100000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.get_club_business_finance('39100000-0000-4000-8000-000000000001',0); RAISE EXCEPTION 'MEMBER_REPORT_LEAK'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000003","session_id":"29100000-0000-4000-8000-000000000003","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.get_club_business_finance('39100000-0000-4000-8000-000000000001',0); RAISE EXCEPTION 'OUTSIDER_REPORT_LEAK'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK;
