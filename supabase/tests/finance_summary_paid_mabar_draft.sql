begin;
insert into auth.users(id,aud,role,email,is_anonymous) values
('19200000-0000-4000-8000-000000000001','authenticated','authenticated','finance-owner@example.invalid',false),
('19200000-0000-4000-8000-000000000002','authenticated','authenticated','finance-player@example.invalid',false),
('19200000-0000-4000-8000-000000000003','authenticated','authenticated','finance-other@example.invalid',false);
insert into auth.sessions(id,user_id,not_after) values
('29200000-0000-4000-8000-000000000001','19200000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29200000-0000-4000-8000-000000000002','19200000-0000-4000-8000-000000000002',now()+interval '1 hour'),
('29200000-0000-4000-8000-000000000003','19200000-0000-4000-8000-000000000003',now()+interval '1 hour');
insert into public.clubs(id,name,sport,status,workspace_kind,admission_mode) values
('39200000-0000-4000-8000-000000000001','Finance A','FUTSAL','APPROVED','REGULAR','CLOSED'),
('39200000-0000-4000-8000-000000000002','Finance B','FUTSAL','APPROVED','REGULAR','CLOSED'),
('39200000-0000-4000-8000-000000000003','Finance demo','FUTSAL','APPROVED','DEMO','CLOSED');
insert into public.club_memberships(id,club_id,user_id,role,status) values
('49200000-0000-4000-8000-000000000001','39200000-0000-4000-8000-000000000001','19200000-0000-4000-8000-000000000001','OWNER','APPROVED'),
('49200000-0000-4000-8000-000000000002','39200000-0000-4000-8000-000000000001','19200000-0000-4000-8000-000000000002','MEMBER','APPROVED'),
('49200000-0000-4000-8000-000000000003','39200000-0000-4000-8000-000000000002','19200000-0000-4000-8000-000000000003','OWNER','APPROVED');
insert into public.club_players(id,club_id,membership_id,display_name,position) values
('59200000-0000-4000-8000-000000000001','39200000-0000-4000-8000-000000000001','49200000-0000-4000-8000-000000000001','Owner','GK'),
('59200000-0000-4000-8000-000000000002','39200000-0000-4000-8000-000000000001','49200000-0000-4000-8000-000000000002','Member','FW'),
('59200000-0000-4000-8000-000000000003','39200000-0000-4000-8000-000000000001',null,'Manual','DF');
insert into public.club_agendas(id,club_id,kind,starts_at,venue,capacity,status) values
('79200000-0000-4000-8000-000000000001','39200000-0000-4000-8000-000000000001','INTERNAL_MATCH',now()+interval '7 days','Test Venue',10,'OPEN'),
('79200000-0000-4000-8000-000000000002','39200000-0000-4000-8000-000000000003','INTERNAL_MATCH',now()+interval '7 days','Demo Venue',10,'OPEN');
set local role authenticated;
select set_config('request.jwt.claim.sub','19200000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"19200000-0000-4000-8000-000000000001","session_id":"29200000-0000-4000-8000-000000000001","is_anonymous":false}',true);
do $$
declare c uuid:='39200000-0000-4000-8000-000000000001'; cy uuid; d uuid; pay uuid; exp uuid; r jsonb; q jsonb:='{"start":"2027-01-01","end":"2027-01-31","fee":20000,"goalkeeperFree":true}';
begin
 r:=public.manage_club_finance(c,'69200000-0000-4000-8000-000000000001','CREATE_CYCLE',q);cy:=(r->>'cycleId')::uuid;
 if (r->>'duesCreated')::integer<>2 or (select sum(amount_idr) from public.club_dues where cycle_id=cy)<>20000 then raise exception 'DUES_GENERATION';end if;
 if public.manage_club_finance(c,'69200000-0000-4000-8000-000000000001','CREATE_CYCLE',q) is distinct from r then raise exception 'REPLAY';end if;
 if exists(select 1 from public.club_cash_entries) then raise exception 'INVOICE_IS_NOT_CASH';end if;
 r:=public.get_club_finance_summary(c,cy);
 if r->>'scope'<>'CLUB' or (r->>'unpaidIdr')::bigint<>20000 or (r->>'freeCount')::int<>1 or (r->>'clubBalanceIdr')::bigint<>0 then raise exception 'SUMMARY_UNPAID';end if;
 r:=public.save_paid_mabar_draft(c,'79200000-0000-4000-8000-000000000001','89200000-0000-4000-8000-000000000001',0,-1,'Test Mabar',25000,8);
 if r->>'status'<>'DRAFT' or (r->>'checkoutEnabled')::boolean or r->>'revision'<>'0' then raise exception 'DRAFT_RESULT';end if;
 if public.save_paid_mabar_draft(c,'79200000-0000-4000-8000-000000000001','89200000-0000-4000-8000-000000000001',0,-1,'Test Mabar',25000,8) is distinct from r then raise exception 'DRAFT_REPLAY';end if;
 begin perform public.save_paid_mabar_draft(c,'79200000-0000-4000-8000-000000000001',gen_random_uuid(),0,-1,'Test Mabar',25000,8);raise exception 'DRAFT_STALE_ACCEPTED';exception when serialization_failure then null;end;
 begin perform public.save_paid_mabar_draft(c,'79200000-0000-4000-8000-000000000001',gen_random_uuid(),0,0,'Test Mabar',25000,11);raise exception 'DRAFT_OVERBOOK';exception when object_not_in_prerequisite_state then null;end;
 begin perform public.save_paid_mabar_draft('39200000-0000-4000-8000-000000000003','79200000-0000-4000-8000-000000000002',gen_random_uuid(),0,-1,'Demo',25000,8);raise exception 'DEMO_DRAFT_ACCEPTED';exception when insufficient_privilege then null;end;
 begin perform 1 from gasbola_private.paid_mabar_drafts;raise exception 'DRAFT_PRIVATE_READ';exception when insufficient_privilege then null;end;
 r:=public.save_paid_mabar_draft(c,'79200000-0000-4000-8000-000000000001',gen_random_uuid(),0,0,'Edited Mabar',30000,8);
 if r->>'revision'<>'1' then raise exception 'DRAFT_EDIT';end if;
 begin perform public.manage_club_finance(c,gen_random_uuid(),'CREATE_CYCLE',q);raise exception 'OVERLAP_ACCEPTED';exception when object_not_in_prerequisite_state then null;end;
 select id into d from public.club_dues where cycle_id=cy and amount_idr=20000;
 r:=public.manage_club_finance(c,gen_random_uuid(),'PAY_DUE',jsonb_build_object('due',d));pay:=(r->>'entryId')::uuid;
 if (r->>'balanceIdr')::bigint<>20000 then raise exception 'PAYMENT_BALANCE';end if;
 begin perform public.manage_club_finance(c,gen_random_uuid(),'PAY_DUE',jsonb_build_object('due',d));raise exception 'DOUBLE_PAYMENT';exception when object_not_in_prerequisite_state then null;end;
 begin perform public.manage_club_finance(c,gen_random_uuid(),'EXPENSE',jsonb_build_object('cycle',cy,'amount',25000,'title','Too much'));raise exception 'OVERDRAW';exception when object_not_in_prerequisite_state then null;end;
 r:=public.manage_club_finance(c,gen_random_uuid(),'EXPENSE',jsonb_build_object('cycle',cy,'amount',5000,'title','Venue'));exp:=(r->>'entryId')::uuid;
 begin perform public.manage_club_finance(c,gen_random_uuid(),'REVERSE',jsonb_build_object('entry',pay,'reason','Correction'));raise exception 'INSUFFICIENT_REVERSE';exception when object_not_in_prerequisite_state then null;end;
 r:=public.manage_club_finance(c,gen_random_uuid(),'REVERSE',jsonb_build_object('entry',exp,'reason','Venue correction'));
 if (r->>'balanceIdr')::bigint<>20000 then raise exception 'EXPENSE_REVERSAL';end if;
 r:=public.manage_club_finance(c,gen_random_uuid(),'REVERSE',jsonb_build_object('entry',pay,'reason','Payment correction'));
 if (r->>'balanceIdr')::bigint<>0 then raise exception 'PAYMENT_REVERSAL';end if;
 begin perform public.manage_club_finance(c,gen_random_uuid(),'REVERSE',jsonb_build_object('entry',pay,'reason','Again'));raise exception 'DOUBLE_REVERSAL';exception when object_not_in_prerequisite_state then null;end;
 r:=public.manage_club_finance(c,gen_random_uuid(),'PAY_DUE',jsonb_build_object('due',d));
 if (r->>'balanceIdr')::bigint<>20000 then raise exception 'REPAY';end if;
 r:=public.get_club_finance_summary(c,cy);
 if (r->>'paidIdr')::bigint<>20000 or (r->>'unpaidIdr')::bigint<>0 or (r->>'clubBalanceIdr')::bigint<>20000 then raise exception 'SUMMARY_REPAY';end if;
 begin perform public.manage_club_finance('39200000-0000-4000-8000-000000000003',gen_random_uuid(),'CREATE_CYCLE',q);raise exception 'DEMO_WRITE';exception when insufficient_privilege then null;end;
 begin update public.club_cash_entries set amount_idr=1 where id=pay;raise exception 'DIRECT_WRITE';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','19200000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"19200000-0000-4000-8000-000000000002","session_id":"29200000-0000-4000-8000-000000000002","is_anonymous":false}',true);
do $$ begin
 if public.get_club_finance_summary('39200000-0000-4000-8000-000000000001',null)->>'scope'<>'SELF' or public.get_club_finance_summary('39200000-0000-4000-8000-000000000001',null)->>'cash' is not null then raise exception 'MEMBER_SUMMARY_LEAK';end if;
 begin perform public.save_paid_mabar_draft('39200000-0000-4000-8000-000000000001','79200000-0000-4000-8000-000000000001',gen_random_uuid(),0,1,'No',25000,8);raise exception 'MEMBER_DRAFT_ACCEPTED';exception when insufficient_privilege then null;end;
 if (select count(*) from public.club_dues)<>1 or (select count(*) from public.club_cash_entries)<>3 then raise exception 'MEMBER_PROJECTION';end if;
 begin perform public.manage_club_finance('39200000-0000-4000-8000-000000000001',gen_random_uuid(),'PAY_DUE','{}');raise exception 'MEMBER_MUTATION';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','19200000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"19200000-0000-4000-8000-000000000003","session_id":"29200000-0000-4000-8000-000000000003","is_anonymous":false}',true);
do $$ begin
 begin perform public.get_club_finance_summary('39200000-0000-4000-8000-000000000001',null);raise exception 'CROSS_CLUB_SUMMARY';exception when insufficient_privilege then null;end;
 if exists(select 1 from public.club_cash_entries) or exists(select 1 from public.club_dues) then raise exception 'CROSS_CLUB_READ';end if;
 begin perform public.manage_club_finance('39200000-0000-4000-8000-000000000001',gen_random_uuid(),'CREATE_CYCLE','{}');raise exception 'CROSS_CLUB_WRITE';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$ begin begin update public.club_cash_entries set title='tamper';raise exception 'LEDGER_UPDATE';exception when object_not_in_prerequisite_state then null;end;end $$;
select 'PASS: finance summary and paid mabar draft' as result;
rollback;
