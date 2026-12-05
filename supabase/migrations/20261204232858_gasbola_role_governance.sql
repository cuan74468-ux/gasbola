-- Role governance: platform approval for non-owner roles, never accept client privilege claims.
create table gasbola_private.role_requests(
 id uuid primary key,club_id uuid not null references public.clubs(id),member_id uuid not null,requested_by uuid not null references auth.users(id),
 previous_role text not null check(previous_role in ('MEMBER','MATCH_ADMIN','TREASURER')),
 requested_role text not null check(requested_role in ('MEMBER','MATCH_ADMIN','TREASURER')),
 status text not null default 'PENDING' check(status in ('PENDING','APPROVED','REJECTED','CANCELLED')),
 reason text not null check(char_length(reason) between 3 and 180),decision_reason text,decided_by uuid references auth.users(id),decided_at timestamptz,created_at timestamptz not null default now(),revision bigint not null default 0 check(revision>=0),
 foreign key(club_id,member_id) references public.club_memberships(club_id,id),check(previous_role<>requested_role),
 check((status='PENDING')=(decided_at is null))
);
create unique index role_requests_one_pending on gasbola_private.role_requests(club_id,member_id) where status='PENDING';
create index role_requests_member_idx on gasbola_private.role_requests(club_id,member_id);
create index role_requests_actor_idx on gasbola_private.role_requests(requested_by);
create index role_requests_decider_idx on gasbola_private.role_requests(decided_by);
alter table gasbola_private.role_requests enable row level security;
revoke all on gasbola_private.role_requests from public,anon,authenticated;
create function gasbola_private.cancel_ineligible_role_requests() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.status<>'APPROVED' or new.role='OWNER' then
  update gasbola_private.role_requests set status='CANCELLED',decision_reason='MEMBERSHIP_INELIGIBLE',decided_at=clock_timestamp(),revision=revision+1 where club_id=new.club_id and member_id=new.id and status='PENDING';
 end if;
 if old.role='OWNER' and (new.role<>'OWNER' or new.status<>'APPROVED') then
  update gasbola_private.role_requests set status='CANCELLED',decision_reason='OWNER_INELIGIBLE',decided_at=clock_timestamp(),revision=revision+1 where club_id=new.club_id and requested_by=new.user_id and status='PENDING';
 end if;
 return new;
end $$;
revoke all on function gasbola_private.cancel_ineligible_role_requests() from public,anon,authenticated;
create trigger cancel_ineligible_role_requests after update of role,status on public.club_memberships for each row execute function gasbola_private.cancel_ineligible_role_requests();
create function gasbola_private.manage_role_request(p_club uuid,p_id uuid,p_request uuid,p_revision bigint,p_action text,p_member uuid,p_role text,p_approve boolean,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r gasbola_private.role_requests%rowtype; m public.club_memberships%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; rs text:=coalesce(btrim(p_reason),''); next_status text;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_id is null or p_request is null or p_revision is null or p_revision< -1 or p_action is null or p_action not in ('REQUEST','REVIEW','CANCEL') or char_length(rs) not between 3 and 180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if p_action='REQUEST' then
  if p_revision<>-1 or p_member is null or p_role is null or p_role not in ('MEMBER','MATCH_ADMIN','TREASURER') or p_approve is not null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 elsif p_revision<0 or p_member is not null or p_role is not null or (p_action='REVIEW')<>(p_approve is not null) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if p_action='REVIEW' then
  perform 1 from gasbola_private.platform_admins where user_id=actor and active for share;
  if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_action<>'REVIEW' then
  perform 1 from public.club_memberships where club_id=p_club and user_id=actor and role='OWNER' and status='APPROVED' for share;
  if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 end if;
 select * into r from gasbola_private.role_requests where club_id=p_club and id=p_id for update;
 payload:=jsonb_build_object('action','ROLE_'||p_action,'club',p_club,'id',p_id,'revision',p_revision,'member',p_member,'role',p_role,'approve',p_approve,'reason',rs);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if p_action='REQUEST' then
  if r.id is not null then raise exception 'REQUEST_EXISTS' using errcode='55000'; end if;
  select * into m from public.club_memberships where club_id=p_club and id=p_member and status='APPROVED' and role<>'OWNER' for update;
  if not found or m.user_id=actor then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if m.role=p_role then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
  if exists(select 1 from gasbola_private.role_requests rr where rr.club_id=p_club and rr.member_id=p_member and rr.status='PENDING') then raise exception 'REQUEST_EXISTS' using errcode='55000'; end if;
  insert into gasbola_private.role_requests(id,club_id,member_id,requested_by,previous_role,requested_role,reason) values(p_id,p_club,p_member,actor,m.role,p_role,rs) returning * into r;
 else
  if r.id is null then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if r.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
  if r.status<>'PENDING' then raise exception 'INVALID_STATE' using errcode='55000'; end if;
  if p_action='REVIEW' then
   if r.requested_by=actor or not exists(select 1 from public.club_memberships where club_id=p_club and user_id=r.requested_by and role='OWNER' and status='APPROVED') then raise exception 'FORBIDDEN' using errcode='42501'; end if;
   select * into m from public.club_memberships where club_id=p_club and id=r.member_id and status='APPROVED' and role=r.previous_role for update;
   if not found or m.user_id=actor then raise exception 'FORBIDDEN' using errcode='42501'; end if;
   next_status:=case when p_approve then 'APPROVED' else 'REJECTED' end;
   if p_approve then update public.club_memberships set role=r.requested_role,revision=revision+1 where id=m.id returning * into m; end if;
  else next_status:='CANCELLED'; end if;
  update gasbola_private.role_requests set status=next_status,decision_reason=rs,decided_by=actor,decided_at=clock_timestamp(),revision=revision+1 where id=p_id returning * into r;
 end if;
 outcome:=jsonb_build_object('id',r.id,'member_id',r.member_id,'requested_role',r.requested_role,'previous_role',r.previous_role,'status',r.status,'revision',r.revision,'member_revision',m.revision);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.manage_role_request(uuid,uuid,uuid,bigint,text,uuid,text,boolean,text) from public,anon,authenticated;
grant execute on function gasbola_private.manage_role_request(uuid,uuid,uuid,bigint,text,uuid,text,boolean,text) to authenticated;
create function public.manage_club_role_request(p_club uuid,p_id uuid,p_request uuid,p_revision bigint,p_action text,p_member uuid default null,p_role text default null,p_approve boolean default null,p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.manage_role_request(p_club,p_id,p_request,p_revision,p_action,p_member,p_role,p_approve,p_reason); $$;
revoke all on function public.manage_club_role_request(uuid,uuid,uuid,bigint,text,uuid,text,boolean,text) from public,anon,authenticated;
grant execute on function public.manage_club_role_request(uuid,uuid,uuid,bigint,text,uuid,text,boolean,text) to authenticated;
create function gasbola_private.list_role_requests(p_club uuid,p_limit integer,p_offset integer)
returns table(id uuid,club_id uuid,club_name text,member_id uuid,member_name text,previous_role text,requested_role text,status text,reason text,decision_reason text,revision bigint,created_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); admin boolean;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 admin:=exists(select 1 from gasbola_private.platform_admins a where a.user_id=actor and a.active);
 if not admin and (p_club is null or not exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where m.club_id=p_club and m.user_id=actor and m.role='OWNER' and m.status='APPROVED' and c.status='APPROVED')) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 return query select rr.id,rr.club_id,c.name,rr.member_id,cp.display_name,rr.previous_role,rr.requested_role,rr.status,rr.reason,rr.decision_reason,rr.revision,rr.created_at from gasbola_private.role_requests rr join public.clubs c on c.id=rr.club_id left join public.club_players cp on cp.club_id=rr.club_id and cp.membership_id=rr.member_id where (p_club is null or rr.club_id=p_club) order by (rr.status='PENDING') desc,rr.created_at desc,rr.id limit p_limit offset p_offset;
end $$;
revoke all on function gasbola_private.list_role_requests(uuid,integer,integer) from public,anon,authenticated;
grant execute on function gasbola_private.list_role_requests(uuid,integer,integer) to authenticated;
create function public.list_club_role_requests(p_club uuid default null,p_limit integer default 20,p_offset integer default 0)
returns table(id uuid,club_id uuid,club_name text,member_id uuid,member_name text,previous_role text,requested_role text,status text,reason text,decision_reason text,revision bigint,created_at timestamptz)
language sql stable security invoker set search_path='' as $$ select * from gasbola_private.list_role_requests(p_club,p_limit,p_offset); $$;
revoke all on function public.list_club_role_requests(uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.list_club_role_requests(uuid,integer,integer) to authenticated;
