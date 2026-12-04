-- Explicit account claim of existing manual roster identity. Two-party consent, no history rewrite.
create table gasbola_private.player_link_claims(
 id uuid primary key,club_id uuid not null,player_id uuid not null,
 issuer_id uuid not null references auth.users(id),claimant_id uuid references auth.users(id),
 code_hash text unique check(code_hash ~ '^[a-f0-9]{64}$'),
 status text not null default 'ISSUED' check(status in ('ISSUED','CLAIMED','APPROVED','CANCELLED')),
 expires_at timestamptz not null,created_at timestamptz not null default now(),
 revision bigint not null default 0 check(revision>=0),player_revision bigint not null,
 foreign key(club_id,player_id) references public.club_players(club_id,id),
 check((status='ISSUED')=(code_hash is not null)),
 check(status not in ('CLAIMED','APPROVED') or claimant_id is not null)
);
create unique index player_link_active_claim on gasbola_private.player_link_claims(club_id,player_id) where status in ('ISSUED','CLAIMED');
create index player_link_claim_issuer_idx on gasbola_private.player_link_claims(issuer_id);
create index player_link_claim_claimant_idx on gasbola_private.player_link_claims(claimant_id);
alter table gasbola_private.player_link_claims enable row level security;
revoke all on gasbola_private.player_link_claims from public,anon,authenticated;
create function gasbola_private.manage_player_link(p_club uuid,p_player uuid,p_claim uuid,p_request uuid,p_revision bigint,p_action text,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); pl public.club_players%rowtype; cr gasbola_private.player_link_claims%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; token text; mid uuid; rs text:=coalesce(btrim(p_reason),'');
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_player is null or p_claim is null or p_request is null or p_revision is null or p_revision<0 or p_action is null or p_action not in ('ISSUE','APPROVE','CANCEL') or char_length(rs) not between 3 and 180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and role='OWNER' and status='APPROVED' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into pl from public.club_players where club_id=p_club and id=p_player for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','PLAYER_LINK_'||p_action,'club',p_club,'player',p_player,'claim',p_claim,'revision',p_revision,'reason',rs);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if p_action='ISSUE' then
  if pl.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
  if pl.membership_id is not null or pl.status<>'APPROVED' then raise exception 'INVALID_STATE' using errcode='55000'; end if;
  update gasbola_private.player_link_claims set status='CANCELLED',code_hash=null,revision=revision+1 where club_id=p_club and player_id=p_player and status in ('ISSUED','CLAIMED') and expires_at<=clock_timestamp();
  if exists(select 1 from gasbola_private.player_link_claims where club_id=p_club and player_id=p_player and status in ('ISSUED','CLAIMED')) then raise exception 'CLAIM_EXISTS' using errcode='55000'; end if;
  token:=upper(replace(gen_random_uuid()::text,'-',''));
  insert into gasbola_private.player_link_claims(id,club_id,player_id,issuer_id,code_hash,expires_at,player_revision) values(p_claim,p_club,p_player,actor,encode(sha256(convert_to(token,'UTF8')),'hex'),clock_timestamp()+interval '24 hours',pl.revision) returning * into cr;
 else
  select * into cr from gasbola_private.player_link_claims where id=p_claim and club_id=p_club and player_id=p_player for update;
  if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if cr.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
  if p_action='CANCEL' then
   if cr.status not in ('ISSUED','CLAIMED') then raise exception 'INVALID_STATE' using errcode='55000'; end if;
   update gasbola_private.player_link_claims set status='CANCELLED',code_hash=null,revision=revision+1 where id=p_claim returning * into cr;
  else
   if cr.status<>'CLAIMED' or cr.expires_at<=clock_timestamp() or cr.player_revision<>pl.revision or pl.status<>'APPROVED' or pl.membership_id is not null then raise exception 'INVALID_STATE' using errcode='55000'; end if;
   if not exists(select 1 from public.profiles where user_id=cr.claimant_id) or exists(select 1 from public.club_memberships where club_id=p_club and user_id=cr.claimant_id) then raise exception 'ACCOUNT_ALREADY_LINKED' using errcode='55000'; end if;
   if exists(select 1 from public.agenda_guests g join public.club_agendas a on(a.club_id,a.id)=(g.club_id,g.agenda_id) where g.club_id=p_club and g.user_id=cr.claimant_id and g.status in ('PENDING','APPROVED') and a.status<>'CANCELLED' and a.archived_at is null and (a.starts_at at time zone 'Asia/Jakarta')::date>=(clock_timestamp() at time zone 'Asia/Jakarta')::date) then raise exception 'GUEST_ACTIVE' using errcode='55000'; end if;
   insert into public.club_memberships(club_id,user_id,role,status) values(p_club,cr.claimant_id,'MEMBER','APPROVED') returning id into mid;
   update public.club_players set membership_id=mid,revision=revision+1 where id=p_player returning * into pl;
   update gasbola_private.player_link_claims set status='APPROVED',revision=revision+1 where id=p_claim returning * into cr;
  end if;
 end if;
 outcome:=jsonb_build_object('claim_id',cr.id,'club_id',p_club,'player_id',p_player,'status',cr.status,'revision',cr.revision,'expires_at',cr.expires_at,'membership_id',pl.membership_id,'player_revision',pl.revision);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 if token is not null then return outcome||jsonb_build_object('code',token); end if;
 return outcome;
end $$;
revoke all on function gasbola_private.manage_player_link(uuid,uuid,uuid,uuid,bigint,text,text) from public,anon,authenticated;
grant execute on function gasbola_private.manage_player_link(uuid,uuid,uuid,uuid,bigint,text,text) to authenticated;
create function public.manage_club_player_link(p_club uuid,p_player uuid,p_claim uuid,p_request uuid,p_revision bigint,p_action text,p_reason text)
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.manage_player_link(p_club,p_player,p_claim,p_request,p_revision,p_action,p_reason); $$;
revoke all on function public.manage_club_player_link(uuid,uuid,uuid,uuid,bigint,text,text) from public,anon,authenticated;
grant execute on function public.manage_club_player_link(uuid,uuid,uuid,uuid,bigint,text,text) to authenticated;
create function gasbola_private.claim_player_link(p_code text,p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); h text; token text:=upper(btrim(p_code)); cr gasbola_private.player_link_claims%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; cid uuid; claim_id uuid;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if token is null or token !~ '^[A-F0-9]{32}$' or p_request is null then raise exception 'CLAIM_INVALID' using errcode='22023'; end if;
 h:=encode(sha256(convert_to(token,'UTF8')),'hex');
 select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
 if found then
  if prior.payload->>'action'='PLAYER_LINK_CLAIM' and prior.payload->>'hash'=h and prior.result is not null then return prior.result; end if;
  raise exception 'REQUEST_CONFLICT' using errcode='22023';
 end if;
 select c.club_id,c.id into cid,claim_id from gasbola_private.player_link_claims c where c.code_hash=h;
 if cid is null then raise exception 'CLAIM_INVALID' using errcode='22023'; end if;
 perform 1 from public.clubs where id=cid and status='APPROVED' for update;
 if not found then raise exception 'CLAIM_INVALID' using errcode='22023'; end if;
 select * into cr from gasbola_private.player_link_claims where id=claim_id and club_id=cid for update;
 if not found or cr.code_hash is distinct from h or cr.status<>'ISSUED' or cr.expires_at<=clock_timestamp() or cr.issuer_id=actor then raise exception 'CLAIM_INVALID' using errcode='22023'; end if;
 if not exists(select 1 from public.club_players where club_id=cid and id=cr.player_id and status='APPROVED' and membership_id is null and revision=cr.player_revision) then raise exception 'CLAIM_INVALID' using errcode='22023'; end if;
 if not exists(select 1 from public.profiles where user_id=actor) then raise exception 'PROFILE_REQUIRED' using errcode='55000'; end if;
 if exists(select 1 from public.club_memberships where club_id=cid and user_id=actor) then raise exception 'ACCOUNT_ALREADY_LINKED' using errcode='55000'; end if;
 payload:=jsonb_build_object('action','PLAYER_LINK_CLAIM','club',cid,'claim',claim_id,'hash',h);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,cid,payload) on conflict(actor_id,request_id) do nothing;
 if not found then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
 update gasbola_private.player_link_claims set status='CLAIMED',claimant_id=actor,code_hash=null,revision=revision+1 where id=claim_id returning * into cr;
 outcome:=jsonb_build_object('claim_id',cr.id,'club_id',cid,'player_id',cr.player_id,'status',cr.status,'revision',cr.revision);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.claim_player_link(text,uuid) from public,anon,authenticated;
grant execute on function gasbola_private.claim_player_link(text,uuid) to authenticated;
create function public.claim_club_player(p_code text,p_request uuid)
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.claim_player_link(p_code,p_request); $$;
revoke all on function public.claim_club_player(text,uuid) from public,anon,authenticated;
grant execute on function public.claim_club_player(text,uuid) to authenticated;
create function gasbola_private.list_player_links(p_club uuid)
returns table(claim_id uuid,club_id uuid,club_name text,player_id uuid,player_name text,claimant_name text,status text,revision bigint,expires_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is not null and not exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where m.club_id=p_club and m.user_id=actor and m.role='OWNER' and m.status='APPROVED' and c.status='APPROVED') then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 return query select cr.id,cr.club_id,c.name,cr.player_id,pl.display_name,pr.display_name,cr.status,cr.revision,cr.expires_at from gasbola_private.player_link_claims cr join public.clubs c on c.id=cr.club_id join public.club_players pl on (pl.club_id,pl.id)=(cr.club_id,cr.player_id) left join public.profiles pr on pr.user_id=cr.claimant_id where (p_club is not null and cr.club_id=p_club) or (p_club is null and cr.claimant_id=actor) order by cr.created_at desc,cr.id limit 100;
end $$;
revoke all on function gasbola_private.list_player_links(uuid) from public,anon,authenticated;
grant execute on function gasbola_private.list_player_links(uuid) to authenticated;
create function public.list_player_link_claims(p_club uuid default null)
returns table(claim_id uuid,club_id uuid,club_name text,player_id uuid,player_name text,claimant_name text,status text,revision bigint,expires_at timestamptz)
language sql stable security invoker set search_path='' as $$ select * from gasbola_private.list_player_links(p_club); $$;
revoke all on function public.list_player_link_claims(uuid) from public,anon,authenticated;
grant execute on function public.list_player_link_claims(uuid) to authenticated;
