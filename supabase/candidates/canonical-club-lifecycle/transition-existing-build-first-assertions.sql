-- Append to existing build-first transaction before ROLLBACK. No new accounts, clubs or schedules.
ALTER TABLE public.clubs DROP CONSTRAINT clubs_status_check;
ALTER TABLE public.clubs ADD CONSTRAINT clubs_status_check CHECK (status IN ('PENDING','APPROVED','REJECTED','ARCHIVED','SUSPENDED'));
GRANT EXECUTE ON FUNCTION public.transition_platform_club(uuid,uuid,bigint,text,text),gasbola_private.transition_platform_club(uuid,uuid,bigint,text,text),public.get_suspended_club_history(uuid,text,integer,integer),gasbola_private.suspended_club_history(uuid,text,integer,integer),public.get_platform_club_suspension_preflight(uuid),gasbola_private.platform_club_suspension_preflight(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_club_profile(uuid) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION gasbola_private.club_gallery(uuid,text,uuid,integer,text,text),public.club_gallery(uuid,text,uuid,integer,text,text),gasbola_private.public_club_gallery(uuid),public.public_club_gallery(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.store_validated_club_gallery(uuid,uuid,uuid,uuid,text,text) TO service_role;
-- Exercise the defense-in-depth trigger even for SQL running with table privileges.
CREATE FUNCTION pg_temp.assert_suspended_fence(c uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
BEGIN
 BEGIN
  UPDATE public.club_agendas SET venue=venue WHERE club_id=c;
  RAISE EXCEPTION 'FENCE_UPDATE_ACCEPTED';
 EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM IS DISTINCT FROM 'CLUB_SUSPENDED_READ_ONLY' THEN RAISE; END IF; END;
 BEGIN
  DELETE FROM public.club_agendas WHERE club_id=c;
  RAISE EXCEPTION 'FENCE_DELETE_ACCEPTED';
 EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM IS DISTINCT FROM 'CLUB_SUSPENDED_READ_ONLY' THEN RAISE; END IF; END;
 BEGIN
  INSERT INTO public.club_memberships SELECT * FROM public.club_memberships WHERE club_id=c AND role='OWNER';
  RAISE EXCEPTION 'FENCE_INSERT_ACCEPTED';
 EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM IS DISTINCT FROM 'CLUB_SUSPENDED_READ_ONLY' THEN RAISE; END IF; END;
 BEGIN
  UPDATE public.clubs SET public_showcase=true WHERE id=c;
  RAISE EXCEPTION 'FENCE_PUBLICATION_ACCEPTED';
 EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM IS DISTINCT FROM 'CLUB_SUSPENDED_READ_ONLY' THEN RAISE; END IF; END;
END $body$;
REVOKE ALL ON FUNCTION pg_temp.assert_suspended_fence(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pg_temp.assert_suspended_fence(uuid) TO authenticated;
SET LOCAL ROLE authenticated;
DO $test$
DECLARE o uuid:='16100000-0000-4000-8000-000000000001'; m uuid:='16100000-0000-4000-8000-000000000002'; adm uuid:='16100000-0000-4000-8000-000000000003'; c uuid:='26100000-0000-4000-8000-000000000001'; rev bigint; agenda uuid; agenda_rev bigint; suspend_req uuid:=gen_random_uuid(); reactivate_req uuid:=gen_random_uuid(); r jsonb; a jsonb; receipt jsonb; reactivation jsonb; audit_page jsonb; audit_offset integer:=0; audit_total integer; audit_seen integer:=0;
BEGIN
 PERFORM pg_temp.actor(o);
 SELECT cl.revision INTO rev FROM public.clubs cl WHERE cl.id=c;
 BEGIN PERFORM public.transition_platform_club(c,suspend_req,rev,'SUSPEND','Owner cannot suspend'); RAISE EXCEPTION 'OWNER_TRANSITION_ACCEPTED'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM pg_temp.actor(adm);
 BEGIN
  PERFORM public.transition_platform_club(c,suspend_req,rev,'SUSPEND','Open agenda review');
  RAISE EXCEPTION 'OPEN_AGENDA_SUSPEND_ACCEPTED';
 EXCEPTION WHEN object_not_in_prerequisite_state THEN IF SQLERRM IS DISTINCT FROM 'OBLIGATIONS_REVIEW_REQUIRED' THEN RAISE; END IF; END;
 PERFORM pg_temp.actor(o);
 SELECT ag.id,ag.revision INTO STRICT agenda,agenda_rev FROM public.club_agendas ag WHERE ag.club_id=c AND ag.status='OPEN';
 PERFORM pg_temp.route('set_agenda_state',jsonb_build_object('p_club',c,'p_agenda',agenda,'p_action','CLOSE','p_expected_revision',agenda_rev,'p_request',gen_random_uuid(),'p_reason','Completed agenda'));
 SELECT cl.revision INTO rev FROM public.clubs cl WHERE cl.id=c;
 r:=public.rotate_club_invite(c,gen_random_uuid(),rev,'INVITE');
 IF r->>'code' IS NULL THEN RAISE EXCEPTION 'INVITE_NOT_ISSUED'; END IF;
 SELECT cl.revision INTO rev FROM public.clubs cl WHERE cl.id=c;
 a:=jsonb_build_object('p_club',c,'p_request',gen_random_uuid(),'p_revision',rev,'p_goals',false,'p_assists',true);
 r:=public.matchday_recovery_reserve('set_club_career_defaults',a);
 IF r->>'status' IS DISTINCT FROM 'PENDING' THEN RAISE EXCEPTION 'RECOVERY_RESERVE_FAILED'; END IF;
 PERFORM pg_temp.actor(adm);
 r:=public.get_platform_club_suspension_preflight(c);
 IF r->'obligations'->>'pendingRecovery' IS DISTINCT FROM '1' OR r->'obligations'->>'pendingUnscopedClubRecovery' IS DISTINCT FROM '0' THEN RAISE EXCEPTION 'RECOVERY_SCOPE_MISMATCH: %',r; END IF;
 BEGIN
  PERFORM public.transition_platform_club(c,suspend_req,rev,'SUSPEND','Pending recovery review');
  RAISE EXCEPTION 'PENDING_RECOVERY_SUSPEND_ACCEPTED';
 EXCEPTION WHEN object_not_in_prerequisite_state THEN IF SQLERRM IS DISTINCT FROM 'OBLIGATIONS_REVIEW_REQUIRED' THEN RAISE; END IF; END;
 PERFORM pg_temp.actor(o);
 r:=public.matchday_recovery_execute('set_club_career_defaults',a);
 IF r->>'status' IS DISTINCT FROM 'COMMITTED' THEN RAISE EXCEPTION 'RECOVERY_NOT_COMMITTED'; END IF;
 SELECT cl.revision INTO rev FROM public.clubs cl WHERE cl.id=c;
 PERFORM pg_temp.actor(adm);
 BEGIN PERFORM public.transition_platform_club(c,suspend_req,rev-1,'SUSPEND','Stale request'); RAISE EXCEPTION 'STALE_TRANSITION_ACCEPTED'; EXCEPTION WHEN serialization_failure THEN NULL; END;
 -- Existing owner adds a private thumbnail, then explicitly publishes it.
 PERFORM pg_temp.actor(o);
 -- Real 8x8 JPEG fixture. Raw client ADD must never bypass the decoder worker.
 BEGIN PERFORM public.club_gallery(c,'ADD',c,0,'Klub','/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCcgDJb/9k='); RAISE EXCEPTION 'UNVALIDATED_GALLERY_ADD'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM IS DISTINCT FROM 'VALIDATED_UPLOAD_REQUIRED' THEN RAISE; END IF; END;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE (n.nspname,p.proname) IN (('gasbola_private','club_gallery_core'),('public','store_validated_club_gallery')) AND has_function_privilege('authenticated',p.oid,'EXECUTE')) THEN RAISE EXCEPTION 'GALLERY_WORKER_ACL'; END IF;
 EXECUTE 'SET LOCAL ROLE service_role';
 BEGIN PERFORM public.store_validated_club_gallery(o,gen_random_uuid(),c,c,'Klub','/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCcgDJb/9k='); RAISE EXCEPTION 'GALLERY_INVALID_WORKER_SESSION'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.store_validated_club_gallery(m,md5('onboard-ci:'||m::text)::uuid,c,c,'Klub','/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCcgDJb/9k='); RAISE EXCEPTION 'GALLERY_MEMBER_WORKER_WRITE'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 r:=public.store_validated_club_gallery(o,md5('onboard-ci:'||o::text)::uuid,c,c,'Klub','/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCcgDJb/9k=');
 EXECUTE 'SET LOCAL ROLE authenticated';
 PERFORM pg_temp.actor(o);
 IF r->'rows'->0->>'published' IS DISTINCT FROM 'false' OR jsonb_array_length(public.public_club_gallery(c))<>0 THEN RAISE EXCEPTION 'GALLERY_PRIVATE_DEFAULT'; END IF;
 PERFORM pg_temp.actor(m);
 IF jsonb_array_length(public.club_gallery(c,'LIST',NULL,NULL,NULL,NULL)->'rows')<>0 THEN RAISE EXCEPTION 'GALLERY_DRAFT_LEAK'; END IF;
 BEGIN PERFORM public.club_gallery(c,'PUBLISH',c,1,NULL,NULL); RAISE EXCEPTION 'MEMBER_GALLERY_PUBLISH'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM pg_temp.actor(o);
 r:=public.club_gallery(c,'PUBLISH',c,1,NULL,NULL);
 IF jsonb_array_length(public.public_club_gallery(c))<>1 THEN RAISE EXCEPTION 'GALLERY_PUBLISH_FAILED'; END IF;
 EXECUTE 'SET LOCAL ROLE anon';
 r:=public.get_public_club_profile(c);
 IF r->'club'->>'name' IS DISTINCT FROM 'Edited club' OR jsonb_array_length(r->'photos')<>1 OR (SELECT count(*) FROM jsonb_object_keys(r->'club'))<>5 OR (SELECT count(*) FROM jsonb_object_keys(r->'photos'->0))<>3 THEN RAISE EXCEPTION 'ANON_PUBLIC_PROJECTION'; END IF;
 IF has_function_privilege('anon','public.club_gallery(uuid,text,uuid,integer,text,text)','EXECUTE') OR EXISTS(SELECT 1 FROM pg_catalog.pg_class gc JOIN pg_catalog.pg_namespace gn ON gn.oid=gc.relnamespace WHERE gn.nspname='gasbola_private' AND gc.relname='club_gallery_assets' AND has_table_privilege('anon',gc.oid,'SELECT')) THEN RAISE EXCEPTION 'ANON_GALLERY_ACL'; END IF;
 BEGIN EXECUTE 'SELECT count(*) FROM gasbola_private.club_gallery_assets'; RAISE EXCEPTION 'ANON_DIRECT_GALLERY_READ'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF public.get_public_club_profile('00000000-0000-4000-8000-000000000000')->'club' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'UNKNOWN_PUBLIC_CLUB'; END IF;
 EXECUTE 'SET LOCAL ROLE authenticated';
 PERFORM pg_temp.actor(adm);
 -- Existing build-first owner explicitly opted into discovery before suspension.
 IF NOT EXISTS(SELECT 1 FROM public.discover_clubs('Edited club',NULL,'City',100,0) WHERE club_id=c) THEN RAISE EXCEPTION 'PRE_SUSPEND_SHOWCASE_MISSING'; END IF;
 receipt:=public.transition_platform_club(c,suspend_req,rev,'SUSPEND','Verified review');
 IF receipt->>'status' IS DISTINCT FROM 'SUSPENDED' OR receipt->>'revision' IS DISTINCT FROM (rev+1)::text OR receipt->>'publicShowcase' IS DISTINCT FROM 'false' OR receipt->>'admissionMode' IS DISTINCT FROM 'CLOSED' OR receipt->>'invitesRevoked' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'SUSPEND_RECEIPT: %',receipt; END IF;
 IF public.transition_platform_club(c,suspend_req,rev,'SUSPEND','Verified review') IS DISTINCT FROM receipt THEN RAISE EXCEPTION 'TRANSITION_REPLAY'; END IF;
 BEGIN PERFORM public.transition_platform_club(c,suspend_req,rev,'SUSPEND','Changed reason'); RAISE EXCEPTION 'REPLAY_CONFLICT_ACCEPTED'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 IF public.get_platform_control('overview')->'counts'->>'suspendedClubs' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'SUSPENDED_COUNT_MISSING'; END IF;
 PERFORM pg_temp.assert_suspended_fence(c);
 IF jsonb_array_length(public.public_club_gallery(c))<>0 THEN RAISE EXCEPTION 'SUSPENDED_GALLERY_LEAK'; END IF;
 EXECUTE 'SET LOCAL ROLE anon';
 r:=public.get_public_club_profile(c);
 IF r->'club' IS DISTINCT FROM 'null'::jsonb OR r->'photos' IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'ANON_SUSPENDED_LEAK'; END IF;
 EXECUTE 'SET LOCAL ROLE authenticated';
 IF EXISTS(SELECT 1 FROM public.discover_clubs('Edited club',NULL,'City',100,0) WHERE club_id=c) THEN RAISE EXCEPTION 'SUSPENDED_CLUB_DISCOVERABLE'; END IF;
 PERFORM pg_temp.actor(m);
 r:=public.get_suspended_club_history(c,'overview',20,0);
 IF r->>'status' IS DISTINCT FROM 'SUSPENDED' OR r->>'readOnly' IS DISTINCT FROM 'true' OR r->>'role' IS DISTINCT FROM 'MATCH_ADMIN' OR gasbola_private.is_approved_member(c) THEN RAISE EXCEPTION 'SUSPENDED_MEMBER_SCOPE'; END IF;
 BEGIN PERFORM public.matchday_recovery_reserve('set_agenda_state',jsonb_build_object('p_club',c,'p_agenda',agenda,'p_action','REOPEN','p_expected_revision',agenda_rev+1,'p_request',gen_random_uuid(),'p_reason','Denied while suspended')); RAISE EXCEPTION 'SUSPENDED_SPORTING_RESERVE_ACCEPTED'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM pg_temp.actor(adm);
 reactivation:=public.transition_platform_club(c,reactivate_req,rev+1,'REACTIVATE','Verified reactivation');
 IF reactivation->>'status' IS DISTINCT FROM 'APPROVED' OR reactivation->>'revision' IS DISTINCT FROM (rev+2)::text OR reactivation->>'admissionMode' IS DISTINCT FROM 'CLOSED' OR reactivation->>'publicShowcase' IS DISTINCT FROM 'false' OR reactivation->>'invitesRevoked' IS DISTINCT FROM '0' THEN RAISE EXCEPTION 'REACTIVATION_RECEIPT: %',reactivation; END IF;
 IF public.transition_platform_club(c,reactivate_req,rev+1,'REACTIVATE','Verified reactivation') IS DISTINCT FROM reactivation THEN RAISE EXCEPTION 'REACTIVATION_REPLAY'; END IF;
 IF public.get_platform_control('overview')->'counts'->>'suspendedClubs' IS DISTINCT FROM '0' THEN RAISE EXCEPTION 'REACTIVATED_COUNT_MISMATCH'; END IF;
 IF EXISTS(SELECT 1 FROM public.discover_clubs('Edited club',NULL,'City',100,0) WHERE club_id=c) THEN RAISE EXCEPTION 'REACTIVATION_RESTORED_OLD_CONSENT'; END IF;
 LOOP
  audit_page:=public.get_platform_control('audit',audit_offset,20);
  audit_total:=(audit_page->>'total')::integer;
  SELECT audit_seen+count(*)::integer INTO audit_seen FROM jsonb_array_elements(audit_page->'rows') x WHERE x->>'source'='ADMIN_CLUB' AND ((x->>'request_id'=suspend_req::text AND x->>'operation'='PLATFORM_CLUB_SUSPEND') OR (x->>'request_id'=reactivate_req::text AND x->>'operation'='PLATFORM_CLUB_REACTIVATE'));
  audit_offset:=audit_offset+20;
  EXIT WHEN audit_offset>=audit_total;
 END LOOP;
 IF audit_seen<>2 THEN RAISE EXCEPTION 'LIFECYCLE_AUDIT_PROJECTION_MISSING'; END IF;
 PERFORM pg_temp.actor(o);
 IF NOT EXISTS(SELECT 1 FROM public.clubs WHERE id=c AND status='APPROVED' AND admission_mode='CLOSED' AND NOT public_showcase) OR NOT EXISTS(SELECT 1 FROM public.club_agendas WHERE id=agenda AND status='CLOSED') OR NOT gasbola_private.is_approved_member(c) THEN RAISE EXCEPTION 'REACTIVATION_HISTORY_LOST'; END IF;
 -- A new explicit owner decision, through the existing canonical identity command, is required.
 PERFORM pg_temp.actor(m);
 BEGIN
  PERFORM pg_temp.route('manage_club_identity',jsonb_build_object('p_club',c,'p_request',gen_random_uuid(),'p_revision',rev+2,'p_action','EDIT','p_name','Edited club','p_city','City','p_venue','Arena','p_format',5,'p_caption','','p_primary','#175b37','p_secondary','#ffffff','p_showcase',true,'p_capacity',20,'p_reason','Unauthorized showcase'),'FAILED');
  -- Recovery can durably reject an unauthorized operation with FAILED instead of throwing.
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM pg_temp.actor(adm);
 IF EXISTS(SELECT 1 FROM public.discover_clubs('Edited club',NULL,'City',100,0) WHERE club_id=c) THEN RAISE EXCEPTION 'MEMBER_PUBLICATION_LEAK'; END IF;
 PERFORM pg_temp.actor(o);
 IF NOT EXISTS(SELECT 1 FROM public.clubs WHERE id=c AND revision=rev+2 AND NOT public_showcase AND admission_mode='CLOSED') THEN RAISE EXCEPTION 'UNAUTHORIZED_SHOWCASE_MUTATED_CLUB'; END IF;
 PERFORM pg_temp.actor(o);
 PERFORM pg_temp.route('manage_club_identity',jsonb_build_object('p_club',c,'p_request',gen_random_uuid(),'p_revision',rev+2,'p_action','EDIT','p_name','Edited club','p_city','City','p_venue','Arena','p_format',5,'p_caption','','p_primary','#175b37','p_secondary','#ffffff','p_showcase',true,'p_capacity',20,'p_reason','New explicit showcase consent'));
 PERFORM pg_temp.actor(adm);
 IF NOT EXISTS(SELECT 1 FROM public.discover_clubs('Edited club',NULL,'City',100,0) WHERE club_id=c AND admission_mode='CLOSED') THEN RAISE EXCEPTION 'EXPLICIT_CONSENT_NOT_EFFECTIVE'; END IF;
 IF jsonb_array_length(public.public_club_gallery(c))<>0 THEN RAISE EXCEPTION 'OLD_GALLERY_CONSENT_RESTORED'; END IF;
 EXECUTE 'SET LOCAL ROLE anon';
 r:=public.get_public_club_profile(c);
 IF r->'club'->>'name' IS DISTINCT FROM 'Edited club' OR r->'photos' IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'ANON_GALLERY_RECONSENT_LEAK'; END IF;
 EXECUTE 'SET LOCAL ROLE authenticated';
 PERFORM pg_temp.actor(o);
 r:=public.club_gallery(c,'LIST',NULL,NULL,NULL,NULL);
 IF r->'rows'->0->>'revision' IS DISTINCT FROM '3' OR r->'rows'->0->>'published' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'GALLERY_HISTORY_LOST'; END IF;
 r:=public.club_gallery(c,'PUBLISH',c,3,NULL,NULL);
 IF jsonb_array_length(public.public_club_gallery(c))<>1 THEN RAISE EXCEPTION 'GALLERY_RECONSENT_FAILED'; END IF;
 r:=public.club_gallery(c,'WITHDRAW',c,4,NULL,NULL);
 IF jsonb_array_length(public.public_club_gallery(c))<>0 THEN RAISE EXCEPTION 'GALLERY_WITHDRAW_FAILED'; END IF;
 r:=public.club_gallery(c,'DELETE',c,5,NULL,NULL);
 IF jsonb_array_length(r->'rows')<>0 THEN RAISE EXCEPTION 'GALLERY_DELETE_FAILED'; END IF;
END $test$;
RESET ROLE;
DO $test$ BEGIN
 IF (SELECT count(*) FROM gasbola_private.attendance_requests WHERE club_id='26100000-0000-4000-8000-000000000001' AND payload->>'action' IN ('PLATFORM_CLUB_SUSPEND','PLATFORM_CLUB_REACTIVATE') AND result IS NOT NULL)<>2 THEN RAISE EXCEPTION 'LIFECYCLE_AUDIT_COUNT'; END IF;
 IF EXISTS(SELECT 1 FROM gasbola_private.club_invite_codes WHERE club_id='26100000-0000-4000-8000-000000000001') OR EXISTS(SELECT 1 FROM gasbola_private.matchday_recovery_journal WHERE status='PENDING') THEN RAISE EXCEPTION 'INVITE_OR_RECOVERY_REMAINS'; END IF;
END $test$;
SELECT 'CANONICAL_CLUB_LIFECYCLE_EXISTING_BUILD_FIRST_PASS';
