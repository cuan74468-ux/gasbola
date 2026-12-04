-- Identity/onboarding foundation. No platform administrator is provisioned by this migration.
alter table public.profiles add column city text not null default '' check(char_length(city)<=80),
 add column position text not null default 'FW' check(position in ('GK','DF','MF','FW')),
 add column jersey_number integer check(jersey_number between 1 and 99),
 add column username text check(username ~ '^[a-z0-9_]{3,24}$'),
 add column revision bigint not null default 0 check(revision>=0);
create unique index profiles_username_unique on public.profiles(username) where username is not null;
alter table public.clubs add column venue text not null default '' check(char_length(venue)<=80),
 add column caption text not null default '' check(char_length(caption)<=180),
 add column jersey_primary text not null default '#202020' check(jersey_primary ~ '^#[0-9a-f]{6}$'),
 add column jersey_secondary text not null default '#ffffff' check(jersey_secondary ~ '^#[0-9a-f]{6}$'),
 add column default_players_per_team integer,
 add constraint club_default_format check(default_players_per_team is null or (sport='FUTSAL' and default_players_per_team=5) or (sport='FOOTBALL' and default_players_per_team=11) or (sport='MINI_SOCCER' and default_players_per_team between 5 and 10));
create table gasbola_private.identity_requests(
 actor_id uuid not null references auth.users(id),request_id uuid not null,payload jsonb not null,result jsonb,created_at timestamptz not null default now(),primary key(actor_id,request_id)
);
alter table gasbola_private.identity_requests enable row level security;
revoke all on gasbola_private.identity_requests from public,anon,authenticated;
create table gasbola_private.platform_admins(user_id uuid primary key references auth.users(id),active boolean not null default true,created_at timestamptz not null default now());
alter table gasbola_private.platform_admins enable row level security;
revoke all on gasbola_private.platform_admins from public,anon,authenticated;
create function gasbola_private.save_own_profile(p_request uuid,p_revision bigint,p_name text,p_city text,p_position text,p_jersey integer,p_username text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); old public.profiles%rowtype; saved public.profiles%rowtype; prior gasbola_private.identity_requests%rowtype; payload jsonb; outcome jsonb; nm text:=btrim(p_name); city_text text:=coalesce(btrim(p_city),''); un text:=lower(btrim(p_username)); cid uuid;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_request is null or p_revision is null or p_revision< -1 or nm is null or char_length(nm) not between 2 and 60 or char_length(city_text)>80 or p_position is null or p_position not in ('GK','DF','MF','FW') or (p_jersey is not null and p_jersey not between 1 and 99) or (un is not null and un !~ '^[a-z0-9_]{3,24}$') then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 -- Serialize first profile creation and club requests by user; compatible with FK key-share locks.
 perform 1 from auth.users where id=actor for no key update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','PROFILE_SAVE','revision',p_revision,'name',nm,'city',city_text,'position',p_position,'jersey',p_jersey,'username',un);
 insert into gasbola_private.identity_requests(actor_id,request_id,payload) values(actor,p_request,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.identity_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 select * into old from public.profiles where user_id=actor for update;
 if coalesce(old.revision,-1)<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 -- Club locks in deterministic order; linked display names follow profile, club-specific position/jersey stay unchanged.
 for cid in select club_id from public.club_memberships where user_id=actor and status in ('APPROVED','PENDING') order by club_id loop
  perform 1 from public.clubs where id=cid for update;
 end loop;
 begin
  insert into public.profiles(user_id,display_name,city,position,jersey_number,username) values(actor,nm,city_text,p_position,p_jersey,un)
  on conflict(user_id) do update set display_name=excluded.display_name,city=excluded.city,position=excluded.position,jersey_number=excluded.jersey_number,username=excluded.username,revision=profiles.revision+1 returning * into saved;
 exception when unique_violation then raise exception 'USERNAME_TAKEN' using errcode='22023'; end;
 update public.club_players cp set display_name=nm,revision=cp.revision+1 from public.club_memberships m
 where (cp.club_id,cp.membership_id)=(m.club_id,m.id) and m.user_id=actor and m.status in ('APPROVED','PENDING') and cp.status in ('APPROVED','PENDING') and cp.display_name is distinct from nm;
 outcome:=jsonb_build_object('profile',to_jsonb(saved));
 update gasbola_private.identity_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.save_own_profile(uuid,bigint,text,text,text,integer,text) from public,anon,authenticated;
grant execute on function gasbola_private.save_own_profile(uuid,bigint,text,text,text,integer,text) to authenticated;
create function public.save_my_profile(p_request uuid,p_revision bigint,p_name text,p_city text,p_position text,p_jersey integer default null,p_username text default null)
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.save_own_profile(p_request,p_revision,p_name,p_city,p_position,p_jersey,p_username); $$;
revoke all on function public.save_my_profile(uuid,bigint,text,text,text,integer,text) from public,anon,authenticated;
grant execute on function public.save_my_profile(uuid,bigint,text,text,text,integer,text) to authenticated;
create function gasbola_private.request_club(p_club uuid,p_request uuid,p_name text,p_sport text,p_city text,p_venue text,p_format integer,p_caption text,p_primary text,p_secondary text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); pr public.profiles%rowtype; prior gasbola_private.identity_requests%rowtype; payload jsonb; outcome jsonb; mid uuid; pid uuid; nm text:=btrim(p_name); city_text text:=btrim(p_city); venue_text text:=btrim(p_venue); caption_text text:=coalesce(btrim(p_caption),''); primary_color text:=lower(p_primary); secondary_color text:=lower(p_secondary);
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_request is null or nm is null or char_length(nm) not between 2 and 80 or city_text is null or char_length(city_text) not between 2 and 80 or venue_text is null or char_length(venue_text) not between 2 and 80 or char_length(caption_text)>180 or primary_color is null or secondary_color is null or primary_color !~ '^#[0-9a-f]{6}$' or secondary_color !~ '^#[0-9a-f]{6}$' or p_sport is null or p_sport not in ('FUTSAL','MINI_SOCCER','FOOTBALL') or p_format is null or not((p_sport='FUTSAL' and p_format=5) or (p_sport='FOOTBALL' and p_format=11) or (p_sport='MINI_SOCCER' and p_format between 5 and 10)) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from auth.users where id=actor for no key update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','CLUB_REQUEST','club',p_club,'name',nm,'sport',p_sport,'city',city_text,'venue',venue_text,'format',p_format,'caption',caption_text,'primary',primary_color,'secondary',secondary_color);
 insert into gasbola_private.identity_requests(actor_id,request_id,payload) values(actor,p_request,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.identity_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 select * into pr from public.profiles where user_id=actor;
 if not found then raise exception 'PROFILE_REQUIRED' using errcode='55000'; end if;
 if exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where m.user_id=actor and m.role='OWNER' and m.status in ('PENDING','APPROVED') and c.status in ('PENDING','APPROVED')) then raise exception 'REQUEST_EXISTS' using errcode='55000'; end if;
 insert into public.clubs(id,name,sport,city,venue,caption,jersey_primary,jersey_secondary,default_players_per_team) values(p_club,nm,p_sport,city_text,venue_text,caption_text,primary_color,secondary_color,p_format) on conflict(id) do nothing;
 if not found then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
 insert into public.club_memberships(club_id,user_id,role,status) values(p_club,actor,'OWNER','PENDING') returning id into mid;
 insert into public.club_players(club_id,membership_id,display_name,position,jersey_number,player_number,status) values(p_club,mid,pr.display_name,pr.position,pr.jersey_number,1,'PENDING') returning id into pid;
 outcome:=jsonb_build_object('club_id',p_club,'membership_id',mid,'player_id',pid,'status','PENDING','revision',0);
 update gasbola_private.identity_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.request_club(uuid,uuid,text,text,text,text,integer,text,text,text) from public,anon,authenticated;
grant execute on function gasbola_private.request_club(uuid,uuid,text,text,text,text,integer,text,text,text) to authenticated;
create function public.request_my_club(p_club uuid,p_request uuid,p_name text,p_sport text,p_city text,p_venue text,p_format integer,p_caption text default '',p_primary text default '#202020',p_secondary text default '#ffffff')
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.request_club(p_club,p_request,p_name,p_sport,p_city,p_venue,p_format,p_caption,p_primary,p_secondary); $$;
revoke all on function public.request_my_club(uuid,uuid,text,text,text,text,integer,text,text,text) from public,anon,authenticated;
grant execute on function public.request_my_club(uuid,uuid,text,text,text,text,integer,text,text,text) to authenticated;
create function gasbola_private.review_club_request(p_club uuid,p_request uuid,p_revision bigint,p_approve boolean,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c public.clubs%rowtype; m public.club_memberships%rowtype; pl public.club_players%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; next_status text; reason_text text:=coalesce(btrim(p_reason),'');
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_request is null or p_revision is null or p_revision<0 or p_approve is null or char_length(reason_text) not between 3 and 180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from gasbola_private.platform_admins where user_id=actor and active for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into c from public.clubs where id=p_club for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','CLUB_REVIEW','club',p_club,'revision',p_revision,'approve',p_approve,'reason',reason_text);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if c.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 if c.status<>'PENDING' then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 select * into m from public.club_memberships where club_id=p_club and role='OWNER' and status='PENDING' for update;
 if not found or m.user_id=actor then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into pl from public.club_players where club_id=p_club and membership_id=m.id and status='PENDING' for update;
 if not found then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 next_status:=case when p_approve then 'APPROVED' else 'REJECTED' end;
 update public.clubs set status=next_status,revision=revision+1 where id=p_club returning * into c;
 update public.club_memberships set status=next_status,revision=revision+1 where id=m.id;
 update public.club_players set status=next_status,revision=revision+1 where id=pl.id;
 outcome:=jsonb_build_object('club_id',p_club,'status',next_status,'revision',c.revision,'membership_id',m.id,'player_id',pl.id);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.review_club_request(uuid,uuid,bigint,boolean,text) from public,anon,authenticated;
grant execute on function gasbola_private.review_club_request(uuid,uuid,bigint,boolean,text) to authenticated;
create function public.review_club_request(p_club uuid,p_request uuid,p_revision bigint,p_approve boolean,p_reason text)
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.review_club_request(p_club,p_request,p_revision,p_approve,p_reason); $$;
revoke all on function public.review_club_request(uuid,uuid,bigint,boolean,text) from public,anon,authenticated;
grant execute on function public.review_club_request(uuid,uuid,bigint,boolean,text) to authenticated;
