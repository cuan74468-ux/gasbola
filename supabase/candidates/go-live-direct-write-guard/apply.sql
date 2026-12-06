-- Candidate: extend the same server-side demo and session guard to eight non-journal business RPCs.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $check$
BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.claim_player_link(text,uuid)'::regprocedure) IS DISTINCT FROM '8cf86907357c96082dbcb685e1b797a8' THEN RAISE EXCEPTION 'DIRECT_GUARD_BASELINE_CHANGED: claim_player_link'; END IF;
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.finance_mutate(uuid,uuid,text,jsonb)'::regprocedure) IS DISTINCT FROM 'd6074d57f408274b38369464080a2696' THEN RAISE EXCEPTION 'DIRECT_GUARD_BASELINE_CHANGED: finance_mutate'; END IF;
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.manage_agenda_guest(uuid,uuid,uuid,text,bigint,uuid,text,boolean,integer,text,text)'::regprocedure) IS DISTINCT FROM 'b4b403f9d083f79603c5520405a94f3d' THEN RAISE EXCEPTION 'DIRECT_GUARD_BASELINE_CHANGED: manage_agenda_guest'; END IF;
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.manage_player_link(uuid,uuid,uuid,uuid,bigint,text,text)'::regprocedure) IS DISTINCT FROM '6fc3d3348f0f01d45932d0a5529b41d1' THEN RAISE EXCEPTION 'DIRECT_GUARD_BASELINE_CHANGED: manage_player_link'; END IF;
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.request_dana_referral(uuid,uuid,boolean)'::regprocedure) IS DISTINCT FROM 'b37c3fc74a7fb3af3493fa2eb1a01323' THEN RAISE EXCEPTION 'DIRECT_GUARD_BASELINE_CHANGED: request_dana_referral'; END IF;
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.rotate_club_invite(uuid,uuid,bigint,text)'::regprocedure) IS DISTINCT FROM 'a996789d2efabe3b1e9e7c3a94aa8315' THEN RAISE EXCEPTION 'DIRECT_GUARD_BASELINE_CHANGED: rotate_club_invite'; END IF;
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.save_paid_mabar_draft(uuid,uuid,uuid,bigint,bigint,text,integer,integer)'::regprocedure) IS DISTINCT FROM '2de62b2efba8a1644bbfee05eb262f43' THEN RAISE EXCEPTION 'DIRECT_GUARD_BASELINE_CHANGED: save_paid_mabar_draft'; END IF;
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.submit_club_merchant(uuid,uuid,bigint,text,text)'::regprocedure) IS DISTINCT FROM '80f4b7dfe1f91e413e9d6fcc9cc2d1f8' THEN RAISE EXCEPTION 'DIRECT_GUARD_BASELINE_CHANGED: submit_club_merchant'; END IF;
END $check$;
CREATE FUNCTION gasbola_private.assert_regular_write_actor() RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $body$
BEGIN
 PERFORM gasbola_private.workspace_read_actor();
 IF gasbola_private.migrated_demo_snapshot()->>'available' = 'true' THEN
  RAISE EXCEPTION 'DEMO_READ_ONLY' USING ERRCODE='42501';
 END IF;
END $body$;
REVOKE ALL ON FUNCTION gasbola_private.assert_regular_write_actor() FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION gasbola_private.claim_player_link(p_code text, p_request uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); h text; token text:=upper(btrim(p_code)); cr gasbola_private.player_link_claims%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; cid uuid; claim_id uuid;
begin
 perform gasbola_private.assert_regular_write_actor();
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
end $function$;

CREATE OR REPLACE FUNCTION gasbola_private.finance_mutate(p_club uuid, p_request uuid, p_action text, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); session_id_text text:=auth.jwt()->>'session_id';
 c public.clubs%rowtype; cy public.club_dues_cycles%rowtype; d public.club_dues%rowtype;
 entry public.club_cash_entries%rowtype; old_entry public.club_cash_entries%rowtype;
 prior gasbola_private.finance_requests%rowtype; pl public.club_players%rowtype;
 r jsonb; keys text[]; amount integer; title_text text; balance bigint; begin_date date; end_date date; free_gk boolean; generated integer;
begin
 perform gasbola_private.assert_regular_write_actor();
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or session_id_text is null or session_id_text !~ '^[0-9a-fA-F-]{36}$' then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 perform 1 from auth.sessions s join auth.users u on u.id=s.user_id where s.id=session_id_text::uuid and s.user_id=actor and not u.is_anonymous and (s.not_after is null or s.not_after>clock_timestamp()) for share of s,u;
 if not found then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 if p_request is null or p_action is null or jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>4096 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 select * into c from public.clubs where id=p_club and status='APPROVED' and workspace_kind='REGULAR' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 perform 1 from public.club_memberships m where m.club_id=p_club and m.user_id=actor and m.status='APPROVED' and m.role in ('OWNER','TREASURER') for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into prior from gasbola_private.finance_requests where club_id=p_club and actor_id=actor and request_id=p_request;
 if found then if prior.action<>p_action or prior.payload<>p_payload then raise exception 'REQUEST_CONFLICT' using errcode='22023';end if;return prior.result;end if;
 keys:=case p_action when 'CREATE_CYCLE' then array['start','end','fee','goalkeeperFree'] when 'ADD_DUE' then array['cycle','player'] when 'PAY_DUE' then array['due'] when 'INCOME' then array['cycle','amount','title'] when 'EXPENSE' then array['cycle','amount','title'] when 'REVERSE' then array['entry','reason'] else null end;
 if keys is null or not(p_payload ?& keys) or p_payload-keys<>'{}'::jsonb then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 if p_action='CREATE_CYCLE' then
  if jsonb_typeof(p_payload->'fee')<>'number' or (p_payload->>'fee') !~ '^[0-9]{1,8}$' or jsonb_typeof(p_payload->'goalkeeperFree')<>'boolean' or (p_payload->>'start') !~ '^\d{4}-\d{2}-\d{2}$' or (p_payload->>'end') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'INVALID_INPUT' using errcode='22023';end if;
  amount:=(p_payload->>'fee')::integer;begin_date:=(p_payload->>'start')::date;end_date:=(p_payload->>'end')::date;free_gk:=(p_payload->>'goalkeeperFree')::boolean;
  if begin_date>end_date or amount>10000000 or exists(select 1 from public.club_dues_cycles x where x.club_id=p_club and x.starts_on<=end_date and begin_date<=x.ends_on) then raise exception 'CYCLE_INVALID_OR_OVERLAP' using errcode='55000';end if;
  insert into public.club_dues_cycles(club_id,starts_on,ends_on,fee_idr,goalkeeper_free,created_by) values(p_club,begin_date,end_date,amount,free_gk,actor) returning * into cy;
  insert into public.club_dues(club_id,cycle_id,player_id,amount_idr) select p_club,cy.id,p.id,case when free_gk and p.position='GK' then 0 else amount end from public.club_players p join public.club_memberships m on (m.club_id,m.id)=(p.club_id,p.membership_id) where p.club_id=p_club and p.status='APPROVED' and m.status='APPROVED';
  get diagnostics generated=row_count;r:=jsonb_build_object('cycleId',cy.id,'duesCreated',generated);
 elsif p_action='ADD_DUE' then
  select * into cy from public.club_dues_cycles where club_id=p_club and id=(p_payload->>'cycle')::uuid;
  select p.* into pl from public.club_players p join public.club_memberships m on (m.club_id,m.id)=(p.club_id,p.membership_id) where p.club_id=p_club and p.id=(p_payload->>'player')::uuid and p.status='APPROVED' and m.status='APPROVED';
  if cy.id is null or pl.id is null then raise exception 'FORBIDDEN' using errcode='42501';end if;
  insert into public.club_dues(club_id,cycle_id,player_id,amount_idr) values(p_club,cy.id,pl.id,case when cy.goalkeeper_free and pl.position='GK' then 0 else cy.fee_idr end) returning * into d;
  r:=jsonb_build_object('dueId',d.id,'amountIdr',d.amount_idr);
 else
  select coalesce(sum(case when direction='IN' then amount_idr::bigint else -amount_idr::bigint end),0) into balance from public.club_cash_entries where club_id=p_club;
  if p_action='PAY_DUE' then
   select * into d from public.club_dues where club_id=p_club and id=(p_payload->>'due')::uuid;
   if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
   if d.amount_idr=0 or exists(select 1 from public.club_cash_entries x where x.club_id=p_club and x.due_id=d.id and x.entry_kind='DUES_PAYMENT' and not exists(select 1 from public.club_cash_entries y where y.reversal_of=x.id)) then raise exception 'DUE_ALREADY_PAID_OR_FREE' using errcode='55000';end if;
   insert into public.club_cash_entries(club_id,cycle_id,due_id,direction,entry_kind,amount_idr,title,actor_id) values(p_club,d.cycle_id,d.id,'IN','DUES_PAYMENT',d.amount_idr,'Iuran',actor) returning * into entry;
  elsif p_action in ('INCOME','EXPENSE') then
   if jsonb_typeof(p_payload->'amount')<>'number' or (p_payload->>'amount') !~ '^[0-9]{1,8}$' or jsonb_typeof(p_payload->'title')<>'string' then raise exception 'INVALID_INPUT' using errcode='22023';end if;
   amount:=(p_payload->>'amount')::integer;title_text:=btrim(p_payload->>'title');
   select * into cy from public.club_dues_cycles where club_id=p_club and id=(p_payload->>'cycle')::uuid;
   if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
   if amount not between 1 and 10000000 or char_length(title_text) not between 1 and 180 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
   if p_action='EXPENSE' and amount>balance then raise exception 'INSUFFICIENT_CASH' using errcode='55000';end if;
   insert into public.club_cash_entries(club_id,cycle_id,direction,entry_kind,amount_idr,title,actor_id) values(p_club,cy.id,case when p_action='INCOME' then 'IN' else 'OUT' end,case when p_action='INCOME' then 'MANUAL_INCOME' else 'EXPENSE' end,amount,title_text,actor) returning * into entry;
  else
   if jsonb_typeof(p_payload->'reason')<>'string' or char_length(btrim(p_payload->>'reason')) not between 3 and 160 then raise exception 'INVALID_REASON' using errcode='22023';end if;
   select * into old_entry from public.club_cash_entries where club_id=p_club and id=(p_payload->>'entry')::uuid;
   if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
   if old_entry.entry_kind='REVERSAL' or exists(select 1 from public.club_cash_entries where reversal_of=old_entry.id) then raise exception 'ALREADY_REVERSED' using errcode='55000';end if;
   if old_entry.direction='IN' and old_entry.amount_idr>balance then raise exception 'INSUFFICIENT_CASH' using errcode='55000';end if;
   insert into public.club_cash_entries(club_id,cycle_id,due_id,direction,entry_kind,amount_idr,title,reversal_of,actor_id) values(p_club,old_entry.cycle_id,old_entry.due_id,case when old_entry.direction='IN' then 'OUT' else 'IN' end,'REVERSAL',old_entry.amount_idr,'Koreksi: '||btrim(p_payload->>'reason'),old_entry.id,actor) returning * into entry;
  end if;
  r:=jsonb_build_object('entryId',entry.id,'amountIdr',entry.amount_idr,'direction',entry.direction,'balanceIdr',balance+case when entry.direction='IN' then entry.amount_idr else -entry.amount_idr end);
 end if;
 insert into gasbola_private.finance_requests(club_id,actor_id,request_id,action,payload,result) values(p_club,actor,p_request,p_action,p_payload,r);
 return r;
end $function$;

CREATE OR REPLACE FUNCTION gasbola_private.manage_agenda_guest(p_club uuid, p_agenda uuid, p_request uuid, p_action text, p_expected_revision bigint, p_guest uuid, p_position text, p_open boolean, p_cap integer, p_caption text, p_cost text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); ag public.club_agendas%rowtype; g public.agenda_guests%rowtype; m public.club_memberships%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; v_name text; target uuid; approved_count integer; v_action text:=p_action; next_status text; previous_status text;
begin
 perform gasbola_private.assert_regular_write_actor();
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_agenda is null or p_request is null or p_expected_revision is null or p_expected_revision< -1 or v_action is null or v_action not in ('CONFIGURE','APPLY','APPROVE','REJECT','WITHDRAW','REMOVE') then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if v_action='CONFIGURE' then
  if p_guest is not null or p_position is not null or p_open is null or (p_open and (p_cap is null or p_caption is null or char_length(btrim(p_caption))>180 or p_cost is null or char_length(btrim(p_cost)) not between 1 and 100)) or (not p_open and (p_cap is not null or p_caption is not null or p_cost is not null)) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 elsif p_open is not null or p_cap is not null or p_caption is not null or p_cost is not null or (v_action='APPLY' and (p_guest is not null or p_position is null or p_position not in ('GK','DF','MF','FW'))) or (v_action<>'APPLY' and (p_guest is null or p_position is not null)) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into m from public.club_memberships where club_id=p_club and user_id=actor for share;
 if v_action in ('CONFIGURE','APPROVE','REJECT','REMOVE') and (m.id is null or m.status<>'APPROVED' or m.role not in ('OWNER','MATCH_ADMIN')) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into ag from public.club_agendas where club_id=p_club and id=p_agenda for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if v_action='APPLY' then
  select * into g from public.agenda_guests where club_id=p_club and agenda_id=p_agenda and user_id=actor for update;
 elsif v_action<>'CONFIGURE' then
  select * into g from public.agenda_guests where club_id=p_club and agenda_id=p_agenda and id=p_guest for update;
  if not found or (v_action='WITHDRAW' and g.user_id<>actor) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 end if;
 payload:=jsonb_build_object('action','GUEST_'||v_action,'club',p_club,'agenda',p_agenda,'revision',p_expected_revision,'guest',p_guest,'position',p_position,'open',p_open,'cap',p_cap,'caption',p_caption,'cost',p_cost);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if ag.status<>'OPEN' or ag.archived_at is not null or (ag.starts_at at time zone 'Asia/Jakarta')::date<(statement_timestamp() at time zone 'Asia/Jakarta')::date then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 if exists(select 1 from public.club_competitions where club_id=p_club and agenda_id=p_agenda) or exists(select 1 from public.external_match_results where club_id=p_club and agenda_id=p_agenda) or exists(select 1 from public.match_fixtures where club_id=p_club and starts_at=ag.starts_at) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
 select count(*) into approved_count from public.agenda_guests where club_id=p_club and agenda_id=p_agenda and status='APPROVED';
 if v_action='CONFIGURE' then
  if ag.revision<>p_expected_revision then raise exception 'STALE' using errcode='40001'; end if;
  if p_open and (p_cap not between 1 and ag.capacity or p_cap<approved_count) then raise exception 'RSVP_FULL' using errcode='55000'; end if;
  update public.club_agendas set guest_open=p_open,guest_capacity=case when p_open then p_cap else guest_capacity end,guest_caption=case when p_open then btrim(p_caption) else guest_caption end,guest_cost_label=case when p_open then btrim(p_cost) else guest_cost_label end,revision=revision+1 where club_id=p_club and id=p_agenda returning * into ag;
 else
  previous_status:=g.status;
  if coalesce(g.revision,-1)<>p_expected_revision then raise exception 'STALE' using errcode='40001'; end if;
  if v_action='APPLY' or v_action='APPROVE' then
   target:=case when v_action='APPLY' then actor else g.user_id end;
   if exists(select 1 from public.club_memberships where club_id=p_club and user_id=target and status not in ('REJECTED','INACTIVE')) then raise exception 'GUEST_MEMBER' using errcode='55000'; end if;
   if not ag.guest_open then raise exception 'INVALID_STATE' using errcode='55000'; end if;
   if approved_count>=ag.guest_capacity or not gasbola_private.attendance_room(p_club,p_agenda,case when v_action='APPLY' then p_position else g.position end,ag.capacity,ag.goalkeeper_capacity) then raise exception 'RSVP_FULL' using errcode='55000'; end if;
  end if;
  if v_action='APPLY' then
   if g.id is not null and g.status not in ('WITHDRAWN','REJECTED') then raise exception 'REQUEST_EXISTS' using errcode='55000'; end if;
   select btrim(display_name) into v_name from public.profiles where user_id=actor;
   if v_name is null or char_length(v_name) not between 2 and 80 then raise exception 'PROFILE_REQUIRED' using errcode='55000'; end if;
   if g.id is null then insert into public.agenda_guests(club_id,agenda_id,user_id,display_name,position,status) values(p_club,p_agenda,actor,v_name,p_position,'PENDING') returning * into g;
   else update public.agenda_guests set display_name=v_name,position=p_position,status='PENDING',revision=revision+1 where id=g.id returning * into g; end if;
  else
   if (v_action in ('APPROVE','REJECT') and g.status<>'PENDING') or (v_action='WITHDRAW' and g.status not in ('PENDING','APPROVED')) or (v_action='REMOVE' and g.status<>'APPROVED') then raise exception 'INVALID_STATE' using errcode='55000'; end if;
   next_status:=case v_action when 'APPROVE' then 'APPROVED' when 'REJECT' then 'REJECTED' when 'WITHDRAW' then 'WITHDRAWN' else 'CANCELLED' end;
   update public.agenda_guests set status=next_status,revision=revision+1 where id=g.id returning * into g;
   if v_action in ('WITHDRAW','REMOVE') and ag.waitlist_enabled then perform gasbola_private.attendance_promote(p_club,p_agenda,ag.capacity,ag.goalkeeper_capacity,actor,p_request); end if;
  end if;
  insert into gasbola_private.guest_status_history(club_id,agenda_id,guest_id,actor_id,request_id,previous_status,new_status,guest_revision,action)
  values(p_club,p_agenda,g.id,actor,p_request,previous_status,g.status,g.revision,v_action);
  update public.club_agendas set revision=revision+1 where club_id=p_club and id=p_agenda returning * into ag;
 end if;
 outcome:=jsonb_build_object('agenda_id',ag.id,'agenda_revision',ag.revision,'guest_id',g.id,'guest_revision',g.revision,'guest_status',g.status,'guest_open',ag.guest_open,'guest_capacity',ag.guest_capacity);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $function$;

CREATE OR REPLACE FUNCTION gasbola_private.manage_player_link(p_club uuid, p_player uuid, p_claim uuid, p_request uuid, p_revision bigint, p_action text, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); pl public.club_players%rowtype; cr gasbola_private.player_link_claims%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; token text; mid uuid; rs text:=coalesce(btrim(p_reason),'');
begin
 perform gasbola_private.assert_regular_write_actor();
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
end $function$;

CREATE OR REPLACE FUNCTION gasbola_private.request_dana_referral(p_club uuid, p_request uuid, p_consent boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=gasbola_private.payment_proof_actor(); r gasbola_private.dana_referral_requests%rowtype;
begin
 perform gasbola_private.assert_regular_write_actor();
 if actor is null then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 if p_request is null or p_consent is distinct from true then raise exception 'CONSENT_REQUIRED' using errcode='22023';end if;
 perform 1 from public.clubs where id=p_club and workspace_kind='REGULAR' and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role='OWNER' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 insert into gasbola_private.dana_referral_requests(club_id,requested_by,request_id,consent_version) values(p_club,actor,p_request,'ONBOARDING_REQUEST_V1') on conflict(club_id) do nothing;
 select * into r from gasbola_private.dana_referral_requests where club_id=p_club;
 return jsonb_build_object('status','REQUESTED','requestedAt',r.requested_at,'referralLinkConfigured',false,'providerRegistrationConfirmed',false,'commissionConfirmed',false);
end $function$;

CREATE OR REPLACE FUNCTION gasbola_private.rotate_club_invite(p_club uuid, p_request uuid, p_revision bigint, p_mode text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); c public.clubs%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; token text; digest_text text;
begin
 perform gasbola_private.assert_regular_write_actor();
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
end $function$;

CREATE OR REPLACE FUNCTION gasbola_private.save_paid_mabar_draft(p_club uuid, p_agenda uuid, p_request uuid, p_agenda_revision bigint, p_draft_revision bigint, p_title text, p_price integer, p_capacity integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id'; a public.club_agendas%rowtype; d gasbola_private.paid_mabar_drafts%rowtype; prior gasbola_private.finance_requests%rowtype; payload jsonb; outcome jsonb;
begin
 perform gasbola_private.assert_regular_write_actor();
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or sid is null or sid !~ '^[0-9a-fA-F-]{36}$' then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 perform 1 from auth.sessions s join auth.users u on u.id=s.user_id where s.id=sid::uuid and s.user_id=actor and not u.is_anonymous and (s.not_after is null or s.not_after>clock_timestamp()) for share of s,u;
 if not found then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 if p_request is null or p_agenda_revision is null or p_agenda_revision<0 or p_draft_revision is null or p_draft_revision< -1 or p_title is null or char_length(btrim(p_title)) not between 1 and 120 or p_price is null or p_price not between 1 and 10000000 or p_capacity is null or p_capacity<1 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' and workspace_kind='REGULAR' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role='OWNER' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 payload:=jsonb_build_object('agenda',p_agenda,'agendaRevision',p_agenda_revision,'draftRevision',p_draft_revision,'title',btrim(p_title),'price',p_price,'capacity',p_capacity);
 select * into prior from gasbola_private.finance_requests where club_id=p_club and actor_id=actor and request_id=p_request;
 if found then if prior.action<>'SAVE_PAID_MABAR_DRAFT' or prior.payload is distinct from payload then raise exception 'REQUEST_CONFLICT' using errcode='22023';end if;return prior.result;end if;
 select * into a from public.club_agendas where club_id=p_club and id=p_agenda for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if a.revision<>p_agenda_revision then raise exception 'STALE_AGENDA' using errcode='40001';end if;
 if a.status<>'OPEN' or a.archived_at is not null or a.starts_at<=clock_timestamp() or a.kind not in ('INTERNAL_MATCH','TRAINING') or p_capacity>a.capacity or (a.guest_open and p_capacity>a.guest_capacity) then raise exception 'INVALID_AGENDA_OR_CAPACITY' using errcode='55000';end if;
 if exists(select 1 from public.club_competitions where club_id=p_club and agenda_id=p_agenda) or exists(select 1 from public.external_match_results where club_id=p_club and agenda_id=p_agenda) then raise exception 'SCHEDULE_LOCKED' using errcode='55000';end if;
 select * into d from gasbola_private.paid_mabar_drafts where club_id=p_club and agenda_id=p_agenda for update;
 if coalesce(d.revision,-1)<>p_draft_revision then raise exception 'STALE_DRAFT' using errcode='40001';end if;
 insert into gasbola_private.paid_mabar_drafts(club_id,agenda_id,price_idr,capacity,title,agenda_revision,updated_by) values(p_club,p_agenda,p_price,p_capacity,btrim(p_title),p_agenda_revision,actor)
 on conflict(club_id,agenda_id) do update set price_idr=excluded.price_idr,capacity=excluded.capacity,title=excluded.title,agenda_revision=excluded.agenda_revision,updated_by=excluded.updated_by,updated_at=clock_timestamp(),revision=paid_mabar_drafts.revision+1 returning * into d;
 outcome:=jsonb_build_object('agendaId',d.agenda_id,'revision',d.revision,'agendaRevision',d.agenda_revision,'title',d.title,'priceIdr',d.price_idr,'capacity',d.capacity,'status','DRAFT','checkoutEnabled',false);
 insert into gasbola_private.finance_requests(club_id,actor_id,request_id,action,payload,result) values(p_club,actor,p_request,'SAVE_PAID_MABAR_DRAFT',payload,outcome);
 return outcome;
end $function$;

CREATE OR REPLACE FUNCTION gasbola_private.submit_club_merchant(p_club uuid, p_request uuid, p_expected_revision bigint, p_label text, p_reference text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=gasbola_private.payment_proof_actor(); v gasbola_private.club_merchant_submissions%rowtype; latest bigint; label text:=btrim(p_label); ref text:=lower(btrim(p_reference));
begin
 perform gasbola_private.assert_regular_write_actor();
 if actor is null then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 if p_request is null or p_expected_revision is null or p_expected_revision< -1 or label is null or char_length(label) not between 2 and 100 or ref is null or ref !~ '^[a-z0-9][a-z0-9_-]{2,79}$' then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 perform 1 from public.clubs where id=p_club and workspace_kind='REGULAR' and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role='OWNER' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into v from gasbola_private.club_merchant_submissions where club_id=p_club and request_id=p_request;
 if found then
  if (v.submitted_by,v.revision,v.merchant_label,v.merchant_reference) is distinct from (actor,p_expected_revision+1,label,ref) then raise exception 'REQUEST_CONFLICT' using errcode='22023';end if;
 else
  select coalesce(max(revision),-1) into latest from gasbola_private.club_merchant_submissions where club_id=p_club;
  if latest<>p_expected_revision then raise exception 'STALE_MERCHANT' using errcode='40001';end if;
  if latest>=0 and not exists(select 1 from gasbola_private.club_merchant_reviews r join gasbola_private.club_merchant_submissions s on s.id=r.submission_id where s.club_id=p_club and s.revision=latest) then raise exception 'REVIEW_PENDING' using errcode='55000';end if;
  insert into gasbola_private.club_merchant_submissions(club_id,revision,request_id,submitted_by,merchant_label,merchant_reference) values(p_club,latest+1,p_request,actor,label,ref) returning * into v;
 end if;
 return jsonb_build_object('id',v.id,'revision',v.revision,'paymentEnabled',false,'status','SUBMITTED');
end $function$;
COMMIT;
