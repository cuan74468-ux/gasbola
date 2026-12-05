-- Invite-only admission: high entropy token, digest-only persistence, existing membership transaction.
alter table public.clubs drop constraint clubs_admission_mode_check, add constraint clubs_admission_mode_check check(admission_mode in ('OPEN','CLOSED','INVITE'));
create table gasbola_private.club_invite_codes(club_id uuid primary key references public.clubs(id),code_hash text not null unique check(code_hash ~ '^[a-f0-9]{64}$'),rotated_at timestamptz not null default now());
alter table gasbola_private.club_invite_codes enable row level security;
revoke all on gasbola_private.club_invite_codes from public,anon,authenticated;
create function gasbola_private.manage_membership_core(p_club uuid,p_request uuid,p_action text,p_expected_revision bigint,p_member uuid,p_position text,p_jersey integer,p_mode text,p_reason text,p_invite_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); cl public.clubs%rowtype; mine public.club_memberships%rowtype; target public.club_memberships%rowtype; pl public.club_players%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; v_name text; v_reason text:=coalesce(btrim(p_reason),''); v_number integer; v_previous text; v_previous_role text; affected integer:=0;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_request is null or p_action is null or p_action not in ('CONFIGURE','JOIN','APPROVE','REJECT','WITHDRAW','IDENTITY','RETIRE','REACTIVATE') or p_expected_revision is null or p_expected_revision< -1 or char_length(v_reason)>180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if p_action='CONFIGURE' then
  if p_expected_revision<0 or p_member is not null or p_position is not null or p_jersey is not null or p_mode is null or p_mode not in ('OPEN','CLOSED','INVITE') then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 elsif p_action in ('JOIN','IDENTITY') then
  if p_mode is not null or p_position is null or p_position not in ('GK','DF','MF','FW') or (p_jersey is not null and p_jersey not between 1 and 99) or (p_action='JOIN' and p_member is not null) or (p_action='IDENTITY' and (p_member is null or p_expected_revision<0)) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 else
  if p_expected_revision<0 or p_member is null or p_position is not null or p_jersey is not null or p_mode is not null or (p_action in ('WITHDRAW','RETIRE','REACTIVATE') and char_length(v_reason)<3) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 end if;
 select * into cl from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into mine from public.club_memberships where club_id=p_club and user_id=actor for update;
 if p_action='CONFIGURE' then
  if mine.id is null or mine.status<>'APPROVED' or mine.role<>'OWNER' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 elsif p_action='JOIN' then
  target:=mine;
 else
  select * into target from public.club_memberships where club_id=p_club and id=p_member for update;
  if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if p_action in ('APPROVE','REJECT') then
   if mine.id is null or mine.status<>'APPROVED' or mine.role not in ('OWNER','MATCH_ADMIN') or target.user_id=actor or target.role<>'MEMBER' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  elsif p_action in ('RETIRE','REACTIVATE') then
   if mine.id is null or mine.status<>'APPROVED' or mine.role<>'OWNER' or target.role='OWNER' or target.user_id=actor then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  elsif p_action='WITHDRAW' then
   if target.user_id<>actor or target.role<>'MEMBER' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  elsif target.user_id<>actor and (mine.id is null or mine.status<>'APPROVED' or mine.role<>'OWNER') then raise exception 'FORBIDDEN' using errcode='42501';
  end if;
 end if;
 payload:=jsonb_build_object('action','MEMBERSHIP_'||p_action,'club',p_club,'member',p_member,'revision',p_expected_revision,'position',p_position,'jersey',p_jersey,'mode',p_mode,'reason',v_reason);
 if p_invite_hash is not null then payload:=payload||jsonb_build_object('invite_hash',p_invite_hash); end if;
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if p_action='CONFIGURE' then
  if cl.revision<>p_expected_revision then raise exception 'STALE' using errcode='40001'; end if;
  if p_mode='INVITE' and not exists(select 1 from gasbola_private.club_invite_codes i where i.club_id=p_club) then raise exception 'INVITE_REQUIRED' using errcode='55000'; end if;
  if p_mode='CLOSED' then delete from gasbola_private.club_invite_codes where club_id=p_club; end if;
  update public.clubs set admission_mode=p_mode,revision=revision+1 where id=p_club returning * into cl;
  outcome:=jsonb_build_object('club_id',cl.id,'admission_mode',cl.admission_mode,'revision',cl.revision);
 else
  if coalesce(target.revision,-1)<>p_expected_revision then raise exception 'STALE' using errcode='40001'; end if;
  v_previous:=target.status; v_previous_role:=target.role;
  if target.id is not null then select * into pl from public.club_players where club_id=p_club and membership_id=target.id for update; end if;
  if p_action in ('JOIN','APPROVE','REACTIVATE') then
   if p_action='JOIN' and ((cl.admission_mode='CLOSED' or (cl.admission_mode='INVITE' and p_invite_hash is null) or (p_invite_hash is not null and not exists(select 1 from gasbola_private.club_invite_codes i where i.club_id=p_club and i.code_hash=p_invite_hash))) or (target.id is not null and (target.status<>'REJECTED' or target.role<>'MEMBER'))) then raise exception 'JOIN_CLOSED_OR_EXISTS' using errcode='55000'; end if;
   if p_action='APPROVE' and target.status<>'PENDING' then raise exception 'INVALID_STATE' using errcode='55000'; end if;
   if exists(select 1 from public.agenda_guests g join public.club_agendas d on (d.club_id,d.id)=(g.club_id,g.agenda_id) where g.club_id=p_club and g.user_id=case when p_action='JOIN' then actor else target.user_id end and g.status in ('PENDING','APPROVED') and d.status<>'CANCELLED' and d.archived_at is null and (d.starts_at at time zone 'Asia/Jakarta')::date>=(statement_timestamp() at time zone 'Asia/Jakarta')::date) then raise exception 'GUEST_ACTIVE' using errcode='55000'; end if;
   if (select count(*) from public.club_players where club_id=p_club and status='APPROVED')>=cl.roster_capacity then raise exception 'CLUB_FULL' using errcode='55000'; end if;
  end if;
  if p_action='JOIN' then
   select btrim(display_name) into v_name from public.profiles where user_id=actor;
   if v_name is null or char_length(v_name) not between 2 and 80 then raise exception 'PROFILE_REQUIRED' using errcode='55000'; end if;
   if p_jersey is not null and exists(select 1 from public.club_players where club_id=p_club and status='APPROVED' and jersey_number=p_jersey) then raise exception 'JERSEY_TAKEN' using errcode='55000'; end if;
   if target.id is null then insert into public.club_memberships(club_id,user_id,role,status) values(p_club,actor,'MEMBER','PENDING') returning * into target;
   else update public.club_memberships set status='PENDING',revision=revision+1 where id=target.id returning * into target; end if;
   if pl.id is null then
    select coalesce(max(player_number),0)+1 into v_number from public.club_players where club_id=p_club;
    if v_number>10000 then raise exception 'ROSTER_NUMBER_EXHAUSTED' using errcode='55000'; end if;
    insert into public.club_players(club_id,membership_id,display_name,position,jersey_number,player_number,status) values(p_club,target.id,v_name,p_position,p_jersey,v_number,'PENDING') returning * into pl;
   else update public.club_players set display_name=v_name,position=p_position,jersey_number=p_jersey,status='PENDING',revision=revision+1 where id=pl.id returning * into pl; end if;
  elsif p_action in ('RETIRE','REACTIVATE') then
   if pl.id is null or pl.status<>target.status or (p_action='RETIRE' and target.status<>'APPROVED') or (p_action='REACTIVATE' and target.status<>'INACTIVE') then raise exception 'INVALID_STATE' using errcode='55000'; end if;
   if p_action='RETIRE' then
    affected:=gasbola_private.retire_player_participation(p_club,pl.id,actor,p_request);
    select * into pl from public.club_players where club_id=p_club and id=pl.id;
    update public.club_memberships set status='INACTIVE',role='MEMBER',revision=revision+1 where id=target.id returning * into target;
   else
    if pl.jersey_number is not null and exists(select 1 from public.club_players where club_id=p_club and id<>pl.id and status='APPROVED' and jersey_number=pl.jersey_number) then raise exception 'JERSEY_TAKEN' using errcode='55000'; end if;
    update public.club_players set status='APPROVED',revision=revision+1 where id=pl.id returning * into pl;
    update public.club_memberships set status='APPROVED',role='MEMBER',revision=revision+1 where id=target.id returning * into target;
   end if;
  elsif p_action='IDENTITY' then
   if target.status not in ('PENDING','APPROVED') or pl.id is null or pl.status<>target.status then raise exception 'INVALID_STATE' using errcode='55000'; end if;
   if p_jersey is not null and exists(select 1 from public.club_players where club_id=p_club and id<>pl.id and status='APPROVED' and jersey_number=p_jersey) then raise exception 'JERSEY_TAKEN' using errcode='55000'; end if;
   update public.club_players set position=p_position,jersey_number=p_jersey,revision=revision+1 where id=pl.id returning * into pl;
   update public.club_memberships set revision=revision+1 where id=target.id returning * into target;
  else
   if target.status<>'PENDING' or pl.id is null or pl.status<>'PENDING' then raise exception 'INVALID_STATE' using errcode='55000'; end if;
   if p_action='APPROVE' and pl.jersey_number is not null and exists(select 1 from public.club_players where club_id=p_club and id<>pl.id and status='APPROVED' and jersey_number=pl.jersey_number) then raise exception 'JERSEY_TAKEN' using errcode='55000'; end if;
   update public.club_memberships set status=case when p_action='APPROVE' then 'APPROVED' else 'REJECTED' end,revision=revision+1 where id=target.id returning * into target;
   update public.club_players set status=target.status,revision=revision+1 where id=pl.id returning * into pl;
  end if;
  outcome:=jsonb_build_object('member_id',target.id,'player_id',pl.id,'player_number',pl.player_number,'status',target.status,'previous_status',v_previous,'revision',target.revision,'player_revision',pl.revision,'position',pl.position,'jersey_number',pl.jersey_number,'role',target.role,'previous_role',v_previous_role,'affected_agendas',affected);
 end if;
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.manage_membership_core(uuid,uuid,text,bigint,uuid,text,integer,text,text,text) from public,anon,authenticated;
create or replace function gasbola_private.manage_membership(p_club uuid,p_request uuid,p_action text,p_expected_revision bigint,p_member uuid,p_position text,p_jersey integer,p_mode text,p_reason text)
returns jsonb language sql security definer set search_path='' as $$ select gasbola_private.manage_membership_core(p_club,p_request,p_action,p_expected_revision,p_member,p_position,p_jersey,p_mode,p_reason,null); $$;
create function gasbola_private.rotate_club_invite(p_club uuid,p_request uuid,p_revision bigint,p_mode text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c public.clubs%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; token text; digest_text text;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_request is null or p_revision is null or p_revision<0 or p_mode is null or p_mode not in ('OPEN','INVITE') then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 select * into c from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and role='OWNER' and status='APPROVED' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','INVITE_ROTATE','club',p_club,'revision',p_revision,'mode',p_mode);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result||jsonb_build_object('code',null,'code_revealed',false);
 end if;
 if c.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 token:=upper(replace(gen_random_uuid()::text,'-',''));
 digest_text:=encode(sha256(convert_to(token,'UTF8')),'hex');
 insert into gasbola_private.club_invite_codes(club_id,code_hash) values(p_club,digest_text) on conflict(club_id) do update set code_hash=excluded.code_hash,rotated_at=clock_timestamp();
 update public.clubs set admission_mode=p_mode,revision=revision+1 where id=p_club returning * into c;
 outcome:=jsonb_build_object('club_id',p_club,'revision',c.revision,'admission_mode',c.admission_mode);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome||jsonb_build_object('code',token,'code_revealed',true);
end $$;
revoke all on function gasbola_private.rotate_club_invite(uuid,uuid,bigint,text) from public,anon,authenticated;
grant execute on function gasbola_private.rotate_club_invite(uuid,uuid,bigint,text) to authenticated;
create function public.rotate_club_invite(p_club uuid,p_request uuid,p_revision bigint,p_mode text default 'INVITE')
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.rotate_club_invite(p_club,p_request,p_revision,p_mode); $$;
revoke all on function public.rotate_club_invite(uuid,uuid,bigint,text) from public,anon,authenticated;
grant execute on function public.rotate_club_invite(uuid,uuid,bigint,text) to authenticated;
create function gasbola_private.join_by_invite(p_code text,p_request uuid,p_revision bigint,p_position text,p_jersey integer,p_club uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); token text:=upper(btrim(p_code)); digest_text text; cid uuid; prior gasbola_private.attendance_requests%rowtype;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if token is null or token !~ '^[A-F0-9]{32}$' or p_request is null then raise exception 'INVITE_INVALID' using errcode='22023'; end if;
 digest_text:=encode(sha256(convert_to(token,'UTF8')),'hex');
 select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
 if found and prior.payload->>'action'='MEMBERSHIP_JOIN' and prior.payload->>'invite_hash'=digest_text then cid:=prior.club_id;
 else select i.club_id into cid from gasbola_private.club_invite_codes i where i.code_hash=digest_text; end if;
 if cid is null or (p_club is not null and p_club<>cid) then raise exception 'INVITE_INVALID' using errcode='22023'; end if;
 return gasbola_private.manage_membership_core(cid,p_request,'JOIN',p_revision,null,p_position,p_jersey,null,'',digest_text);
end $$;
revoke all on function gasbola_private.join_by_invite(text,uuid,bigint,text,integer,uuid) from public,anon,authenticated;
grant execute on function gasbola_private.join_by_invite(text,uuid,bigint,text,integer,uuid) to authenticated;
create function public.join_club_by_invite(p_code text,p_request uuid,p_revision bigint,p_position text,p_jersey integer default null,p_club uuid default null)
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.join_by_invite(p_code,p_request,p_revision,p_position,p_jersey,p_club); $$;
revoke all on function public.join_club_by_invite(text,uuid,bigint,text,integer,uuid) from public,anon,authenticated;
grant execute on function public.join_club_by_invite(text,uuid,bigint,text,integer,uuid) to authenticated;
comment on function public.rotate_club_invite(uuid,uuid,bigint,text) is 'Owner rotation, 122-bit random token revealed once; only SHA-256 digest persisted. Lost response requires new rotation.';
comment on function public.manage_club_membership(uuid,uuid,text,bigint,uuid,text,integer,text,text) is 'Existing membership lifecycle; OPEN direct JOIN, INVITE requires join_club_by_invite. CLOSED revokes invite.';
