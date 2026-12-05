-- Merchant onboarding only. No QR payload, credentials, payment dispatch or affiliate commission.
create table gasbola_private.club_merchant_submissions(
 id uuid primary key default gen_random_uuid(),club_id uuid not null references public.clubs(id),
 revision bigint not null check(revision>=0),request_id uuid not null,submitted_by uuid not null references auth.users(id),
 provider text not null default 'DANA_BISNIS' check(provider='DANA_BISNIS'),
 merchant_label text not null check(char_length(btrim(merchant_label)) between 2 and 100),
 merchant_reference text not null check(merchant_reference ~ '^[a-z0-9][a-z0-9_-]{2,79}$'),
 created_at timestamptz not null default now(),
 unique(club_id,revision),unique(club_id,request_id),unique(club_id,id,provider,merchant_reference)
);
create index club_merchant_submission_actor_idx on gasbola_private.club_merchant_submissions(submitted_by);
create table gasbola_private.club_merchant_reference_registry(
 provider text not null check(provider='DANA_BISNIS'),merchant_reference text not null,club_id uuid not null references public.clubs(id),
 registered_at timestamptz not null default now(),primary key(provider,merchant_reference)
);
create index club_merchant_registry_club_idx on gasbola_private.club_merchant_reference_registry(club_id);
create table gasbola_private.club_merchant_reviews(
 submission_id uuid primary key,club_id uuid not null,provider text not null,merchant_reference text not null,
 reviewer_id uuid not null references auth.users(id),request_id uuid not null,
 decision text not null check(decision in ('MANUALLY_CHECKED','NEEDS_CORRECTION')),
 reason text not null check(char_length(btrim(reason)) between 3 and 500),reviewed_at timestamptz not null default now(),
 foreign key(club_id,submission_id,provider,merchant_reference) references gasbola_private.club_merchant_submissions(club_id,id,provider,merchant_reference),
 unique(reviewer_id,request_id)
);
create index club_merchant_review_club_idx on gasbola_private.club_merchant_reviews(club_id);
create table gasbola_private.dana_referral_requests(
 club_id uuid primary key references public.clubs(id),requested_by uuid not null references auth.users(id),
 request_id uuid not null,requested_at timestamptz not null default now(),
 consent_version text not null check(consent_version='ONBOARDING_REQUEST_V1')
);
create index dana_referral_requested_by_idx on gasbola_private.dana_referral_requests(requested_by);
alter table gasbola_private.club_merchant_submissions enable row level security;
alter table gasbola_private.club_merchant_reference_registry enable row level security;
alter table gasbola_private.club_merchant_reviews enable row level security;
alter table gasbola_private.dana_referral_requests enable row level security;
revoke all on gasbola_private.club_merchant_submissions,gasbola_private.club_merchant_reference_registry,gasbola_private.club_merchant_reviews,gasbola_private.dana_referral_requests from public,anon,authenticated,service_role;
create function gasbola_private.merchant_history_immutable() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'MERCHANT_HISTORY_IMMUTABLE' using errcode='55000';end $$;
revoke all on function gasbola_private.merchant_history_immutable() from public,anon,authenticated,service_role;
create trigger merchant_submissions_immutable before update or delete on gasbola_private.club_merchant_submissions for each row execute function gasbola_private.merchant_history_immutable();
create trigger merchant_registry_immutable before update or delete on gasbola_private.club_merchant_reference_registry for each row execute function gasbola_private.merchant_history_immutable();
create trigger merchant_reviews_immutable before update or delete on gasbola_private.club_merchant_reviews for each row execute function gasbola_private.merchant_history_immutable();
create trigger dana_referrals_immutable before update or delete on gasbola_private.dana_referral_requests for each row execute function gasbola_private.merchant_history_immutable();

create function gasbola_private.club_merchant_workspace(p_club uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=gasbola_private.payment_proof_actor(); m public.club_memberships%rowtype; v gasbola_private.club_merchant_submissions%rowtype; r gasbola_private.club_merchant_reviews%rowtype; referral boolean;
begin
 if actor is null then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 select x.* into m from public.club_memberships x join public.clubs c on c.id=x.club_id where x.club_id=p_club and x.user_id=actor and x.status='APPROVED' and x.role in ('OWNER','TREASURER') and c.workspace_kind='REGULAR' and c.status='APPROVED';
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into v from gasbola_private.club_merchant_submissions where club_id=p_club order by revision desc limit 1;
 if v.id is not null then select * into r from gasbola_private.club_merchant_reviews where submission_id=v.id;end if;
 select exists(select 1 from gasbola_private.dana_referral_requests where club_id=p_club) into referral;
 return jsonb_build_object('provider','DANA_BISNIS','merchantStatus',case when v.id is null then 'NOT_CONFIGURED' else coalesce(r.decision,'PENDING_REVIEW') end,
 'merchant',case when v.id is null then null else jsonb_build_object('id',v.id,'revision',v.revision,'label',v.merchant_label,'reference',v.merchant_reference,'submittedAt',v.created_at,'reviewedAt',r.reviewed_at,'reviewReason',r.reason) end,
 'canConfigure',m.role='OWNER','referralStatus',case when referral then 'REQUESTED' else 'NOT_REQUESTED' end,
 'referralLinkConfigured',false,'providerVerified',false,'paymentEnabled',false,'commissionConfirmed',false);
end $$;
revoke all on function gasbola_private.club_merchant_workspace(uuid) from public,anon,authenticated,service_role;
grant execute on function gasbola_private.club_merchant_workspace(uuid) to authenticated;
create function public.get_club_merchant_workspace(p_club uuid) returns jsonb language sql stable security invoker set search_path='' as $$select gasbola_private.club_merchant_workspace(p_club)$$;
revoke all on function public.get_club_merchant_workspace(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_club_merchant_workspace(uuid) to authenticated;

create function gasbola_private.submit_club_merchant(p_club uuid,p_request uuid,p_expected_revision bigint,p_label text,p_reference text) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=gasbola_private.payment_proof_actor(); v gasbola_private.club_merchant_submissions%rowtype; latest bigint; label text:=btrim(p_label); ref text:=lower(btrim(p_reference));
begin
 if actor is null then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 if p_request is null or p_expected_revision is null or p_expected_revision< -1 or label is null or char_length(label) not between 2 and 100 or ref is null or ref !~ '^[a-z0-9][a-z0-9_-]{2,79}$' then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 perform 1 from public.clubs where id=p_club and workspace_kind='REGULAR' and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role='OWNER' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into v from gasbola_private.club_merchant_submissions where club_id=p_club and request_id=p_request;
 if found then
  if (v.submitted_by,v.revision,v.merchant_label,v.merchant_reference) is distinct from (actor,p_expected_revision+1,label,ref) then raise exception 'REQUEST_CONFLICT' using errcode='22023';end if;
 else
  select coalesce(max(revision),-1) into latest from gasbola_private.club_merchant_submissions where club_id=p_club;
  if latest<>p_expected_revision then raise exception 'STALE_MERCHANT' using errcode='40001';end if;
  if latest>=0 and not exists(select 1 from gasbola_private.club_merchant_reviews r join gasbola_private.club_merchant_submissions s on s.id=r.submission_id where s.club_id=p_club and s.revision=latest) then raise exception 'REVIEW_PENDING' using errcode='55000';end if;
  insert into gasbola_private.club_merchant_submissions(club_id,revision,request_id,submitted_by,merchant_label,merchant_reference) values(p_club,latest+1,p_request,actor,label,ref) returning * into v;
 end if;
 return jsonb_build_object('id',v.id,'revision',v.revision,'paymentEnabled',false,'status','SUBMITTED');
end $$;
revoke all on function gasbola_private.submit_club_merchant(uuid,uuid,bigint,text,text) from public,anon,authenticated,service_role;
grant execute on function gasbola_private.submit_club_merchant(uuid,uuid,bigint,text,text) to authenticated;
create function public.submit_club_merchant(p_club uuid,p_request uuid,p_expected_revision bigint,p_label text,p_reference text) returns jsonb language sql security invoker set search_path='' as $$select gasbola_private.submit_club_merchant(p_club,p_request,p_expected_revision,p_label,p_reference)$$;
revoke all on function public.submit_club_merchant(uuid,uuid,bigint,text,text) from public,anon,authenticated,service_role;
grant execute on function public.submit_club_merchant(uuid,uuid,bigint,text,text) to authenticated;

-- Platform review is private, with no released review RPC and no provider verification claim.
create function gasbola_private.review_club_merchant(p_club uuid,p_submission uuid,p_request uuid,p_decision text,p_reason text) returns jsonb language plpgsql set search_path='' as $$
declare actor uuid:=gasbola_private.payment_proof_actor(); v gasbola_private.club_merchant_submissions%rowtype; r gasbola_private.club_merchant_reviews%rowtype; why text:=btrim(p_reason);
begin
 if actor is null then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 perform 1 from gasbola_private.platform_admins where user_id=actor and active for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if p_request is null or p_decision is null or p_decision not in ('MANUALLY_CHECKED','NEEDS_CORRECTION') or why is null or char_length(why) not between 3 and 500 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 perform 1 from public.clubs where id=p_club and workspace_kind='REGULAR' and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into v from gasbola_private.club_merchant_submissions where club_id=p_club and id=p_submission;
 if not found or v.submitted_by=actor or exists(select 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED') then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into r from gasbola_private.club_merchant_reviews where submission_id=v.id;
 if found then
  if (r.reviewer_id,r.request_id,r.decision,r.reason) is distinct from (actor,p_request,p_decision,why) then raise exception 'ALREADY_REVIEWED' using errcode='55000';end if;
 else
  if exists(select 1 from gasbola_private.club_merchant_submissions where club_id=p_club and revision>v.revision) then raise exception 'STALE_MERCHANT' using errcode='40001';end if;
  if p_decision='MANUALLY_CHECKED' then
   insert into gasbola_private.club_merchant_reference_registry(provider,merchant_reference,club_id) values(v.provider,v.merchant_reference,p_club) on conflict(provider,merchant_reference) do nothing;
   if not exists(select 1 from gasbola_private.club_merchant_reference_registry where provider=v.provider and merchant_reference=v.merchant_reference and club_id=p_club) then raise exception 'MERCHANT_REFERENCE_IN_USE' using errcode='55000';end if;
  end if;
  insert into gasbola_private.club_merchant_reviews(submission_id,club_id,provider,merchant_reference,reviewer_id,request_id,decision,reason)
  values(v.id,p_club,v.provider,v.merchant_reference,actor,p_request,p_decision,why) returning * into r;
 end if;
 return jsonb_build_object('id',v.id,'status',r.decision,'providerVerified',false,'paymentEnabled',false);
end $$;
revoke all on function gasbola_private.review_club_merchant(uuid,uuid,uuid,text,text) from public,anon,authenticated,service_role;

create function gasbola_private.request_dana_referral(p_club uuid,p_request uuid,p_consent boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=gasbola_private.payment_proof_actor(); r gasbola_private.dana_referral_requests%rowtype;
begin
 if actor is null then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 if p_request is null or p_consent is distinct from true then raise exception 'CONSENT_REQUIRED' using errcode='22023';end if;
 perform 1 from public.clubs where id=p_club and workspace_kind='REGULAR' and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role='OWNER' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 insert into gasbola_private.dana_referral_requests(club_id,requested_by,request_id,consent_version) values(p_club,actor,p_request,'ONBOARDING_REQUEST_V1') on conflict(club_id) do nothing;
 select * into r from gasbola_private.dana_referral_requests where club_id=p_club;
 return jsonb_build_object('status','REQUESTED','requestedAt',r.requested_at,'referralLinkConfigured',false,'providerRegistrationConfirmed',false,'commissionConfirmed',false);
end $$;
revoke all on function gasbola_private.request_dana_referral(uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function gasbola_private.request_dana_referral(uuid,uuid,boolean) to authenticated;
create function public.request_dana_referral(p_club uuid,p_request uuid,p_consent boolean) returns jsonb language sql security invoker set search_path='' as $$select gasbola_private.request_dana_referral(p_club,p_request,p_consent)$$;
revoke all on function public.request_dana_referral(uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.request_dana_referral(uuid,uuid,boolean) to authenticated;
