-- Run only on an isolated migrated test database after installing the candidate.
-- All fixtures are synthetic; the test transaction is rolled back.
begin;
insert into auth.users(id,aud,role,email,is_anonymous) values
('19700000-0000-4000-8000-000000000001','authenticated','authenticated','recovery-a@example.invalid',false),
('19700000-0000-4000-8000-000000000002','authenticated','authenticated','recovery-b@example.invalid',false);
insert into auth.sessions(id,user_id,not_after) values
('29700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29700000-0000-4000-8000-000000000002','19700000-0000-4000-8000-000000000002',now()+interval '1 hour'),
('29700000-0000-4000-8000-000000000003','19700000-0000-4000-8000-000000000001',now()-interval '1 hour');
insert into public.clubs(id,name,sport,status,workspace_kind,admission_mode) values
('39700000-0000-4000-8000-000000000001','Recovery fixture','FUTSAL','APPROVED','REGULAR','CLOSED');
insert into gasbola_private.identity_requests(actor_id,request_id,payload,result) values
('19700000-0000-4000-8000-000000000001','69700000-0000-4000-8000-000000000001','{"private":"not returned"}','{"name":"not returned"}'),
('19700000-0000-4000-8000-000000000001','69700000-0000-4000-8000-000000000004','{}','{}'),
('19700000-0000-4000-8000-000000000001','69700000-0000-4000-8000-000000000005','{}',null);
insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload,result) values
('19700000-0000-4000-8000-000000000001','69700000-0000-4000-8000-000000000002','39700000-0000-4000-8000-000000000001','{}','{}'),
('19700000-0000-4000-8000-000000000001','69700000-0000-4000-8000-000000000004','39700000-0000-4000-8000-000000000001','{}','{}');
insert into gasbola_private.finance_requests(actor_id,request_id,club_id,action,payload,result) values
('19700000-0000-4000-8000-000000000001','69700000-0000-4000-8000-000000000003','39700000-0000-4000-8000-000000000001','CREATE_CYCLE','{}','{"balanceIdr":123}');
do $$
begin
 if has_function_privilege('anon','public.get_original_request_status(uuid)','EXECUTE') or has_function_privilege('service_role','public.get_original_request_status(uuid)','EXECUTE') then raise exception 'UNSAFE_GRANT';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000001","is_anonymous":false}',true);
do $$
declare q uuid; answer jsonb; expected text; n int;
begin
 for n in 1..6 loop
  q:=('69700000-0000-4000-8000-00000000000'||n)::uuid;
  expected:=case when n<=3 then 'COMMITTED' when n=4 then 'AMBIGUOUS' else 'UNKNOWN' end;
  answer:=public.get_original_request_status(q);
  if answer is distinct from jsonb_build_object('contract','GASBOLA_ORIGINAL_REQUEST_STATUS_V1','requestId',q,'status',expected) then raise exception 'STATUS_OR_DATA_LEAK %',n;end if;
 end loop;
 begin perform public.get_original_request_status(null);raise exception 'NULL_ACCEPTED';exception when invalid_parameter_value then null;end;
end $$;
select set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000002","session_id":"29700000-0000-4000-8000-000000000002","is_anonymous":false}',true);
do $$ begin
 if public.get_original_request_status('69700000-0000-4000-8000-000000000001')->>'status'<>'UNKNOWN' then raise exception 'OTHER_ACTOR_LEAK';end if;
end $$;
select set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000003","is_anonymous":false}',true);
do $$ begin
 begin perform public.get_original_request_status('69700000-0000-4000-8000-000000000001');raise exception 'EXPIRED_ACCEPTED';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000001","is_anonymous":true}',true);
do $$ begin
 begin perform public.get_original_request_status('69700000-0000-4000-8000-000000000001');raise exception 'ANONYMOUS_ACCEPTED';exception when insufficient_privilege then null;end;
end $$;
rollback;
