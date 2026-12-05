-- Safe onboarding projections and explicit club publishing. No public table grants.
alter table public.clubs add column public_showcase boolean not null default false;
create function gasbola_private.list_club_requests(p_limit integer,p_offset integer)
returns table(club_id uuid,name text,sport text,city text,venue text,caption text,owner_name text,created_at timestamptz,revision bigint)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from gasbola_private.platform_admins a where a.user_id=auth.uid() and a.active) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 return query select c.id,c.name,c.sport,c.city,c.venue,c.caption,pr.display_name,c.created_at,c.revision from public.clubs c join public.club_memberships m on m.club_id=c.id and m.role='OWNER' and m.status='PENDING' left join public.profiles pr on pr.user_id=m.user_id where c.status='PENDING' order by c.created_at,c.id limit p_limit offset p_offset;
end $$;
revoke all on function gasbola_private.list_club_requests(integer,integer) from public,anon,authenticated;
grant execute on function gasbola_private.list_club_requests(integer,integer) to authenticated;
create function public.list_pending_club_requests(p_limit integer default 20,p_offset integer default 0)
returns table(club_id uuid,name text,sport text,city text,venue text,caption text,owner_name text,created_at timestamptz,revision bigint)
language sql stable security invoker set search_path='' as $$ select * from gasbola_private.list_club_requests(p_limit,p_offset); $$;
revoke all on function public.list_pending_club_requests(integer,integer) from public,anon,authenticated;
grant execute on function public.list_pending_club_requests(integer,integer) to authenticated;

create function gasbola_private.list_own_club_applications()
returns table(club_id uuid,name text,sport text,city text,club_status text,member_status text,member_role text,revision bigint,created_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 return query select c.id,c.name,c.sport,c.city,c.status,m.status,m.role,c.revision,c.created_at from public.clubs c join public.club_memberships m on m.club_id=c.id where m.user_id=auth.uid() order by c.created_at desc,c.id;
end $$;
revoke all on function gasbola_private.list_own_club_applications() from public,anon,authenticated;
grant execute on function gasbola_private.list_own_club_applications() to authenticated;
create function public.list_my_club_applications()
returns table(club_id uuid,name text,sport text,city text,club_status text,member_status text,member_role text,revision bigint,created_at timestamptz)
language sql stable security invoker set search_path='' as $$ select * from gasbola_private.list_own_club_applications(); $$;
revoke all on function public.list_my_club_applications() from public,anon,authenticated;
grant execute on function public.list_my_club_applications() to authenticated;

create function gasbola_private.discover_clubs(p_search text,p_sport text,p_city text,p_limit integer,p_offset integer)
returns table(club_id uuid,name text,sport text,city text,caption text,jersey_primary text,jersey_secondary text,default_players_per_team integer,admission_mode text,member_count bigint)
language plpgsql stable security definer set search_path='' as $$
declare q text:=lower(coalesce(btrim(p_search),'')); ct text:=lower(coalesce(btrim(p_city),''));
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if char_length(q)>80 or char_length(ct)>80 or (p_sport is not null and p_sport not in ('FUTSAL','MINI_SOCCER','FOOTBALL')) or p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 return query select c.id,c.name,c.sport,c.city,c.caption,c.jersey_primary,c.jersey_secondary,c.default_players_per_team,c.admission_mode,(select count(*) from public.club_players cp where cp.club_id=c.id and cp.status='APPROVED') from public.clubs c where c.status='APPROVED' and c.public_showcase and (p_sport is null or c.sport=p_sport) and (ct='' or strpos(lower(c.city),ct)>0) and (q='' or strpos(lower(c.name),q)>0) order by lower(c.name),c.id limit p_limit offset p_offset;
end $$;
revoke all on function gasbola_private.discover_clubs(text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function gasbola_private.discover_clubs(text,text,text,integer,integer) to authenticated;
create function public.discover_clubs(p_search text default '',p_sport text default null,p_city text default '',p_limit integer default 20,p_offset integer default 0)
returns table(club_id uuid,name text,sport text,city text,caption text,jersey_primary text,jersey_secondary text,default_players_per_team integer,admission_mode text,member_count bigint)
language sql stable security invoker set search_path='' as $$ select * from gasbola_private.discover_clubs(p_search,p_sport,p_city,p_limit,p_offset); $$;
revoke all on function public.discover_clubs(text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.discover_clubs(text,text,text,integer,integer) to authenticated;

create function gasbola_private.manage_club_identity(p_club uuid,p_request uuid,p_revision bigint,p_action text,p_name text,p_city text,p_venue text,p_format integer,p_caption text,p_primary text,p_secondary text,p_showcase boolean,p_capacity integer,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c public.clubs%rowtype; m public.club_memberships%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; previous jsonb; nm text:=btrim(p_name); ct text:=btrim(p_city); vn text:=btrim(p_venue); cap_text text:=coalesce(btrim(p_caption),''); pc text:=lower(p_primary); sc text:=lower(p_secondary); reason_text text:=coalesce(btrim(p_reason),'');
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_request is null or p_revision is null or p_revision<0 or p_action is null or p_action not in ('EDIT','WITHDRAW') or char_length(reason_text) not between 3 and 180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if p_action='EDIT' then
  if nm is null or char_length(nm) not between 2 and 80 or ct is null or char_length(ct) not between 2 and 80 or vn is null or char_length(vn) not between 2 and 80 or char_length(cap_text)>180 or pc is null or sc is null or pc !~ '^#[0-9a-f]{6}$' or sc !~ '^#[0-9a-f]{6}$' or p_format is null or p_showcase is null or p_capacity is null or p_capacity not between 1 and 100 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 elsif p_name is not null or p_city is not null or p_venue is not null or p_format is not null or p_caption is not null or p_primary is not null or p_secondary is not null or p_showcase is not null or p_capacity is not null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 select * into c from public.clubs where id=p_club for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into m from public.club_memberships where club_id=p_club and user_id=actor and role='OWNER' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','CLUB_'||p_action,'club',p_club,'revision',p_revision,'name',nm,'city',ct,'venue',vn,'format',p_format,'caption',cap_text,'primary',pc,'secondary',sc,'showcase',p_showcase,'capacity',p_capacity,'reason',reason_text);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if c.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 if c.status not in ('PENDING','APPROVED') or m.status<>c.status or (p_action='WITHDRAW' and c.status<>'PENDING') then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 previous:=to_jsonb(c);
 if p_action='EDIT' then
  if not((c.sport='FUTSAL' and p_format=5) or (c.sport='FOOTBALL' and p_format=11) or (c.sport='MINI_SOCCER' and p_format between 5 and 10)) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
  if p_capacity<(select count(*) from public.club_players cp where cp.club_id=p_club and cp.status in ('PENDING','APPROVED')) then raise exception 'CLUB_FULL' using errcode='55000'; end if;
  update public.clubs set name=nm,city=ct,venue=vn,default_players_per_team=p_format,caption=cap_text,jersey_primary=pc,jersey_secondary=sc,public_showcase=p_showcase,roster_capacity=p_capacity,revision=revision+1 where id=p_club returning * into c;
 else
  update public.clubs set status='REJECTED',public_showcase=false,revision=revision+1 where id=p_club returning * into c;
  update public.club_memberships set status='REJECTED',revision=revision+1 where id=m.id;
  update public.club_players set status='REJECTED',revision=revision+1 where club_id=p_club and membership_id=m.id and status='PENDING';
 end if;
 outcome:=jsonb_build_object('club',to_jsonb(c),'previous',previous);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.manage_club_identity(uuid,uuid,bigint,text,text,text,text,integer,text,text,text,boolean,integer,text) from public,anon,authenticated;
grant execute on function gasbola_private.manage_club_identity(uuid,uuid,bigint,text,text,text,text,integer,text,text,text,boolean,integer,text) to authenticated;
create function public.manage_club_identity(p_club uuid,p_request uuid,p_revision bigint,p_action text,p_name text default null,p_city text default null,p_venue text default null,p_format integer default null,p_caption text default null,p_primary text default null,p_secondary text default null,p_showcase boolean default null,p_capacity integer default null,p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.manage_club_identity(p_club,p_request,p_revision,p_action,p_name,p_city,p_venue,p_format,p_caption,p_primary,p_secondary,p_showcase,p_capacity,p_reason); $$;
revoke all on function public.manage_club_identity(uuid,uuid,bigint,text,text,text,text,integer,text,text,text,boolean,integer,text) from public,anon,authenticated;
grant execute on function public.manage_club_identity(uuid,uuid,bigint,text,text,text,text,integer,text,text,text,boolean,integer,text) to authenticated;
