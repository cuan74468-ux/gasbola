 -- Existing route's real reservation is still pending at this point. No additional fixture rows.
 IF n='manage_club_identity' AND j->>'status'='PENDING' THEN
  PERFORM pg_temp.actor('16100000-0000-4000-8000-000000000003'::uuid);
  IF public.get_platform_club_suspension_preflight((a->>'p_club')::uuid)->'obligations'->>'pendingUnscopedClubRecovery' IS DISTINCT FROM '1'
  OR public.get_platform_club_suspension_preflight((a->>'p_club')::uuid)->'obligations'->>'pendingRecovery' IS DISTINCT FROM '0'
  THEN RAISE EXCEPTION 'UNSCOPED_RECOVERY_NOT_DETECTED'; END IF;
  PERFORM pg_temp.actor('16100000-0000-4000-8000-000000000001'::uuid);
  RAISE NOTICE 'SUSPENSION_UNSCOPED_EXISTING_RESERVATION_PASS';
 END IF;
