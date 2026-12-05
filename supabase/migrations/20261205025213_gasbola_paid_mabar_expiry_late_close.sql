-- Staged lifecycle extension. All release locks retained.
alter table gasbola_private.paid_mabar_offers add column closed_at timestamptz,add column closed_by uuid references auth.users(id),add constraint paid_mabar_close_pair check((closed_at is null)=(closed_by is null));
create index paid_mabar_offers_closed_actor_idx on gasbola_private.paid_mabar_offers(closed_by) where closed_by is not null;
alter table gasbola_private.paid_mabar_payment_events drop constraint paid_mabar_payment_events_kind_check;
alter table gasbola_private.paid_mabar_payment_events add constraint paid_mabar_payment_events_kind_check check(kind in ('MANUAL_VERIFIED','REFUND_RECORDED','LATE_RECEIVED','LATE_REFUND_RECORDED'));
create function gasbola_private.paid_mabar_payment_append_only() returns trigger language plpgsql set search_path='' as $$begin raise exception 'PAYMENT_APPEND_ONLY' using errcode='55000';end $$;
revoke all on function gasbola_private.paid_mabar_payment_append_only() from public,anon,authenticated,service_role;
create trigger paid_mabar_payment_append_only before update or delete on gasbola_private.paid_mabar_payment_events for each row execute function gasbola_private.paid_mabar_payment_append_only();
create or replace function gasbola_private.paid_mabar_guest_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare c uuid; a uuid; g uuid; confirmed boolean; held boolean;
begin
 if tg_op='DELETE' then c:=old.club_id;a:=old.agenda_id;g:=old.id;else c:=new.club_id;a:=new.agenda_id;g:=new.id;end if;
 if not exists(select 1 from gasbola_private.paid_mabar_offers where club_id=c and agenda_id=a) then if tg_op='DELETE' then return old;else return new;end if;end if;
 select exists(select 1 from gasbola_private.paid_mabar_orders where club_id=c and agenda_id=a and guest_id=g and status='CONFIRMED'),exists(select 1 from gasbola_private.paid_mabar_orders where club_id=c and agenda_id=a and guest_id=g and status='AWAITING_PAYMENT' and expires_at>clock_timestamp()) into confirmed,held;
 if tg_op='DELETE' then raise exception 'PAID_GUEST_IMMUTABLE' using errcode='55000';end if;
 if new.status='PENDING' and (tg_op='INSERT' or old.status is distinct from 'PENDING') and exists(select 1 from gasbola_private.paid_mabar_offers where club_id=c and agenda_id=a and closed_at is not null) then raise exception 'OFFER_CLOSED' using errcode='55000';end if;
 if new.status='APPROVED' and not confirmed then raise exception 'PAID_ORDER_REQUIRED' using errcode='55000';end if;
 if confirmed and new.status<>'APPROVED' then raise exception 'PAID_REFUND_REQUIRED' using errcode='55000';end if;
 if held and new.status<>'PENDING' then raise exception 'PAID_HOLD_ACTIVE' using errcode='55000';end if;
 if tg_op='UPDATE' and (confirmed or held) and (new.position is distinct from old.position or new.user_id is distinct from old.user_id or new.club_id is distinct from old.club_id or new.agenda_id is distinct from old.agenda_id) then raise exception 'PAID_GUEST_IMMUTABLE' using errcode='55000';end if;
 return new;
end $$;
revoke all on function gasbola_private.paid_mabar_guest_guard() from public,anon,authenticated,service_role;
create or replace function gasbola_private.paid_mabar_agenda_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from gasbola_private.paid_mabar_offers where club_id=old.club_id and agenda_id=old.id) and
 (new.status,new.archived_at,new.starts_at,new.venue,new.kind,new.capacity,new.goalkeeper_capacity,new.guest_capacity,new.guest_open) is distinct from
 (old.status,old.archived_at,old.starts_at,old.venue,old.kind,old.capacity,old.goalkeeper_capacity,old.guest_capacity,old.guest_open)
 and not (old.status='OPEN' and new.status='CLOSED' and (new.archived_at,new.starts_at,new.venue,new.kind,new.capacity,new.goalkeeper_capacity,new.guest_capacity,new.guest_open) is not distinct from (old.archived_at,old.starts_at,old.venue,old.kind,old.capacity,old.goalkeeper_capacity,old.guest_capacity,old.guest_open) and exists(select 1 from gasbola_private.paid_mabar_offers where club_id=old.club_id and agenda_id=old.id and closed_at is not null))
 then raise exception 'PAID_OFFER_TERMS_LOCKED' using errcode='55000';end if;
 return new;
end $$;
revoke all on function gasbola_private.paid_mabar_agenda_guard() from public,anon,authenticated,service_role;
create or replace function gasbola_private.paid_mabar_transition(p_club uuid,p_agenda uuid,p_request uuid,p_action text,p_payload jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare actor uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id'; a public.club_agendas%rowtype; d gasbola_private.paid_mabar_drafts%rowtype; f gasbola_private.paid_mabar_offers%rowtype; o gasbola_private.paid_mabar_orders%rowtype; g public.agenda_guests%rowtype; m public.club_memberships%rowtype; prior gasbola_private.finance_requests%rowtype; outcome jsonb; input jsonb; keys text[]; reference_text text; amount integer; occupied integer; old_guest_status text; guest_action text;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or sid is null or sid !~ '^[0-9a-fA-F-]{36}$' then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 perform 1 from auth.sessions s join auth.users u on u.id=s.user_id where s.id=sid::uuid and s.user_id=actor and not u.is_anonymous and (s.not_after is null or s.not_after>clock_timestamp()) for share of s,u;
 if not found then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 if p_request is null or p_action is null or jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>4096 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 keys:=case p_action when 'PUBLISH' then array['draftRevision'] when 'BOOK' then array['guest','offerRevision'] when 'VERIFY' then array['order','amount','reference'] when 'REFUND' then array['order','amount','reference'] when 'CANCEL' then array['order'] when 'EXPIRE' then array['order'] when 'CLOSE' then array[]::text[] when 'LATE_RECEIVED' then array['order','amount','reference'] when 'LATE_REFUND' then array['order','amount','reference'] else null end;
 if keys is null or not(p_payload ?& keys) or p_payload-keys<>'{}'::jsonb or exists(select 1 from jsonb_each(p_payload) e where e.value='null'::jsonb) then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' and workspace_kind='REGULAR' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into m from public.club_memberships where club_id=p_club and user_id=actor for share;
 if p_action in ('PUBLISH','CLOSE') and (m.status is distinct from 'APPROVED' or m.role is distinct from 'OWNER') then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if p_action in ('VERIFY','REFUND','LATE_RECEIVED','LATE_REFUND') and (m.status is distinct from 'APPROVED' or m.role not in ('OWNER','TREASURER')) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into a from public.club_agendas where club_id=p_club and id=p_agenda for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if p_action='BOOK' then
  select * into g from public.agenda_guests where club_id=p_club and agenda_id=p_agenda and id=(p_payload->>'guest')::uuid and user_id=actor for update;
  if not found or exists(select 1 from public.club_memberships where club_id=p_club and user_id=actor and status not in ('REJECTED','INACTIVE')) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 elsif p_action in ('VERIFY','REFUND','CANCEL','EXPIRE','LATE_RECEIVED','LATE_REFUND') then
  select * into o from gasbola_private.paid_mabar_orders where club_id=p_club and agenda_id=p_agenda and id=(p_payload->>'order')::uuid for update;
  if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
  if p_action in ('CANCEL','EXPIRE') and actor<>o.buyer_id and (m.status is distinct from 'APPROVED' or m.role not in ('OWNER','TREASURER')) then raise exception 'FORBIDDEN' using errcode='42501';end if;
  select * into g from public.agenda_guests where club_id=p_club and agenda_id=p_agenda and id=o.guest_id for update;
 end if;
 input:=jsonb_build_object('agenda',p_agenda,'payload',p_payload);
 select * into prior from gasbola_private.finance_requests where club_id=p_club and actor_id=actor and request_id=p_request;
 if found then if prior.action<>'MABAR_'||p_action or prior.payload is distinct from input then raise exception 'REQUEST_CONFLICT' using errcode='22023';end if;return prior.result;end if;
 if p_action in ('PUBLISH','BOOK','VERIFY') and (a.status<>'OPEN' or a.archived_at is not null or a.starts_at<=clock_timestamp() or not a.guest_open or exists(select 1 from public.club_competitions where club_id=p_club and agenda_id=p_agenda) or exists(select 1 from public.external_match_results where club_id=p_club and agenda_id=p_agenda) or exists(select 1 from public.match_fixtures where club_id=p_club and starts_at=a.starts_at)) then raise exception 'AGENDA_UNAVAILABLE' using errcode='55000';end if;
 if p_action='PUBLISH' then
  select * into d from gasbola_private.paid_mabar_drafts where club_id=p_club and agenda_id=p_agenda for update;
  if not found or d.revision<>(p_payload->>'draftRevision')::bigint or not coalesce((gasbola_private.paid_mabar_draft_detail(p_club,p_agenda)->>'agendaReady')::boolean,false) then raise exception 'PREFLIGHT_BLOCKED' using errcode='55000';end if;
  insert into gasbola_private.paid_mabar_offers(club_id,agenda_id,offer_revision,title,price_idr,capacity,published_by) values(p_club,p_agenda,d.revision,d.title,d.price_idr,d.capacity,actor) returning * into f;
  outcome:=jsonb_build_object('status','PUBLISHED','agendaId',p_agenda,'offerRevision',f.offer_revision,'priceIdr',f.price_idr);
 else
  select * into f from gasbola_private.paid_mabar_offers where club_id=p_club and agenda_id=p_agenda;
  if not found then raise exception 'OFFER_UNAVAILABLE' using errcode='55000';end if;
  if p_action in ('BOOK','VERIFY') and f.closed_at is not null then raise exception 'OFFER_CLOSED' using errcode='55000';end if;
  if p_action='CLOSE' then
   if f.closed_at is not null then raise exception 'OFFER_CLOSED' using errcode='55000';end if;
   if exists(select 1 from gasbola_private.paid_mabar_orders where club_id=p_club and agenda_id=p_agenda and status='AWAITING_PAYMENT' and expires_at>clock_timestamp()) then raise exception 'ACTIVE_HOLDS' using errcode='55000';end if;
   update gasbola_private.paid_mabar_orders set status='EXPIRED',revision=revision+1 where club_id=p_club and agenda_id=p_agenda and status='AWAITING_PAYMENT';
   update gasbola_private.paid_mabar_offers set closed_at=clock_timestamp(),closed_by=actor where club_id=p_club and agenda_id=p_agenda returning * into f;
   outcome:=jsonb_build_object('agendaId',p_agenda,'status','CLOSED','closedAt',f.closed_at);
  elsif p_action='EXPIRE' then
   if o.status<>'AWAITING_PAYMENT' or o.expires_at>clock_timestamp() then raise exception 'ORDER_NOT_EXPIRED' using errcode='55000';end if;
   update gasbola_private.paid_mabar_orders set status='EXPIRED',revision=revision+1 where id=o.id returning * into o;
  elsif p_action='BOOK' then
   if exists(select 1 from gasbola_private.paid_mabar_orders x join gasbola_private.paid_mabar_payment_events e on e.order_id=x.id and e.kind='LATE_RECEIVED' where x.club_id=p_club and x.agenda_id=p_agenda and x.guest_id=g.id and not exists(select 1 from gasbola_private.paid_mabar_payment_events z where z.order_id=x.id and z.kind='LATE_REFUND_RECORDED')) then raise exception 'LATE_PAYMENT_REVIEW' using errcode='55000';end if;
   if g.status<>'PENDING' or g.position not in ('GK','DF','MF','FW') or f.offer_revision<>(p_payload->>'offerRevision')::bigint then raise exception 'BOOKING_INVALID' using errcode='55000';end if;
   update gasbola_private.paid_mabar_orders set status='EXPIRED',revision=revision+1 where club_id=p_club and agenda_id=p_agenda and guest_id=g.id and status='AWAITING_PAYMENT' and expires_at<=clock_timestamp();
   if exists(select 1 from gasbola_private.paid_mabar_orders where club_id=p_club and agenda_id=p_agenda and guest_id=g.id and status in ('AWAITING_PAYMENT','CONFIRMED')) then raise exception 'ORDER_EXISTS' using errcode='55000';end if;
   select count(*) into occupied from gasbola_private.paid_mabar_orders where club_id=p_club and agenda_id=p_agenda and (status='CONFIRMED' or (status='AWAITING_PAYMENT' and expires_at>clock_timestamp()));
   if occupied>=f.capacity or occupied>=a.guest_capacity or not gasbola_private.paid_mabar_seat_room(p_club,p_agenda,g.position,a.capacity,a.goalkeeper_capacity,null) then raise exception 'RSVP_FULL' using errcode='55000';end if;
   insert into gasbola_private.paid_mabar_orders(club_id,agenda_id,guest_id,buyer_id,offer_revision,amount_idr,expires_at) values(p_club,p_agenda,g.id,actor,f.offer_revision,f.price_idr,least(a.starts_at,clock_timestamp()+interval '15 minutes')) returning * into o;
  elsif p_action='CANCEL' then
   if o.status<>'AWAITING_PAYMENT' then raise exception 'ORDER_STATE' using errcode='55000';end if;
   update gasbola_private.paid_mabar_orders set status='CANCELLED',revision=revision+1 where id=o.id returning * into o;
   if g.status='PENDING' then old_guest_status:=g.status;guest_action:='WITHDRAW';update public.agenda_guests set status='WITHDRAWN',revision=revision+1 where id=g.id returning * into g;end if;
  else
   if jsonb_typeof(p_payload->'amount')<>'number' or (p_payload->>'amount') !~ '^[0-9]{1,8}$' or jsonb_typeof(p_payload->'reference')<>'string' then raise exception 'INVALID_INPUT' using errcode='22023';end if;
   amount:=(p_payload->>'amount')::integer;reference_text:=lower(btrim(p_payload->>'reference'));
   if amount<>o.amount_idr or char_length(reference_text) not between 3 and 120 then raise exception 'PAYMENT_MISMATCH' using errcode='22023';end if;
   if p_action='LATE_RECEIVED' then
    if o.status='AWAITING_PAYMENT' and o.expires_at<=clock_timestamp() then update gasbola_private.paid_mabar_orders set status='EXPIRED',revision=revision+1 where id=o.id returning * into o;end if;
    if o.status not in ('EXPIRED','CANCELLED') then raise exception 'ORDER_STATE' using errcode='55000';end if;
    insert into gasbola_private.paid_mabar_payment_events(club_id,order_id,amount_idr,kind,external_reference,actor_id) values(p_club,o.id,amount,'LATE_RECEIVED',reference_text,actor);
   elsif p_action='LATE_REFUND' then
    if o.status not in ('EXPIRED','CANCELLED') or not exists(select 1 from gasbola_private.paid_mabar_payment_events where order_id=o.id and kind='LATE_RECEIVED') then raise exception 'LATE_RECEIPT_REQUIRED' using errcode='55000';end if;
    insert into gasbola_private.paid_mabar_payment_events(club_id,order_id,amount_idr,kind,external_reference,actor_id) values(p_club,o.id,amount,'LATE_REFUND_RECORDED',reference_text,actor);
   elsif p_action='VERIFY' then
    if o.status<>'AWAITING_PAYMENT' or o.expires_at<=clock_timestamp() or g.status<>'PENDING' or exists(select 1 from public.club_memberships where club_id=p_club and user_id=o.buyer_id and status not in ('REJECTED','INACTIVE')) or not gasbola_private.paid_mabar_seat_room(p_club,p_agenda,g.position,a.capacity,a.goalkeeper_capacity,o.id) then raise exception 'ORDER_STATE_OR_CAPACITY' using errcode='55000';end if;
    insert into gasbola_private.paid_mabar_payment_events(club_id,order_id,amount_idr,kind,external_reference,actor_id) values(p_club,o.id,amount,'MANUAL_VERIFIED',reference_text,actor);
    update gasbola_private.paid_mabar_orders set status='CONFIRMED',revision=revision+1 where id=o.id returning * into o;
    old_guest_status:=g.status;guest_action:='APPROVE';update public.agenda_guests set status='APPROVED',revision=revision+1 where id=g.id returning * into g;
   else
    if exists(select 1 from public.club_competitions where club_id=p_club and agenda_id=p_agenda) or exists(select 1 from public.external_match_results where club_id=p_club and agenda_id=p_agenda) or exists(select 1 from public.match_fixtures where club_id=p_club and starts_at=a.starts_at) or a.starts_at<=clock_timestamp() then raise exception 'HISTORICAL_REFUND_REVIEW' using errcode='55000';end if;
    if o.status<>'CONFIRMED' or g.status<>'APPROVED' or not exists(select 1 from gasbola_private.paid_mabar_payment_events where order_id=o.id and kind='MANUAL_VERIFIED') then raise exception 'ORDER_STATE' using errcode='55000';end if;
    insert into gasbola_private.paid_mabar_payment_events(club_id,order_id,amount_idr,kind,external_reference,actor_id) values(p_club,o.id,amount,'REFUND_RECORDED',reference_text,actor);
    update gasbola_private.paid_mabar_orders set status='REFUNDED',revision=revision+1 where id=o.id returning * into o;
    old_guest_status:=g.status;guest_action:='REMOVE';update public.agenda_guests set status='CANCELLED',revision=revision+1 where id=g.id returning * into g;
   end if;
  end if;
  if p_action<>'CLOSE' then outcome:=jsonb_build_object('orderId',o.id,'status',o.status,'amountIdr',o.amount_idr,'expiresAt',o.expires_at,'guestStatus',g.status,'revision',o.revision,'latePaymentPending',exists(select 1 from gasbola_private.paid_mabar_payment_events where order_id=o.id and kind='LATE_RECEIVED') and not exists(select 1 from gasbola_private.paid_mabar_payment_events where order_id=o.id and kind='LATE_REFUND_RECORDED'));end if;
  if guest_action is not null then
   insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload,result) values(actor,p_request,p_club,input,outcome);
   insert into gasbola_private.guest_status_history(club_id,agenda_id,guest_id,actor_id,request_id,previous_status,new_status,guest_revision,action) values(p_club,p_agenda,g.id,actor,p_request,old_guest_status,g.status,g.revision,guest_action);
   update public.club_agendas set revision=revision+1 where club_id=p_club and id=p_agenda;
  end if;
 end if;
 insert into gasbola_private.finance_requests(club_id,actor_id,request_id,action,payload,result) values(p_club,actor,p_request,'MABAR_'||p_action,input,outcome);
 return outcome;
end $$;
revoke all on function gasbola_private.paid_mabar_transition(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;
