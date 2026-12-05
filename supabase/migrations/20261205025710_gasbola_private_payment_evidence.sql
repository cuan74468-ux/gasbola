-- Private evidence foundation; paid order release guards remain intact.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('gasbola-payment-proofs','gasbola-payment-proofs',false,5242880,array['image/jpeg','image/png','image/webp']);

alter table gasbola_private.paid_mabar_orders add constraint paid_mabar_order_proof_identity unique(club_id,id,buyer_id,amount_idr);
create table gasbola_private.payment_proof_intents(
 id uuid primary key default gen_random_uuid(),
 club_id uuid not null,order_id uuid not null,buyer_id uuid not null,order_amount_idr integer not null,
 request_id uuid not null,claimed_amount_idr integer not null check(claimed_amount_idr between 1 and 100000000),
 mime_type text not null check(mime_type in ('image/jpeg','image/png','image/webp')),
 object_name text generated always as (club_id::text||'/'||order_id::text||'/'||id::text||case mime_type when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end) stored,
 created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '30 minutes',
 submitted_at timestamptz,
 check(expires_at>created_at),check(submitted_at is null or submitted_at between created_at and expires_at),
 foreign key(club_id,order_id,buyer_id,order_amount_idr) references gasbola_private.paid_mabar_orders(club_id,id,buyer_id,amount_idr),
 unique(order_id,request_id), unique(object_name),unique(club_id,id,order_id)
);
create index payment_proof_buyer_idx on gasbola_private.payment_proof_intents(buyer_id);
create table gasbola_private.payment_proof_reviews(
 proof_id uuid primary key,club_id uuid not null,order_id uuid not null,
 reviewer_id uuid not null references auth.users(id),request_id uuid not null,
 result text not null check(result in ('EXACT','UNDER','OVER','DUPLICATE_REFERENCE','UNVERIFIED')),
 observed_amount_idr integer check(observed_amount_idr between 1 and 100000000),
 bank_reference text check(char_length(bank_reference) between 3 and 120 and bank_reference=lower(btrim(bank_reference))),
 reason text not null check(char_length(btrim(reason)) between 3 and 500),reviewed_at timestamptz not null default now(),
 foreign key(club_id,proof_id,order_id) references gasbola_private.payment_proof_intents(club_id,id,order_id),
 check((result='UNVERIFIED' and observed_amount_idr is null and bank_reference is null) or (result<>'UNVERIFIED' and observed_amount_idr is not null and bank_reference is not null)),
 unique(club_id,reviewer_id,request_id)
);
-- Club-scoped reference collision detector; merchant-scoped uniqueness required before live payments.
create unique index payment_proof_reference_once on gasbola_private.payment_proof_reviews(club_id,bank_reference) where result in ('EXACT','UNDER','OVER');
create index payment_proof_review_order_idx on gasbola_private.payment_proof_reviews(club_id,order_id);
alter table gasbola_private.payment_proof_intents enable row level security;
alter table gasbola_private.payment_proof_reviews enable row level security;
revoke all on gasbola_private.payment_proof_intents,gasbola_private.payment_proof_reviews from public,anon,authenticated,service_role;

create function gasbola_private.payment_proof_actor() returns uuid language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id';
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or sid is null or sid !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then return null;end if;
 if not exists(select 1 from auth.sessions s join auth.users u on u.id=s.user_id where s.id=sid::uuid and s.user_id=actor and not coalesce(u.is_anonymous,false) and (s.not_after is null or s.not_after>statement_timestamp())) then return null;end if;
 return actor;
end $$;
revoke all on function gasbola_private.payment_proof_actor() from public,anon,authenticated,service_role;

create function gasbola_private.payment_proof_role(p_club uuid,p_buyer uuid) returns text language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=gasbola_private.payment_proof_actor();
begin
 if actor is null or not exists(select 1 from public.clubs where id=p_club and status='APPROVED' and workspace_kind='REGULAR') then return 'NONE';end if;
 if actor=p_buyer then return 'BUYER';end if;
 if exists(select 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role in ('OWNER','TREASURER')) then return 'REVIEWER';end if;
 return 'NONE';
end $$;
revoke all on function gasbola_private.payment_proof_role(uuid,uuid) from public,anon,authenticated,service_role;

-- Security-definer only for narrow storage policy lookup; no direct client mutation.
create function gasbola_private.payment_proof_object_allowed(p_name text,p_owner text,p_mode text) returns boolean language plpgsql stable security definer set search_path='' as $$
declare v gasbola_private.payment_proof_intents%rowtype; actor_role text;
begin
 if p_mode is null or p_mode not in ('UPLOAD','READ') then return false;end if;
 select * into v from gasbola_private.payment_proof_intents where object_name=p_name;
 if not found or p_owner is distinct from v.buyer_id::text then return false;end if;
 actor_role:=gasbola_private.payment_proof_role(v.club_id,v.buyer_id);
 if p_mode='UPLOAD' then return actor_role='BUYER' and v.submitted_at is null and v.expires_at>statement_timestamp();end if;
 return actor_role='BUYER' or (actor_role='REVIEWER' and v.submitted_at is not null);
end $$;
revoke all on function gasbola_private.payment_proof_object_allowed(text,text,text) from public,anon,authenticated,service_role;
grant execute on function gasbola_private.payment_proof_object_allowed(text,text,text) to authenticated;
create policy gasbola_proof_upload on storage.objects for insert to authenticated with check(bucket_id='gasbola-payment-proofs' and gasbola_private.payment_proof_object_allowed(name,owner_id,'UPLOAD'));
create policy gasbola_proof_read on storage.objects for select to authenticated using(bucket_id='gasbola-payment-proofs' and gasbola_private.payment_proof_object_allowed(name,owner_id,'READ'));
-- Restrictive policies defend against a future permissive generic media policy.
create policy gasbola_proof_insert_guard on storage.objects as restrictive for insert to authenticated with check(bucket_id is distinct from 'gasbola-payment-proofs' or gasbola_private.payment_proof_object_allowed(name,owner_id,'UPLOAD'));
create policy gasbola_proof_select_guard on storage.objects as restrictive for select to authenticated using(bucket_id is distinct from 'gasbola-payment-proofs' or gasbola_private.payment_proof_object_allowed(name,owner_id,'READ'));
create policy gasbola_proof_no_update on storage.objects as restrictive for update to anon,authenticated using(bucket_id is distinct from 'gasbola-payment-proofs') with check(bucket_id is distinct from 'gasbola-payment-proofs');
create policy gasbola_proof_no_delete on storage.objects as restrictive for delete to anon,authenticated using(bucket_id is distinct from 'gasbola-payment-proofs');
create policy gasbola_proof_no_anon_insert on storage.objects as restrictive for insert to anon with check(bucket_id is distinct from 'gasbola-payment-proofs');
create policy gasbola_proof_no_anon_read on storage.objects as restrictive for select to anon using(bucket_id is distinct from 'gasbola-payment-proofs');

create function gasbola_private.payment_proof_immutable() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' or tg_table_name='payment_proof_reviews' then raise exception 'EVIDENCE_APPEND_ONLY' using errcode='55000';end if;
 if old.submitted_at is not null or new.submitted_at is null or (new.id,new.club_id,new.order_id,new.buyer_id,new.order_amount_idr,new.request_id,new.claimed_amount_idr,new.mime_type,new.created_at,new.expires_at) is distinct from (old.id,old.club_id,old.order_id,old.buyer_id,old.order_amount_idr,old.request_id,old.claimed_amount_idr,old.mime_type,old.created_at,old.expires_at) then raise exception 'EVIDENCE_APPEND_ONLY' using errcode='55000';end if;
 return new;
end $$;
revoke all on function gasbola_private.payment_proof_immutable() from public,anon,authenticated,service_role;
create trigger payment_proof_intent_immutable before update or delete on gasbola_private.payment_proof_intents for each row execute function gasbola_private.payment_proof_immutable();
create trigger payment_proof_review_immutable before update or delete on gasbola_private.payment_proof_reviews for each row execute function gasbola_private.payment_proof_immutable();

-- These private invoker endpoints are not released to clients. Future reviewed RPC
-- may call them, only when orders and payment proof feature have been released.
create function gasbola_private.prepare_payment_proof(p_club uuid,p_order uuid,p_request uuid,p_claimed_amount integer,p_mime text) returns jsonb language plpgsql set search_path='' as $$
declare actor uuid:=gasbola_private.payment_proof_actor(); o gasbola_private.paid_mabar_orders%rowtype; v gasbola_private.payment_proof_intents%rowtype;
begin
 if actor is null then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 if p_request is null or p_claimed_amount is null or p_claimed_amount not between 1 and 100000000 or p_mime is null or p_mime not in ('image/jpeg','image/png','image/webp') then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 perform 1 from public.clubs where id=p_club and workspace_kind='REGULAR' and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into o from gasbola_private.paid_mabar_orders where club_id=p_club and id=p_order and buyer_id=actor for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into v from gasbola_private.payment_proof_intents where order_id=o.id and request_id=p_request;
 if found then
  if (v.claimed_amount_idr,v.mime_type) is distinct from (p_claimed_amount,p_mime) then raise exception 'REQUEST_CONFLICT' using errcode='22023';end if;
 else
  if o.status='REFUNDED' then raise exception 'ORDER_REFUNDED_REVIEW_REQUIRED' using errcode='55000';end if;
  if (select count(*) from gasbola_private.payment_proof_intents where order_id=o.id)>=3 then raise exception 'EVIDENCE_LIMIT' using errcode='55000';end if;
  insert into gasbola_private.payment_proof_intents(club_id,order_id,buyer_id,order_amount_idr,request_id,claimed_amount_idr,mime_type)
  values(p_club,o.id,actor,o.amount_idr,p_request,p_claimed_amount,p_mime) returning * into v;
 end if;
 return jsonb_build_object('proofId',v.id,'bucket','gasbola-payment-proofs','objectName',v.object_name,'expiresAt',v.expires_at,'submittedAt',v.submitted_at,'maxBytes',5242880);
end $$;
revoke all on function gasbola_private.prepare_payment_proof(uuid,uuid,uuid,integer,text) from public,anon,authenticated,service_role;

create function gasbola_private.submit_payment_proof(p_club uuid,p_order uuid,p_proof uuid) returns jsonb language plpgsql set search_path='' as $$
declare actor uuid:=gasbola_private.payment_proof_actor(); v gasbola_private.payment_proof_intents%rowtype; obj storage.objects%rowtype;
begin
 if actor is null then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 perform 1 from public.clubs where id=p_club and workspace_kind='REGULAR' and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into v from gasbola_private.payment_proof_intents where club_id=p_club and order_id=p_order and id=p_proof and buyer_id=actor for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if v.submitted_at is null then
  if v.expires_at<=clock_timestamp() then raise exception 'EVIDENCE_INTENT_EXPIRED' using errcode='55000';end if;
  select * into obj from storage.objects where bucket_id='gasbola-payment-proofs' and name=v.object_name and owner_id=actor::text and archived_at is null and not is_delete_marker;
  if not found or obj.metadata->>'mimetype' is distinct from v.mime_type or coalesce(obj.metadata->>'size','') !~ '^[0-9]{1,10}$' then raise exception 'EVIDENCE_OBJECT_INVALID' using errcode='55000';end if;
  if (obj.metadata->>'size')::bigint not between 1 and 5242880 then raise exception 'EVIDENCE_OBJECT_INVALID' using errcode='55000';end if;
  update gasbola_private.payment_proof_intents set submitted_at=clock_timestamp() where id=v.id returning * into v;
 end if;
 return jsonb_build_object('proofId',v.id,'status','SUBMITTED','submittedAt',v.submitted_at,'paymentVerified',false);
end $$;
revoke all on function gasbola_private.submit_payment_proof(uuid,uuid,uuid) from public,anon,authenticated,service_role;

create function gasbola_private.payment_proof_classify(p_expected integer,p_observed integer,p_duplicate boolean) returns text language plpgsql immutable set search_path='' as $$
begin
 if p_expected is null or p_expected<1 or p_duplicate is null or (p_observed is not null and p_observed<1) then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 if p_observed is null then if p_duplicate then raise exception 'INVALID_INPUT' using errcode='22023';end if;return 'UNVERIFIED';end if;
 if p_duplicate then return 'DUPLICATE_REFERENCE';end if;
 return case when p_observed=p_expected then 'EXACT' when p_observed<p_expected then 'UNDER' else 'OVER' end;
end $$;
revoke all on function gasbola_private.payment_proof_classify(integer,integer,boolean) from public,anon,authenticated,service_role;

create function gasbola_private.review_payment_proof(p_club uuid,p_order uuid,p_proof uuid,p_request uuid,p_observed integer,p_reference text,p_reason text) returns jsonb language plpgsql set search_path='' as $$
declare actor uuid:=gasbola_private.payment_proof_actor(); v gasbola_private.payment_proof_intents%rowtype; r gasbola_private.payment_proof_reviews%rowtype; ref text:=lower(btrim(p_reference)); why text:=btrim(p_reason); duplicate_ref boolean; classification text;
begin
 if actor is null then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 if p_request is null or why is null or char_length(why) not between 3 and 500 or (p_observed is null and ref is not null) or (p_observed is not null and (p_observed not between 1 and 100000000 or ref is null or char_length(ref) not between 3 and 120)) then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 perform 1 from public.clubs where id=p_club and workspace_kind='REGULAR' and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into v from gasbola_private.payment_proof_intents where club_id=p_club and order_id=p_order and id=p_proof for update;
 if not found or gasbola_private.payment_proof_role(p_club,v.buyer_id)<>'REVIEWER' then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if v.submitted_at is null then raise exception 'EVIDENCE_NOT_SUBMITTED' using errcode='55000';end if;
 select * into r from gasbola_private.payment_proof_reviews where proof_id=v.id;
 if found then
  if (r.reviewer_id,r.request_id,r.observed_amount_idr,r.bank_reference,r.reason) is distinct from (actor,p_request,p_observed,ref,why) then raise exception 'EVIDENCE_ALREADY_REVIEWED' using errcode='55000';end if;
 else
  duplicate_ref:=ref is not null and exists(select 1 from gasbola_private.payment_proof_reviews where club_id=p_club and bank_reference=ref and result in ('EXACT','UNDER','OVER'));
  classification:=gasbola_private.payment_proof_classify(v.order_amount_idr,p_observed,duplicate_ref);
  insert into gasbola_private.payment_proof_reviews(proof_id,club_id,order_id,reviewer_id,request_id,result,observed_amount_idr,bank_reference,reason)
  values(v.id,p_club,p_order,actor,p_request,classification,p_observed,ref,why) returning * into r;
 end if;
 return jsonb_build_object('proofId',r.proof_id,'classification',r.result,'observedAmountIdr',r.observed_amount_idr,'expectedAmountIdr',v.order_amount_idr,'reviewedAt',r.reviewed_at,'paymentVerified',false,'requiresReconciliation',true);
end $$;
revoke all on function gasbola_private.review_payment_proof(uuid,uuid,uuid,uuid,integer,text,text) from public,anon,authenticated,service_role;
