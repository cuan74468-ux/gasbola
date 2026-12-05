-- Immutable merchant identity binding for staged Open Mabar.
-- Existing release guards are unchanged. No QRIS or payment provider activation.
do $$begin
 if exists(select 1 from gasbola_private.paid_mabar_offers) or exists(select 1 from gasbola_private.paid_mabar_orders) or exists(select 1 from gasbola_private.paid_mabar_payment_events) then raise exception 'MERCHANT_BINDING_REQUIRES_EMPTY_STAGED_TABLES';end if;
end $$;

create function gasbola_private.current_checked_merchant(p_club uuid) returns gasbola_private.club_merchant_submissions
language plpgsql set search_path='' as $$
declare v gasbola_private.club_merchant_submissions%rowtype;
begin
 perform 1 from public.clubs where id=p_club and status='APPROVED' and workspace_kind='REGULAR' for update;
 if not found then raise exception 'MERCHANT_NOT_READY' using errcode='55000';end if;
 select * into v from gasbola_private.club_merchant_submissions where club_id=p_club order by revision desc limit 1;
 if not found or not exists(select 1 from gasbola_private.club_merchant_reviews r join gasbola_private.club_merchant_reference_registry x on x.provider=r.provider and x.merchant_reference=r.merchant_reference and x.club_id=r.club_id where r.submission_id=v.id and r.club_id=p_club and r.decision='MANUALLY_CHECKED') then raise exception 'MERCHANT_NOT_READY' using errcode='55000';end if;
 return v;
end $$;
revoke all on function gasbola_private.current_checked_merchant(uuid) from public,anon,authenticated,service_role;

alter table gasbola_private.paid_mabar_offers
 add column merchant_submission_id uuid not null,
 add column merchant_provider text not null check(merchant_provider='DANA_BISNIS'),
 add column merchant_reference text not null,
 add constraint paid_offer_merchant_fk foreign key(club_id,merchant_submission_id,merchant_provider,merchant_reference)
 references gasbola_private.club_merchant_submissions(club_id,id,provider,merchant_reference),
 add constraint paid_offer_snapshot_key unique(club_id,agenda_id,offer_revision,price_idr,merchant_submission_id,merchant_provider,merchant_reference);
create index paid_offer_merchant_idx on gasbola_private.paid_mabar_offers(merchant_submission_id);

alter table gasbola_private.paid_mabar_orders
 add column merchant_submission_id uuid not null,
 add column merchant_provider text not null check(merchant_provider='DANA_BISNIS'),
 add column merchant_reference text not null,
 add constraint paid_order_offer_snapshot_fk foreign key(club_id,agenda_id,offer_revision,amount_idr,merchant_submission_id,merchant_provider,merchant_reference)
 references gasbola_private.paid_mabar_offers(club_id,agenda_id,offer_revision,price_idr,merchant_submission_id,merchant_provider,merchant_reference),
 add constraint paid_order_merchant_key unique(club_id,id,amount_idr,merchant_submission_id,merchant_provider,merchant_reference);
create index paid_order_merchant_idx on gasbola_private.paid_mabar_orders(merchant_submission_id);

alter table gasbola_private.paid_mabar_payment_events
 add column merchant_submission_id uuid not null,
 add column merchant_provider text not null check(merchant_provider='DANA_BISNIS'),
 add column merchant_reference text not null,
 add constraint paid_event_merchant_fk foreign key(club_id,order_id,amount_idr,merchant_submission_id,merchant_provider,merchant_reference)
 references gasbola_private.paid_mabar_orders(club_id,id,amount_idr,merchant_submission_id,merchant_provider,merchant_reference),
 add constraint paid_event_merchant_reference_once unique(merchant_provider,merchant_reference,external_reference);
create index paid_event_merchant_idx on gasbola_private.paid_mabar_payment_events(merchant_submission_id);

-- The authoritative snapshot is derived server-side. Clients cannot choose payee.
create function gasbola_private.bind_paid_offer_merchant() returns trigger language plpgsql set search_path='' as $$
declare v gasbola_private.club_merchant_submissions%rowtype;
begin
 if tg_op='UPDATE' then
  if (new.club_id,new.agenda_id,new.offer_revision,new.title,new.price_idr,new.capacity,new.published_by,new.published_at,new.merchant_submission_id,new.merchant_provider,new.merchant_reference) is distinct from (old.club_id,old.agenda_id,old.offer_revision,old.title,old.price_idr,old.capacity,old.published_by,old.published_at,old.merchant_submission_id,old.merchant_provider,old.merchant_reference) then raise exception 'OFFER_SNAPSHOT_IMMUTABLE' using errcode='55000';end if;
  return new;
 end if;
 v:=gasbola_private.current_checked_merchant(new.club_id);
 if (new.merchant_submission_id is not null and new.merchant_submission_id<>v.id) or (new.merchant_provider is not null and new.merchant_provider<>v.provider) or (new.merchant_reference is not null and new.merchant_reference<>v.merchant_reference) then raise exception 'MERCHANT_SNAPSHOT_MISMATCH' using errcode='55000';end if;
 new.merchant_submission_id:=v.id;new.merchant_provider:=v.provider;new.merchant_reference:=v.merchant_reference;
 return new;
end $$;
revoke all on function gasbola_private.bind_paid_offer_merchant() from public,anon,authenticated,service_role;
create trigger zz_paid_offer_merchant_binding before insert or update on gasbola_private.paid_mabar_offers for each row execute function gasbola_private.bind_paid_offer_merchant();

create function gasbola_private.bind_paid_order_merchant() returns trigger language plpgsql set search_path='' as $$
declare v gasbola_private.club_merchant_submissions%rowtype; f gasbola_private.paid_mabar_offers%rowtype;
begin
 if tg_op='UPDATE' then
  if (new.id,new.club_id,new.agenda_id,new.guest_id,new.buyer_id,new.offer_revision,new.amount_idr,new.created_at,new.merchant_submission_id,new.merchant_provider,new.merchant_reference) is distinct from (old.id,old.club_id,old.agenda_id,old.guest_id,old.buyer_id,old.offer_revision,old.amount_idr,old.created_at,old.merchant_submission_id,old.merchant_provider,old.merchant_reference) then raise exception 'ORDER_SNAPSHOT_IMMUTABLE' using errcode='55000';end if;
  return new;
 end if;
 v:=gasbola_private.current_checked_merchant(new.club_id);
 select * into f from gasbola_private.paid_mabar_offers where club_id=new.club_id and agenda_id=new.agenda_id;
 if not found or f.closed_at is not null or f.merchant_submission_id<>v.id then raise exception 'OFFER_MERCHANT_STALE' using errcode='55000';end if;
 if new.offer_revision is distinct from f.offer_revision or new.amount_idr is distinct from f.price_idr or (new.merchant_submission_id is not null and new.merchant_submission_id<>f.merchant_submission_id) or (new.merchant_provider is not null and new.merchant_provider<>f.merchant_provider) or (new.merchant_reference is not null and new.merchant_reference<>f.merchant_reference) then raise exception 'MERCHANT_SNAPSHOT_MISMATCH' using errcode='55000';end if;
 new.merchant_submission_id:=f.merchant_submission_id;new.merchant_provider:=f.merchant_provider;new.merchant_reference:=f.merchant_reference;
 return new;
end $$;
revoke all on function gasbola_private.bind_paid_order_merchant() from public,anon,authenticated,service_role;
create trigger zz_paid_order_merchant_binding before insert or update on gasbola_private.paid_mabar_orders for each row execute function gasbola_private.bind_paid_order_merchant();

create function gasbola_private.bind_paid_event_merchant() returns trigger language plpgsql set search_path='' as $$
declare o gasbola_private.paid_mabar_orders%rowtype;
begin
 select * into o from gasbola_private.paid_mabar_orders where club_id=new.club_id and id=new.order_id;
 if not found or new.amount_idr is distinct from o.amount_idr or (new.merchant_submission_id is not null and new.merchant_submission_id<>o.merchant_submission_id) or (new.merchant_provider is not null and new.merchant_provider<>o.merchant_provider) or (new.merchant_reference is not null and new.merchant_reference<>o.merchant_reference) then raise exception 'MERCHANT_SNAPSHOT_MISMATCH' using errcode='55000';end if;
 new.merchant_submission_id:=o.merchant_submission_id;new.merchant_provider:=o.merchant_provider;new.merchant_reference:=o.merchant_reference;
 new.external_reference:=lower(btrim(new.external_reference));
 return new;
end $$;
revoke all on function gasbola_private.bind_paid_event_merchant() from public,anon,authenticated,service_role;
create trigger zz_paid_event_merchant_binding before insert on gasbola_private.paid_mabar_payment_events for each row execute function gasbola_private.bind_paid_event_merchant();
