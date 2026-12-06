begin;
-- Test-only replacement, rolled back at end. Production release lock never disabled.
create or replace function gasbola_private.paid_mabar_unreleased_guard() returns trigger language plpgsql set search_path='' as $$begin if tg_op='DELETE' then return old;end if;return new;end $$;
insert into auth.users(id,aud,role,email,is_anonymous) values
('19400000-0000-4000-8000-000000000001','authenticated','authenticated','paid-owner@example.invalid',false),
('19400000-0000-4000-8000-000000000002','authenticated','authenticated','paid-buyer1@example.invalid',false),
('19400000-0000-4000-8000-000000000003','authenticated','authenticated','paid-buyer2@example.invalid',false);
insert into auth.sessions(id,user_id,not_after) values
('29400000-0000-4000-8000-000000000001','19400000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29400000-0000-4000-8000-000000000002','19400000-0000-4000-8000-000000000002',now()+interval '1 hour'),
('29400000-0000-4000-8000-000000000003','19400000-0000-4000-8000-000000000003',now()+interval '1 hour');
insert into public.clubs(id,name,sport,status,workspace_kind,admission_mode) values('39400000-0000-4000-8000-000000000001','Paid Test','FUTSAL','APPROVED','REGULAR','CLOSED');
insert into public.club_memberships(club_id,user_id,role,status) values('39400000-0000-4000-8000-000000000001','19400000-0000-4000-8000-000000000001','OWNER','APPROVED');
insert into public.profiles(user_id,display_name,position) values('19400000-0000-4000-8000-000000000002','Buyer One','FW'),('19400000-0000-4000-8000-000000000003','Buyer Two','FW');
insert into public.club_agendas(id,club_id,kind,starts_at,venue,capacity,status,guest_open,guest_capacity,guest_cost_label) values('79400000-0000-4000-8000-000000000001','39400000-0000-4000-8000-000000000001','INTERNAL_MATCH',now()+interval '7 days','Test Venue',2,'OPEN',true,1,'Paid');
do $$ declare c uuid:='39400000-0000-4000-8000-000000000001'; a uuid:='79400000-0000-4000-8000-000000000001'; owner_id uuid:='19400000-0000-4000-8000-000000000001'; b1 uuid:='19400000-0000-4000-8000-000000000002'; b2 uuid:='19400000-0000-4000-8000-000000000003'; g1 uuid; g2 uuid; o1 uuid; o2 uuid; o3 uuid; o4 uuid; close_req uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); r jsonb; pay jsonb;
begin
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'session_id','29400000-0000-4000-8000-000000000001','is_anonymous',false)::text,true);
 -- A later migration requires a checked merchant before publishing. Use real
 -- submit/review functions and a distinct synthetic reviewer; never bypass the binding.
 insert into auth.users(id,aud,role,email,is_anonymous) values
 ('19400000-0000-4000-8000-000000000004','authenticated','authenticated','paid-reviewer@example.invalid',false);
 insert into auth.sessions(id,user_id,not_after) values
 ('29400000-0000-4000-8000-000000000004','19400000-0000-4000-8000-000000000004',now()+interval '1 hour');
 insert into gasbola_private.platform_admins(user_id,active) values('19400000-0000-4000-8000-000000000004',true);
 r:=public.submit_club_merchant(c,gen_random_uuid(),-1,'Synthetic paid merchant','test-paid-merchant-194');
 perform set_config('request.jwt.claim.sub','19400000-0000-4000-8000-000000000004',true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub','19400000-0000-4000-8000-000000000004','session_id','29400000-0000-4000-8000-000000000004','is_anonymous',false)::text,true);
 perform gasbola_private.review_club_merchant(c,(r->>'id')::uuid,gen_random_uuid(),'MANUALLY_CHECKED','Synthetic test review');
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'session_id','29400000-0000-4000-8000-000000000001','is_anonymous',false)::text,true);
 perform public.save_paid_mabar_draft(c,a,gen_random_uuid(),0,-1,'Paid Test',25000,1);
 r:=gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'PUBLISH','{"draftRevision":0}');if r->>'status'<>'PUBLISHED' then raise exception 'PUBLISH_FAILED';end if;
 perform set_config('request.jwt.claim.sub',b1::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b1,'session_id','29400000-0000-4000-8000-000000000002','is_anonymous',false)::text,true);
 r:=public.manage_club_agenda_guest(c,a,gen_random_uuid(),'APPLY',-1,null,'FW',null,null,null,null);g1:=(r->>'guest_id')::uuid;
 r:=gasbola_private.paid_mabar_transition(c,a,req,'BOOK',jsonb_build_object('guest',g1,'offerRevision',0));o1:=(r->>'orderId')::uuid;
 if r->>'amountIdr'<>'25000' or r->>'status'<>'AWAITING_PAYMENT' or gasbola_private.paid_mabar_transition(c,a,req,'BOOK',jsonb_build_object('guest',g1,'offerRevision',0)) is distinct from r then raise exception 'BOOK_OR_REPLAY';end if;
 begin perform gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'VERIFY',jsonb_build_object('order',o1,'amount',25000,'reference','fraud'));raise exception 'BUYER_VERIFY';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',b2::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b2,'session_id','29400000-0000-4000-8000-000000000003','is_anonymous',false)::text,true);
 r:=public.manage_club_agenda_guest(c,a,gen_random_uuid(),'APPLY',-1,null,'FW',null,null,null,null);g2:=(r->>'guest_id')::uuid;
 begin perform gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'BOOK',jsonb_build_object('guest',g2,'offerRevision',0));raise exception 'OVERBOOK';exception when object_not_in_prerequisite_state then if sqlerrm<>'RSVP_FULL' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'session_id','29400000-0000-4000-8000-000000000001','is_anonymous',false)::text,true);
 begin perform public.manage_club_agenda_guest(c,a,gen_random_uuid(),'APPROVE',0,g1,null,null,null,null,null);raise exception 'FREE_BYPASS';exception when object_not_in_prerequisite_state then if sqlerrm<>'PAID_ORDER_REQUIRED' then raise;end if;end;
 begin perform gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'VERIFY',jsonb_build_object('order',o1,'amount',1,'reference','wrong'));raise exception 'WRONG_AMOUNT';exception when invalid_parameter_value then null;end;
 pay:=gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'VERIFY',jsonb_build_object('order',o1,'amount',25000,'reference','Receipt-001'));
 if pay->>'status'<>'CONFIRMED' or pay->>'guestStatus'<>'APPROVED' then raise exception 'CONFIRM_FAILED';end if;
 begin perform public.manage_club_agenda_guest(c,a,gen_random_uuid(),'REMOVE',1,g1,null,null,null,null,null);raise exception 'REMOVE_PAID';exception when object_not_in_prerequisite_state then if sqlerrm<>'PAID_REFUND_REQUIRED' then raise;end if;end;
 r:=gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'REFUND',jsonb_build_object('order',o1,'amount',25000,'reference','Refund-001'));
 if r->>'status'<>'REFUNDED' or r->>'guestStatus'<>'CANCELLED' then raise exception 'REFUND_FAILED';end if;
 begin perform gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'REFUND',jsonb_build_object('order',o1,'amount',25000,'reference','Refund-002'));raise exception 'DOUBLE_REFUND';exception when object_not_in_prerequisite_state then null;end;
 perform set_config('request.jwt.claim.sub',b2::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b2,'session_id','29400000-0000-4000-8000-000000000003','is_anonymous',false)::text,true);
 r:=gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'BOOK',jsonb_build_object('guest',g2,'offerRevision',0));o2:=(r->>'orderId')::uuid;
 r:=gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'CANCEL',jsonb_build_object('order',o2));if r->>'status'<>'CANCELLED' then raise exception 'CANCEL_FAILED';end if;
 if (select count(*) from gasbola_private.paid_mabar_payment_events where club_id=c)<>2 or (select coalesce(sum(case when kind='MANUAL_VERIFIED' then amount_idr else -amount_idr end),0) from gasbola_private.paid_mabar_payment_events where club_id=c)<>0 or exists(select 1 from public.club_cash_entries where club_id=c) then raise exception 'LEDGER_RECONCILIATION';end if;
 -- Reapply after cancellation and expire an order in a controlled rollback fixture.
 r:=public.manage_club_agenda_guest(c,a,gen_random_uuid(),'APPLY',1,null,'FW',null,null,null,null);
 r:=gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'BOOK',jsonb_build_object('guest',g2,'offerRevision',0));o3:=(r->>'orderId')::uuid;
 begin perform gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'EXPIRE',jsonb_build_object('order',o3));raise exception 'EARLY_EXPIRY';exception when object_not_in_prerequisite_state then if sqlerrm<>'ORDER_NOT_EXPIRED' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'session_id','29400000-0000-4000-8000-000000000001','is_anonymous',false)::text,true);
 begin perform gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'CLOSE','{}');raise exception 'CLOSE_ACTIVE';exception when object_not_in_prerequisite_state then if sqlerrm<>'ACTIVE_HOLDS' then raise;end if;end;
 update gasbola_private.paid_mabar_orders set expires_at=clock_timestamp()-interval '1 minute' where id=o3;
 r:=gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'EXPIRE',jsonb_build_object('order',o3));if r->>'status'<>'EXPIRED' then raise exception 'EXPIRE_FAILED';end if;
 begin perform gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'VERIFY',jsonb_build_object('order',o3,'amount',25000,'reference','late-invalid'));raise exception 'LATE_VERIFY';exception when object_not_in_prerequisite_state then if sqlerrm<>'ORDER_STATE_OR_CAPACITY' then raise;end if;end;
 begin perform gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'LATE_REFUND',jsonb_build_object('order',o3,'amount',25000,'reference','late-refund-before'));raise exception 'REFUND_BEFORE_RECEIPT';exception when object_not_in_prerequisite_state then if sqlerrm<>'LATE_RECEIPT_REQUIRED' then raise;end if;end;
 r:=gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'LATE_RECEIVED',jsonb_build_object('order',o3,'amount',25000,'reference','Late-001'));if not (r->>'latePaymentPending')::boolean or r->>'guestStatus'<>'PENDING' then raise exception 'LATE_RECEIPT_FAILED';end if;
 perform set_config('request.jwt.claim.sub',b2::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b2,'session_id','29400000-0000-4000-8000-000000000003','is_anonymous',false)::text,true);
 begin perform gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'BOOK',jsonb_build_object('guest',g2,'offerRevision',0));raise exception 'LATE_REBOOK';exception when object_not_in_prerequisite_state then if sqlerrm<>'LATE_PAYMENT_REVIEW' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'session_id','29400000-0000-4000-8000-000000000001','is_anonymous',false)::text,true);
 r:=gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'LATE_REFUND',jsonb_build_object('order',o3,'amount',25000,'reference','Late-refund-001'));if (r->>'latePaymentPending')::boolean then raise exception 'LATE_REFUND_FAILED';end if;
 begin update gasbola_private.paid_mabar_payment_events set external_reference='tampered' where order_id=o3;raise exception 'PAYMENT_TAMPER';exception when object_not_in_prerequisite_state then if sqlerrm<>'PAYMENT_APPEND_ONLY' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',b2::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b2,'session_id','29400000-0000-4000-8000-000000000003','is_anonymous',false)::text,true);
 r:=gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'BOOK',jsonb_build_object('guest',g2,'offerRevision',0));o4:=(r->>'orderId')::uuid;if o4=o3 then raise exception 'REBOOK_ID_REUSED';end if;
 update gasbola_private.paid_mabar_orders set expires_at=clock_timestamp()-interval '1 minute' where id=o4;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'session_id','29400000-0000-4000-8000-000000000001','is_anonymous',false)::text,true);
 r:=gasbola_private.paid_mabar_transition(c,a,close_req,'CLOSE','{}');
 if r->>'status'<>'CLOSED' or gasbola_private.paid_mabar_transition(c,a,close_req,'CLOSE','{}') is distinct from r or (select status from gasbola_private.paid_mabar_orders where id=o4)<>'EXPIRED' then raise exception 'CLOSE_FAILED';end if;
 if (select count(*) from gasbola_private.paid_mabar_payment_events where club_id=c)<>4 or (select coalesce(sum(case when kind in ('MANUAL_VERIFIED','LATE_RECEIVED') then amount_idr else -amount_idr end),0) from gasbola_private.paid_mabar_payment_events where club_id=c)<>0 then raise exception 'LATE_RECONCILIATION';end if;
 perform set_config('request.jwt.claim.sub',b2::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b2,'session_id','29400000-0000-4000-8000-000000000003','is_anonymous',false)::text,true);
 begin perform gasbola_private.paid_mabar_transition(c,a,gen_random_uuid(),'BOOK',jsonb_build_object('guest',g2,'offerRevision',0));raise exception 'CLOSED_BOOKING';exception when object_not_in_prerequisite_state then if sqlerrm<>'OFFER_CLOSED' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'session_id','29400000-0000-4000-8000-000000000001','is_anonymous',false)::text,true);
 r:=public.set_agenda_state(c,a,'CLOSE',(select revision from public.club_agendas where id=a),gen_random_uuid(),'');
 if r->>'status'<>'CLOSED' then raise exception 'AGENDA_CLOSE_FAILED';end if;
end $$;
set local role authenticated;
do $$ begin begin perform gasbola_private.paid_mabar_transition(null,null,null,'PUBLISH','{}');raise exception 'PRIVATE_EXECUTE';exception when insufficient_privilege then null;end;end $$;
reset role;
select 'PASS: staged paid Mabar expiry late receipt refund rebook close' result;
rollback;