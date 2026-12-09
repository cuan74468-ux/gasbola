-- Isolated PostgreSQL only, all data rolls back.
BEGIN;
INSERT INTO auth.users(id,aud,role,email) VALUES
('16100000-0000-4000-8000-000000000001','authenticated','authenticated','onboard-owner@example.invalid'),
('16100000-0000-4000-8000-000000000002','authenticated','authenticated','onboard-member@example.invalid'),
('16100000-0000-4000-8000-000000000003','authenticated','authenticated','onboard-admin@example.invalid');
INSERT INTO auth.sessions(id,user_id,not_after) SELECT md5('onboard-ci:'||id::text)::uuid,id,now()+interval '1 hour' FROM auth.users;
INSERT INTO gasbola_private.platform_admins(user_id) VALUES('16100000-0000-4000-8000-000000000003');
CREATE FUNCTION pg_temp.actor(p uuid) RETURNS void LANGUAGE plpgsql AS $body$ BEGIN PERFORM set_config('request.jwt.claim.sub',p::text,true); PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',p,'session_id',md5('onboard-ci:'||p::text)::uuid,'is_anonymous',false)::text,true); END $body$;
CREATE FUNCTION pg_temp.route(n text,a jsonb,expected text DEFAULT 'COMMITTED') RETURNS void LANGUAGE plpgsql AS $body$ DECLARE j jsonb; BEGIN
 j:=public.matchday_recovery_reserve(n,a); IF j->>'requestId' IS DISTINCT FROM a->>'p_request' OR j->>'status' NOT IN ('PENDING',expected) THEN RAISE EXCEPTION 'RESERVATION % %',n,j; END IF;
 j:=public.matchday_recovery_execute(n,a); IF j->>'status' IS DISTINCT FROM expected THEN RAISE EXCEPTION 'DISPATCH % % expected %',n,j,expected; END IF;
END $body$;
SET LOCAL ROLE authenticated;
DO $body$
DECLARE o uuid:='16100000-0000-4000-8000-000000000001'; m uuid:='16100000-0000-4000-8000-000000000002'; admin uuid:='16100000-0000-4000-8000-000000000003'; c uuid:='26100000-0000-4000-8000-000000000001'; member_id uuid; role_id uuid:=gen_random_uuid(); a jsonb; revision bigint;
BEGIN
 PERFORM pg_temp.actor(o);
 PERFORM pg_temp.route('save_my_profile',jsonb_build_object('p_request',gen_random_uuid(),'p_revision',-1,'p_name','New Owner','p_city','City','p_position','GK'));
 a:=jsonb_build_object('p_club',c,'p_request',gen_random_uuid(),'p_name','New club','p_sport','FUTSAL','p_city','City','p_venue','Arena','p_format',5);
 PERFORM pg_temp.route('request_my_club',a);
 PERFORM pg_temp.route('request_my_club',a);
 IF NOT EXISTS(SELECT 1 FROM public.clubs WHERE id=c AND status='APPROVED' AND workspace_kind='REGULAR' AND admission_mode='CLOSED' AND NOT public_showcase) THEN RAISE EXCEPTION 'PRIVATE_BUILD_MISSING'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.club_memberships WHERE club_id=c AND user_id=o AND role='OWNER' AND status='APPROVED') THEN RAISE EXCEPTION 'IMMEDIATE_OWNER_MISSING';END IF;
 IF (SELECT count(*) FROM public.club_players WHERE club_id=c)<>1 THEN RAISE EXCEPTION 'UNEXPECTED_ROSTER';END IF;
 PERFORM pg_temp.route('review_club_request',jsonb_build_object('p_club',c,'p_request',gen_random_uuid(),'p_revision',0,'p_approve',true,'p_reason','Self approval'),'FAILED');
 PERFORM pg_temp.route('manage_club_identity',jsonb_build_object('p_club',c,'p_request',gen_random_uuid(),'p_revision',0,'p_action','EDIT','p_name','Edited club','p_city','City','p_venue','Arena','p_format',5,'p_caption','','p_primary','#175b37','p_secondary','#ffffff','p_showcase',true,'p_capacity',20,'p_reason','Initial edit'));
 PERFORM pg_temp.actor(admin);
 IF EXISTS(SELECT 1 FROM public.list_pending_club_requests(100,0) WHERE club_id=c) THEN RAISE EXCEPTION 'NEW_CLUB_IN_REVIEW_QUEUE';END IF;
 PERFORM pg_temp.route('review_club_request',jsonb_build_object('p_club',c,'p_request',gen_random_uuid(),'p_revision',1,'p_approve',true,'p_reason','Already active'),'FAILED');
 PERFORM pg_temp.actor(o);
 IF NOT EXISTS(SELECT 1 FROM public.club_memberships WHERE club_id=c AND user_id=o AND role='OWNER' AND status='APPROVED') THEN RAISE EXCEPTION 'OWNER_NOT_ACTIVE'; END IF;
 SELECT cl.revision INTO revision FROM public.clubs cl WHERE cl.id=c;
 PERFORM pg_temp.route('manage_club_membership',jsonb_build_object('p_club',c,'p_request',gen_random_uuid(),'p_action','CONFIGURE','p_expected_revision',revision,'p_mode','OPEN'));
 PERFORM pg_temp.actor(m);
 PERFORM pg_temp.route('save_my_profile',jsonb_build_object('p_request',gen_random_uuid(),'p_revision',-1,'p_name','New Member','p_city','City','p_position','FW'));
 PERFORM pg_temp.route('manage_club_membership',jsonb_build_object('p_club',c,'p_request',gen_random_uuid(),'p_action','JOIN','p_expected_revision',-1,'p_position','FW'));
 SELECT id INTO member_id FROM public.club_memberships WHERE club_id=c AND user_id=m;
 PERFORM pg_temp.route('manage_club_membership',jsonb_build_object('p_club',c,'p_request',gen_random_uuid(),'p_action','APPROVE','p_expected_revision',0,'p_member',member_id),'FAILED');
 PERFORM pg_temp.actor(o);
 PERFORM pg_temp.route('manage_club_membership',jsonb_build_object('p_club',c,'p_request',gen_random_uuid(),'p_action','APPROVE','p_expected_revision',0,'p_member',member_id));
 PERFORM pg_temp.route('manage_club_role_request',jsonb_build_object('p_club',c,'p_id',role_id,'p_request',gen_random_uuid(),'p_revision',-1,'p_action','REQUEST','p_member',member_id,'p_role','MATCH_ADMIN','p_reason','Manage games'));
 SELECT cl.revision INTO revision FROM public.clubs cl WHERE cl.id=c;
 PERFORM pg_temp.route('set_club_career_defaults',jsonb_build_object('p_club',c,'p_request',gen_random_uuid(),'p_revision',revision,'p_goals',true,'p_assists',true));
 PERFORM pg_temp.actor(admin);
 PERFORM pg_temp.route('manage_club_role_request',jsonb_build_object('p_club',c,'p_id',role_id,'p_request',gen_random_uuid(),'p_revision',0,'p_action','REVIEW','p_approve',true,'p_reason','Verified role'));
 PERFORM pg_temp.actor(m);
 IF NOT EXISTS(SELECT 1 FROM public.club_memberships WHERE id=member_id AND role='MATCH_ADMIN' AND status='APPROVED') THEN RAISE EXCEPTION 'ROLE_NOT_ACTIVE'; END IF;
 PERFORM pg_temp.route('join_club_by_invite',jsonb_build_object('p_code',repeat('F',32),'p_request',gen_random_uuid(),'p_revision',-1,'p_position','FW'),'FAILED');
 PERFORM pg_temp.route('save_club_agenda',jsonb_build_object('p_club',c,'p_agenda',gen_random_uuid(),'p_expected_revision',-1,'p_request',gen_random_uuid(),'p_kind','TRAINING','p_starts_at',now()+interval '2 days','p_venue','Arena','p_capacity',10,'p_goalkeeper_capacity',null,'p_waitlist_enabled',false,'p_player_fee',0,'p_goalkeeper_fee',0));
END $body$;
RESET ROLE;
DO $body$ BEGIN IF NOT EXISTS(SELECT 1 FROM gasbola_private.matchday_recovery_journal WHERE rpc_name='request_my_club' AND status='COMMITTED') OR NOT EXISTS(SELECT 1 FROM gasbola_private.matchday_recovery_journal WHERE rpc_name='review_club_request' AND status='FAILED') THEN RAISE EXCEPTION 'JOURNAL_HISTORY_MISSING'; END IF; END $body$;
SELECT 'BUILD_FIRST_TO_MATCHDAY_PASS' status;
ROLLBACK;
