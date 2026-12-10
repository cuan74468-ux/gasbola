BEGIN;
SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.request_club(uuid,uuid,text,text,text,text,integer,text,text,text)'::regprocedure) IS DISTINCT FROM '602d47b895e60ad0bd28c88b2b6a0fc3' THEN RAISE EXCEPTION 'REQUEST_CLUB_BASELINE_CHANGED'; END IF;
END $guard$;
CREATE OR REPLACE FUNCTION gasbola_private.request_club(p_club uuid, p_request uuid, p_name text, p_sport text, p_city text, p_venue text, p_format integer, p_caption text, p_primary text, p_secondary text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); pr public.profiles%rowtype; prior gasbola_private.identity_requests%rowtype; payload jsonb; outcome jsonb; mid uuid; pid uuid; nm text:=btrim(p_name); city_text text:=btrim(p_city); venue_text text:=btrim(p_venue); caption_text text:=coalesce(btrim(p_caption),''); primary_color text:=lower(p_primary); secondary_color text:=lower(p_secondary);
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_request is null or nm is null or char_length(nm) not between 2 and 80 or city_text is null or char_length(city_text) not between 2 and 80 or venue_text is null or char_length(venue_text) not between 2 and 80 or char_length(caption_text)>180 or primary_color is null or secondary_color is null or primary_color !~ '^#[0-9a-f]{6}$' or secondary_color !~ '^#[0-9a-f]{6}$' or p_sport is null or p_sport not in ('FUTSAL','MINI_SOCCER','FOOTBALL') or p_format is null or not((p_sport='FUTSAL' and p_format=5) or (p_sport='FOOTBALL' and p_format=11) or (p_sport='MINI_SOCCER' and p_format between 5 and 10)) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from auth.users where id=actor for no key update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','CLUB_REQUEST','club',p_club,'name',nm,'sport',p_sport,'city',city_text,'venue',venue_text,'format',p_format,'caption',caption_text,'primary',primary_color,'secondary',secondary_color);
 insert into gasbola_private.identity_requests(actor_id,request_id,payload) values(actor,p_request,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.identity_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 select * into pr from public.profiles where user_id=actor;
 if not found then raise exception 'PROFILE_REQUIRED' using errcode='55000'; end if;
 if exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where m.user_id=actor and m.role='OWNER' and m.status in ('PENDING','APPROVED') and c.status in ('PENDING','APPROVED','SUSPENDED')) then raise exception 'REQUEST_EXISTS' using errcode='55000'; end if;
 insert into public.clubs(id,name,sport,city,venue,caption,jersey_primary,jersey_secondary,default_players_per_team,status,workspace_kind,admission_mode,public_showcase) values(p_club,nm,p_sport,city_text,venue_text,caption_text,primary_color,secondary_color,p_format,'APPROVED','REGULAR','CLOSED',false) on conflict(id) do nothing;
 if not found then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
 insert into public.club_memberships(club_id,user_id,role,status) values(p_club,actor,'OWNER','APPROVED') returning id into mid;
 insert into public.club_players(club_id,membership_id,display_name,position,jersey_number,player_number,status) values(p_club,mid,pr.display_name,pr.position,pr.jersey_number,1,'APPROVED') returning id into pid;
 outcome:=jsonb_build_object('club_id',p_club,'membership_id',mid,'player_id',pid,'status','APPROVED','revision',0);
 update gasbola_private.identity_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $function$;
DO $guard$ BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.request_club(uuid,uuid,text,text,text,text,integer,text,text,text)'::regprocedure) IS DISTINCT FROM 'c923f60c452e16c9fc98365ae2f0ac6b' THEN RAISE EXCEPTION 'REQUEST_CLUB_BASELINE_CHANGED'; END IF;
END $guard$;
COMMIT;
