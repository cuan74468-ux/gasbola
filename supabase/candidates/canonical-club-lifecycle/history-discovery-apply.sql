BEGIN;
SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.workspace_read_actor()'::regprocedure) IS DISTINCT FROM 'd1a7696bfdfa3dce17c74f7f340474b8' THEN RAISE EXCEPTION 'CLUB_HISTORY_BASELINE_CHANGED'; END IF;
END $guard$;
CREATE FUNCTION gasbola_private.list_my_suspended_clubs(p_limit integer,p_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.workspace_read_actor(); total bigint; rows jsonb;
BEGIN
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 50 OR p_offset IS NULL OR p_offset NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 SELECT count(*) INTO total FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.workspace_kind='REGULAR' AND c.status='SUSPENDED' AND m.user_id=actor AND m.status='APPROVED';
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.name,q.id),'[]'::jsonb) INTO rows FROM (
 SELECT c.id,c.name,c.sport,c.status,c.revision,m.role
 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id
 WHERE c.workspace_kind='REGULAR' AND c.status='SUSPENDED' AND m.user_id=actor AND m.status='APPROVED'
 ORDER BY c.name,c.id LIMIT p_limit OFFSET p_offset
 ) q;
 RETURN jsonb_build_object('contract','GASBOLA_SUSPENDED_CLUB_LIST_V1','userId',actor,'readOnly',true,'total',total,'rows',rows,'limit',p_limit,'offset',p_offset);
END $body$;
CREATE FUNCTION public.list_my_suspended_clubs(p_limit integer,p_offset integer)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $body$
 SELECT gasbola_private.list_my_suspended_clubs(p_limit,p_offset);
$body$;
REVOKE ALL ON FUNCTION public.list_my_suspended_clubs(integer,integer),gasbola_private.list_my_suspended_clubs(integer,integer) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
