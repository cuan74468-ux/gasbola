-- Staged paid Mabar transaction engine. No exposed RPC; hard release guards remain.
alter table gasbola_private.paid_mabar_orders
 add column status text not null default 'AWAITING_PAYMENT' check(status in ('AWAITING_PAYMENT','CONFIRMED','EXPIRED','CANCELLED','REFUNDED')),
 add column expires_at timestamptz not null default now()+interval '15 minutes',
 add column revision bigint not null default 0 check(revision>=0);
alter table gasbola_private.paid_mabar_orders drop constraint paid_mabar_orders_club_id_agenda_id_guest_id_key;
create unique index paid_mabar_one_active_order on gasbola_private.paid_mabar_orders(club_id,agenda_id,guest_id) where status in ('AWAITING_PAYMENT','CONFIRMED');
create index paid_mabar_hold_idx on gasbola_private.paid_mabar_orders(club_id,agenda_id,expires_at) where status='AWAITING_PAYMENT';
create table gasbola_private.paid_mabar_offers(
 club_id uuid not null,agenda_id uuid not null,offer_revision bigint not null check(offer_revision>=0),
 title text not null,price_idr integer not null check(price_idr between 1 and 10000000),
 capacity integer not null check(capacity between 1 and 10000),
 published_by uuid not null references auth.users(id),published_at timestamptz not null default now(),
 primary key(club_id,agenda_id),
 foreign key(club_id,agenda_id) references gasbola_private.paid_mabar_drafts(club_id,agenda_id)
);
create index paid_mabar_offers_actor_idx on gasbola_private.paid_mabar_offers(published_by);
alter table gasbola_private.paid_mabar_offers enable row level security;
revoke all on gasbola_private.paid_mabar_offers from public,anon,authenticated,service_role;
create trigger paid_mabar_offers_unreleased before insert or update or delete on gasbola_private.paid_mabar_offers for each row execute function gasbola_private.paid_mabar_unreleased_guard();

-- Count unexpired holds exactly once, along with present members and approved guests.
create function gasbola_private.paid_mabar_seat_room(p_club uuid,p_agenda uuid,p_position text,p_capacity integer,p_gk integer,p_exclude_order uuid) returns boolean
language sql volatile set search_path='' as $$
 select count(*)<p_capacity and (p_gk is null or case when p_position='GK' then count(*) filter(where pos='GK')<p_gk else count(*) filter(where pos is distinct from 'GK')<p_capacity-p_gk end)
 from (
 select coalesce(a.position,p.position) pos from public.agenda_attendance a join public.club_players p on (p.club_id,p.id)=(a.club_id,a.player_id) where a.club_id=p_club and a.agenda_id=p_agenda and a.status='PRESENT'
 union all select g.position from public.agenda_guests g where g.club_id=p_club and g.agenda_id=p_agenda and g.status='APPROVED'
 union all select g.position from gasbola_private.paid_mabar_orders o join public.agenda_guests g on (g.club_id,g.agenda_id,g.id)=(o.club_id,o.agenda_id,o.guest_id) where o.club_id=p_club and o.agenda_id=p_agenda and o.status='AWAITING_PAYMENT' and o.expires_at>clock_timestamp() and o.id is distinct from p_exclude_order
 ) occupied
$$;
revoke all on function gasbola_private.paid_mabar_seat_room(uuid,uuid,text,integer,integer,uuid) from public,anon,authenticated,service_role;
-- Existing sporting writers call this under their existing agenda lock.
create or replace function gasbola_private.attendance_room(p_club uuid,p_agenda uuid,p_position text,p_capacity integer,p_gk integer) returns boolean
language sql volatile set search_path='' as $$select gasbola_private.paid_mabar_seat_room(p_club,p_agenda,p_position,p_capacity,p_gk,null)$$;

-- Defense in depth against legacy/free guest approval, withdrawal or position changes.
create function gasbola_private.paid_mabar_guest_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare c uuid; a uuid; g uuid; confirmed boolean; held boolean;
begin
 if tg_op='DELETE' then c:=old.club_id;a:=old.agenda_id;g:=old.id;else c:=new.club_id;a:=new.agenda_id;g:=new.id;end if;
 if not exists(select 1 from gasbola_private.paid_mabar_offers where club_id=c and agenda_id=a) then if tg_op='DELETE' then return old;else return new;end if;end if;
 select exists(select 1 from gasbola_private.paid_mabar_orders where club_id=c and agenda_id=a and guest_id=g and status='CONFIRMED'),exists(select 1 from gasbola_private.paid_mabar_orders where club_id=c and agenda_id=a and guest_id=g and status='AWAITING_PAYMENT' and expires_at>clock_timestamp()) into confirmed,held;
 if tg_op='DELETE' then raise exception 'PAID_GUEST_IMMUTABLE' using errcode='55000';end if;
 if new.status='APPROVED' and not confirmed then raise exception 'PAID_ORDER_REQUIRED' using errcode='55000';end if;
 if confirmed and new.status<>'APPROVED' then raise exception 'PAID_REFUND_REQUIRED' using errcode='55000';end if;
 if held and new.status<>'PENDING' then raise exception 'PAID_HOLD_ACTIVE' using errcode='55000';end if;
 if tg_op='UPDATE' and (confirmed or held) and (new.position is distinct from old.position or new.user_id is distinct from old.user_id or new.club_id is distinct from old.club_id or new.agenda_id is distinct from old.agenda_id) then raise exception 'PAID_GUEST_IMMUTABLE' using errcode='55000';end if;
 return new;
end $$;
revoke all on function gasbola_private.paid_mabar_guest_guard() from public,anon,authenticated,service_role;
create trigger paid_mabar_guest_guard before insert or update or delete on public.agenda_guests for each row execute function gasbola_private.paid_mabar_guest_guard();
-- Freeze material agenda terms while a staged offer exists; no production offer exists.
create function gasbola_private.paid_mabar_agenda_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from gasbola_private.paid_mabar_offers where club_id=old.club_id and agenda_id=old.id) and
 (new.status,new.archived_at,new.starts_at,new.venue,new.kind,new.capacity,new.goalkeeper_capacity,new.guest_capacity,new.guest_open) is distinct from
 (old.status,old.archived_at,old.starts_at,old.venue,old.kind,old.capacity,old.goalkeeper_capacity,old.guest_capacity,old.guest_open)
 then raise exception 'PAID_OFFER_TERMS_LOCKED' using errcode='55000';end if;
 return new;
end $$;
revoke all on function gasbola_private.paid_mabar_agenda_guard() from public,anon,authenticated,service_role;
create trigger paid_mabar_agenda_guard before update on public.club_agendas for each row execute function gasbola_private.paid_mabar_agenda_guard();

-- Private invoker function, not granted to client or service roles. Release guard
-- blocks all persistence until separate reviewed activation migration.
create function gasbola_private.paid_mabar_transition(p_club uuid,p_agenda uuid,p_request uuid,p_action text,p_payload jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare actor uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id'; a public.club_agendas%rowtype; d gasbola_private.paid_mabar_drafts%rowtype; f gasbola_private.paid_mabar_offers%rowtype; o gasbola_private.paid_mabar_orders%rowtype; g public.agenda_guests%rowtype; m public.club_memberships%rowtype; prior gasbola_private.finance_requests%rowtype; outcome jsonb; input jsonb; keys text[]; reference_text text; amount integer; occupied integer; old_guest_status text; guest_action text;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or sid is null or sid !~ '^[0-9a-fA-F-]{36}$' then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 perform 1 from auth.sessions s join auth.users u on u.id=s.user_id where s.id=sid::uuid and s.user_id=actor and not u.is_anonymous and (s.not_after is null or s.not_after>clock_timestamp()) for share of s,u;
 if not found then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 if p_request is null or p_action is null or jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>4096 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 keys:=case p_action when 'PUBLISH' then array['draftRevision'] when 'BOOK' then array['guest','offerRevision'] when 'VERIFY' then array['order','amount','reference'] when 'REFUND' then array['order','amount','reference'] when 'CANCEL' then array['order'] else null end;
 if keys is null or not(p_payload ?& keys) or p_payload-keys<>'{}'::jsonb or exists(select 1 from jsonb_each(p_payload) e where e.value='null'::jsonb) then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' and workspace_kind='REGULAR' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into m from public.club_memberships where club_id=p_club and user_id=actor for share;
 if p_action='PUBLISH' and (m.status is distinct from 'APPROVED' or m.role is distinct from 'OWNER') then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if p_action in ('VERIFY','REFUND') and (m.status is distinct from 'APPROVED' or m.role not in ('OWNER','TREASURER')) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into a from public.club_agendas where club_id=p_club and id=p_agenda for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if p_action='BOOK' then
  select * into g from public.agenda_guests where club_id=p_club and agenda_id=p_agenda and id=(p_payload->>'guest')::uuid and user_id=actor for update;
  if not found or exists(select 1 from public.club_memberships where club_id=p_club and user_id=actor and status not in ('REJECTED','INACTIVE')) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 elsif p_action in ('VERIFY','REFUND','CANCEL') then
  select * into o from gasbola_private.paid_mabar_orders where club_id=p_club and agenda_id=p_agenda and id=(p_payload->>'order')::uuid for update;
  if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
  if p_action='CANCEL' and actor<>o.buyer_id and (m.status is distinct from 'APPROVED' or m.role not in ('OWNER','TREASURER')) then raise exception 'FORBIDDEN' using errcode='42501';end if;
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
  if p_action='BOOK' then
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
   if p_action='VERIFY' then
    if o.status<>'AWAITING_PAYMENT' or o.expires_at<=clock_timestamp() or g.status<>'PENDING' or exists(select 1 from public.club_memberships where club_id=p_club and user_id=o.buyer_id and status not in ('REJECTED','INACTIVE')) or not gasbola_private.paid_mabar_seat_room(p_club,p_agenda,g.position,a.capacity,a.goalkeeper_capacity,o.id) then raise exception 'ORDER_STATE_OR_CAPACITY' using errcode='55000';end if;
    insert into gasbola_private.paid_mabar_payment_events(club_id,order_id,amount_idr,kind,external_reference,actor_id) values(p_club,o.id,amount,'MANUAL_VERIFIED',reference_text,actor);
    update gasbola_private.paid_mabar_orders set status='CONFIRMED',revision=revision+1 where id=o.id returning * into o;
    old_guest_status:=g.status;guest_action:='APPROVE';update public.agenda_guests set status='APPROVED',revision=revision+1 where id=g.id returning * into g;
   else
    if o.status<>'CONFIRMED' or g.status<>'APPROVED' or not exists(select 1 from gasbola_private.paid_mabar_payment_events where order_id=o.id and kind='MANUAL_VERIFIED') then raise exception 'ORDER_STATE' using errcode='55000';end if;
    insert into gasbola_private.paid_mabar_payment_events(club_id,order_id,amount_idr,kind,external_reference,actor_id) values(p_club,o.id,amount,'REFUND_RECORDED',reference_text,actor);
    update gasbola_private.paid_mabar_orders set status='REFUNDED',revision=revision+1 where id=o.id returning * into o;
    old_guest_status:=g.status;guest_action:='REMOVE';update public.agenda_guests set status='CANCELLED',revision=revision+1 where id=g.id returning * into g;
   end if;
  end if;
  outcome:=jsonb_build_object('orderId',o.id,'status',o.status,'amountIdr',o.amount_idr,'expiresAt',o.expires_at,'guestStatus',g.status,'revision',o.revision);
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
