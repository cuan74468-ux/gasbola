begin;
insert into auth.users(id,aud,role,email,is_anonymous,email_confirmed_at) values
('15310000-0000-4000-8000-000000000001','authenticated','authenticated','demo-scope-a@example.invalid',false,now()),
('15310000-0000-4000-8000-000000000002','authenticated','authenticated','demo-scope-b@example.invalid',false,now());
insert into auth.identities(provider_id,user_id,identity_data,provider) values
('demo-test-subject-a','15310000-0000-4000-8000-000000000001','{"sub":"demo-test-subject-a","email_verified":true}','google'),
('demo-test-subject-b','15310000-0000-4000-8000-000000000002','{"sub":"demo-test-subject-b","email_verified":true}','google');
insert into auth.sessions(id,user_id,not_after) values
('25310000-0000-4000-8000-000000000001','15310000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('25310000-0000-4000-8000-000000000002','15310000-0000-4000-8000-000000000002',now()+interval '1 hour');
insert into public.clubs(id,name,sport,status,workspace_kind,admission_mode) values
('35310000-0000-4000-8000-000000000001','Synthetic demo','FUTSAL','APPROVED','DEMO','CLOSED'),
('35310000-0000-4000-8000-000000000002','Synthetic regular','FUTSAL','APPROVED','REGULAR','CLOSED');
insert into public.club_players(id,club_id,display_name,position,status,player_number) values
('55310000-0000-4000-8000-000000000001','35310000-0000-4000-8000-000000000001','Demo player','FW','APPROVED',1),
('55310000-0000-4000-8000-000000000002','35310000-0000-4000-8000-000000000002','Regular private player','FW','APPROVED',1);
insert into gasbola_private.legacy_identity_map(source_namespace,entity_type,legacy_id,target_id) values
('regular','account','demo-test-account','15310000-0000-4000-8000-000000000001'),
('demo','club','demo-test-club','35310000-0000-4000-8000-000000000001');
insert into gasbola_private.migration_batches(id,source_namespace,source_revision,source_sha256,status) values
('45310000-0000-4000-8000-000000000001','regular',1,repeat('a',64),'RECONCILED');
do $$ declare raw text:='{"rev":1,"profiles":[{"uid":"demo-test-account","name":"Demo Test","demoBio":"Synthetic bio"}],"clubs":[{"id":"demo-test-club","requestedBy":"demo-test-account","inviteCode":"SECRET_TEST","businessDraft":{"payment":"DANA","offers":[]}}],"members":[],"requests":[],"seasons":[],"days":[],"attendance":[],"comps":[],"cycles":[],"dues":[],"cash":[],"audit":[],"receipts":[],"sparring":[],"guests":[]}';begin
 insert into gasbola_private.migration_batches(id,source_namespace,source_revision,source_sha256,status) values('45310000-0000-4000-8000-000000000002','demo',1,encode(sha256(convert_to(raw,'UTF8')),'hex'),'PLANNED');
 perform gasbola_private.preserve_legacy_source('45310000-0000-4000-8000-000000000002',raw);
 update gasbola_private.migration_batches set status='RECONCILED' where id='45310000-0000-4000-8000-000000000002';
end $$;
insert into gasbola_private.legacy_account_reservations(legacy_uid,google_subject_sha256,source_batch_id,demo_eligible) values ('demo-test-account',sha256(convert_to('demo-test-subject-a','UTF8')),'45310000-0000-4000-8000-000000000001',true);
insert into gasbola_private.demo_workspace_bindings(club_id,legacy_uid,source_batch_id) values ('35310000-0000-4000-8000-000000000001','demo-test-account','45310000-0000-4000-8000-000000000002');
set local role authenticated;
do $$ declare d jsonb;begin
 perform set_config('request.jwt.claim.sub','15310000-0000-4000-8000-000000000001',true);
 perform set_config('request.jwt.claims','{"sub":"15310000-0000-4000-8000-000000000001","session_id":"25310000-0000-4000-8000-000000000001","is_anonymous":false}',true);
 d:=public.get_migrated_demo_snapshot();
 if d->>'available'<>'true' or d->>'writeEnabled'<>'false' or d->>'paymentEnabled'<>'false' or d->>'paymentChoice'<>'DANA' or jsonb_array_length(d->'players')<>1 or d->'profile'->>'bio'<>'Synthetic bio' or d::text like '%SECRET_TEST%' or d::text like '%Regular private player%' then raise exception 'DEMO_SCOPE_FAILED';end if;
 if exists(select 1 from public.clubs where id='35310000-0000-4000-8000-000000000001') or exists(select 1 from public.club_memberships where user_id=auth.uid()) then raise exception 'DEMO_DIRECT_ACCESS';end if;
 perform set_config('request.jwt.claim.sub','15310000-0000-4000-8000-000000000002',true);
 perform set_config('request.jwt.claims','{"sub":"15310000-0000-4000-8000-000000000002","session_id":"25310000-0000-4000-8000-000000000002","is_anonymous":false}',true);
 if public.get_migrated_demo_snapshot()->>'available'<>'false' then raise exception 'DEMO_OTHER_ACCOUNT';end if;
 perform set_config('request.jwt.claims','{"sub":"15310000-0000-4000-8000-000000000002","session_id":"25310000-0000-4000-8000-000000000001","is_anonymous":false}',true);
 begin perform public.get_migrated_demo_snapshot();raise exception 'DEMO_WRONG_SESSION';exception when insufficient_privilege then null;end;
 if has_function_privilege('anon','public.get_migrated_demo_snapshot()','EXECUTE') or has_function_privilege('service_role','public.get_migrated_demo_snapshot()','EXECUTE') then raise exception 'DEMO_GRANTS';end if;
end $$;
reset role;
-- CI-only fixture: the validator must reject the demo entitlement but allow an ordinary actor.
do $body$ declare arg jsonb:=jsonb_build_object('p_request',gen_random_uuid(),'p_revision',-1,'p_name','Synthetic regular','p_city','City','p_position','FW'); begin
 perform set_config('request.jwt.claim.sub','15310000-0000-4000-8000-000000000001',true);
 perform set_config('request.jwt.claims','{"sub":"15310000-0000-4000-8000-000000000001","session_id":"25310000-0000-4000-8000-000000000001","is_anonymous":false}',true);
 begin
  perform gasbola_private.matchday_recovery_validate('save_my_profile',arg);
  raise exception 'DEMO_READ_ONLY_REGRESSION';
 exception when insufficient_privilege then if SQLERRM<>'DEMO_READ_ONLY' then raise;end if;end;
 perform set_config('request.jwt.claim.sub','15310000-0000-4000-8000-000000000002',true);
 perform set_config('request.jwt.claims','{"sub":"15310000-0000-4000-8000-000000000002","session_id":"25310000-0000-4000-8000-000000000002","is_anonymous":false}',true);
 if gasbola_private.matchday_recovery_validate('save_my_profile',arg) is distinct from '15310000-0000-4000-8000-000000000002'::uuid then raise exception 'REGULAR_ACTOR_REGRESSION';end if;
end $body$;
select 'DEMO_SERVER_WRITE_GUARD_PASS' result;

INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES('65310000-0000-4000-8000-000000000002','35310000-0000-4000-8000-000000000002','15310000-0000-4000-8000-000000000002','OWNER','APPROVED');
SET LOCAL ROLE authenticated;
DO $body$
DECLARE req uuid:=gen_random_uuid(); c uuid:='35310000-0000-4000-8000-000000000002'; result jsonb; replay jsonb; rev bigint;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','15310000-0000-4000-8000-000000000001',true);
 PERFORM set_config('request.jwt.claims','{"sub":"15310000-0000-4000-8000-000000000001","session_id":"25310000-0000-4000-8000-000000000001","is_anonymous":false}',true);
 begin perform public.claim_club_player('INVALID',req);raise exception 'DIRECT_DEMO_ACCEPTED';exception when insufficient_privilege then if SQLERRM<>'DEMO_READ_ONLY' then raise;end if;end;
 begin perform public.manage_club_agenda_guest(c,req,req,'CONFIGURE',0,NULL,NULL,false,1,'','');raise exception 'DIRECT_DEMO_ACCEPTED';exception when insufficient_privilege then if SQLERRM<>'DEMO_READ_ONLY' then raise;end if;end;
 begin perform public.manage_club_player_link(c,req,req,req,0,'ISSUE','Audit');raise exception 'DIRECT_DEMO_ACCEPTED';exception when insufficient_privilege then if SQLERRM<>'DEMO_READ_ONLY' then raise;end if;end;
 begin perform public.rotate_club_invite(c,req,0,'OPEN');raise exception 'DIRECT_DEMO_ACCEPTED';exception when insufficient_privilege then if SQLERRM<>'DEMO_READ_ONLY' then raise;end if;end;
 begin perform public.manage_club_finance(c,req,'INVALID','{}'::jsonb);raise exception 'DIRECT_DEMO_ACCEPTED';exception when insufficient_privilege then if SQLERRM<>'DEMO_READ_ONLY' then raise;end if;end;
 begin perform public.request_dana_referral(c,req,true);raise exception 'DIRECT_DEMO_ACCEPTED';exception when insufficient_privilege then if SQLERRM<>'DEMO_READ_ONLY' then raise;end if;end;
 begin perform public.save_paid_mabar_draft(c,req,req,0,-1,'Audit',1000,1);raise exception 'DIRECT_DEMO_ACCEPTED';exception when insufficient_privilege then if SQLERRM<>'DEMO_READ_ONLY' then raise;end if;end;
 begin perform public.submit_club_merchant(c,req,-1,'Audit','audit');raise exception 'DIRECT_DEMO_ACCEPTED';exception when insufficient_privilege then if SQLERRM<>'DEMO_READ_ONLY' then raise;end if;end;
 PERFORM set_config('request.jwt.claim.sub','15310000-0000-4000-8000-000000000002',true);
 PERFORM set_config('request.jwt.claims','{"sub":"15310000-0000-4000-8000-000000000002","session_id":"25310000-0000-4000-8000-000000000001","is_anonymous":false}',true);
 begin perform public.claim_club_player('INVALID',req);raise exception 'DIRECT_WRONG_SESSION_ACCEPTED';exception when insufficient_privilege then if SQLERRM<>'AUTH_REQUIRED' then raise;end if;end;
 begin perform public.manage_club_agenda_guest(c,req,req,'CONFIGURE',0,NULL,NULL,false,1,'','');raise exception 'DIRECT_WRONG_SESSION_ACCEPTED';exception when insufficient_privilege then if SQLERRM<>'AUTH_REQUIRED' then raise;end if;end;
 begin perform public.manage_club_player_link(c,req,req,req,0,'ISSUE','Audit');raise exception 'DIRECT_WRONG_SESSION_ACCEPTED';exception when insufficient_privilege then if SQLERRM<>'AUTH_REQUIRED' then raise;end if;end;
 begin perform public.rotate_club_invite(c,req,0,'OPEN');raise exception 'DIRECT_WRONG_SESSION_ACCEPTED';exception when insufficient_privilege then if SQLERRM<>'AUTH_REQUIRED' then raise;end if;end;
 begin perform public.manage_club_finance(c,req,'INVALID','{}'::jsonb);raise exception 'DIRECT_WRONG_SESSION_ACCEPTED';exception when insufficient_privilege then if SQLERRM<>'AUTH_REQUIRED' then raise;end if;end;
 begin perform public.request_dana_referral(c,req,true);raise exception 'DIRECT_WRONG_SESSION_ACCEPTED';exception when insufficient_privilege then if SQLERRM<>'AUTH_REQUIRED' then raise;end if;end;
 begin perform public.save_paid_mabar_draft(c,req,req,0,-1,'Audit',1000,1);raise exception 'DIRECT_WRONG_SESSION_ACCEPTED';exception when insufficient_privilege then if SQLERRM<>'AUTH_REQUIRED' then raise;end if;end;
 begin perform public.submit_club_merchant(c,req,-1,'Audit','audit');raise exception 'DIRECT_WRONG_SESSION_ACCEPTED';exception when insufficient_privilege then if SQLERRM<>'AUTH_REQUIRED' then raise;end if;end;
 PERFORM set_config('request.jwt.claims','{"sub":"15310000-0000-4000-8000-000000000002","session_id":"25310000-0000-4000-8000-000000000002","is_anonymous":false}',true);
 SELECT revision INTO rev FROM public.clubs WHERE id=c;
 result:=public.rotate_club_invite(c,req,rev,'OPEN');
 IF result->>'code_revealed' IS DISTINCT FROM 'true' OR char_length(result->>'code')<>32 THEN RAISE EXCEPTION 'REGULAR_INVITE_FAILED';END IF;
 replay:=public.rotate_club_invite(c,req,rev,'OPEN');
 IF replay->>'code_revealed' IS DISTINCT FROM 'false' OR replay->>'code' IS NOT NULL THEN RAISE EXCEPTION 'INVITE_REPLAY_REVEALED';END IF;
 IF has_function_privilege('authenticated','gasbola_private.assert_regular_write_actor()','EXECUTE') THEN RAISE EXCEPTION 'GUARD_HELPER_EXPOSED';END IF;
END $body$;
RESET ROLE;
SELECT 'DIRECT_WRITE_DEMO_AND_SESSION_GUARD_PASS' result;
ROLLBACK;
