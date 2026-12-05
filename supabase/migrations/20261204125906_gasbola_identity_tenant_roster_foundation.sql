-- GASBOLA M1: identity, tenant boundary and roster foundation.
-- No legacy data, OAuth setup, financial writes or external calls in this migration.
create schema gasbola_private;
revoke all on schema gasbola_private from public, anon, authenticated;
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete restrict,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  created_at timestamptz not null default now()
);
create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  sport text not null check (sport in ('FOOTBALL','FUTSAL','MINI_SOCCER')),
  status text not null default 'PENDING' check (status in ('PENDING','APPROVED','REJECTED','ARCHIVED')),
  city text not null default '' check (char_length(city)<=120),
  created_at timestamptz not null default now(),
  revision bigint not null default 0 check (revision>=0)
);
create table public.club_memberships (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  role text not null check (role in ('OWNER','MATCH_ADMIN','TREASURER','MEMBER')),
  status text not null default 'PENDING' check (status in ('PENDING','APPROVED','REJECTED','INACTIVE')),
  created_at timestamptz not null default now(),
  revision bigint not null default 0 check (revision>=0),
  unique(club_id,user_id),
  unique(club_id,id)
);
create unique index club_single_current_owner on public.club_memberships(club_id) where role='OWNER' and status in ('PENDING','APPROVED');
create index club_memberships_user_idx on public.club_memberships(user_id,club_id);
create table public.club_players (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete restrict,
  membership_id uuid,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  player_number integer check (player_number between 1 and 10000),
  jersey_number integer check (jersey_number between 1 and 99),
  position text not null default 'FW' check (char_length(position) between 1 and 20),
  status text not null default 'APPROVED' check (status in ('PENDING','APPROVED','REJECTED','INACTIVE')),
  revision bigint not null default 0 check (revision>=0),
  created_at timestamptz not null default now(),
  unique(club_id,id),
  unique(club_id,membership_id),
  unique(club_id,player_number),
  foreign key (club_id,membership_id) references public.club_memberships(club_id,id) on delete restrict
);
create unique index club_active_jersey_idx on public.club_players(club_id,jersey_number) where status='APPROVED' and jersey_number is not null;
create table gasbola_private.legacy_identity_map (
  source_namespace text not null check (source_namespace in ('regular','demo')),
  entity_type text not null check (entity_type in ('account','club','membership','player')),
  legacy_id text not null check (char_length(legacy_id) between 1 and 256),
  target_id uuid not null,
  created_at timestamptz not null default now(),
  primary key(source_namespace,entity_type,legacy_id),
  unique(source_namespace,entity_type,target_id)
);
create table gasbola_private.migration_batches (
  id uuid primary key default gen_random_uuid(),
  source_namespace text not null check (source_namespace in ('regular','demo')),
  source_revision bigint not null check (source_revision>=0),
  source_sha256 text not null check (source_sha256 ~ '^[a-f0-9]{64}$'),
  status text not null default 'PLANNED' check (status in ('PLANNED','VALIDATED','IMPORTED','RECONCILED','FAILED')),
  created_at timestamptz not null default now(),
  unique(source_namespace,source_sha256)
);
alter table public.profiles enable row level security;
alter table public.clubs enable row level security;
alter table public.club_memberships enable row level security;
alter table public.club_players enable row level security;
alter table gasbola_private.legacy_identity_map enable row level security;
alter table gasbola_private.migration_batches enable row level security;
revoke all on public.profiles,public.clubs,public.club_memberships,public.club_players from public,anon,authenticated;
revoke all on gasbola_private.legacy_identity_map,gasbola_private.migration_batches from public,anon,authenticated;
grant select on public.profiles,public.clubs,public.club_memberships,public.club_players to authenticated;
create policy profile_self_read on public.profiles for select to authenticated using (user_id=(select auth.uid()));
create policy membership_self_read on public.club_memberships for select to authenticated using (user_id=(select auth.uid()));
create policy club_member_read on public.clubs for select to authenticated using (
  exists(select 1 from public.club_memberships m where m.club_id=clubs.id and m.user_id=(select auth.uid()) and (
    (clubs.status='APPROVED' and m.status='APPROVED') or (clubs.status='PENDING' and m.role='OWNER' and m.status='PENDING')
  ))
);
create policy player_club_read on public.club_players for select to authenticated using (
  exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id
    where m.club_id=club_players.club_id and m.user_id=(select auth.uid()) and
    ((c.status='APPROVED' and m.status='APPROVED' and (club_players.status='APPROVED' or m.role in ('OWNER','MATCH_ADMIN') or club_players.membership_id=m.id))
    or (c.status='PENDING' and m.role='OWNER' and m.status='PENDING')))
);
comment on table public.club_memberships is 'Authorization membership. Roster participation is separate; client writes denied until transactional workflow implementation.';
comment on table public.club_players is 'Stable sporting identity, including players without accounts. Membership links must belong to the same club.';
comment on schema gasbola_private is 'Unexposed migration metadata; no authenticated/anon grants. Demo import remains disabled pending isolation design.';

