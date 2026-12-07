-- Isolated synthetic fixture; no production records.
BEGIN;
INSERT INTO auth.users(id,aud,role,email) VALUES
('17100000-0000-4000-8000-000000000001','authenticated','authenticated','invite-owner@example.invalid'),
('17100000-0000-4000-8000-000000000002','authenticated','authenticated','invite-member@example.invalid');
INSERT INTO auth.sessions(id,user_id,not_after) SELECT md5('invite-ci:'||id::text)::uuid,id,now()+interval '1 hour' FROM auth.users WHERE id::text LIKE '17100000-%';
INSERT INTO public.profiles(user_id,display_name) VALUES
('17100000-0000-4000-8000-000000000001','Synthetic owner'),
('17100000-0000-4000-8000-000000000002','Synthetic member');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind,admission_mode) VALUES('27100000-0000-4000-8000-000000000001','Invite test','FUTSAL','APPROVED','REGULAR','OPEN');
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES('37100000-0000-4000-8000-000000000001','27100000-0000-4000-8000-000000000001','17100000-0000-4000-8000-000000000001','OWNER','APPROVED');
CREATE FUNCTION pg_temp.invite_actor(p uuid) RETURNS void LANGUAGE plpgsql AS $body$ BEGIN PERFORM set_config('request.jwt.claim.sub',p::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',p,'session_id',md5('invite-ci:'||p::text)::uuid,'is_anonymous',false)::text,true);END $body$;
CREATE FUNCTION pg_temp.invite_journal(n text,a jsonb,s text) RETURNS void LANGUAGE plpgsql AS $body$ DECLARE j jsonb;BEGIN j:=public.matchday_recovery_reserve(n,a);IF j->>'status' NOT IN ('PENDING',s) OR j->>'requestId' IS DISTINCT FROM a->>'p_request' THEN RAISE EXCEPTION 'RESERVE_FAILED';END IF;j:=public.matchday_recovery_execute(n,a);IF j->>'status' IS DISTINCT FROM s THEN RAISE EXCEPTION 'INVITE_JOURNAL_FAILED % %',n,j->>'status';END IF;END $body$;
SET LOCAL ROLE authenticated;
DO $body$
DECLARE owner_id uuid:='17100000-0000-4000-8000-000000000001'; member_id uuid:='17100000-0000-4000-8000-000000000002'; c uuid:='27100000-0000-4000-8000-000000000001'; req uuid:=gen_random_uuid(); a jsonb; result jsonb; token text; old_token text; membership uuid; rev bigint;
BEGIN
 PERFORM pg_temp.invite_actor(owner_id);
 result:=public.rotate_club_invite(c,req,0,'INVITE');old_token:=result->>'code';
 IF old_token IS NULL OR char_length(old_token)<>32 THEN RAISE EXCEPTION 'ISSUE_FAILED';END IF;
 IF public.get_original_request_status(req)->>'status' IS DISTINCT FROM 'COMMITTED' THEN RAISE EXCEPTION 'RECEIPT_RECOVERY_FAILED';END IF;
 result:=public.rotate_club_invite(c,gen_random_uuid(),1,'INVITE');token:=result->>'code';
 IF token IS NULL OR token=old_token THEN RAISE EXCEPTION 'ROTATION_FAILED';END IF;
 PERFORM pg_temp.invite_actor(member_id);
 PERFORM pg_temp.invite_journal('join_club_by_invite',jsonb_build_object('p_request',gen_random_uuid(),'p_code',old_token,'p_revision',-1,'p_position','FW'),'FAILED');
 a:=jsonb_build_object('p_request',gen_random_uuid(),'p_code',token,'p_revision',-1,'p_position','FW','p_jersey',14);
 PERFORM pg_temp.invite_journal('join_club_by_invite',a,'COMMITTED');
 PERFORM pg_temp.invite_journal('join_club_by_invite',a,'COMMITTED');
 SELECT m.id INTO membership FROM public.club_memberships m WHERE m.club_id=c AND m.user_id=member_id AND m.status='PENDING';
 IF membership IS NULL OR EXISTS(SELECT 1 FROM public.clubs WHERE id=c) THEN RAISE EXCEPTION 'PENDING_SCOPE_FAILED';END IF;
 PERFORM pg_temp.invite_actor(owner_id);
 PERFORM pg_temp.invite_journal('manage_club_membership',jsonb_build_object('p_request',gen_random_uuid(),'p_club',c,'p_action','APPROVE','p_expected_revision',0,'p_member',membership),'COMMITTED');
 SELECT cl.revision INTO rev FROM public.clubs cl WHERE cl.id=c;
 PERFORM pg_temp.invite_journal('manage_club_membership',jsonb_build_object('p_request',gen_random_uuid(),'p_club',c,'p_action','CONFIGURE','p_expected_revision',rev,'p_mode','CLOSED'),'COMMITTED');
 PERFORM pg_temp.invite_actor(member_id);
 IF NOT EXISTS(SELECT 1 FROM public.club_memberships m WHERE m.id=membership AND m.status='APPROVED') THEN RAISE EXCEPTION 'MEMBER_APPROVAL_FAILED';END IF;
 PERFORM pg_temp.invite_journal('join_club_by_invite',a,'COMMITTED');
 PERFORM pg_temp.invite_journal('join_club_by_invite',jsonb_build_object('p_request',gen_random_uuid(),'p_code',token,'p_revision',-1,'p_position','FW'),'FAILED');
END $body$;
RESET ROLE;
DO $body$ BEGIN IF EXISTS(SELECT 1 FROM gasbola_private.club_invite_codes WHERE club_id='27100000-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'INVITE_NOT_REVOKED';END IF;END $body$;
SELECT 'CANONICAL_INVITATION_LIFECYCLE_PASS' status;
ROLLBACK;
