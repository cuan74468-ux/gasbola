-- First-login identity reservation; demo eligibility is evidence only, never an access grant.
create table gasbola_private.legacy_account_reservations (
 legacy_uid text primary key check(char_length(legacy_uid) between 1 and 256),
 google_subject_sha256 bytea not null unique check(octet_length(google_subject_sha256)=32),
 source_batch_id uuid not null references gasbola_private.migration_batches(id) on delete restrict,
 link_enabled boolean not null default false,
 demo_eligible boolean not null default false,
 created_at timestamptz not null default now()
);
alter table gasbola_private.legacy_account_reservations enable row level security;
revoke all on gasbola_private.legacy_account_reservations from public,anon,authenticated;
create index legacy_account_reservations_batch_idx on gasbola_private.legacy_account_reservations(source_batch_id);

create function gasbola_private.link_own_legacy_account() returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); session_text text:=auth.jwt()->>'session_id';
 session_uuid uuid; subject text; reservation gasbola_private.legacy_account_reservations%rowtype;
 mapped uuid; mapped_legacy text;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true'
    or session_text is null or session_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
 then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
 session_uuid:=session_text::uuid;
 perform 1 from auth.sessions s join auth.users u on u.id=s.user_id
 where s.id=session_uuid and s.user_id=actor and not u.is_anonymous
 and (s.not_after is null or s.not_after>clock_timestamp()) for share of s,u;
 if not found then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
 if (select count(*) from auth.identities i where i.user_id=actor and i.provider='google')<>1 then
  return jsonb_build_object('status','REVIEW_REQUIRED');
 end if;
 select i.provider_id into subject from auth.identities i
 where i.user_id=actor and i.provider='google' and i.provider_id=i.identity_data->>'sub'
 and i.identity_data->>'email_verified'='true' for share;
 if subject is null or char_length(subject) not between 1 and 256 then
  return jsonb_build_object('status','REVIEW_REQUIRED');
 end if;
 select r.* into reservation from gasbola_private.legacy_account_reservations r
 join gasbola_private.migration_batches b on b.id=r.source_batch_id
 where r.google_subject_sha256=sha256(convert_to(subject,'UTF8'))
 and r.link_enabled and b.source_namespace='regular'
 and b.status in ('VALIDATED','IMPORTED','RECONCILED') for update of r for share of b;
 if not found then return jsonb_build_object('status','NOT_AVAILABLE'); end if;
 -- This canonical regular account map also serves real users of the isolated demo workspace.
 select target_id into mapped from gasbola_private.legacy_identity_map
 where source_namespace='regular' and entity_type='account' and legacy_id=reservation.legacy_uid;
 if mapped is not null and mapped<>actor then return jsonb_build_object('status','REVIEW_REQUIRED'); end if;
 select legacy_id into mapped_legacy from gasbola_private.legacy_identity_map
 where source_namespace='regular' and entity_type='account' and target_id=actor;
 if mapped_legacy is not null and mapped_legacy<>reservation.legacy_uid then return jsonb_build_object('status','REVIEW_REQUIRED'); end if;
 insert into gasbola_private.legacy_identity_map(source_namespace,entity_type,legacy_id,target_id)
 values('regular','account',reservation.legacy_uid,actor) on conflict do nothing;
 if not exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular'
 and entity_type='account' and legacy_id=reservation.legacy_uid and target_id=actor) then
  return jsonb_build_object('status','REVIEW_REQUIRED');
 end if;
 return jsonb_build_object('status','LINKED','demoEligible',reservation.demo_eligible);
end $$;
revoke all on function gasbola_private.link_own_legacy_account() from public,anon,authenticated;
grant execute on function gasbola_private.link_own_legacy_account() to authenticated;
create function public.link_my_legacy_account() returns jsonb language sql security invoker set search_path='' as $$
 select gasbola_private.link_own_legacy_account();
$$;
revoke all on function public.link_my_legacy_account() from public,anon,authenticated;
grant execute on function public.link_my_legacy_account() to authenticated;
