-- NEW | F-02 P2: additive member read guard, 15 sporting tables.
-- Run once only; transaction aborts on an unexpected existing function/policy.
-- No data changes or new table grants. Test on isolated database first.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE FUNCTION gasbola_private.is_approved_member(p_club_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = ''
AS $$
 SELECT (SELECT auth.uid()) IS NOT NULL
   AND COALESCE((SELECT auth.jwt())->>'is_anonymous','false') <> 'true'
   AND EXISTS (
     SELECT 1 FROM public.club_memberships AS m
     JOIN public.clubs AS c ON c.id=m.club_id
     WHERE m.club_id=p_club_id AND m.user_id=(SELECT auth.uid())
       AND m.status='APPROVED' AND c.status='APPROVED'
   );
$$;
REVOKE ALL ON FUNCTION gasbola_private.is_approved_member(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.is_approved_member(uuid) TO authenticated;

DO $guard$
DECLARE t text; original_policy text;
BEGIN
 IF NOT has_schema_privilege('authenticated','gasbola_private','USAGE') THEN
   RAISE EXCEPTION 'Expected authenticated schema USAGE missing';
 END IF;
 FOREACH t IN ARRAY ARRAY['club_seasons','club_agendas','season_entries','agenda_attendance','club_competitions','competition_teams','competition_participants','match_fixtures','fixture_participants','match_events','formation_drafts','external_match_results','fixture_replacements','competition_session_motm','external_match_players'] LOOP
   original_policy := t || CASE WHEN t IN ('fixture_replacements','competition_session_motm','external_match_players') THEN '_member_read' ELSE '_read' END;
   IF NOT EXISTS (
     SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
     WHERE n.nspname='public' AND c.relname=t AND c.relrowsecurity
   ) THEN RAISE EXCEPTION 'RLS prerequisite missing: %',t; END IF;
   IF NOT EXISTS (
     SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=t
       AND policyname=original_policy AND cmd='SELECT' AND permissive='PERMISSIVE'
       AND roles=ARRAY['authenticated'::name]
   ) THEN RAISE EXCEPTION 'Expected original policy missing: %',t; END IF;
   IF NOT has_table_privilege('authenticated',format('public.%I',t),'SELECT')
     OR has_table_privilege('anon',format('public.%I',t),'SELECT')
   THEN RAISE EXCEPTION 'Unexpected SELECT grants: %',t; END IF;
   EXECUTE format('CREATE POLICY gb_sporting_approved_member_guard ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING (gasbola_private.is_approved_member(club_id))',t);
   EXECUTE format('CREATE POLICY gb_sporting_anon_deny ON public.%I AS RESTRICTIVE FOR SELECT TO anon USING (false)',t);
 END LOOP;
END;
$guard$;
COMMIT;
