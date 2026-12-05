begin;
insert into auth.users(id,aud,role,email,is_anonymous) values
('19300000-0000-4000-8000-000000000001','authenticated','authenticated','mabar-owner@example.invalid',false),
('19300000-0000-4000-8000-000000000002','authenticated','authenticated','mabar-guest@example.invalid',false),
('19300000-0000-4000-8000-000000000003','authenticated','authenticated','mabar-other@example.invalid',false);
insert into auth.sessions(id,user_id,not_after) values
('29300000-0000-4000-8000-000000000001','19300000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29300000-0000-4000-8000-000000000002','19300000-0000-4000-8000-000000000002',now()+interval '1 hour'),
('29300000-0000-4000-8000-000000000003','19300000-0000-4000-8000-000000000003',now()+interval '1 hour');
insert into public.clubs(id,name,sport,status,workspace_kind,admission_mode) values
('39300000-0000-4000-8000-000000000001','Mabar A','FUTSAL','APPROVED','REGULAR','CLOSED'),
('39300000-0000-4000-8000-000000000002','Mabar B','FUTSAL','APPROVED','REGULAR','CLOSED'),
('39300000-0000-4000-8000-000000000003','Mabar Demo','FUTSAL','APPROVED','DEMO','CLOSED');
insert into public.club_memberships(club_id,user_id,role,status) values
('39300000-0000-4000-8000-000000000001','19300000-0000-4000-8000-000000000001','OWNER','APPROVED'),
('39300000-0000-4000-8000-000000000002','19300000-0000-4000-8000-000000000003','OWNER','APPROVED');
insert into public.club_agendas(id,club_id,kind,starts_at,venue,capacity,status,guest_open,guest_capacity,guest_cost_label) values
('79300000-0000-4000-8000-000000000001','39300000-0000-4000-8000-000000000001','INTERNAL_MATCH',now()+interval '7 days','Test Venue',10,'OPEN',true,8,'Gratis');
set local role authenticated;
select set_config('request.jwt.claim.sub','19300000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"19300000-0000-4000-8000-000000000001","session_id":"29300000-0000-4000-8000-000000000001","is_anonymous":false}',true);
do $$ declare c uuid:='39300000-0000-4000-8000-000000000001'; a uuid:='79300000-0000-4000-8000-000000000001'; r jsonb;
begin
 r:=public.get_paid_mabar_draft(c,a); if r->>'status'<>'NO_DRAFT' then raise exception 'EMPTY';end if;
 perform public.save_paid_mabar_draft(c,a,gen_random_uuid(),0,-1,'Mabar',25000,8);
 r:=public.get_paid_mabar_draft(c,a);
 if r->>'priceIdr'<>'25000' or not (r->>'agendaReady')::boolean or (r->>'publishEnabled')::boolean or (r->>'checkoutEnabled')::boolean then raise exception 'DRAFT_READ';end if;
 begin perform public.get_paid_mabar_draft(c,'79300000-0000-4000-8000-000000000099');raise exception 'UNKNOWN_AGENDA';exception when insufficient_privilege then null;end;
 begin perform public.get_paid_mabar_draft('39300000-0000-4000-8000-000000000003',a);raise exception 'DEMO';exception when insufficient_privilege then null;end;
 begin perform 1 from gasbola_private.paid_mabar_orders;raise exception 'PRIVATE_ORDER_READ';exception when insufficient_privilege then null;end;
end $$;
reset role;
insert into public.agenda_guests(id,club_id,agenda_id,user_id,display_name,position,status) values
('89300000-0000-4000-8000-000000000001','39300000-0000-4000-8000-000000000001','79300000-0000-4000-8000-000000000001','19300000-0000-4000-8000-000000000002','Guest','FW','PENDING');
update public.club_agendas set revision=revision+1 where id='79300000-0000-4000-8000-000000000001';
do $$ begin
 begin insert into gasbola_private.paid_mabar_orders(club_id,agenda_id,guest_id,buyer_id,offer_revision,amount_idr) values('39300000-0000-4000-8000-000000000001','79300000-0000-4000-8000-000000000001','89300000-0000-4000-8000-000000000001','19300000-0000-4000-8000-000000000002',0,25000);raise exception 'ORDER_RELEASE_BYPASS';exception when object_not_in_prerequisite_state then if sqlerrm<>'PAID_MABAR_NOT_RELEASED' then raise;end if;end;
 begin insert into gasbola_private.paid_mabar_payment_events(club_id,order_id,amount_idr,kind,external_reference,actor_id) values('39300000-0000-4000-8000-000000000001',gen_random_uuid(),25000,'MANUAL_VERIFIED','fake-1','19300000-0000-4000-8000-000000000001');raise exception 'PAYMENT_RELEASE_BYPASS';exception when object_not_in_prerequisite_state then if sqlerrm<>'PAID_MABAR_NOT_RELEASED' then raise;end if;end;
 if exists(select 1 from public.club_cash_entries) then raise exception 'CASH_SIDE_EFFECT';end if;
end $$;
set local role authenticated;
do $$ declare r jsonb;begin
 r:=public.get_paid_mabar_draft('39300000-0000-4000-8000-000000000001','79300000-0000-4000-8000-000000000001');
 if (r->>'agendaReady')::boolean or not ((r->'preflightBlockers') ?& array['AGENDA_CHANGED','EXISTING_GUESTS_REQUIRE_RECONCILIATION']) then raise exception 'STALE_GUEST_REVIEW';end if;
end $$;
select set_config('request.jwt.claim.sub','19300000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"19300000-0000-4000-8000-000000000002","session_id":"29300000-0000-4000-8000-000000000002","is_anonymous":false}',true);
do $$ begin begin perform public.get_paid_mabar_draft('39300000-0000-4000-8000-000000000001','79300000-0000-4000-8000-000000000001');raise exception 'GUEST_READ';exception when insufficient_privilege then null;end;end $$;
select set_config('request.jwt.claim.sub','19300000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"19300000-0000-4000-8000-000000000003","session_id":"29300000-0000-4000-8000-000000000003","is_anonymous":false}',true);
do $$ begin begin perform public.get_paid_mabar_draft('39300000-0000-4000-8000-000000000001','79300000-0000-4000-8000-000000000001');raise exception 'CROSS_CLUB_READ';exception when insufficient_privilege then null;end;end $$;
reset role;
select 'PASS: paid mabar preflight and hard release lock' as result;
rollback;