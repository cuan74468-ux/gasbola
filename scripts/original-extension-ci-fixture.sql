-- CI ONLY: extend the minimal receipt fixture with observed extension dependencies.
-- Catalog column types/defaults and the two altered constraints; not a complete migration replay.
create table gasbola_private.club_invite_codes(
 club_id uuid not null,
 code_hash text not null,
 rotated_at timestamp with time zone not null default now(),
 primary key(club_id)
);
create table gasbola_private.legacy_media_bindings(
 object_name text not null,
 batch_id uuid not null,
 kind text not null,
 user_id uuid,
 club_id uuid,
 season_id uuid,
 team_slot integer,
 content_sha256 text not null,
 bytes integer not null,
 etag text not null,
 primary key(object_name)
);
create table gasbola_private.migration_batches(
 id uuid not null default gen_random_uuid(),
 source_namespace text not null,
 source_revision bigint not null,
 source_sha256 text not null,
 status text not null default 'PLANNED'::text,
 created_at timestamp with time zone not null default now(),
 primary key(id)
);
create table gasbola_private.platform_admins(
 user_id uuid not null,
 active boolean not null default true,
 created_at timestamp with time zone not null default now(),
 primary key(user_id)
);
create table public.agenda_attendance(
 club_id uuid not null,
 agenda_id uuid not null,
 player_id uuid not null,
 status text not null,
 position text,
 wait_order bigint,
 revision bigint not null default 0
);
create table public.agenda_guests(
 id uuid not null default gen_random_uuid(),
 club_id uuid not null,
 agenda_id uuid not null,
 user_id uuid not null,
 display_name text not null,
 position text not null,
 status text not null,
 created_at timestamp with time zone not null default now(),
 revision bigint not null default 0,
 primary key(id)
);
create table public.club_agendas(
 id uuid not null default gen_random_uuid(),
 club_id uuid not null,
 kind text not null,
 starts_at timestamp with time zone not null,
 venue text not null,
 capacity integer not null,
 goalkeeper_capacity integer,
 waitlist_enabled boolean not null default false,
 guest_capacity integer not null default 0,
 status text not null default 'OPEN'::text,
 opponent_name text,
 archived_at timestamp with time zone,
 revision bigint not null default 0,
 wait_sequence bigint not null default 0,
 player_fee_idr integer not null default 0,
 goalkeeper_fee_idr integer not null default 0,
 external_players_per_team integer,
 plan_teams integer,
 plan_duration_minutes integer,
 plan_match_count integer,
 plan_format text,
 plan_legs integer,
 team_preparation jsonb,
 guest_open boolean not null default false,
 guest_caption text not null default ''::text,
 guest_cost_label text not null default 'Gratis'::text,
 primary key(id)
);
create table public.club_competitions(
 id uuid not null default gen_random_uuid(),
 club_id uuid not null,
 season_id uuid,
 agenda_id uuid,
 name text not null,
 format text not null,
 duration_minutes integer not null,
 legs integer not null default 1,
 revision bigint not null default 0,
 venue text,
 players_per_team integer,
 fixture_sequence integer not null default 0,
 primary key(id)
);
create table public.club_memberships(
 id uuid not null default gen_random_uuid(),
 club_id uuid not null,
 user_id uuid not null,
 role text not null,
 status text not null default 'PENDING'::text,
 created_at timestamp with time zone not null default now(),
 revision bigint not null default 0,
 primary key(id)
);
create table public.club_players(
 id uuid not null default gen_random_uuid(),
 club_id uuid not null,
 membership_id uuid,
 display_name text not null,
 player_number integer,
 jersey_number integer,
 position text not null default 'FW'::text,
 status text not null default 'APPROVED'::text,
 revision bigint not null default 0,
 created_at timestamp with time zone not null default now(),
 primary key(id)
);
create table public.club_seasons(
 id uuid not null default gen_random_uuid(),
 club_id uuid not null,
 name text not null,
 starts_on date not null,
 ends_on date not null,
 capacity integer not null,
 registration_open boolean not null default false,
 archived_at timestamp with time zone,
 cancelled_at timestamp with time zone,
 revision bigint not null default 0,
 registration_starts_on date,
 registration_ends_on date,
 goalkeeper_capacity integer,
 plan_teams integer,
 plan_duration_minutes integer,
 plan_match_count integer,
 plan_format text,
 plan_legs integer,
 plan_days jsonb,
 plan_venue text,
 team_preparation jsonb,
 primary key(id)
);
alter table public.clubs add column city text not null default ''::text;
alter table public.clubs add column created_at timestamp with time zone not null default now();
alter table public.clubs add column revision bigint not null default 0;
alter table public.clubs add column roster_capacity integer not null default 100;
alter table public.clubs add column career_default_goals boolean not null default true;
alter table public.clubs add column career_default_assists boolean not null default true;
alter table public.clubs add column venue text not null default ''::text;
alter table public.clubs add column caption text not null default ''::text;
alter table public.clubs add column jersey_primary text not null default '#202020'::text;
alter table public.clubs add column jersey_secondary text not null default '#ffffff'::text;
alter table public.clubs add column default_players_per_team integer;
alter table public.clubs add column public_showcase boolean not null default false;
alter table public.clubs alter column status set default 'PENDING', alter column workspace_kind set default 'REGULAR', alter column admission_mode set default 'CLOSED';
alter table public.clubs add constraint clubs_status_check check(status in ('PENDING','APPROVED','REJECTED','ARCHIVED'));
create table public.competition_participants(
 id uuid not null default gen_random_uuid(),
 club_id uuid not null,
 competition_id uuid not null,
 team_id uuid not null,
 player_id uuid,
 guest_id uuid,
 display_name text not null,
 position text not null,
 formation_x integer,
 formation_y integer,
 is_replacement boolean not null default false,
 primary key(id)
);
create table public.competition_teams(
 id uuid not null default gen_random_uuid(),
 club_id uuid not null,
 competition_id uuid not null,
 label text not null,
 color text not null,
 team_slot integer,
 primary key(id)
);
create table public.external_match_results(
 club_id uuid not null,
 agenda_id uuid not null,
 score_for integer not null,
 score_against integer not null,
 recorded_at timestamp with time zone not null default now(),
 revision bigint not null default 0,
 career_count_goals boolean not null default true,
 career_count_assists boolean not null default true,
 corrected_at timestamp with time zone
);
create table public.match_fixtures(
 id uuid not null default gen_random_uuid(),
 club_id uuid not null,
 competition_id uuid not null,
 home_team_id uuid not null,
 away_team_id uuid not null,
 starts_at timestamp with time zone not null,
 status text not null default 'SCHEDULED'::text,
 clock_remaining_ms bigint,
 clock_end_at timestamp with time zone,
 home_score integer,
 away_score integer,
 revision bigint not null default 0,
 fixture_number integer,
 career_count_goals boolean not null default true,
 career_count_assists boolean not null default true,
 finalized_at timestamp with time zone,
 primary key(id)
);
create table public.profiles(
 user_id uuid not null,
 display_name text not null,
 created_at timestamp with time zone not null default now(),
 city text not null default ''::text,
 position text not null default 'FW'::text,
 jersey_number integer,
 username text,
 revision bigint not null default 0,
 primary key(user_id)
);
alter table public.competition_participants add constraint participant_formation_pair check((formation_x is null and formation_y is null) or (formation_x is not null and formation_y is not null and formation_x between 5 and 95 and formation_y between 5 and 95));
create schema storage;
create table storage.objects(bucket_id text,name text,metadata jsonb,primary key(bucket_id,name));
create function gasbola_private.legacy_media_read_allowed(p_name text,p_metadata jsonb) returns boolean language sql stable security definer set search_path='' as $$ select false $$;
revoke all on function gasbola_private.legacy_media_read_allowed(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function gasbola_private.legacy_media_read_allowed(text,jsonb) to authenticated;
revoke all on all tables in schema gasbola_private from public,anon,authenticated,service_role;
