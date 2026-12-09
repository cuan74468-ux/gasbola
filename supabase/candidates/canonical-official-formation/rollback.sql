-- Remove capability only; retain coordinates and all audit receipts.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $migration$
DECLARE def text; extra text:=$formation$ -- CANONICAL_FORMATION_V1: preserve roster/fixture identities and all match history.
 if p_action='FORMATION' then
  perform gasbola_private.assert_regular_write_actor();
  if jsonb_array_length(p_teams)<>1 then raise exception 'INVALID_FORMATION' using errcode='22023';end if;
  x:=p_teams->0;
  if jsonb_typeof(x) is distinct from 'object' or not(x ?& array['id','points']) or (x-array['id','points'])<>'{}'::jsonb or jsonb_typeof(x->'id') is distinct from 'string' or jsonb_typeof(x->'points') is distinct from 'array' then raise exception 'INVALID_FORMATION' using errcode='22023';end if;
  begin tid:=(x->>'id')::uuid; exception when invalid_text_representation then raise exception 'INVALID_FORMATION' using errcode='22023';end;
  if not exists(select 1 from public.competition_teams where club_id=p_club and competition_id=p_competition and id=tid) then raise exception 'FORBIDDEN' using errcode='42501';end if;
  select count(*) into expected_count from public.competition_participants where club_id=p_club and competition_id=p_competition and team_id=tid and not is_replacement;
  if expected_count not between 1 and 100 or jsonb_array_length(x->'points')<>expected_count then raise exception 'INVALID_FORMATION' using errcode='22023';end if;
  for y in select value from jsonb_array_elements(x->'points') loop
   if jsonb_typeof(y) is distinct from 'object' or not(y ?& array['id','x','y']) or (y-array['id','x','y'])<>'{}'::jsonb or jsonb_typeof(y->'id') is distinct from 'string' or jsonb_typeof(y->'x') is distinct from 'number' or jsonb_typeof(y->'y') is distinct from 'number' or (y->>'x') !~ '^[0-9]{1,2}$' or (y->>'y') !~ '^[0-9]{1,2}$' then raise exception 'INVALID_FORMATION' using errcode='22023';end if;
   if (y->>'x')::integer not between 5 and 95 or (y->>'y')::integer not between 5 and 95 then raise exception 'INVALID_FORMATION' using errcode='22023';end if;
   begin pid:=(y->>'id')::uuid; exception when invalid_text_representation then raise exception 'INVALID_FORMATION' using errcode='22023';end;
   if pid=any(player_ids) or not exists(select 1 from public.competition_participants where club_id=p_club and competition_id=p_competition and team_id=tid and id=pid and not is_replacement) then raise exception 'INVALID_FORMATION' using errcode='22023';end if;
   player_ids:=array_append(player_ids,pid);
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object('id',cp.id,'x',cp.formation_x,'y',cp.formation_y) order by cp.id),'[]'::jsonb) into old from public.competition_participants cp where cp.club_id=p_club and cp.competition_id=p_competition and cp.team_id=tid and not cp.is_replacement;
  for y in select value from jsonb_array_elements(x->'points') loop
   update public.competition_participants set formation_x=(y->>'x')::integer,formation_y=(y->>'y')::integer where club_id=p_club and competition_id=p_competition and team_id=tid and id=(y->>'id')::uuid and not is_replacement;
  end loop;
  update public.club_competitions set revision=revision+1 where club_id=p_club and id=p_competition returning * into c;
  outcome:=jsonb_build_object('competition_id',p_competition,'team_id',tid,'revision',c.revision,'action',p_action,'previous',old,'points',x->'points');
  update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
  return outcome;
 end if;
$formation$; restored text;
BEGIN
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure;
 IF (length(def)-length(replace(def,extra,'')))<>length(extra) OR (length(def)-length(replace(def,$new$p_action not in ('IDENTITY','ROSTER','FORMATION')$new$,'')))<>length($new$p_action not in ('IDENTITY','ROSTER','FORMATION')$new$) THEN RAISE EXCEPTION 'FORMATION_ROLLBACK_MISMATCH';END IF;
 EXECUTE replace(replace(def,extra,''),$new$p_action not in ('IDENTITY','ROSTER','FORMATION')$new$,$old$p_action not in ('IDENTITY','ROSTER')$old$);
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure)<>'1550ae23f33321037f5496406e769bb2' THEN RAISE EXCEPTION 'FORMATION_ROLLBACK_BASELINE';END IF;
END $migration$;
COMMIT;
