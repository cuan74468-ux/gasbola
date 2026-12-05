begin;
-- No release lock bypass, no storage object writes, no real payment.
insert into auth.users(id,aud,role,email,is_anonymous) values
('19600000-0000-4000-8000-000000000001','authenticated','authenticated','proof-owner@example.invalid',false),
('19600000-0000-4000-8000-000000000002','authenticated','authenticated','proof-buyer@example.invalid',false),
('19600000-0000-4000-8000-000000000003','authenticated','authenticated','proof-other@example.invalid',false),
('19600000-0000-4000-8000-000000000004','authenticated','authenticated','proof-treasurer@example.invalid',false);
insert into auth.sessions(id,user_id,not_after) values
('29600000-0000-4000-8000-000000000001','19600000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29600000-0000-4000-8000-000000000002','19600000-0000-4000-8000-000000000002',now()+interval '1 hour'),
('29600000-0000-4000-8000-000000000003','19600000-0000-4000-8000-000000000003',now()-interval '1 hour'),
('29600000-0000-4000-8000-000000000004','19600000-0000-4000-8000-000000000004',now()+interval '1 hour');
insert into public.clubs(id,name,sport,status,workspace_kind,admission_mode) values
('39600000-0000-4000-8000-000000000001','Evidence Test A','FUTSAL','APPROVED','REGULAR','CLOSED'),
('39600000-0000-4000-8000-000000000002','Evidence Test B','FUTSAL','APPROVED','REGULAR','CLOSED'),
('39600000-0000-4000-8000-000000000003','Evidence Demo','FUTSAL','APPROVED','DEMO','CLOSED');
insert into public.club_memberships(club_id,user_id,role,status) values
('39600000-0000-4000-8000-000000000001','19600000-0000-4000-8000-000000000001','OWNER','APPROVED'),
('39600000-0000-4000-8000-000000000002','19600000-0000-4000-8000-000000000003','OWNER','APPROVED'),
('39600000-0000-4000-8000-000000000001','19600000-0000-4000-8000-000000000004','TREASURER','APPROVED');
do $$ declare c uuid:='39600000-0000-4000-8000-000000000001';b uuid:='19600000-0000-4000-8000-000000000002';o uuid:='19600000-0000-4000-8000-000000000001';t uuid:='19600000-0000-4000-8000-000000000004';
begin
 if gasbola_private.payment_proof_classify(25000,25000,false)<>'EXACT' or gasbola_private.payment_proof_classify(25000,10000,false)<>'UNDER' or gasbola_private.payment_proof_classify(25000,30000,false)<>'OVER' or gasbola_private.payment_proof_classify(25000,25000,true)<>'DUPLICATE_REFERENCE' or gasbola_private.payment_proof_classify(25000,null,false)<>'UNVERIFIED' then raise exception 'CLASSIFICATION';end if;
 begin perform gasbola_private.payment_proof_classify(25000,0,false);raise exception 'ZERO_ACCEPTED';exception when invalid_parameter_value then null;end;
 perform set_config('request.jwt.claim.sub',o::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',o,'session_id','29600000-0000-4000-8000-000000000001','is_anonymous',false)::text,true);
 if gasbola_private.payment_proof_role(c,b)<>'REVIEWER' or gasbola_private.payment_proof_role('39600000-0000-4000-8000-000000000002',b)<>'NONE' or gasbola_private.payment_proof_role('39600000-0000-4000-8000-000000000003',o)<>'NONE' or gasbola_private.payment_proof_role(c,o)<>'BUYER' then raise exception 'OWNER_SCOPE';end if;
 if gasbola_private.payment_proof_object_allowed('forged.jpg',o::text,'READ') or gasbola_private.payment_proof_object_allowed('forged.jpg',o::text,'UPLOAD') then raise exception 'FORGED_PATH';end if;
 begin perform gasbola_private.review_payment_proof(c,gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),25000,'ref-001','verified in bank');raise exception 'NONEXISTENT_PROOF';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',t::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',t,'session_id','29600000-0000-4000-8000-000000000004','is_anonymous',false)::text,true);
 if gasbola_private.payment_proof_role(c,b)<>'REVIEWER' then raise exception 'TREASURER_SCOPE';end if;
 perform set_config('request.jwt.claim.sub',b::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'session_id','29600000-0000-4000-8000-000000000002','is_anonymous',false)::text,true);
 if gasbola_private.payment_proof_role(c,b)<>'BUYER' or gasbola_private.payment_proof_role(c,o)<>'NONE' then raise exception 'BUYER_SCOPE';end if;
 begin perform gasbola_private.prepare_payment_proof(c,gen_random_uuid(),gen_random_uuid(),25000,'image/jpeg');raise exception 'NONEXISTENT_ORDER';exception when insufficient_privilege then null;end;
 begin perform gasbola_private.prepare_payment_proof(c,gen_random_uuid(),gen_random_uuid(),25000,'image/svg+xml');raise exception 'BAD_MIME';exception when invalid_parameter_value then null;end;
 begin perform gasbola_private.submit_payment_proof(c,gen_random_uuid(),gen_random_uuid());raise exception 'NONEXISTENT_SUBMISSION';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub','19600000-0000-4000-8000-000000000003',true);perform set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000003","session_id":"29600000-0000-4000-8000-000000000003","is_anonymous":false}',true);
 if gasbola_private.payment_proof_actor() is not null then raise exception 'EXPIRED_SESSION';end if;
 perform set_config('request.jwt.claim.sub',b::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'session_id','29600000-0000-4000-8000-000000000002','is_anonymous',true)::text,true);
 if gasbola_private.payment_proof_actor() is not null then raise exception 'ANONYMOUS_SESSION';end if;
 if not exists(select 1 from storage.buckets where id='gasbola-payment-proofs' and public=false and file_size_limit=5242880 and allowed_mime_types=array['image/jpeg','image/png','image/webp']) then raise exception 'BUCKET_CONFIG';end if;
 if (select count(*) from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'gasbola_proof_%')<>8 then raise exception 'POLICY_COUNT';end if;
 if has_function_privilege('authenticated','gasbola_private.prepare_payment_proof(uuid,uuid,uuid,integer,text)','EXECUTE') or has_function_privilege('service_role','gasbola_private.review_payment_proof(uuid,uuid,uuid,uuid,integer,text,text)','EXECUTE') then raise exception 'PREMATURE_RPC';end if;
 if exists(select 1 from gasbola_private.payment_proof_intents) or exists(select 1 from gasbola_private.payment_proof_reviews) or exists(select 1 from gasbola_private.paid_mabar_payment_events) then raise exception 'UNEXPECTED_MUTATION';end if;
end $$;
set local role authenticated;
do $$ begin
 begin perform 1 from gasbola_private.payment_proof_intents;raise exception 'DIRECT_EVIDENCE_READ';exception when insufficient_privilege then null;end;
 if gasbola_private.payment_proof_object_allowed('unknown.jpg','19600000-0000-4000-8000-000000000002','UPLOAD') then raise exception 'UNKNOWN_UPLOAD';end if;
end $$;
reset role;
select 'PASS: private proof authorization classification and release boundaries' result;
rollback;