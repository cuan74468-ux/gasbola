begin;
insert into auth.users(id,aud,role,email,is_anonymous) values
('19700000-0000-4000-8000-000000000001','authenticated','authenticated','merchant-owner-a@example.invalid',false),
('19700000-0000-4000-8000-000000000002','authenticated','authenticated','merchant-owner-b@example.invalid',false),
('19700000-0000-4000-8000-000000000003','authenticated','authenticated','merchant-reviewer@example.invalid',false),
('19700000-0000-4000-8000-000000000004','authenticated','authenticated','merchant-treasurer@example.invalid',false);
insert into auth.sessions(id,user_id,not_after) values
('29700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29700000-0000-4000-8000-000000000002','19700000-0000-4000-8000-000000000002',now()+interval '1 hour'),
('29700000-0000-4000-8000-000000000003','19700000-0000-4000-8000-000000000003',now()+interval '1 hour'),
('29700000-0000-4000-8000-000000000004','19700000-0000-4000-8000-000000000004',now()+interval '1 hour');
insert into public.clubs(id,name,sport,status,workspace_kind,admission_mode) values
('39700000-0000-4000-8000-000000000001','Merchant Test A','FUTSAL','APPROVED','REGULAR','CLOSED'),
('39700000-0000-4000-8000-000000000002','Merchant Test B','FUTSAL','APPROVED','REGULAR','CLOSED'),
('39700000-0000-4000-8000-000000000003','Merchant Demo','FUTSAL','APPROVED','DEMO','CLOSED');
insert into public.club_memberships(club_id,user_id,role,status) values
('39700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001','OWNER','APPROVED'),
('39700000-0000-4000-8000-000000000002','19700000-0000-4000-8000-000000000002','OWNER','APPROVED'),
('39700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000004','TREASURER','APPROVED');
insert into gasbola_private.platform_admins(user_id,active) values('19700000-0000-4000-8000-000000000003',true),('19700000-0000-4000-8000-000000000001',true);
do $$ declare a uuid:='39700000-0000-4000-8000-000000000001';b uuid:='39700000-0000-4000-8000-000000000002';u1 uuid:='19700000-0000-4000-8000-000000000001';u2 uuid:='19700000-0000-4000-8000-000000000002';admin uuid:='19700000-0000-4000-8000-000000000003';treasurer uuid:='19700000-0000-4000-8000-000000000004';r jsonb;r2 jsonb; m1 uuid;m2 uuid;req uuid:=gen_random_uuid(); review_req uuid:=gen_random_uuid();
begin
 perform set_config('request.jwt.claim.sub',u1::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',u1,'session_id','29700000-0000-4000-8000-000000000001','is_anonymous',false)::text,true);
 if public.get_club_merchant_workspace(a)->>'merchantStatus'<>'NOT_CONFIGURED' then raise exception 'EMPTY_STATE';end if;
 begin perform gasbola_private.current_checked_merchant(a);raise exception 'UNCONFIGURED_ACCEPTED';exception when object_not_in_prerequisite_state then if sqlerrm<>'MERCHANT_NOT_READY' then raise;end if;end;
 r:=public.submit_club_merchant(a,req,-1,'Test merchant','TEST-MERCHANT-01');m1:=(r->>'id')::uuid;
 if r->>'revision'<>'0' or (r->>'paymentEnabled')::boolean or public.submit_club_merchant(a,req,-1,'Test merchant','test-merchant-01') is distinct from r then raise exception 'SUBMIT_REPLAY';end if;
 begin perform public.submit_club_merchant(a,req,-1,'Different','test-merchant-01');raise exception 'CONFLICT';exception when invalid_parameter_value then null;end;
 begin perform public.submit_club_merchant(a,gen_random_uuid(),0,'Test merchant','test-merchant-02');raise exception 'PENDING_OVERWRITE';exception when object_not_in_prerequisite_state then null;end;
 begin perform public.request_dana_referral(a,gen_random_uuid(),false);raise exception 'CONSENT';exception when invalid_parameter_value then null;end;
 r:=public.request_dana_referral(a,gen_random_uuid(),true);
 if r->>'status'<>'REQUESTED' or (r->>'commissionConfirmed')::boolean or (r->>'providerRegistrationConfirmed')::boolean or public.request_dana_referral(a,gen_random_uuid(),true) is distinct from r then raise exception 'REFERRAL_REQUEST';end if;
 begin perform gasbola_private.current_checked_merchant(a);raise exception 'PENDING_ACCEPTED';exception when object_not_in_prerequisite_state then if sqlerrm<>'MERCHANT_NOT_READY' then raise;end if;end;
 begin perform gasbola_private.review_club_merchant(a,m1,gen_random_uuid(),'MANUALLY_CHECKED','self review');raise exception 'SELF_REVIEW';exception when insufficient_privilege then null;end;
 begin perform public.get_club_merchant_workspace(b);raise exception 'CROSS_READ';exception when insufficient_privilege then null;end;
 begin perform public.submit_club_merchant(b,gen_random_uuid(),-1,'Other','test-other');raise exception 'CROSS_WRITE';exception when insufficient_privilege then null;end;
 begin perform public.request_dana_referral('39700000-0000-4000-8000-000000000003',gen_random_uuid(),true);raise exception 'DEMO_REFERRAL';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',u2::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',u2,'session_id','29700000-0000-4000-8000-000000000002','is_anonymous',false)::text,true);
 r:=public.submit_club_merchant(b,gen_random_uuid(),-1,'Other merchant','test-merchant-01');m2:=(r->>'id')::uuid;
 perform set_config('request.jwt.claim.sub',admin::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',admin,'session_id','29700000-0000-4000-8000-000000000003','is_anonymous',false)::text,true);
 r:=gasbola_private.review_club_merchant(a,m1,review_req,'MANUALLY_CHECKED','Synthetic test review');
 if r->>'status'<>'MANUALLY_CHECKED' or (r->>'providerVerified')::boolean or (r->>'paymentEnabled')::boolean or gasbola_private.review_club_merchant(a,m1,review_req,'MANUALLY_CHECKED','Synthetic test review') is distinct from r then raise exception 'REVIEW';end if;
 if (gasbola_private.current_checked_merchant(a)).id is distinct from m1 or (gasbola_private.current_checked_merchant(a)).merchant_reference<>'test-merchant-01' then raise exception 'CHECKED_SNAPSHOT';end if;
 begin perform gasbola_private.current_checked_merchant(b);raise exception 'OTHER_PENDING_ACCEPTED';exception when object_not_in_prerequisite_state then if sqlerrm<>'MERCHANT_NOT_READY' then raise;end if;end;
 begin perform gasbola_private.review_club_merchant(b,m2,gen_random_uuid(),'MANUALLY_CHECKED','Duplicate test');raise exception 'DUPLICATE_MERCHANT';exception when object_not_in_prerequisite_state then if sqlerrm<>'MERCHANT_REFERENCE_IN_USE' then raise;end if;end;
 r:=gasbola_private.review_club_merchant(b,m2,gen_random_uuid(),'NEEDS_CORRECTION','Duplicate test reference');
 if r->>'status'<>'NEEDS_CORRECTION' then raise exception 'CORRECTION';end if;
 perform set_config('request.jwt.claim.sub',treasurer::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',treasurer,'session_id','29700000-0000-4000-8000-000000000004','is_anonymous',false)::text,true);
 r:=public.get_club_merchant_workspace(a);
 if r->>'merchantStatus'<>'MANUALLY_CHECKED' or r->>'referralStatus'<>'REQUESTED' or (r->>'canConfigure')::boolean or (r->>'paymentEnabled')::boolean then raise exception 'TREASURER_VIEW';end if;
 begin perform public.submit_club_merchant(a,gen_random_uuid(),0,'Not allowed','test-ref');raise exception 'TREASURER_MUTATION';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',u1::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',u1,'session_id','29700000-0000-4000-8000-000000000001','is_anonymous',false)::text,true);
 r:=public.submit_club_merchant(a,gen_random_uuid(),0,'Revised label','test-merchant-01');
 if r->>'revision'<>'1' then raise exception 'REVISION';end if;
 if public.get_club_merchant_workspace(a)->>'merchantStatus'<>'PENDING_REVIEW' then raise exception 'STALE_APPROVAL';end if;
 begin perform gasbola_private.current_checked_merchant(a);raise exception 'STALE_MERCHANT_ACCEPTED';exception when object_not_in_prerequisite_state then if sqlerrm<>'MERCHANT_NOT_READY' then raise;end if;end;
 if (select count(*) from pg_constraint where conname in ('paid_offer_merchant_fk','paid_order_offer_snapshot_fk','paid_event_merchant_fk','paid_event_merchant_reference_once') and convalidated)<>4 then raise exception 'SNAPSHOT_CONSTRAINTS';end if;
 if (select count(*) from pg_trigger where tgname in ('zz_paid_offer_merchant_binding','zz_paid_order_merchant_binding','zz_paid_event_merchant_binding') and tgenabled='O')<>3 then raise exception 'BINDING_TRIGGERS';end if;
 if has_function_privilege('authenticated','gasbola_private.current_checked_merchant(uuid)','EXECUTE') then raise exception 'PRIVATE_RESOLVER_EXPOSED';end if;
 if not (select prosrc like '%PAID_MABAR_NOT_RELEASED%' from pg_proc where oid='gasbola_private.paid_mabar_unreleased_guard()'::regprocedure) then raise exception 'RELEASE_LOCK_MISSING';end if;
 begin update gasbola_private.club_merchant_reviews set reason='tamper' where submission_id=m1;raise exception 'HISTORY_MUTATION';exception when object_not_in_prerequisite_state then null;end;
 if (select count(*) from gasbola_private.dana_referral_requests where club_id=a)<>1 or exists(select 1 from gasbola_private.paid_mabar_orders) or exists(select 1 from public.club_cash_entries) then raise exception 'FINANCIAL_SIDE_EFFECT';end if;
end $$;
set local role authenticated;
do $$ begin
 begin perform 1 from gasbola_private.club_merchant_submissions;raise exception 'DIRECT_READ';exception when insufficient_privilege then null;end;
 if has_function_privilege('authenticated','gasbola_private.review_club_merchant(uuid,uuid,uuid,text,text)','EXECUTE') then raise exception 'REVIEW_RELEASE';end if;
end $$;
reset role;
select 'PASS: merchant snapshot resolver integrity and release boundaries' result;
rollback;