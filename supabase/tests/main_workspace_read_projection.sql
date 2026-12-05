begin;
insert into auth.users(id,aud,role,email,is_anonymous) values
('15100000-0000-4000-8000-000000000001','authenticated','authenticated','workspace-owner@example.invalid',false),
('15100000-0000-4000-8000-000000000002','authenticated','authenticated','workspace-member@example.invalid',false),
('15100000-0000-4000-8000-000000000003','authenticated','authenticated','workspace-other@example.invalid',false);
insert into auth.sessions(id,user_id,not_after) values
('25100000-0000-4000-8000-000000000001','15100000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('25100000-0000-4000-8000-000000000002','15100000-0000-4000-8000-000000000002',now()+interval '1 hour'),
('25100000-0000-4000-8000-000000000003','15100000-0000-4000-8000-000000000003',now()-interval '1 hour');
insert into public.clubs(id,name,sport,status,workspace_kind,admission_mode) values
('35100000-0000-4000-8000-000000000001','Workspace Test A','FUTSAL','APPROVED','REGULAR','CLOSED'),
('35100000-0000-4000-8000-000000000002','Workspace Test B','FUTSAL','APPROVED','REGULAR','CLOSED'),
('35100000-0000-4000-8000-000000000003','Workspace Demo','FUTSAL','APPROVED','DEMO','CLOSED');
insert into public.club_memberships(club_id,user_id,role,status) values
('35100000-0000-4000-8000-000000000001','15100000-0000-4000-8000-000000000001','OWNER','APPROVED'),
('35100000-0000-4000-8000-000000000001','15100000-0000-4000-8000-000000000002','MEMBER','APPROVED'),
('35100000-0000-4000-8000-000000000002','15100000-0000-4000-8000-000000000003','OWNER','APPROVED');
insert into public.club_players(club_id,display_name,player_number,position,status) values
('35100000-0000-4000-8000-000000000001','Visible Player',1,'FW','APPROVED'),
('35100000-0000-4000-8000-000000000001','Pending Player',2,'DF','PENDING'),
('35100000-0000-4000-8000-000000000002','Other Player',1,'GK','APPROVED'),
('35100000-0000-4000-8000-000000000003','Demo Player',1,'GK','APPROVED');
insert into public.club_agendas(club_id,kind,starts_at,venue,capacity,status) values
('35100000-0000-4000-8000-000000000001','TRAINING',now()+interval '1 day','Field A',10,'OPEN'),
('35100000-0000-4000-8000-000000000002','TRAINING',now()+interval '1 day','Field B',10,'OPEN');
set local role authenticated;
do $$declare r jsonb;
begin
 perform set_config('request.jwt.claim.sub','15100000-0000-4000-8000-000000000001',true);
 perform set_config('request.jwt.claims','{"sub":"15100000-0000-4000-8000-000000000001","session_id":"25100000-0000-4000-8000-000000000001","is_anonymous":false}',true);
 r:=public.get_workspace_read_snapshot(null);
 if r->>'contract'<>'GASBOLA_WORKSPACE_READ_V1' or jsonb_array_length(r->'clubs')<>1 or r->>'selectedClubId'<>'35100000-0000-4000-8000-000000000001' or jsonb_array_length(r->'players')<>2 or jsonb_array_length(r->'agendas')<>1 or (r->>'writeEnabled')::boolean or (r->>'demoEnabled')::boolean or (r->>'paymentEnabled')::boolean then raise exception 'OWNER_PROJECTION';end if;
 if (r->'players'->0) ? 'membership_id' then raise exception 'UNNEEDED_IDENTITY';end if;
 begin perform public.get_workspace_read_snapshot('35100000-0000-4000-8000-000000000002');raise exception 'CROSS_CLUB';exception when insufficient_privilege then null;end;
 begin perform public.get_workspace_read_snapshot('35100000-0000-4000-8000-000000000003');raise exception 'DEMO_READ';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub','15100000-0000-4000-8000-000000000002',true);
 perform set_config('request.jwt.claims','{"sub":"15100000-0000-4000-8000-000000000002","session_id":"25100000-0000-4000-8000-000000000002","is_anonymous":false}',true);
 r:=public.get_workspace_read_snapshot(null);
 if jsonb_array_length(r->'players')<>1 or r->'players'->0->>'display_name'<>'Visible Player' then raise exception 'MEMBER_SCOPE';end if;
 perform set_config('request.jwt.claim.sub','15100000-0000-4000-8000-000000000003',true);
 perform set_config('request.jwt.claims','{"sub":"15100000-0000-4000-8000-000000000003","session_id":"25100000-0000-4000-8000-000000000003","is_anonymous":false}',true);
 begin perform public.get_workspace_read_snapshot(null);raise exception 'EXPIRED_SESSION';exception when insufficient_privilege then null;end;
 if has_function_privilege('anon','public.get_workspace_read_snapshot(uuid)','EXECUTE') or has_function_privilege('service_role','public.get_workspace_read_snapshot(uuid)','EXECUTE') then raise exception 'GRANTS';end if;
end $$;
reset role;
select 'PASS: main workspace read projection scope and session security' result;
rollback;