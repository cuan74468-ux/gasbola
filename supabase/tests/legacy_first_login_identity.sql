begin;
insert into auth.users(id,aud,role,email,is_anonymous) values
('19000000-0000-4000-8000-000000000001','authenticated','authenticated','legacy-one@example.invalid',false),
('19000000-0000-4000-8000-000000000002','authenticated','authenticated','legacy-two@example.invalid',false),
('19000000-0000-4000-8000-000000000003','authenticated','authenticated','legacy-three@example.invalid',false),
('19000000-0000-4000-8000-000000000004','authenticated','authenticated','legacy-four@example.invalid',false);
insert into auth.identities(provider_id,user_id,identity_data,provider) values
('test-subject-1','19000000-0000-4000-8000-000000000001','{"sub":"test-subject-1","email_verified":true}','google'),
('test-subject-2','19000000-0000-4000-8000-000000000002','{"sub":"test-subject-2","email_verified":true}','google'),
('test-subject-3','19000000-0000-4000-8000-000000000003','{"sub":"test-subject-3","email_verified":false}','google'),
('test-subject-4','19000000-0000-4000-8000-000000000004','{"sub":"test-subject-4","email_verified":true}','google');
insert into auth.sessions(id,user_id,not_after) values
('29000000-0000-4000-8000-000000000001','19000000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29000000-0000-4000-8000-000000000002','19000000-0000-4000-8000-000000000002',now()+interval '1 hour'),
('29000000-0000-4000-8000-000000000003','19000000-0000-4000-8000-000000000003',now()+interval '1 hour'),
('29000000-0000-4000-8000-000000000004','19000000-0000-4000-8000-000000000004',now()+interval '1 hour');
insert into gasbola_private.migration_batches(id,source_namespace,source_revision,source_sha256,status) values
('39000000-0000-4000-8000-000000000001','regular',1,repeat('a',64),'VALIDATED'),
('39000000-0000-4000-8000-000000000002','demo',1,repeat('b',64),'VALIDATED');
insert into gasbola_private.legacy_account_reservations(legacy_uid,google_subject_sha256,source_batch_id,link_enabled,demo_eligible) values
('synthetic-legacy-one',sha256(convert_to('test-subject-1','UTF8')),'39000000-0000-4000-8000-000000000001',true,true),
('synthetic-legacy-two',sha256(convert_to('test-subject-2','UTF8')),'39000000-0000-4000-8000-000000000001',false,false),
('synthetic-legacy-three',sha256(convert_to('test-subject-3','UTF8')),'39000000-0000-4000-8000-000000000001',true,false),
('synthetic-legacy-four',sha256(convert_to('test-subject-4','UTF8')),'39000000-0000-4000-8000-000000000002',true,false);
set local role authenticated;
select set_config('request.jwt.claim.sub','19000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"19000000-0000-4000-8000-000000000001","session_id":"29000000-0000-4000-8000-000000000001","is_anonymous":false}',true);
do $$ declare r jsonb; begin
 r:=public.link_my_legacy_account();
 if r is distinct from '{"status":"LINKED","demoEligible":true}'::jsonb then raise exception 'LINK_FAILED'; end if;
 if public.link_my_legacy_account() is distinct from r then raise exception 'REPLAY_FAILED'; end if;
 if exists(select 1 from public.profiles where user_id=auth.uid()) or exists(select 1 from public.club_memberships where user_id=auth.uid()) then raise exception 'UNAUTHORIZED_SIDE_EFFECT'; end if;
 begin perform count(*) from gasbola_private.legacy_account_reservations;raise exception 'PRIVATE_READ_ACCEPTED';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','19000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"19000000-0000-4000-8000-000000000002","session_id":"29000000-0000-4000-8000-000000000002","is_anonymous":false}',true);
do $$ begin if public.link_my_legacy_account()->>'status'<>'NOT_AVAILABLE' then raise exception 'DISABLED_ACCEPTED';end if;end $$;
select set_config('request.jwt.claim.sub','19000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"19000000-0000-4000-8000-000000000003","session_id":"29000000-0000-4000-8000-000000000003","is_anonymous":false}',true);
do $$ begin if public.link_my_legacy_account()->>'status'<>'REVIEW_REQUIRED' then raise exception 'UNVERIFIED_ACCEPTED';end if;end $$;
select set_config('request.jwt.claim.sub','19000000-0000-4000-8000-000000000004',true);
select set_config('request.jwt.claims','{"sub":"19000000-0000-4000-8000-000000000004","session_id":"29000000-0000-4000-8000-000000000004","is_anonymous":false}',true);
do $$ begin if public.link_my_legacy_account()->>'status'<>'NOT_AVAILABLE' then raise exception 'DEMO_NAMESPACE_ACCEPTED';end if;end $$;
select set_config('request.jwt.claims','{"sub":"19000000-0000-4000-8000-000000000004","session_id":"29000000-0000-4000-8000-000000000001","is_anonymous":false}',true);
do $$ begin begin perform public.link_my_legacy_account();raise exception 'OTHER_SESSION_ACCEPTED';exception when insufficient_privilege then null;end;end $$;
reset role;
do $$ begin if (select count(*) from gasbola_private.legacy_identity_map where legacy_id like 'synthetic-legacy-%')<>1 then raise exception 'MAP_COUNT';end if;end $$;
set local role anon;
do $$ begin begin perform public.link_my_legacy_account();raise exception 'ANON_ACCEPTED';exception when insufficient_privilege then null;end;end $$;
reset role;
select 'PASS: first-login legacy identity binding' as result;
rollback;
