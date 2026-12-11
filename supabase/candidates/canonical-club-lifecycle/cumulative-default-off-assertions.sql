-- Before test-only grants/status expansion.
DO $test$ BEGIN
 IF (SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal AND tgname='aa_lifecycle_write_fence')<>47
 OR (SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal AND tgname IN ('aa_lifecycle_root_fence','aa_lifecycle_creative_asset_fence','zz_gallery_withdraw'))<>3
 THEN RAISE EXCEPTION 'CUMULATIVE_LIFECYCLE_TRIGGER_COVERAGE'; END IF;
 IF (SELECT count(*) FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname LIKE 'gasbola_lifecycle_media_%' AND permissive='RESTRICTIVE')<>3 THEN RAISE EXCEPTION 'CUMULATIVE_MEDIA_POLICIES'; END IF;
 IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN ('public','gasbola_private') AND p.proname IN ('transition_platform_club','get_suspended_club_history','suspended_club_history','list_my_suspended_clubs','club_gallery','public_club_gallery','get_public_club_profile','club_gallery_core','store_validated_club_gallery') AND (has_function_privilege('anon',p.oid,'EXECUTE') OR has_function_privilege('authenticated',p.oid,'EXECUTE') OR has_function_privilege('service_role',p.oid,'EXECUTE'))) THEN RAISE EXCEPTION 'CUMULATIVE_DEFAULT_OFF_ACL'; END IF;
 IF (SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid='public.clubs'::regclass AND conname='clubs_status_check') ILIKE '%SUSPENDED%' THEN RAISE EXCEPTION 'CUMULATIVE_STATUS_ACTIVATED'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='gasbola_private.club_gallery_assets'::regclass AND relrowsecurity AND NOT has_table_privilege('anon',oid,'SELECT') AND NOT has_table_privilege('authenticated',oid,'SELECT,INSERT,UPDATE,DELETE')) THEN RAISE EXCEPTION 'CUMULATIVE_GALLERY_ACL'; END IF;
END $test$;
SELECT 'CUMULATIVE_LIFECYCLE_DEFAULT_OFF_PASS';
