BEGIN;
SET LOCAL lock_timeout='5s';
-- Candidate only: scoped member history. No production status constraint, grant or mutation.
DO $guard$ BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.workspace_read_actor()'::regprocedure) IS DISTINCT FROM 'd1a7696bfdfa3dce17c74f7f340474b8' OR (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.is_approved_member(uuid)'::regprocedure) IS DISTINCT FROM 'c946892aa1885ebec6042ae7d36ac4fa' THEN RAISE EXCEPTION 'CLUB_HISTORY_BASELINE_CHANGED'; END IF;
 IF to_regprocedure('gasbola_private.suspended_club_history(uuid,text,integer,integer)') IS NOT NULL OR to_regprocedure('public.get_suspended_club_history(uuid,text,integer,integer)') IS NOT NULL THEN RAISE EXCEPTION 'CLUB_HISTORY_EXISTS'; END IF;
END $guard$;
CREATE FUNCTION gasbola_private.suspended_club_history(p_club uuid,p_section text,p_limit integer,p_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.workspace_read_actor(); c public.clubs%ROWTYPE; m public.club_memberships%ROWTYPE; rows jsonb:='[]'; total bigint:=0; finance_all boolean;
BEGIN
 IF p_club IS NULL OR p_section IS NULL OR p_section NOT IN ('overview','fixtures','external','dues','cash') OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 50 OR p_offset IS NULL OR p_offset NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 SELECT * INTO c FROM public.clubs WHERE id=p_club AND workspace_kind='REGULAR' AND status='SUSPENDED';
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 SELECT * INTO m FROM public.club_memberships WHERE club_id=c.id AND user_id=actor AND status='APPROVED';
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 finance_all:=m.role IN ('OWNER','TREASURER');
 IF p_section='fixtures' THEN
  SELECT count(*) INTO total FROM public.match_fixtures f WHERE f.club_id=c.id AND f.status='FINISHED';
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.starts_at DESC,q.id),'[]') INTO rows FROM (
   SELECT f.id,f.competition_id,f.home_team_id,f.away_team_id,
    coalesce(nullif(btrim(h.label),''),'Tim tuan rumah') AS home_label,
    coalesce(nullif(btrim(a.label),''),'Tim tamu') AS away_label,
    f.starts_at,f.home_score,f.away_score,f.finalized_at
   FROM public.match_fixtures f
   LEFT JOIN public.competition_teams h ON h.id=f.home_team_id AND h.club_id=f.club_id AND h.competition_id=f.competition_id
   LEFT JOIN public.competition_teams a ON a.id=f.away_team_id AND a.club_id=f.club_id AND a.competition_id=f.competition_id
   WHERE f.club_id=c.id AND f.status='FINISHED' ORDER BY f.starts_at DESC,f.id LIMIT p_limit OFFSET p_offset
  ) q;
 ELSIF p_section='external' THEN
  SELECT count(*) INTO total FROM public.external_match_results e WHERE e.club_id=c.id;
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.recorded_at DESC,q.agenda_id),'[]') INTO rows FROM (
   SELECT e.agenda_id,e.score_for,e.score_against,e.recorded_at,e.corrected_at,
    coalesce(nullif(btrim(a.opponent_name),''),'Lawan belum tercatat') AS opponent_name,
    a.starts_at
   FROM public.external_match_results e LEFT JOIN public.club_agendas a ON a.id=e.agenda_id AND a.club_id=e.club_id WHERE e.club_id=c.id ORDER BY e.recorded_at DESC,e.agenda_id LIMIT p_limit OFFSET p_offset
  ) q;
 ELSIF p_section='dues' THEN
  SELECT count(*) INTO total FROM public.club_dues d WHERE d.club_id=c.id AND (finance_all OR EXISTS(SELECT 1 FROM public.club_players p WHERE p.club_id=d.club_id AND p.id=d.player_id AND p.membership_id=m.id));
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC,q.id),'[]') INTO rows FROM (
   SELECT d.id,d.cycle_id,d.player_id,d.amount_idr,d.created_at FROM public.club_dues d WHERE d.club_id=c.id AND (finance_all OR EXISTS(SELECT 1 FROM public.club_players p WHERE p.club_id=d.club_id AND p.id=d.player_id AND p.membership_id=m.id)) ORDER BY d.created_at DESC,d.id LIMIT p_limit OFFSET p_offset
  ) q;
 ELSIF p_section='cash' THEN
  SELECT count(*) INTO total FROM public.club_cash_entries x WHERE x.club_id=c.id AND (finance_all OR EXISTS(SELECT 1 FROM public.club_dues d JOIN public.club_players p ON p.club_id=d.club_id AND p.id=d.player_id WHERE d.club_id=x.club_id AND d.id=x.due_id AND p.membership_id=m.id));
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.recorded_at DESC,q.id),'[]') INTO rows FROM (
   SELECT x.id,x.cycle_id,x.due_id,x.direction,x.entry_kind,x.amount_idr,x.title,x.reversal_of,x.recorded_at FROM public.club_cash_entries x WHERE x.club_id=c.id AND (finance_all OR EXISTS(SELECT 1 FROM public.club_dues d JOIN public.club_players p ON p.club_id=d.club_id AND p.id=d.player_id WHERE d.club_id=x.club_id AND d.id=x.due_id AND p.membership_id=m.id)) ORDER BY x.recorded_at DESC,x.id LIMIT p_limit OFFSET p_offset
  ) q;
 END IF;
 RETURN jsonb_build_object('contract','GASBOLA_SUSPENDED_CLUB_HISTORY_V1','userId',actor,'clubId',c.id,'name',c.name,'status',c.status,'revision',c.revision,'role',m.role,'readOnly',true,'financeScope',CASE WHEN finance_all THEN 'CLUB' ELSE 'SELF' END,'section',p_section,'rows',rows,'total',total,'limit',p_limit,'offset',p_offset);
END $body$;
CREATE FUNCTION public.get_suspended_club_history(p_club uuid,p_section text,p_limit integer,p_offset integer)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $body$
 SELECT gasbola_private.suspended_club_history(p_club,p_section,p_limit,p_offset);
$body$;
REVOKE ALL ON FUNCTION public.get_suspended_club_history(uuid,text,integer,integer),gasbola_private.suspended_club_history(uuid,text,integer,integer) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
