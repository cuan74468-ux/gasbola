-- NOT DEPLOYED. Additive candidate for remaining original GASBOLA features.
-- Existing migration data remains authoritative; do not run before isolated SQL/UAT/security review.
-- Source reconciliation (2026-12-05): regular/demo preserved snapshots had zero sparring,
-- club settings/social or profile bio/social records. Business drafts remain in migrated_club_setup.
begin;
set local lock_timeout='3s';
set local statement_timeout='30s';

create table gasbola_private.original_profile_extras(
 user_id uuid primary key references public.profiles(user_id),
 bio jsonb, social jsonb,
 check(bio is null or jsonb_typeof(bio)='object'),
 check(social is null or jsonb_typeof(social)='array')
);
create table gasbola_private.original_club_extras(
 club_id uuid primary key references public.clubs(id),
 settings jsonb, social jsonb, business_draft jsonb, private_setup boolean not null default false,
 check(settings is null or jsonb_typeof(settings)='object'),
 check(social is null or jsonb_typeof(social)='array'),
 check(business_draft is null or jsonb_typeof(business_draft)='object')
);
create table gasbola_private.original_sparring(
 id uuid primary key, host_id uuid not null references public.clubs(id),
 challenger_id uuid references public.clubs(id), starts_at timestamptz not null,
 venue text not null check(char_length(btrim(venue)) between 2 and 80),
 cost text not null check(char_length(btrim(cost)) between 2 and 100),
 caption text not null default '' check(char_length(caption)<=180),
 status text not null default 'OPEN' check(status in ('OPEN','PENDING_ACC','APPROVED','REJECTED','CANCELLED')),
 revision bigint not null default 0 check(revision>=0),
 created_at timestamptz not null default clock_timestamp(),
 check(challenger_id is distinct from host_id),
 check(status not in ('PENDING_ACC','APPROVED','REJECTED') or challenger_id is not null)
);
create index original_sparring_host_idx on gasbola_private.original_sparring(host_id,status,starts_at);
create index original_sparring_challenger_idx on gasbola_private.original_sparring(challenger_id,status,starts_at);
-- Suspension is not archive. Preserve every existing status and add a distinct reversible state.
alter table public.clubs drop constraint clubs_status_check;
alter table public.clubs add constraint clubs_status_check check(status in ('PENDING','APPROVED','REJECTED','ARCHIVED','SUSPENDED'));
create table gasbola_private.original_member_photo(
 member_id uuid primary key references public.club_memberships(id),
 visible boolean not null,
 changed_at timestamptz not null default clock_timestamp()
);
alter table gasbola_private.original_member_photo enable row level security;
revoke all on gasbola_private.original_member_photo from public,anon,authenticated;
create table gasbola_private.original_extension_requests(
 actor_id uuid not null references auth.users(id),
 request_id uuid not null, payload jsonb not null, result jsonb,
 created_at timestamptz not null default clock_timestamp(),primary key(actor_id,request_id)
);
alter table gasbola_private.original_profile_extras enable row level security;
alter table gasbola_private.original_club_extras enable row level security;
alter table gasbola_private.original_sparring enable row level security;
alter table gasbola_private.original_extension_requests enable row level security;
revoke all on gasbola_private.original_profile_extras,gasbola_private.original_club_extras,gasbola_private.original_sparring,gasbola_private.original_extension_requests from public,anon,authenticated;

-- Validate all JSON fields server-side; no permissive arbitrary JSON document writes.
create function gasbola_private.ext_keys(p jsonb,keys text[]) returns boolean
language sql immutable set search_path='' as $$ select coalesce(jsonb_typeof(p)='object' and p ?& keys and p-keys='{}'::jsonb,false) $$;
create function gasbola_private.ext_int(p jsonb,lo integer,hi integer) returns boolean
language plpgsql immutable set search_path='' as $$
begin
 if jsonb_typeof(p) is distinct from 'number' or p::text !~ '^[0-9]{1,10}$' then return false; end if;
 return p::text::numeric between lo and hi;
end $$;
create function gasbola_private.ext_text(p jsonb,lo integer,hi integer) returns boolean
language sql immutable set search_path='' as $$ select coalesce(jsonb_typeof(p)='string' and char_length(btrim(p #>> '{}')) between lo and hi and (p #>> '{}')=btrim(p #>> '{}'),false) $$;

create function gasbola_private.ext_social(v jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare x jsonb; plat text; u text; pattern text; seen text[]:='{}';
begin
 if jsonb_typeof(v) is distinct from 'array' then return false; end if;
 if jsonb_array_length(v)>9 then return false;end if;
 for x in select value from jsonb_array_elements(v) loop
  if not gasbola_private.ext_keys(x,array['platform','url','visible']) or not gasbola_private.ext_text(x->'platform',1,20) or not gasbola_private.ext_text(x->'url',1,220) or jsonb_typeof(x->'visible') is distinct from 'boolean' then return false;end if;
  plat:=x->>'platform';u:=x->>'url';
  pattern:=case plat
   when 'INSTAGRAM' then '^https://(www[.])?instagram[.]com/[A-Za-z0-9_.]{1,30}/?$'
   when 'FACEBOOK' then '^https://(www[.])?facebook[.]com/([A-Za-z0-9.]{1,100}/?|profile[.]php[?]id=[0-9]{1,24})$'
   when 'TIKTOK' then '^https://(www[.])?tiktok[.]com/@[A-Za-z0-9_.]{1,30}/?$'
   when 'YOUTUBE' then '^https://(www[.])?youtube[.]com/(@[A-Za-z0-9_.-]{1,100}|(channel|c|user)/[A-Za-z0-9_.-]{1,100})/?$'
   when 'X' then '^https://(www[.])?(x|twitter)[.]com/[A-Za-z0-9_]{1,15}/?$'
   when 'THREADS' then '^https://(www[.])?threads[.](net|com)/@[A-Za-z0-9_.]{1,30}/?$'
   when 'TELEGRAM' then '^https://t[.]me/[A-Za-z0-9_]{5,32}/?$'
   when 'WHATSAPP' then '^https://whatsapp[.]com/channel/[A-Za-z0-9]{10,80}/?$'
   when 'LINKEDIN' then '^https://(www[.])?linkedin[.]com/(in|company)/[A-Za-z0-9_-]{1,100}/?$'
   else null end;
  if pattern is null or plat=any(seen) or u !~ pattern or u ~ '(^|/)[.]{1,2}(/|$)' or u ~* '^https://(www[.])?(instagram[.]com/(accounts|explore|direct|reels|stories|p)|facebook[.]com/(login|share|sharer|dialog|settings|help|watch|reel|groups)|(x|twitter)[.]com/(home|login|logout|settings|intent|search|explore|compose|i)|t[.]me/(joinchat|share|proxy|login|socks|addstickers))(/|$)' then return false;end if;
  seen:=array_append(seen,plat);
 end loop;
 return true;
end $$;
create function gasbola_private.ext_business(v jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare x jsonb; seen text[]:='{}'; cat text;
begin
 if not gasbola_private.ext_keys(v,array['payment','offers']) or coalesce(v->>'payment','') not in ('UNDECIDED','DANA','EXISTING_QRIS','TRANSFER') or jsonb_typeof(v->'offers') is distinct from 'array' then return false;end if;
 if jsonb_array_length(v->'offers')>8 then return false;end if;
 for x in select value from jsonb_array_elements(v->'offers') loop
  cat:=x->>'category';
  if not gasbola_private.ext_keys(x,array['category','title','price']) or coalesce(cat,'') not in ('MEMBERSHIP','MABAR','SEASON','TOURNAMENT','SPONSOR','MERCHANDISE','ACADEMY','VENUE') or cat=any(seen) or not gasbola_private.ext_text(x->'title',2,80) or not gasbola_private.ext_int(x->'price',0,10000000) then return false;end if;
  seen:=array_append(seen,cat);
 end loop;
 return true;
end $$;
create function gasbola_private.ext_bio(v jsonb) returns boolean language sql immutable set search_path='' as $$
 select gasbola_private.ext_keys(v,array['age','heightCm','foot','playingStyle','bio'])
 and (v->'age'='null'::jsonb or gasbola_private.ext_int(v->'age',13,100))
 and (v->'heightCm'='null'::jsonb or gasbola_private.ext_int(v->'heightCm',100,250))
 and coalesce(v->>'foot','INVALID') in ('','LEFT','RIGHT','BOTH')
 and gasbola_private.ext_text(v->'playingStyle',0,100) and gasbola_private.ext_text(v->'bio',0,500)
$$;
create function gasbola_private.ext_settings(v jsonb) returns boolean language sql immutable set search_path='' as $$
 select gasbola_private.ext_keys(v,array['memberCap','admission','rules','agendaCap','waitlistEnabled','playerFee','goalkeeperFee','seasonCap','teams','duration','cycleFee','gkFree'])
 and gasbola_private.ext_int(v->'memberCap',1,100) and coalesce(v->>'admission','') in ('OPEN','INVITE','CLOSED')
 and gasbola_private.ext_text(v->'rules',0,1500) and gasbola_private.ext_int(v->'agendaCap',2,100)
 and jsonb_typeof(v->'waitlistEnabled')='boolean' and gasbola_private.ext_int(v->'playerFee',0,10000000)
 and gasbola_private.ext_int(v->'goalkeeperFee',0,10000000) and gasbola_private.ext_int(v->'seasonCap',2,100)
 and gasbola_private.ext_int(v->'teams',2,8) and gasbola_private.ext_int(v->'duration',5,180)
 and gasbola_private.ext_int(v->'cycleFee',0,10000000) and jsonb_typeof(v->'gkFree')='boolean'
$$;

-- Preserve legacy official-board decimal precision without touching score or player identity.
-- Existing 5..95 integer coordinates satisfy this widened constraint; no rounding on conversion.
alter table public.competition_participants drop constraint participant_formation_pair;
alter table public.competition_participants alter column formation_x type numeric(4,1) using formation_x::numeric(4,1), alter column formation_y type numeric(4,1) using formation_y::numeric(4,1);
alter table public.competition_participants add constraint participant_formation_pair check((formation_x is null and formation_y is null) or (formation_x is not null and formation_y is not null and formation_x between 0 and 100 and formation_y between 0 and 100));

create function gasbola_private.original_extension_write(p_action text,p_club uuid,p_subject uuid,p_request uuid,p_revision bigint,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=gasbola_private.workspace_read_actor(); cl public.clubs%rowtype; pr public.profiles%rowtype; comp public.club_competitions%rowtype; sp gasbola_private.original_sparring%rowtype; target public.clubs%rowtype; prior gasbola_private.original_extension_requests%rowtype; body jsonb; outcome jsonb; v jsonb; x jsonb; points jsonb; pid uuid; seen uuid[]:='{}'; n integer; dt timestamptz; approved_owner boolean; expected bigint; kind text; mb public.club_memberships%rowtype;
begin
 if actor is null or p_request is null or p_action is null or p_revision is null or p_revision< -1 or jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>32768 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 if p_action not in ('profile.bio','profile.social','club.settings','club.social','club.businessDraft','formation.save','sparring.create','sparring.challenge','sparring.review','sparring.cancel','platform.club.edit','club.setup.enable','platform.club.status','member.photoVisibility') then raise exception 'ACTION_DENIED' using errcode='22023';end if;
 body:=jsonb_build_object('action',p_action,'club',p_club,'subject',p_subject,'revision',p_revision,'payload',p_payload);
 -- A transaction-scoped request row serializes retries, returns original outcome and prevents duplicate writes.
 insert into gasbola_private.original_extension_requests(actor_id,request_id,payload) values(actor,p_request,body) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.original_extension_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from body or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023';end if;
  return prior.result;
 end if;
 if p_action in ('profile.bio','profile.social') then
  if p_club is not null or p_subject is not null or p_revision<0 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
  select * into pr from public.profiles where user_id=actor for update;
  if not found then raise exception 'PROFILE_REQUIRED' using errcode='55000';end if;
  if pr.revision<>p_revision then raise exception 'STALE' using errcode='40001';end if;
  if p_action='profile.bio' then
   if not gasbola_private.ext_keys(p_payload,array['bio']) or not coalesce(gasbola_private.ext_bio(p_payload->'bio'),false) then raise exception 'INVALID_INPUT' using errcode='22023';end if;
   insert into gasbola_private.original_profile_extras(user_id,bio) values(actor,p_payload->'bio') on conflict(user_id) do update set bio=excluded.bio;
  else
   if not gasbola_private.ext_keys(p_payload,array['social']) or not gasbola_private.ext_social(p_payload->'social') then raise exception 'INVALID_INPUT' using errcode='22023';end if;
   insert into gasbola_private.original_profile_extras(user_id,social) values(actor,p_payload->'social') on conflict(user_id) do update set social=excluded.social;
  end if;
  update public.profiles set revision=revision+1 where user_id=actor returning revision into expected;
  outcome:=jsonb_build_object('revision',expected);
 else
  if p_club is null then raise exception 'INVALID_INPUT' using errcode='22023';end if;
  select * into cl from public.clubs where id=p_club and workspace_kind='REGULAR' for update;
  if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
  select exists(select 1 from public.club_memberships m where m.club_id=cl.id and m.user_id=actor and m.role='OWNER' and m.status=cl.status and cl.status in ('PENDING','APPROVED')) into approved_owner;
  if p_action in ('platform.club.edit','platform.club.status') then
   if not exists(select 1 from gasbola_private.platform_admins where user_id=actor and active) then raise exception 'FORBIDDEN' using errcode='42501';end if;
   if p_subject is not null or cl.revision<>p_revision then raise exception 'STALE' using errcode='40001';end if;
   if p_action='platform.club.status' then
    if not gasbola_private.ext_keys(p_payload,array['active','reason']) or jsonb_typeof(p_payload->'active') is distinct from 'boolean' or not gasbola_private.ext_text(p_payload->'reason',3,180) then raise exception 'INVALID_INPUT' using errcode='22023';end if;
    if cl.status<>case when (p_payload->>'active')::boolean then 'SUSPENDED' else 'APPROVED' end then raise exception 'INVALID_STATE' using errcode='55000';end if;
    update public.clubs set status=case when (p_payload->>'active')::boolean then 'APPROVED' else 'SUSPENDED' end,revision=revision+1 where id=cl.id returning revision into expected;
   else
   if cl.status not in ('PENDING','APPROVED','SUSPENDED') then raise exception 'INVALID_STATE' using errcode='55000';end if;
   if not gasbola_private.ext_keys(p_payload,array['name','city','venue','reason']) or not gasbola_private.ext_text(p_payload->'name',2,80) or not gasbola_private.ext_text(p_payload->'city',2,80) or not gasbola_private.ext_text(p_payload->'venue',2,80) or not gasbola_private.ext_text(p_payload->'reason',3,180) then raise exception 'INVALID_INPUT' using errcode='22023';end if;
   update public.clubs set name=p_payload->>'name',city=p_payload->>'city',venue=p_payload->>'venue',revision=revision+1 where id=cl.id returning revision into expected;
   end if;
   outcome:=jsonb_build_object('clubId',cl.id,'revision',expected);
  elsif p_action='member.photoVisibility' then
   if cl.status<>'APPROVED' or p_subject is null or not gasbola_private.ext_keys(p_payload,array['visible']) or jsonb_typeof(p_payload->'visible') is distinct from 'boolean' then raise exception 'FORBIDDEN' using errcode='42501';end if;
   select m.* into mb from public.club_memberships m join public.club_players p on p.club_id=m.club_id and p.membership_id=m.id where m.club_id=cl.id and m.user_id=actor and m.status='APPROVED' and p.status='APPROVED' and p.id=p_subject for update of m;
   if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
   if mb.revision<>p_revision then raise exception 'STALE' using errcode='40001';end if;
   insert into gasbola_private.original_member_photo(member_id,visible) values(mb.id,(p_payload->>'visible')::boolean) on conflict(member_id) do update set visible=excluded.visible,changed_at=clock_timestamp();
   update public.club_memberships set revision=revision+1 where id=mb.id returning revision into expected;
   outcome:=jsonb_build_object('playerId',p_subject,'visible',(p_payload->>'visible')::boolean,'revision',expected);
  elsif p_action='formation.save' then
   if cl.status<>'APPROVED' or not exists(select 1 from public.club_memberships where club_id=cl.id and user_id=actor and status='APPROVED' and role in ('OWNER','MATCH_ADMIN')) then raise exception 'FORBIDDEN' using errcode='42501';end if;
   if p_subject is null or not gasbola_private.ext_keys(p_payload,array['teamId','points']) or jsonb_typeof(p_payload->'points') is distinct from 'array' or not gasbola_private.ext_text(p_payload->'teamId',36,36) then raise exception 'INVALID_INPUT' using errcode='22023';end if;
   select * into comp from public.club_competitions where id=p_subject and club_id=cl.id for update;
   if not found or not exists(select 1 from public.competition_teams t where t.id=(p_payload->>'teamId')::uuid and t.club_id=cl.id and t.competition_id=comp.id) then raise exception 'FORBIDDEN' using errcode='42501';end if;
   if comp.revision<>p_revision then raise exception 'STALE' using errcode='40001';end if;
   points:=p_payload->'points';select count(*) into n from public.competition_participants where club_id=cl.id and competition_id=comp.id and team_id=(p_payload->>'teamId')::uuid and not is_replacement;
   if n<1 or n>100 or jsonb_array_length(points)<>n then raise exception 'INVALID_POINTS' using errcode='22023';end if;
   for x in select value from jsonb_array_elements(points) loop
    if not gasbola_private.ext_keys(x,array['id','x','y']) or not gasbola_private.ext_text(x->'id',36,36) or jsonb_typeof(x->'x') is distinct from 'number' or jsonb_typeof(x->'y') is distinct from 'number' then raise exception 'INVALID_POINTS' using errcode='22023';end if;
    if (x->>'x')::numeric not between 0 and 100 or (x->>'y')::numeric not between 0 and 100 or (x->>'x')::numeric<>round((x->>'x')::numeric,1) or (x->>'y')::numeric<>round((x->>'y')::numeric,1) then raise exception 'INVALID_POINTS' using errcode='22023';end if;
    pid:=(x->>'id')::uuid;
    if pid=any(seen) or not exists(select 1 from public.competition_participants where id=pid and club_id=cl.id and competition_id=comp.id and team_id=(p_payload->>'teamId')::uuid and not is_replacement) then raise exception 'FORBIDDEN' using errcode='42501';end if;
    seen:=array_append(seen,pid);
   end loop;
   update public.competition_participants t set formation_x=(pt.value->>'x')::numeric,formation_y=(pt.value->>'y')::numeric from jsonb_array_elements(points) as pt(value) where t.club_id=cl.id and t.competition_id=comp.id and t.team_id=(p_payload->>'teamId')::uuid and t.id=(pt.value->>'id')::uuid and not t.is_replacement;
   update public.club_competitions set revision=revision+1 where id=comp.id returning revision into expected;
   outcome:=jsonb_build_object('competitionId',comp.id,'revision',expected);
  elsif p_action in ('club.settings','club.social','club.businessDraft','club.setup.enable') then
   if not approved_owner or p_subject is not null then raise exception 'FORBIDDEN' using errcode='42501';end if;
   if cl.revision<>p_revision then raise exception 'STALE' using errcode='40001';end if;
   if p_action='club.settings' then
    v:=p_payload->'settings';
    if not gasbola_private.ext_keys(p_payload,array['settings']) or not coalesce(gasbola_private.ext_settings(v),false) then raise exception 'INVALID_INPUT' using errcode='22023';end if;
    if (v->>'memberCap')::integer<(select count(*) from public.club_players where club_id=cl.id and status in ('PENDING','APPROVED')) then raise exception 'CLUB_FULL' using errcode='55000';end if;
    if v->>'admission'='INVITE' and not exists(select 1 from gasbola_private.club_invite_codes where club_id=cl.id) then raise exception 'INVITE_REQUIRED' using errcode='55000';end if;
    if v->>'admission'='CLOSED' then delete from gasbola_private.club_invite_codes where club_id=cl.id;end if;
    insert into gasbola_private.original_club_extras(club_id,settings) values(cl.id,v-array['memberCap','admission']) on conflict(club_id) do update set settings=excluded.settings;
    update public.clubs set roster_capacity=(v->>'memberCap')::integer,admission_mode=v->>'admission',revision=revision+1 where id=cl.id returning revision into expected;
   elsif p_action='club.social' then
    if not gasbola_private.ext_keys(p_payload,array['social']) or not gasbola_private.ext_social(p_payload->'social') then raise exception 'INVALID_INPUT' using errcode='22023';end if;
    insert into gasbola_private.original_club_extras(club_id,social) values(cl.id,p_payload->'social') on conflict(club_id) do update set social=excluded.social;
    update public.clubs set revision=revision+1 where id=cl.id returning revision into expected;
   elsif p_action='club.businessDraft' then
    if not gasbola_private.ext_keys(p_payload,array['draft']) or not gasbola_private.ext_business(p_payload->'draft') then raise exception 'INVALID_INPUT' using errcode='22023';end if;
    insert into gasbola_private.original_club_extras(club_id,business_draft) values(cl.id,p_payload->'draft') on conflict(club_id) do update set business_draft=excluded.business_draft;
    update public.clubs set revision=revision+1 where id=cl.id returning revision into expected;
   else
    if cl.status<>'PENDING' or p_payload<>'{}'::jsonb then raise exception 'INVALID_STATE' using errcode='55000';end if;
    insert into gasbola_private.original_club_extras(club_id,private_setup) values(cl.id,true) on conflict(club_id) do update set private_setup=true;
    update public.clubs set revision=revision+1 where id=cl.id returning revision into expected;
   end if;
   outcome:=jsonb_build_object('clubId',cl.id,'revision',expected);
  else
   if not approved_owner or cl.status<>'APPROVED' or p_subject is null then raise exception 'FORBIDDEN' using errcode='42501';end if;
   if p_action='sparring.create' then
    if p_revision<>-1 or not gasbola_private.ext_keys(p_payload,array['date','time','venue','cost','caption']) or coalesce(p_payload->>'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or coalesce(p_payload->>'time','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or not gasbola_private.ext_text(p_payload->'venue',2,80) or not gasbola_private.ext_text(p_payload->'cost',2,100) or not gasbola_private.ext_text(p_payload->'caption',0,180) then raise exception 'INVALID_INPUT' using errcode='22023';end if;
    dt:=((p_payload->>'date')||'T'||(p_payload->>'time')||':00+07:00')::timestamptz;
    if (dt at time zone 'Asia/Jakarta')::date < (statement_timestamp() at time zone 'Asia/Jakarta')::date or (select count(*) from gasbola_private.original_sparring where host_id=cl.id and status in ('OPEN','PENDING_ACC'))>=5 then raise exception 'INVALID_STATE' using errcode='55000';end if;
    insert into gasbola_private.original_sparring(id,host_id,starts_at,venue,cost,caption) values(p_subject,cl.id,dt,p_payload->>'venue',p_payload->>'cost',p_payload->>'caption') returning * into sp;
   else
    select * into sp from gasbola_private.original_sparring where id=p_subject for update;
    if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
    if sp.revision<>p_revision then raise exception 'STALE' using errcode='40001';end if;
    if p_action='sparring.challenge' then
     if p_payload<>'{}'::jsonb or sp.host_id=cl.id or sp.status<>'OPEN' or (sp.starts_at at time zone 'Asia/Jakarta')::date<(statement_timestamp() at time zone 'Asia/Jakarta')::date or not exists(select 1 from public.clubs c where c.id=sp.host_id and c.status='APPROVED' and c.workspace_kind='REGULAR' and c.sport=cl.sport) then raise exception 'INVALID_STATE' using errcode='55000';end if;
     update gasbola_private.original_sparring set challenger_id=cl.id,status='PENDING_ACC',revision=revision+1 where id=sp.id returning * into sp;
    elsif p_action='sparring.review' then
     if sp.host_id<>cl.id or sp.status<>'PENDING_ACC' or (sp.starts_at at time zone 'Asia/Jakarta')::date<(statement_timestamp() at time zone 'Asia/Jakarta')::date or not gasbola_private.ext_keys(p_payload,array['approve']) or jsonb_typeof(p_payload->'approve') is distinct from 'boolean' then raise exception 'INVALID_STATE' using errcode='55000';end if;
     if not exists(select 1 from public.clubs where id=sp.challenger_id and status='APPROVED' and workspace_kind='REGULAR' and sport=cl.sport) then raise exception 'INVALID_STATE' using errcode='55000';end if;
     update gasbola_private.original_sparring set status=case when (p_payload->>'approve')::boolean then 'APPROVED' else 'REJECTED' end,revision=revision+1 where id=sp.id returning * into sp;
    elsif p_action='sparring.cancel' then
     if p_payload<>'{}'::jsonb or sp.host_id<>cl.id or sp.status not in ('OPEN','PENDING_ACC') then raise exception 'INVALID_STATE' using errcode='55000';end if;
     update gasbola_private.original_sparring set status='CANCELLED',revision=revision+1 where id=sp.id returning * into sp;
    else raise exception 'ACTION_DENIED' using errcode='22023';end if;
   end if;
   outcome:=jsonb_build_object('sparringId',sp.id,'revision',sp.revision,'status',sp.status);
  end if;
 end if;
 update gasbola_private.original_extension_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;

-- Never publish or list private user photos by default. Sharing is opt-in per membership.
create function gasbola_private.original_photo_shared(p_owner uuid) returns boolean language sql stable security definer set search_path='' as $
 select gasbola_private.payment_proof_actor() is not null and exists(
  select 1 from gasbola_private.original_member_photo opt
  join public.club_memberships subject on subject.id=opt.member_id and subject.user_id=p_owner and subject.status='APPROVED'
  join public.club_players player on player.club_id=subject.club_id and player.membership_id=subject.id and player.status='APPROVED'
  join public.clubs c on c.id=subject.club_id and c.workspace_kind='REGULAR' and c.status='APPROVED'
  join public.club_memberships viewer on viewer.club_id=c.id and viewer.user_id=auth.uid() and viewer.status='APPROVED'
  where opt.visible)
$;
revoke all on function gasbola_private.original_photo_shared(uuid) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION gasbola_private.legacy_media_read_allowed(p_name text, p_metadata jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select 1 from gasbola_private.legacy_media_bindings m join gasbola_private.migration_batches b on b.id=m.batch_id and b.status='RECONCILED' and b.source_namespace='regular'
 where m.object_name=p_name and p_metadata->>'size'=m.bytes::text and p_metadata->>'mimetype'='image/jpeg' and trim(both '"' from p_metadata->>'eTag')=m.etag
 and (select gasbola_private.payment_proof_actor()) is not null
 and ((m.kind='PROFILE' and (m.user_id=(select auth.uid()) or gasbola_private.original_photo_shared(m.user_id))) or (m.kind in ('CLUB','SQUAD') and exists(select 1 from public.clubs c join public.club_memberships cm on cm.club_id=c.id where c.id=m.club_id and c.workspace_kind='REGULAR' and cm.user_id=(select auth.uid()) and ((c.status='APPROVED' and cm.status='APPROVED') or (m.kind='CLUB' and c.status='PENDING' and cm.status='PENDING' and cm.role='OWNER')) and (m.kind<>'SQUAD' or exists(select 1 from public.club_seasons s where s.id=m.season_id and s.club_id=c.id))))));
$function$
;
create function gasbola_private.original_member_photo_read(p_club uuid,p_player uuid) returns jsonb language plpgsql stable security definer set search_path='' as $
declare actor uuid:=gasbola_private.workspace_read_actor(); owner_id uuid; found_objects jsonb;
begin
 select subject.user_id into owner_id from public.club_players player
 join public.club_memberships subject on subject.id=player.membership_id and subject.club_id=player.club_id and subject.status='APPROVED'
 join gasbola_private.original_member_photo opt on opt.member_id=subject.id and opt.visible
 join public.clubs c on c.id=player.club_id and c.workspace_kind='REGULAR' and c.status='APPROVED'
 join public.club_memberships viewer on viewer.club_id=c.id and viewer.user_id=actor and viewer.status='APPROVED'
 where player.id=p_player and player.club_id=p_club and player.status='APPROVED';
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select coalesce(jsonb_agg(m.object_name),'[]') into found_objects from gasbola_private.legacy_media_bindings m join storage.objects o on o.bucket_id='gasbola-media' and o.name=m.object_name
 where m.kind='PROFILE' and m.user_id=owner_id and gasbola_private.legacy_media_read_allowed(o.name,o.metadata);
 if jsonb_array_length(found_objects)>1 then raise exception 'MEDIA_AMBIGUOUS' using errcode='55000';end if;
 return jsonb_build_object('objectName',found_objects->>0);
end $;
create function public.get_original_member_photo(p_club uuid,p_player uuid) returns jsonb language sql stable security invoker set search_path='' as $select gasbola_private.original_member_photo_read(p_club,p_player)$;
revoke all on function gasbola_private.original_member_photo_read(uuid,uuid),public.get_original_member_photo(uuid,uuid) from public,anon,authenticated;
grant execute on function gasbola_private.original_member_photo_read(uuid,uuid),public.get_original_member_photo(uuid,uuid) to authenticated;
-- A suspended owner must not bypass suspension by creating a second club.
CREATE OR REPLACE FUNCTION gasbola_private.request_club(p_club uuid, p_request uuid, p_name text, p_sport text, p_city text, p_venue text, p_format integer, p_caption text, p_primary text, p_secondary text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); pr public.profiles%rowtype; prior gasbola_private.identity_requests%rowtype; payload jsonb; outcome jsonb; mid uuid; pid uuid; nm text:=btrim(p_name); city_text text:=btrim(p_city); venue_text text:=btrim(p_venue); caption_text text:=coalesce(btrim(p_caption),''); primary_color text:=lower(p_primary); secondary_color text:=lower(p_secondary);
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_request is null or nm is null or char_length(nm) not between 2 and 80 or city_text is null or char_length(city_text) not between 2 and 80 or venue_text is null or char_length(venue_text) not between 2 and 80 or char_length(caption_text)>180 or primary_color is null or secondary_color is null or primary_color !~ '^#[0-9a-f]{6} Do not leak private links, payment drafts,
-- member identifiers or hidden club records. Public Open Mabar capacity is computed by database.
create function gasbola_private.original_extension_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=gasbola_private.workspace_read_actor(); admin boolean; profile jsonb; extras jsonb; sparring jsonb; offers jsonb; admin_clubs jsonb; photo_preferences jsonb;
begin
 admin:=exists(select 1 from gasbola_private.platform_admins where user_id=actor and active);
 select jsonb_build_object('bio',e.bio,'social',e.social) into profile from gasbola_private.original_profile_extras e where e.user_id=actor;
 select coalesce(jsonb_agg(jsonb_build_object('clubId',c.id,'settings',e.settings,'social',case when m.role='OWNER' then e.social else (select coalesce(jsonb_agg(x),'[]') from jsonb_array_elements(coalesce(e.social,'[]')) x where x->>'visible'='true') end,'businessDraft',case when m.role='OWNER' then e.business_draft else null end,'privateSetup',m.role='OWNER' and c.status='PENDING' and e.private_setup) order by c.id),'[]') into extras
 from public.clubs c join public.club_memberships m on m.club_id=c.id and m.user_id=actor join gasbola_private.original_club_extras e on e.club_id=c.id
 where c.workspace_kind='REGULAR' and ((c.status='APPROVED' and m.status='APPROVED') or (c.status='PENDING' and m.status='PENDING' and m.role='OWNER'));
 select coalesce(jsonb_agg(to_jsonb(q) order by q.starts_at,q.id),'[]') into sparring from (
  select s.id,s.host_id,s.challenger_id,s.starts_at,s.venue,s.cost,s.caption,s.status,s.revision,h.name host_name,ch.name challenger_name,h.sport
  from gasbola_private.original_sparring s join public.clubs h on h.id=s.host_id left join public.clubs ch on ch.id=s.challenger_id
  where h.workspace_kind='REGULAR' and (
   exists(select 1 from public.club_memberships m where m.user_id=actor and m.role='OWNER' and m.status='APPROVED' and m.club_id in (s.host_id,s.challenger_id))
   or (h.status='APPROVED' and s.status='OPEN' and (s.starts_at at time zone 'Asia/Jakarta')::date >= (statement_timestamp() at time zone 'Asia/Jakarta')::date and exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where m.user_id=actor and m.status='APPROVED' and m.role='OWNER' and c.status='APPROVED' and c.workspace_kind='REGULAR' and c.sport=h.sport))
  ) order by s.starts_at,s.id limit 1001
 ) q;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.starts_at,q.id),'[]') into offers from (
  select a.id,a.club_id,a.starts_at,a.venue,a.status,a.guest_open,a.guest_cost_label,a.guest_caption,c.name club_name,c.city,c.sport,
   greatest(0,least(a.guest_capacity-(select count(*) from public.agenda_guests g where g.club_id=a.club_id and g.agenda_id=a.id and g.status='APPROVED'),a.capacity-(select count(*) from public.agenda_attendance r where r.club_id=a.club_id and r.agenda_id=a.id and r.status='PRESENT')-(select count(*) from public.agenda_guests g where g.club_id=a.club_id and g.agenda_id=a.id and g.status='APPROVED'))) remaining
  from public.club_agendas a join public.clubs c on c.id=a.club_id where c.status='APPROVED' and c.workspace_kind='REGULAR' and c.public_showcase and a.status='OPEN' and a.archived_at is null and a.guest_open and a.guest_capacity is not null and (a.starts_at at time zone 'Asia/Jakarta')::date >= (statement_timestamp() at time zone 'Asia/Jakarta')::date
  and not exists(select 1 from public.club_competitions co where co.club_id=a.club_id and co.agenda_id=a.id)
  and not exists(select 1 from public.external_match_results e where e.club_id=a.club_id and e.agenda_id=a.id)
  order by a.starts_at,a.id limit 1001
 ) q;
 if admin then select coalesce(jsonb_agg(to_jsonb(q) order by q.name,q.id),'[]') into admin_clubs from (select c.id,c.name,c.city,c.venue,c.sport,c.status,c.revision,(select count(*) from public.club_players p where p.club_id=c.id and p.status='APPROVED') member_count,(select count(*) from public.match_fixtures f where f.club_id=c.id and f.status='FINISHED') match_count from public.clubs c where c.workspace_kind='REGULAR' order by c.name,c.id limit 1001) q;else admin_clubs:='[]';end if;
 select coalesce(jsonb_agg(jsonb_build_object('playerId',p.id,'clubId',c.id,'visible',opt.visible) order by p.id),'[]') into photo_preferences
 from gasbola_private.original_member_photo opt
 join public.club_memberships subject on subject.id=opt.member_id and subject.status='APPROVED'
 join public.club_players p on p.membership_id=subject.id and p.club_id=subject.club_id and p.status='APPROVED'
 join public.clubs c on c.id=subject.club_id and c.status='APPROVED' and c.workspace_kind='REGULAR'
 join public.club_memberships viewer on viewer.club_id=c.id and viewer.user_id=actor and viewer.status='APPROVED';
 if jsonb_array_length(photo_preferences)>5000 then raise exception 'WORKSPACE_READ_LIMIT' using errcode='54000';end if;
 if jsonb_array_length(extras)>500 or jsonb_array_length(sparring)>1000 or jsonb_array_length(offers)>1000 or jsonb_array_length(admin_clubs)>1000 then raise exception 'WORKSPACE_READ_LIMIT' using errcode='54000';end if;
 return jsonb_build_object('contract','GASBOLA_ORIGINAL_EXTENSION_V1','userId',actor,'profile',profile,'clubs',extras,'sparring',sparring,'guestOffers',offers,'adminClubs',admin_clubs,'photoPreferences',photo_preferences,'platform',admin,'paymentEnabled',false);
end $$;
create function public.write_original_extension(p_action text,p_club uuid,p_subject uuid,p_request uuid,p_revision bigint,p_payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$select gasbola_private.original_extension_write(p_action,p_club,p_subject,p_request,p_revision,p_payload)$$;
create function public.get_original_extension_state()
returns jsonb language sql stable security invoker set search_path='' as $$select gasbola_private.original_extension_state()$$;
revoke all on function gasbola_private.ext_keys(jsonb,text[]),gasbola_private.ext_int(jsonb,integer,integer),gasbola_private.ext_text(jsonb,integer,integer),gasbola_private.ext_social(jsonb),gasbola_private.ext_bio(jsonb),gasbola_private.ext_business(jsonb),gasbola_private.ext_settings(jsonb),gasbola_private.original_extension_write(text,uuid,uuid,uuid,bigint,jsonb),gasbola_private.original_extension_state(),public.write_original_extension(text,uuid,uuid,uuid,bigint,jsonb),public.get_original_extension_state() from public,anon,authenticated;
grant execute on function gasbola_private.original_extension_write(text,uuid,uuid,uuid,bigint,jsonb),gasbola_private.original_extension_state(),public.write_original_extension(text,uuid,uuid,uuid,bigint,jsonb),public.get_original_extension_state() to authenticated;
commit;
 or secondary_color !~ '^#[0-9a-f]{6} Do not leak private links, payment drafts,
-- member identifiers or hidden club records. Public Open Mabar capacity is computed by database.
create function gasbola_private.original_extension_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=gasbola_private.workspace_read_actor(); admin boolean; profile jsonb; extras jsonb; sparring jsonb; offers jsonb; admin_clubs jsonb;
begin
 admin:=exists(select 1 from gasbola_private.platform_admins where user_id=actor and active);
 select jsonb_build_object('bio',e.bio,'social',e.social) into profile from gasbola_private.original_profile_extras e where e.user_id=actor;
 select coalesce(jsonb_agg(jsonb_build_object('clubId',c.id,'settings',e.settings,'social',case when m.role='OWNER' then e.social else (select coalesce(jsonb_agg(x),'[]') from jsonb_array_elements(coalesce(e.social,'[]')) x where x->>'visible'='true') end,'businessDraft',case when m.role='OWNER' then e.business_draft else null end,'privateSetup',m.role='OWNER' and c.status='PENDING' and e.private_setup) order by c.id),'[]') into extras
 from public.clubs c join public.club_memberships m on m.club_id=c.id and m.user_id=actor join gasbola_private.original_club_extras e on e.club_id=c.id
 where c.workspace_kind='REGULAR' and ((c.status='APPROVED' and m.status='APPROVED') or (c.status='PENDING' and m.status='PENDING' and m.role='OWNER'));
 select coalesce(jsonb_agg(to_jsonb(q) order by q.starts_at,q.id),'[]') into sparring from (
  select s.id,s.host_id,s.challenger_id,s.starts_at,s.venue,s.cost,s.caption,s.status,s.revision,h.name host_name,ch.name challenger_name,h.sport
  from gasbola_private.original_sparring s join public.clubs h on h.id=s.host_id left join public.clubs ch on ch.id=s.challenger_id
  where h.workspace_kind='REGULAR' and (
   exists(select 1 from public.club_memberships m where m.user_id=actor and m.role='OWNER' and m.status='APPROVED' and m.club_id in (s.host_id,s.challenger_id))
   or (h.status='APPROVED' and s.status='OPEN' and (s.starts_at at time zone 'Asia/Jakarta')::date >= (statement_timestamp() at time zone 'Asia/Jakarta')::date and exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where m.user_id=actor and m.status='APPROVED' and m.role='OWNER' and c.status='APPROVED' and c.workspace_kind='REGULAR' and c.sport=h.sport))
  ) order by s.starts_at,s.id limit 1001
 ) q;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.starts_at,q.id),'[]') into offers from (
  select a.id,a.club_id,a.starts_at,a.venue,a.status,a.guest_open,a.guest_cost_label,a.guest_caption,c.name club_name,c.city,c.sport,
   greatest(0,least(a.guest_capacity-(select count(*) from public.agenda_guests g where g.club_id=a.club_id and g.agenda_id=a.id and g.status='APPROVED'),a.capacity-(select count(*) from public.agenda_attendance r where r.club_id=a.club_id and r.agenda_id=a.id and r.status='PRESENT')-(select count(*) from public.agenda_guests g where g.club_id=a.club_id and g.agenda_id=a.id and g.status='APPROVED'))) remaining
  from public.club_agendas a join public.clubs c on c.id=a.club_id where c.status='APPROVED' and c.workspace_kind='REGULAR' and c.public_showcase and a.status='OPEN' and a.archived_at is null and a.guest_open and a.guest_capacity is not null and (a.starts_at at time zone 'Asia/Jakarta')::date >= (statement_timestamp() at time zone 'Asia/Jakarta')::date
  and not exists(select 1 from public.club_competitions co where co.club_id=a.club_id and co.agenda_id=a.id)
  and not exists(select 1 from public.external_match_results e where e.club_id=a.club_id and e.agenda_id=a.id)
  order by a.starts_at,a.id limit 1001
 ) q;
 if admin then select coalesce(jsonb_agg(to_jsonb(q) order by q.name,q.id),'[]') into admin_clubs from (select c.id,c.name,c.city,c.venue,c.sport,c.status,c.revision,(select count(*) from public.club_players p where p.club_id=c.id and p.status='APPROVED') member_count,(select count(*) from public.match_fixtures f where f.club_id=c.id and f.status='FINISHED') match_count from public.clubs c where c.workspace_kind='REGULAR' order by c.name,c.id limit 1001) q;else admin_clubs:='[]';end if;
 if jsonb_array_length(extras)>500 or jsonb_array_length(sparring)>1000 or jsonb_array_length(offers)>1000 or jsonb_array_length(admin_clubs)>1000 then raise exception 'WORKSPACE_READ_LIMIT' using errcode='54000';end if;
 return jsonb_build_object('contract','GASBOLA_ORIGINAL_EXTENSION_V1','userId',actor,'profile',profile,'clubs',extras,'sparring',sparring,'guestOffers',offers,'adminClubs',admin_clubs,'platform',admin,'paymentEnabled',false);
end $$;
create function public.write_original_extension(p_action text,p_club uuid,p_subject uuid,p_request uuid,p_revision bigint,p_payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$select gasbola_private.original_extension_write(p_action,p_club,p_subject,p_request,p_revision,p_payload)$$;
create function public.get_original_extension_state()
returns jsonb language sql stable security invoker set search_path='' as $$select gasbola_private.original_extension_state()$$;
revoke all on function gasbola_private.ext_keys(jsonb,text[]),gasbola_private.ext_int(jsonb,integer,integer),gasbola_private.ext_text(jsonb,integer,integer),gasbola_private.ext_social(jsonb),gasbola_private.ext_bio(jsonb),gasbola_private.ext_business(jsonb),gasbola_private.ext_settings(jsonb),gasbola_private.original_extension_write(text,uuid,uuid,uuid,bigint,jsonb),gasbola_private.original_extension_state(),public.write_original_extension(text,uuid,uuid,uuid,bigint,jsonb),public.get_original_extension_state() from public,anon,authenticated;
grant execute on function gasbola_private.original_extension_write(text,uuid,uuid,uuid,bigint,jsonb),gasbola_private.original_extension_state(),public.write_original_extension(text,uuid,uuid,uuid,bigint,jsonb),public.get_original_extension_state() to authenticated;
commit;
 or p_sport is null or p_sport not in ('FUTSAL','MINI_SOCCER','FOOTBALL') or p_format is null or not((p_sport='FUTSAL' and p_format=5) or (p_sport='FOOTBALL' and p_format=11) or (p_sport='MINI_SOCCER' and p_format between 5 and 10)) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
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
 if exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where m.user_id=actor and m.role='OWNER' and m.status in ('PENDING','APPROVED') and c.status in ('PENDING','APPROVED','SUSPENDED')) then raise exception 'REQUEST_EXISTS' using errcode='55000'; end if;
 insert into public.clubs(id,name,sport,city,venue,caption,jersey_primary,jersey_secondary,default_players_per_team) values(p_club,nm,p_sport,city_text,venue_text,caption_text,primary_color,secondary_color,p_format) on conflict(id) do nothing;
 if not found then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
 insert into public.club_memberships(club_id,user_id,role,status) values(p_club,actor,'OWNER','PENDING') returning id into mid;
 insert into public.club_players(club_id,membership_id,display_name,position,jersey_number,player_number,status) values(p_club,mid,pr.display_name,pr.position,pr.jersey_number,1,'PENDING') returning id into pid;
 outcome:=jsonb_build_object('club_id',p_club,'membership_id',mid,'player_id',pid,'status','PENDING','revision',0);
 update gasbola_private.identity_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $function$
;

-- One narrow, authenticated supplemental read. Do not leak private links, payment drafts,
-- member identifiers or hidden club records. Public Open Mabar capacity is computed by database.
create function gasbola_private.original_extension_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=gasbola_private.workspace_read_actor(); admin boolean; profile jsonb; extras jsonb; sparring jsonb; offers jsonb; admin_clubs jsonb;
begin
 admin:=exists(select 1 from gasbola_private.platform_admins where user_id=actor and active);
 select jsonb_build_object('bio',e.bio,'social',e.social) into profile from gasbola_private.original_profile_extras e where e.user_id=actor;
 select coalesce(jsonb_agg(jsonb_build_object('clubId',c.id,'settings',e.settings,'social',case when m.role='OWNER' then e.social else (select coalesce(jsonb_agg(x),'[]') from jsonb_array_elements(coalesce(e.social,'[]')) x where x->>'visible'='true') end,'businessDraft',case when m.role='OWNER' then e.business_draft else null end,'privateSetup',m.role='OWNER' and c.status='PENDING' and e.private_setup) order by c.id),'[]') into extras
 from public.clubs c join public.club_memberships m on m.club_id=c.id and m.user_id=actor join gasbola_private.original_club_extras e on e.club_id=c.id
 where c.workspace_kind='REGULAR' and ((c.status='APPROVED' and m.status='APPROVED') or (c.status='PENDING' and m.status='PENDING' and m.role='OWNER'));
 select coalesce(jsonb_agg(to_jsonb(q) order by q.starts_at,q.id),'[]') into sparring from (
  select s.id,s.host_id,s.challenger_id,s.starts_at,s.venue,s.cost,s.caption,s.status,s.revision,h.name host_name,ch.name challenger_name,h.sport
  from gasbola_private.original_sparring s join public.clubs h on h.id=s.host_id left join public.clubs ch on ch.id=s.challenger_id
  where h.workspace_kind='REGULAR' and (
   exists(select 1 from public.club_memberships m where m.user_id=actor and m.role='OWNER' and m.status='APPROVED' and m.club_id in (s.host_id,s.challenger_id))
   or (h.status='APPROVED' and s.status='OPEN' and (s.starts_at at time zone 'Asia/Jakarta')::date >= (statement_timestamp() at time zone 'Asia/Jakarta')::date and exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where m.user_id=actor and m.status='APPROVED' and m.role='OWNER' and c.status='APPROVED' and c.workspace_kind='REGULAR' and c.sport=h.sport))
  ) order by s.starts_at,s.id limit 1001
 ) q;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.starts_at,q.id),'[]') into offers from (
  select a.id,a.club_id,a.starts_at,a.venue,a.status,a.guest_open,a.guest_cost_label,a.guest_caption,c.name club_name,c.city,c.sport,
   greatest(0,least(a.guest_capacity-(select count(*) from public.agenda_guests g where g.club_id=a.club_id and g.agenda_id=a.id and g.status='APPROVED'),a.capacity-(select count(*) from public.agenda_attendance r where r.club_id=a.club_id and r.agenda_id=a.id and r.status='PRESENT')-(select count(*) from public.agenda_guests g where g.club_id=a.club_id and g.agenda_id=a.id and g.status='APPROVED'))) remaining
  from public.club_agendas a join public.clubs c on c.id=a.club_id where c.status='APPROVED' and c.workspace_kind='REGULAR' and c.public_showcase and a.status='OPEN' and a.archived_at is null and a.guest_open and a.guest_capacity is not null and (a.starts_at at time zone 'Asia/Jakarta')::date >= (statement_timestamp() at time zone 'Asia/Jakarta')::date
  and not exists(select 1 from public.club_competitions co where co.club_id=a.club_id and co.agenda_id=a.id)
  and not exists(select 1 from public.external_match_results e where e.club_id=a.club_id and e.agenda_id=a.id)
  order by a.starts_at,a.id limit 1001
 ) q;
 if admin then select coalesce(jsonb_agg(to_jsonb(q) order by q.name,q.id),'[]') into admin_clubs from (select c.id,c.name,c.city,c.venue,c.sport,c.status,c.revision,(select count(*) from public.club_players p where p.club_id=c.id and p.status='APPROVED') member_count,(select count(*) from public.match_fixtures f where f.club_id=c.id and f.status='FINISHED') match_count from public.clubs c where c.workspace_kind='REGULAR' order by c.name,c.id limit 1001) q;else admin_clubs:='[]';end if;
 if jsonb_array_length(extras)>500 or jsonb_array_length(sparring)>1000 or jsonb_array_length(offers)>1000 or jsonb_array_length(admin_clubs)>1000 then raise exception 'WORKSPACE_READ_LIMIT' using errcode='54000';end if;
 return jsonb_build_object('contract','GASBOLA_ORIGINAL_EXTENSION_V1','userId',actor,'profile',profile,'clubs',extras,'sparring',sparring,'guestOffers',offers,'adminClubs',admin_clubs,'platform',admin,'paymentEnabled',false);
end $$;
create function public.write_original_extension(p_action text,p_club uuid,p_subject uuid,p_request uuid,p_revision bigint,p_payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$select gasbola_private.original_extension_write(p_action,p_club,p_subject,p_request,p_revision,p_payload)$$;
create function public.get_original_extension_state()
returns jsonb language sql stable security invoker set search_path='' as $$select gasbola_private.original_extension_state()$$;
revoke all on function gasbola_private.ext_keys(jsonb,text[]),gasbola_private.ext_int(jsonb,integer,integer),gasbola_private.ext_text(jsonb,integer,integer),gasbola_private.ext_social(jsonb),gasbola_private.ext_bio(jsonb),gasbola_private.ext_business(jsonb),gasbola_private.ext_settings(jsonb),gasbola_private.original_extension_write(text,uuid,uuid,uuid,bigint,jsonb),gasbola_private.original_extension_state(),public.write_original_extension(text,uuid,uuid,uuid,bigint,jsonb),public.get_original_extension_state() from public,anon,authenticated;
grant execute on function gasbola_private.original_extension_write(text,uuid,uuid,uuid,bigint,jsonb),gasbola_private.original_extension_state(),public.write_original_extension(text,uuid,uuid,uuid,bigint,jsonb),public.get_original_extension_state() to authenticated;
commit;
