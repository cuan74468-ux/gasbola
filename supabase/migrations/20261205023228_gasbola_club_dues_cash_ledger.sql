-- Manual IDR cash ledger. Invoice amount is not cash; payments and reversals
-- are append-only entries. No provider dispatch, settlement or platform wallet.
create table public.club_dues_cycles(
 id uuid primary key default gen_random_uuid(), club_id uuid not null references public.clubs(id),
 starts_on date not null, ends_on date not null, fee_idr integer not null check(fee_idr between 0 and 10000000),
 goalkeeper_free boolean not null default false, created_by uuid references auth.users(id),
 created_at timestamptz not null default now(), unique(club_id,id), check(starts_on<=ends_on)
);
create table public.club_dues(
 id uuid primary key default gen_random_uuid(), club_id uuid not null, cycle_id uuid not null,
 player_id uuid not null, amount_idr integer not null check(amount_idr between 0 and 10000000),
 created_at timestamptz not null default now(),
 foreign key(club_id,cycle_id) references public.club_dues_cycles(club_id,id),
 foreign key(club_id,player_id) references public.club_players(club_id,id),
 unique(club_id,cycle_id,player_id), unique(club_id,cycle_id,id)
);
create table public.club_cash_entries(
 id uuid primary key default gen_random_uuid(), club_id uuid not null, cycle_id uuid not null,
 due_id uuid, direction text not null check(direction in ('IN','OUT')),
 entry_kind text not null check(entry_kind in ('DUES_PAYMENT','MANUAL_INCOME','EXPENSE','REVERSAL')),
 amount_idr integer not null check(amount_idr between 1 and 10000000),
 title text not null check(char_length(btrim(title)) between 1 and 180),
 reversal_of uuid, actor_id uuid references auth.users(id), recorded_at timestamptz not null default now(),
 foreign key(club_id,cycle_id) references public.club_dues_cycles(club_id,id),
 foreign key(club_id,cycle_id,due_id) references public.club_dues(club_id,cycle_id,id),
 unique(club_id,cycle_id,id),
 foreign key(club_id,cycle_id,reversal_of) references public.club_cash_entries(club_id,cycle_id,id),
 unique(reversal_of),
 check((entry_kind='REVERSAL')=(reversal_of is not null)),
 check(reversal_of is null or reversal_of<>id),
 check((entry_kind='DUES_PAYMENT' and due_id is not null and direction='IN') or
 (entry_kind='MANUAL_INCOME' and due_id is null and direction='IN') or
 (entry_kind='EXPENSE' and due_id is null and direction='OUT') or entry_kind='REVERSAL')
);
create table gasbola_private.finance_requests(
 club_id uuid not null references public.clubs(id), actor_id uuid not null references auth.users(id),
 request_id uuid not null, action text not null, payload jsonb not null, result jsonb not null,
 created_at timestamptz not null default now(), primary key(club_id,actor_id,request_id)
);
create index club_dues_player_idx on public.club_dues(club_id,player_id);
create index club_cash_due_idx on public.club_cash_entries(club_id,due_id) where due_id is not null;
create index club_cash_cycle_idx on public.club_cash_entries(club_id,cycle_id,recorded_at,id);
create index finance_requests_actor_idx on gasbola_private.finance_requests(actor_id);
alter table public.club_dues_cycles enable row level security;
alter table public.club_dues enable row level security;
alter table public.club_cash_entries enable row level security;
alter table gasbola_private.finance_requests enable row level security;
revoke all on public.club_dues_cycles,public.club_dues,public.club_cash_entries from public,anon,authenticated;
revoke all on gasbola_private.finance_requests from public,anon,authenticated;
grant select on public.club_dues_cycles,public.club_dues,public.club_cash_entries to authenticated;
create policy finance_cycle_read on public.club_dues_cycles for select to authenticated using(
 exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where m.club_id=club_dues_cycles.club_id and m.user_id=(select auth.uid()) and m.status='APPROVED' and m.role in ('OWNER','TREASURER') and c.status='APPROVED' and c.workspace_kind='REGULAR'));
create policy finance_due_read on public.club_dues for select to authenticated using(
 exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where m.club_id=club_dues.club_id and m.user_id=(select auth.uid()) and m.status='APPROVED' and c.status='APPROVED' and c.workspace_kind='REGULAR' and (m.role in ('OWNER','TREASURER') or exists(select 1 from public.club_players p where p.club_id=m.club_id and p.id=club_dues.player_id and p.membership_id=m.id))));
create policy finance_cash_read on public.club_cash_entries for select to authenticated using(
 exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where m.club_id=club_cash_entries.club_id and m.user_id=(select auth.uid()) and m.status='APPROVED' and c.status='APPROVED' and c.workspace_kind='REGULAR' and (m.role in ('OWNER','TREASURER') or exists(select 1 from public.club_dues d join public.club_players p on (p.club_id,p.id)=(d.club_id,d.player_id) where d.club_id=m.club_id and d.id=club_cash_entries.due_id and p.membership_id=m.id))));

create function gasbola_private.finance_append_only() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'CASH_APPEND_ONLY' using errcode='55000'; end $$;
revoke all on function gasbola_private.finance_append_only() from public,anon,authenticated;
create trigger cash_append_only before update or delete on public.club_cash_entries for each row execute function gasbola_private.finance_append_only();

create function gasbola_private.finance_mutate(p_club uuid,p_request uuid,p_action text,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); session_id_text text:=auth.jwt()->>'session_id';
 c public.clubs%rowtype; cy public.club_dues_cycles%rowtype; d public.club_dues%rowtype;
 entry public.club_cash_entries%rowtype; old_entry public.club_cash_entries%rowtype;
 prior gasbola_private.finance_requests%rowtype; pl public.club_players%rowtype;
 r jsonb; keys text[]; amount integer; title_text text; balance bigint; begin_date date; end_date date; free_gk boolean; generated integer;
begin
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
end $$;
revoke all on function gasbola_private.finance_mutate(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function gasbola_private.finance_mutate(uuid,uuid,text,jsonb) to authenticated;
create function public.manage_club_finance(p_club uuid,p_request uuid,p_action text,p_payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select gasbola_private.finance_mutate(p_club,p_request,p_action,p_payload)
$$;
revoke all on function public.manage_club_finance(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.manage_club_finance(uuid,uuid,text,jsonb) to authenticated;
