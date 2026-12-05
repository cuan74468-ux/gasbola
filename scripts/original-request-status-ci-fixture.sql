-- Minimal isolated PostgreSQL contract fixture, never use on a real database.
-- Matches the observed receipt keys and session helper semantics, not a full Supabase environment.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create schema gasbola_private;
revoke all on schema gasbola_private from public;
grant usage on schema gasbola_private,auth to authenticated;
create table auth.users(id uuid primary key,aud text,role text,email text,is_anonymous boolean not null default false);
create table auth.sessions(id uuid primary key,user_id uuid not null references auth.users(id),not_after timestamptz);
create function auth.uid() returns uuid language sql stable set search_path='' as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable set search_path='' as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb) $$;
create table public.clubs(id uuid primary key,name text,sport text,status text,workspace_kind text,admission_mode text);
create table gasbola_private.identity_requests(actor_id uuid references auth.users(id),request_id uuid,payload jsonb,result jsonb,created_at timestamptz default now(),primary key(actor_id,request_id));
create table gasbola_private.attendance_requests(actor_id uuid references auth.users(id),request_id uuid,club_id uuid references public.clubs(id),payload jsonb,result jsonb,created_at timestamptz default now(),primary key(actor_id,request_id));
create table gasbola_private.finance_requests(club_id uuid references public.clubs(id),actor_id uuid references auth.users(id),request_id uuid,action text,payload jsonb,result jsonb,created_at timestamptz default now(),primary key(club_id,actor_id,request_id));
alter table gasbola_private.identity_requests enable row level security;
alter table gasbola_private.attendance_requests enable row level security;
alter table gasbola_private.finance_requests enable row level security;
revoke all on all tables in schema gasbola_private from public,anon,authenticated,service_role;
create function gasbola_private.payment_proof_actor() returns uuid language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id';
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or sid is null or sid !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then return null;end if;
 if not exists(select 1 from auth.sessions s join auth.users u on u.id=s.user_id where s.id=sid::uuid and s.user_id=actor and not coalesce(u.is_anonymous,false) and (s.not_after is null or s.not_after>statement_timestamp())) then return null;end if;
 return actor;
end $$;
create function gasbola_private.workspace_read_actor() returns uuid language plpgsql stable security definer set search_path='' as $$
declare u uuid:=gasbola_private.payment_proof_actor();
begin
 if u is null then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 return u;
end $$;
revoke all on function gasbola_private.payment_proof_actor(),gasbola_private.workspace_read_actor() from public,anon,authenticated,service_role;
