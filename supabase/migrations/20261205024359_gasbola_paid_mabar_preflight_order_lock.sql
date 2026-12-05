-- Draft read and readiness only; paid checkout remains hard locked.
create function gasbola_private.paid_mabar_draft_detail(p_club uuid,p_agenda uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id'; d gasbola_private.paid_mabar_drafts%rowtype; a public.club_agendas%rowtype; blockers text[]:='{}'; approved integer; pending integer; present_count integer;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or sid is null or sid !~ '^[0-9a-fA-F-]{36}$' then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 if not exists(select 1 from auth.sessions s join auth.users u on u.id=s.user_id where s.id=sid::uuid and s.user_id=actor and not u.is_anonymous and (s.not_after is null or s.not_after>statement_timestamp())) then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 if not exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where m.club_id=p_club and m.user_id=actor and m.status='APPROVED' and m.role='OWNER' and c.status='APPROVED' and c.workspace_kind='REGULAR') then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into a from public.club_agendas where club_id=p_club and id=p_agenda;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into d from gasbola_private.paid_mabar_drafts where club_id=p_club and agenda_id=p_agenda;
 if not found then return jsonb_build_object('agendaId',p_agenda,'status','NO_DRAFT','agendaRevision',a.revision,'checkoutEnabled',false,'publishEnabled',false);end if;
 select count(*) filter(where status='APPROVED'),count(*) filter(where status='PENDING') into approved,pending from public.agenda_guests where club_id=p_club and agenda_id=p_agenda;
 select count(*) into present_count from public.agenda_attendance where club_id=p_club and agenda_id=p_agenda and status='PRESENT';
 if a.revision<>d.agenda_revision then blockers:=array_append(blockers,'AGENDA_CHANGED');end if;
 if a.status<>'OPEN' or a.archived_at is not null or a.starts_at<=statement_timestamp() or a.kind not in ('INTERNAL_MATCH','TRAINING') then blockers:=array_append(blockers,'AGENDA_NOT_ELIGIBLE');end if;
 if not a.guest_open then blockers:=array_append(blockers,'GUEST_REGISTRATION_CLOSED');end if;
 if d.capacity>a.capacity or d.capacity>a.guest_capacity or d.capacity+present_count>a.capacity then blockers:=array_append(blockers,'CAPACITY_REVIEW_REQUIRED');end if;
 if approved>0 or pending>0 then blockers:=array_append(blockers,'EXISTING_GUESTS_REQUIRE_RECONCILIATION');end if;
 if exists(select 1 from public.club_competitions where club_id=p_club and agenda_id=p_agenda) or exists(select 1 from public.external_match_results where club_id=p_club and agenda_id=p_agenda) or exists(select 1 from public.match_fixtures where club_id=p_club and starts_at=a.starts_at) then blockers:=array_append(blockers,'SCHEDULE_LOCKED');end if;
 return jsonb_build_object('agendaId',a.id,'status','DRAFT','title',d.title,'priceIdr',d.price_idr,'capacity',d.capacity,'revision',d.revision,'savedAgendaRevision',d.agenda_revision,'agendaRevision',a.revision,'startsAt',a.starts_at,'venue',a.venue,'guestCapacity',a.guest_capacity,'approvedGuests',approved,'pendingGuests',pending,'presentMembers',present_count,'updatedAt',d.updated_at,'preflightBlockers',to_jsonb(blockers),'agendaReady',cardinality(blockers)=0,'publishEnabled',false,'checkoutEnabled',false,'releaseBlockers',jsonb_build_array('PAYMENT_FLOW_NOT_RELEASED','ATOMIC_CAPACITY_AND_GUEST_GATE_NOT_RELEASED'));
end $$;
revoke all on function gasbola_private.paid_mabar_draft_detail(uuid,uuid) from public,anon,authenticated;
grant execute on function gasbola_private.paid_mabar_draft_detail(uuid,uuid) to authenticated;
create function public.get_paid_mabar_draft(p_club uuid,p_agenda uuid) returns jsonb language sql stable security invoker set search_path='' as $$select gasbola_private.paid_mabar_draft_detail(p_club,p_agenda)$$;
revoke all on function public.get_paid_mabar_draft(uuid,uuid) from public,anon,authenticated;
grant execute on function public.get_paid_mabar_draft(uuid,uuid) to authenticated;
-- Order contract references the original guest, never a duplicate participant.
alter table public.agenda_guests add constraint agenda_guests_paid_order_identity_key unique(club_id,agenda_id,id,user_id);
create table gasbola_private.paid_mabar_orders(
 id uuid primary key default gen_random_uuid(),club_id uuid not null,agenda_id uuid not null,guest_id uuid not null,buyer_id uuid not null,
 offer_revision bigint not null check(offer_revision>=0),amount_idr integer not null check(amount_idr between 1 and 10000000),
 created_at timestamptz not null default now(),
 foreign key(club_id,agenda_id) references gasbola_private.paid_mabar_drafts(club_id,agenda_id),
 foreign key(club_id,agenda_id,guest_id,buyer_id) references public.agenda_guests(club_id,agenda_id,id,user_id),
 unique(club_id,agenda_id,guest_id), unique(club_id,id,amount_idr)
);
create index paid_mabar_orders_buyer_idx on gasbola_private.paid_mabar_orders(buyer_id);
create table gasbola_private.paid_mabar_payment_events(
 id uuid primary key default gen_random_uuid(),club_id uuid not null,order_id uuid not null,amount_idr integer not null,
 kind text not null check(kind in ('MANUAL_VERIFIED','REFUND_RECORDED')), external_reference text not null check(char_length(btrim(external_reference)) between 3 and 120),
 actor_id uuid not null references auth.users(id),recorded_at timestamptz not null default now(),
 foreign key(club_id,order_id,amount_idr) references gasbola_private.paid_mabar_orders(club_id,id,amount_idr),
 unique(order_id,kind), unique(club_id,external_reference)
);
create index paid_mabar_payment_events_actor_idx on gasbola_private.paid_mabar_payment_events(actor_id);
alter table gasbola_private.paid_mabar_orders enable row level security;
alter table gasbola_private.paid_mabar_payment_events enable row level security;
revoke all on gasbola_private.paid_mabar_orders,gasbola_private.paid_mabar_payment_events from public,anon,authenticated,service_role;
-- Hard release lock until a later, reviewed atomic checkout/approval/refund migration.
create function gasbola_private.paid_mabar_unreleased_guard() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'PAID_MABAR_NOT_RELEASED' using errcode='55000';end $$;
revoke all on function gasbola_private.paid_mabar_unreleased_guard() from public,anon,authenticated,service_role;
create trigger paid_mabar_orders_unreleased before insert or update or delete on gasbola_private.paid_mabar_orders for each row execute function gasbola_private.paid_mabar_unreleased_guard();
create trigger paid_mabar_events_unreleased before insert or update or delete on gasbola_private.paid_mabar_payment_events for each row execute function gasbola_private.paid_mabar_unreleased_guard();
