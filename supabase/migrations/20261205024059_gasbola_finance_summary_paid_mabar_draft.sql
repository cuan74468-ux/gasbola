-- Read projections and private paid-Mabar draft; no checkout, payment or publishing.
create function gasbola_private.finance_summary(p_club uuid,p_cycle uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id'; m public.club_memberships%rowtype; manager boolean; result jsonb;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or sid is null or sid !~ '^[0-9a-fA-F-]{36}$' then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 if not exists(select 1 from auth.sessions s join auth.users u on u.id=s.user_id where s.id=sid::uuid and s.user_id=actor and not u.is_anonymous and (s.not_after is null or s.not_after>statement_timestamp())) then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 select x.* into m from public.club_memberships x join public.clubs c on c.id=x.club_id where x.club_id=p_club and x.user_id=actor and x.status='APPROVED' and c.status='APPROVED' and c.workspace_kind='REGULAR';
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 manager:=m.role in ('OWNER','TREASURER');
 if p_cycle is not null and not exists(select 1 from public.club_dues_cycles where club_id=p_club and id=p_cycle) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 with eligible as (
 select d.id,d.cycle_id,d.amount_idr,c.starts_on,c.ends_on,
 case when d.amount_idr=0 then 'FREE' when exists(select 1 from public.club_cash_entries x where x.club_id=p_club and x.due_id=d.id and x.entry_kind='DUES_PAYMENT' and not exists(select 1 from public.club_cash_entries y where y.reversal_of=x.id)) then 'PAID' else 'UNPAID' end as payment_status
 from public.club_dues d join public.club_dues_cycles c on (c.club_id,c.id)=(d.club_id,d.cycle_id)
 join public.club_players pl on (pl.club_id,pl.id)=(d.club_id,d.player_id)
 where d.club_id=p_club and (p_cycle is null or d.cycle_id=p_cycle) and (manager or pl.membership_id=m.id)
 ), totals as (
 select count(*) due_count,coalesce(sum(amount_idr::bigint),0) invoiced,coalesce(sum(amount_idr::bigint) filter(where payment_status='PAID'),0) paid,coalesce(sum(amount_idr::bigint) filter(where payment_status='UNPAID'),0) unpaid,count(*) filter(where payment_status='FREE') free_count from eligible
 ), cash as (
 select coalesce(sum(amount_idr::bigint) filter(where direction='IN'),0) cash_in,coalesce(sum(amount_idr::bigint) filter(where direction='OUT'),0) cash_out from public.club_cash_entries where club_id=p_club and (p_cycle is null or cycle_id=p_cycle) and manager
 )
 select jsonb_build_object('scope',case when manager then 'CLUB' else 'SELF' end,'cycleId',p_cycle,'dueCount',due_count,'invoiceIdr',invoiced,'paidIdr',paid,'unpaidIdr',unpaid,'freeCount',free_count,
 'cash',case when manager then jsonb_build_object('inIdr',cash_in,'outIdr',cash_out,'netIdr',cash_in-cash_out) else null end,
 'clubBalanceIdr',case when manager then (select coalesce(sum(case when direction='IN' then amount_idr::bigint else -amount_idr::bigint end),0) from public.club_cash_entries where club_id=p_club) else null end,
 'ownRecentDues',case when not manager then (select coalesce(jsonb_agg(to_jsonb(q) order by q.ends_on desc,q.id),'[]'::jsonb) from (select * from eligible order by ends_on desc,id limit 30) q) else null end) into result from totals cross join cash;
 return result;
end $$;
revoke all on function gasbola_private.finance_summary(uuid,uuid) from public,anon,authenticated;
grant execute on function gasbola_private.finance_summary(uuid,uuid) to authenticated;
create function public.get_club_finance_summary(p_club uuid,p_cycle uuid default null) returns jsonb language sql stable security invoker set search_path='' as $$select gasbola_private.finance_summary(p_club,p_cycle)$$;
revoke all on function public.get_club_finance_summary(uuid,uuid) from public,anon,authenticated;
grant execute on function public.get_club_finance_summary(uuid,uuid) to authenticated;

create table gasbola_private.paid_mabar_drafts(
 club_id uuid not null,agenda_id uuid not null,price_idr integer not null check(price_idr between 1 and 10000000),
 capacity integer not null check(capacity between 1 and 10000), title text not null check(char_length(btrim(title)) between 1 and 120),
 agenda_revision bigint not null check(agenda_revision>=0),revision bigint not null default 0 check(revision>=0),
 updated_by uuid not null references auth.users(id),updated_at timestamptz not null default now(),
 primary key(club_id,agenda_id), foreign key(club_id,agenda_id) references public.club_agendas(club_id,id)
);
create index paid_mabar_drafts_actor_idx on gasbola_private.paid_mabar_drafts(updated_by);
alter table gasbola_private.paid_mabar_drafts enable row level security;
revoke all on gasbola_private.paid_mabar_drafts from public,anon,authenticated;
create function gasbola_private.save_paid_mabar_draft(p_club uuid,p_agenda uuid,p_request uuid,p_agenda_revision bigint,p_draft_revision bigint,p_title text,p_price integer,p_capacity integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id'; a public.club_agendas%rowtype; d gasbola_private.paid_mabar_drafts%rowtype; prior gasbola_private.finance_requests%rowtype; payload jsonb; outcome jsonb;
begin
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
end $$;
revoke all on function gasbola_private.save_paid_mabar_draft(uuid,uuid,uuid,bigint,bigint,text,integer,integer) from public,anon,authenticated;
grant execute on function gasbola_private.save_paid_mabar_draft(uuid,uuid,uuid,bigint,bigint,text,integer,integer) to authenticated;
create function public.save_paid_mabar_draft(p_club uuid,p_agenda uuid,p_request uuid,p_agenda_revision bigint,p_draft_revision bigint,p_title text,p_price integer,p_capacity integer) returns jsonb language sql security invoker set search_path='' as $$select gasbola_private.save_paid_mabar_draft(p_club,p_agenda,p_request,p_agenda_revision,p_draft_revision,p_title,p_price,p_capacity)$$;
revoke all on function public.save_paid_mabar_draft(uuid,uuid,uuid,bigint,bigint,text,integer,integer) from public,anon,authenticated;
grant execute on function public.save_paid_mabar_draft(uuid,uuid,uuid,bigint,bigint,text,integer,integer) to authenticated;
