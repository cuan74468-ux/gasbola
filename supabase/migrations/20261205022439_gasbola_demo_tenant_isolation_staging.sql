-- Keep one relational model. Demo tenant data may be staged, but its user access
-- remains fail-closed until the demo authorization release is explicitly implemented.
alter table public.clubs add column workspace_kind text not null default 'REGULAR'
 check(workspace_kind in ('REGULAR','DEMO'));
alter table public.clubs add constraint demo_club_closed
 check(workspace_kind='REGULAR' or (status='APPROVED' and admission_mode='CLOSED' and not public_showcase));
create function gasbola_private.lock_club_workspace_kind() returns trigger
 language plpgsql set search_path='' as $$
begin
 if new.workspace_kind is distinct from old.workspace_kind then
  raise exception 'WORKSPACE_KIND_IMMUTABLE' using errcode='55000';
 end if;
 return new;
end $$;
revoke all on function gasbola_private.lock_club_workspace_kind() from public,anon,authenticated;
create trigger lock_club_workspace_kind before update of workspace_kind on public.clubs
 for each row execute function gasbola_private.lock_club_workspace_kind();

create table gasbola_private.demo_workspace_bindings(
 club_id uuid primary key references public.clubs(id) on delete restrict,
 legacy_uid text not null unique references gasbola_private.legacy_account_reservations(legacy_uid) on delete restrict,
 source_batch_id uuid not null references gasbola_private.migration_batches(id) on delete restrict,
 created_at timestamptz not null default now()
);
create index demo_workspace_bindings_batch_idx on gasbola_private.demo_workspace_bindings(source_batch_id);
alter table gasbola_private.demo_workspace_bindings enable row level security;
revoke all on gasbola_private.demo_workspace_bindings from public,anon,authenticated;
create function gasbola_private.validate_demo_workspace_binding() returns trigger
 language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.clubs c where c.id=new.club_id and c.workspace_kind='DEMO')
 or not exists(select 1 from gasbola_private.legacy_account_reservations r where r.legacy_uid=new.legacy_uid and r.demo_eligible)
 or not exists(select 1 from gasbola_private.migration_batches b where b.id=new.source_batch_id and b.source_namespace='demo' and b.status in ('PLANNED','VALIDATED','IMPORTED','RECONCILED')) then
  raise exception 'DEMO_BINDING_INVALID' using errcode='22023';
 end if;
 return new;
end $$;
revoke all on function gasbola_private.validate_demo_workspace_binding() from public,anon,authenticated;
create trigger validate_demo_workspace_binding before insert or update on gasbola_private.demo_workspace_bindings
 for each row execute function gasbola_private.validate_demo_workspace_binding();

-- Staging guard applies even to existing privileged RPCs; no demo user access by
-- ordinary membership, guest registration, invite, or player-link workflows yet.
create function gasbola_private.guard_demo_access_staging() returns trigger
 language plpgsql set search_path='' as $$
begin
 if exists(select 1 from public.clubs c where c.id=new.club_id and c.workspace_kind='DEMO') then
  raise exception 'DEMO_ACCESS_NOT_RELEASED' using errcode='55000';
 end if;
 return new;
end $$;
revoke all on function gasbola_private.guard_demo_access_staging() from public,anon,authenticated;
create trigger guard_demo_membership before insert or update on public.club_memberships
 for each row execute function gasbola_private.guard_demo_access_staging();
create trigger guard_demo_guest before insert or update on public.agenda_guests
 for each row execute function gasbola_private.guard_demo_access_staging();
create trigger guard_demo_invite before insert or update on gasbola_private.club_invite_codes
 for each row execute function gasbola_private.guard_demo_access_staging();
create trigger guard_demo_player_claim before insert or update on gasbola_private.player_link_claims
 for each row execute function gasbola_private.guard_demo_access_staging();
create function gasbola_private.guard_demo_agenda_staging() returns trigger
 language plpgsql set search_path='' as $$
begin
 if new.guest_open and exists(select 1 from public.clubs c where c.id=new.club_id and c.workspace_kind='DEMO') then
  raise exception 'DEMO_ACCESS_NOT_RELEASED' using errcode='55000';
 end if;
 return new;
end $$;
revoke all on function gasbola_private.guard_demo_agenda_staging() from public,anon,authenticated;
create trigger guard_demo_agenda_guest before insert or update on public.club_agendas
 for each row execute function gasbola_private.guard_demo_agenda_staging();

-- The existing RLS club membership policy cannot expose a staged demo tenant.
-- Restrictive policy adds an explicit fail-closed guard independent of membership.
create policy demo_club_staging_hidden on public.clubs as restrictive for select to anon,authenticated
 using(workspace_kind='REGULAR');
