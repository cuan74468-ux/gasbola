begin;
insert into auth.users(id,aud,role,email,is_anonymous) values
('19200000-0000-4000-8000-000000000001','authenticated','authenticated','finance-owner@example.invalid',false),
('19200000-0000-4000-8000-000000000002','authenticated','authenticated','finance-player@example.invalid',false),
('19200000-0000-4000-8000-000000000003','authenticated','authenticated','finance-other@example.invalid',false);
insert into auth.sessions(id,user_id,not_after) values
('29200000-0000-4000-8000-000000000001','19200000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29200000-0000-4000-8000-000000000002','19200000-0000-4000-8000-000000000002',now()+interval '1 hour'),
('29200000-0000-4000-8000-000000000003','19200000-0000-4000-8000-000000000003',now()+interval '1 hour');
insert into public.clubs(id,name,sport,status,workspace_kind,admission_mode) values
('39200000-0000-4000-8000-000000000001','Finance A','FUTSAL','APPROVED','REGULAR','CLOSED'),
('39200000-0000-4000-8000-000000000002','Finance B','FUTSAL','APPROVED','REGULAR','CLOSED'),
('39200000-0000-4000-8000-000000000003','Finance demo','FUTSAL','APPROVED','DEMO','CLOSED');
insert into public.club_memberships(id,club_id,user_id,role,status) values
('49200000-0000-4000-8000-000000000001','39200000-0000-4000-8000-000000000001','19200000-0000-4000-8000-000000000001','OWNER','APPROVED'),
('49200000-0000-4000-8000-000000000002','39200000-0000-4000-8000-000000000001','19200000-0000-4000-8000-000000000002','MEMBER','APPROVED'),
('49200000-0000-4000-8000-000000000003','39200000-0000-4000-8000-000000000002','19200000-0000-4000-8000-000000000003','OWNER','APPROVED');
insert into public.club_players(id,club_id,membership_id,display_name,position) values
('59200000-0000-4000-8000-000000000001','39200000-0000-4000-8000-000000000001','49200000-0000-4000-8000-000000000001','Owner','GK'),
('59200000-0000-4000-8000-000000000002','39200000-0000-4000-8000-000000000001','49200000-0000-4000-8000-000000000002','Member','FW'),
('59200000-0000-4000-8000-000000000003','39200000-0000-4000-8000-000000000001',null,'Manual','DF');
CREATE SCHEMA zz_finance_test;
REVOKE ALL ON SCHEMA zz_finance_test FROM PUBLIC;
GRANT USAGE ON SCHEMA zz_finance_test TO authenticated;
CREATE FUNCTION zz_finance_test.receipt(p_club uuid,p_request uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $body$
 SELECT result FROM gasbola_private.finance_requests WHERE club_id=p_club AND actor_id=auth.uid() AND request_id=p_request
$body$;
REVOKE ALL ON FUNCTION zz_finance_test.receipt(uuid,uuid) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION zz_finance_test.receipt(uuid,uuid) TO authenticated;
CREATE FUNCTION zz_finance_test.call_ledger(p_club uuid,p_request uuid,p_action text,p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $body$
DECLARE a jsonb:=jsonb_build_object('p_club',p_club,'p_request',p_request,'p_action',p_action,'p_payload',p_payload);j jsonb;result jsonb;
BEGIN
 j:=public.matchday_recovery_reserve('manage_club_finance',a);
 IF j->>'requestId' IS DISTINCT FROM p_request::text OR j->>'status' NOT IN ('PENDING','COMMITTED') THEN RAISE EXCEPTION 'FINANCE_RESERVE_FAILED';END IF;
 j:=public.matchday_recovery_execute('manage_club_finance',a);
 IF j->>'status'='FAILED' THEN RAISE EXCEPTION 'FINANCE_DOMAIN_REJECTED' USING ERRCODE='55000';END IF;
 IF j->>'status' IS DISTINCT FROM 'COMMITTED' OR j->>'requestId' IS DISTINCT FROM p_request::text THEN RAISE EXCEPTION 'FINANCE_COMMIT_FAILED';END IF;
 result:=zz_finance_test.receipt(p_club,p_request);IF jsonb_typeof(result) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'FINANCE_RECEIPT_MISSING';END IF;RETURN result;
END $body$;
REVOKE ALL ON FUNCTION zz_finance_test.call_ledger(uuid,uuid,text,jsonb) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION zz_finance_test.call_ledger(uuid,uuid,text,jsonb) TO authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub','19200000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"19200000-0000-4000-8000-000000000001","session_id":"29200000-0000-4000-8000-000000000001","is_anonymous":false}',true);
do $$
declare c uuid:='39200000-0000-4000-8000-000000000001'; cy uuid; d uuid; pay uuid; exp uuid; r jsonb; q jsonb:='{"start":"2027-01-01","end":"2027-01-31","fee":20000,"goalkeeperFree":true}';
begin
 r:=zz_finance_test.call_ledger(c,'69200000-0000-4000-8000-000000000001','CREATE_CYCLE',q);cy:=(r->>'cycleId')::uuid;
 if (r->>'duesCreated')::integer<>2 or (select sum(amount_idr) from public.club_dues where cycle_id=cy)<>20000 then raise exception 'DUES_GENERATION';end if;
 if zz_finance_test.call_ledger(c,'69200000-0000-4000-8000-000000000001','CREATE_CYCLE',q) is distinct from r then raise exception 'REPLAY';end if;
 if exists(select 1 from public.club_cash_entries) then raise exception 'INVOICE_IS_NOT_CASH';end if;
 begin perform zz_finance_test.call_ledger(c,gen_random_uuid(),'CREATE_CYCLE',q);raise exception 'OVERLAP_ACCEPTED';exception when object_not_in_prerequisite_state then null;end;
 select id into d from public.club_dues where cycle_id=cy and amount_idr=20000;
 r:=zz_finance_test.call_ledger(c,gen_random_uuid(),'PAY_DUE',jsonb_build_object('due',d));pay:=(r->>'entryId')::uuid;
 if (r->>'balanceIdr')::bigint<>20000 then raise exception 'PAYMENT_BALANCE';end if;
 begin perform zz_finance_test.call_ledger(c,gen_random_uuid(),'PAY_DUE',jsonb_build_object('due',d));raise exception 'DOUBLE_PAYMENT';exception when object_not_in_prerequisite_state then null;end;
 begin perform zz_finance_test.call_ledger(c,gen_random_uuid(),'EXPENSE',jsonb_build_object('cycle',cy,'amount',25000,'title','Too much'));raise exception 'OVERDRAW';exception when object_not_in_prerequisite_state then null;end;
 r:=zz_finance_test.call_ledger(c,gen_random_uuid(),'EXPENSE',jsonb_build_object('cycle',cy,'amount',5000,'title','Venue'));exp:=(r->>'entryId')::uuid;
 begin perform zz_finance_test.call_ledger(c,gen_random_uuid(),'REVERSE',jsonb_build_object('entry',pay,'reason','Correction'));raise exception 'INSUFFICIENT_REVERSE';exception when object_not_in_prerequisite_state then null;end;
 r:=zz_finance_test.call_ledger(c,gen_random_uuid(),'REVERSE',jsonb_build_object('entry',exp,'reason','Venue correction'));
 if (r->>'balanceIdr')::bigint<>20000 then raise exception 'EXPENSE_REVERSAL';end if;
 r:=zz_finance_test.call_ledger(c,gen_random_uuid(),'REVERSE',jsonb_build_object('entry',pay,'reason','Payment correction'));
 if (r->>'balanceIdr')::bigint<>0 then raise exception 'PAYMENT_REVERSAL';end if;
 begin perform zz_finance_test.call_ledger(c,gen_random_uuid(),'REVERSE',jsonb_build_object('entry',pay,'reason','Again'));raise exception 'DOUBLE_REVERSAL';exception when object_not_in_prerequisite_state then null;end;
 r:=zz_finance_test.call_ledger(c,gen_random_uuid(),'PAY_DUE',jsonb_build_object('due',d));
 if (r->>'balanceIdr')::bigint<>20000 then raise exception 'REPAY';end if;
 begin perform zz_finance_test.call_ledger('39200000-0000-4000-8000-000000000003',gen_random_uuid(),'CREATE_CYCLE',q);raise exception 'DEMO_WRITE';exception when insufficient_privilege then null;end;
 begin update public.club_cash_entries set amount_idr=1 where id=pay;raise exception 'DIRECT_WRITE';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','19200000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"19200000-0000-4000-8000-000000000002","session_id":"29200000-0000-4000-8000-000000000002","is_anonymous":false}',true);
do $$ begin
 if (select count(*) from public.club_dues)<>1 or (select count(*) from public.club_cash_entries)<>3 then raise exception 'MEMBER_PROJECTION';end if;
 begin perform zz_finance_test.call_ledger('39200000-0000-4000-8000-000000000001',gen_random_uuid(),'PAY_DUE','{}');raise exception 'MEMBER_MUTATION';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','19200000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"19200000-0000-4000-8000-000000000003","session_id":"29200000-0000-4000-8000-000000000003","is_anonymous":false}',true);
do $$ begin
 if exists(select 1 from public.club_cash_entries) or exists(select 1 from public.club_dues) then raise exception 'CROSS_CLUB_READ';end if;
 begin perform zz_finance_test.call_ledger('39200000-0000-4000-8000-000000000001',gen_random_uuid(),'CREATE_CYCLE','{}');raise exception 'CROSS_CLUB_WRITE';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$ begin begin update public.club_cash_entries set title='tamper';raise exception 'LEDGER_UPDATE';exception when object_not_in_prerequisite_state then null;end;end $$;
DO $body$ BEGIN
 IF has_function_privilege('authenticated','public.manage_club_finance(uuid,uuid,text,jsonb)','EXECUTE') OR has_function_privilege('authenticated','gasbola_private.finance_mutate(uuid,uuid,text,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'DIRECT_FINANCE_ACL';END IF;
 IF (SELECT count(*) FROM gasbola_private.matchday_recovery_journal WHERE rpc_name='manage_club_finance' AND status='COMMITTED')<>6 THEN RAISE EXCEPTION 'FINANCE_JOURNAL_COUNT';END IF;
 IF EXISTS(SELECT 1 FROM gasbola_private.matchday_recovery_journal WHERE status='PENDING') THEN RAISE EXCEPTION 'PENDING_FINANCE';END IF;
END $body$;
SELECT 'CANONICAL_FINANCE_JOURNAL_PASS' result;
rollback;
