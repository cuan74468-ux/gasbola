-- Read-only projections: no copied totals, all official stats derive from FINISHED fixtures.
-- SECURITY INVOKER uses existing table grants and RLS; membership check is explicit.
create function public.club_competition_standings(p_club uuid,p_competition uuid)
returns table(team_id uuid,team_label text,played bigint,won bigint,drawn bigint,lost bigint,goals_for bigint,goals_against bigint,goal_difference bigint,points bigint,ranking bigint)
language plpgsql stable security invoker set search_path='' as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where m.club_id=p_club and m.user_id=auth.uid() and m.status='APPROVED' and c.status='APPROVED') or not exists(select 1 from public.club_competitions c where c.club_id=p_club and c.id=p_competition) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 return query with results as (
  select f.home_team_id as tid,f.home_score as gf,f.away_score as ga from public.match_fixtures f where f.club_id=p_club and f.competition_id=p_competition and f.status='FINISHED'
  union all select f.away_team_id,f.away_score,f.home_score from public.match_fixtures f where f.club_id=p_club and f.competition_id=p_competition and f.status='FINISHED'
 ), totals as (
  select t.id,t.label,count(r.tid) as mp,count(*) filter(where r.gf>r.ga) as w,count(*) filter(where r.gf=r.ga) as d,count(*) filter(where r.gf<r.ga) as l,coalesce(sum(r.gf),0) as gf,coalesce(sum(r.ga),0) as ga
  from public.competition_teams t left join results r on r.tid=t.id where t.club_id=p_club and t.competition_id=p_competition group by t.id,t.label
 )
 select t.id,t.label,t.mp,t.w,t.d,t.l,t.gf,t.ga,t.gf-t.ga,t.w*3+t.d,row_number() over(order by t.w*3+t.d desc,t.gf-t.ga desc,t.gf desc,lower(t.label),t.id) from totals t
 order by t.w*3+t.d desc,t.gf-t.ga desc,t.gf desc,lower(t.label),t.id;
end $$;
revoke all on function public.club_competition_standings(uuid,uuid) from public,anon,authenticated;
grant execute on function public.club_competition_standings(uuid,uuid) to authenticated;

create function public.club_player_statistics(p_club uuid,p_competition uuid default null,p_player uuid default null,p_limit integer default 100,p_offset integer default 0)
returns table(identity_id uuid,player_id uuid,guest_id uuid,display_name text,played bigint,wins bigint,draws bigint,losses bigint,goals bigint,assists bigint,saves bigint,own_goals bigint,clean_sheets bigint,motm bigint)
language plpgsql stable security invoker set search_path='' as $$
begin
 if p_club is null or p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where m.club_id=p_club and m.user_id=auth.uid() and m.status='APPROVED' and c.status='APPROVED') or (p_competition is not null and not exists(select 1 from public.club_competitions c where c.club_id=p_club and c.id=p_competition)) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 return query with base as (
  select cp.id as pid,cp.competition_id,cp.player_id as plid,cp.guest_id as gid,cp.display_name as nm,cp.team_id as tid,case when p_competition is null then cp.player_id else cp.id end as key
  from public.competition_participants cp where cp.club_id=p_club and (p_competition is null or cp.competition_id=p_competition) and (p_competition is not null or cp.player_id is not null) and (p_player is null or cp.player_id=p_player)
 ), identities as (
  select distinct on (b.key) b.key,b.plid,b.gid,b.nm from base b order by b.key,b.competition_id desc,b.pid
 ), roster as (
  select pl.id as key,pl.id as plid,null::uuid as gid,pl.display_name as nm from public.club_players pl where p_competition is null and pl.club_id=p_club and pl.status in ('APPROVED','INACTIVE') and (p_player is null or pl.id=p_player)
 ), people as (
  select r.key,r.plid,r.gid,r.nm from roster r
  union all select i.key,i.plid,i.gid,i.nm from identities i where not exists(select 1 from roster r where r.key=i.key)
 ), official as (
  select b.key,b.pid,b.competition_id,b.tid,f.id as fid,f.home_team_id,f.home_score,f.away_score,f.career_count_goals,f.career_count_assists,fp.clean_sheet,fp.motm,
  case when b.tid=f.home_team_id then f.home_score else f.away_score end as gf,
  case when b.tid=f.home_team_id then f.away_score else f.home_score end as ga
  from base b join public.fixture_participants fp on fp.club_id=p_club and fp.competition_id=b.competition_id and fp.participant_id=b.pid and fp.played
  join public.match_fixtures f on (f.club_id,f.competition_id,f.id)=(fp.club_id,fp.competition_id,fp.fixture_id) and f.status='FINISHED' and b.tid in (f.home_team_id,f.away_team_id)
 ), participation as (
  select o.key,count(*) as mp,count(*) filter(where o.gf>o.ga) as w,count(*) filter(where o.gf=o.ga) as d,count(*) filter(where o.gf<o.ga) as l,count(*) filter(where o.clean_sheet) as cs,count(*) filter(where o.motm) as m
  from official o group by o.key
 ), event_facts as (
  select o.key,count(*) filter(where e.event_type='GOAL' and (p_competition is not null or o.career_count_goals)) as g,0::bigint as a,count(*) filter(where e.event_type='SAVE') as sv,count(*) filter(where e.event_type='OWN_GOAL') as og
  from official o join public.match_events e on e.club_id=p_club and e.competition_id=o.competition_id and e.fixture_id=o.fid and e.participant_id=o.pid and e.voided_at is null group by o.key
  union all
  select o.key,0::bigint,count(*) filter(where p_competition is not null or o.career_count_assists),0::bigint,0::bigint
  from official o join public.match_events e on e.club_id=p_club and e.competition_id=o.competition_id and e.fixture_id=o.fid and e.assist_participant_id=o.pid and e.event_type='GOAL' and e.voided_at is null group by o.key
 ), totals as (
  select e.key,sum(e.g)::bigint as g,sum(e.a)::bigint as a,sum(e.sv)::bigint as sv,sum(e.og)::bigint as og from event_facts e group by e.key
 )
 select pe.key,pe.plid,pe.gid,pe.nm,coalesce(pa.mp,0),coalesce(pa.w,0),coalesce(pa.d,0),coalesce(pa.l,0),coalesce(t.g,0),coalesce(t.a,0),coalesce(t.sv,0),coalesce(t.og,0),coalesce(pa.cs,0),coalesce(pa.m,0)
 from people pe left join participation pa on pa.key=pe.key left join totals t on t.key=pe.key
 order by coalesce(t.g,0) desc,coalesce(t.a,0) desc,coalesce(pa.mp,0) desc,lower(pe.nm),pe.key limit p_limit offset p_offset;
end $$;
revoke all on function public.club_player_statistics(uuid,uuid,uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.club_player_statistics(uuid,uuid,uuid,integer,integer) to authenticated;
comment on function public.club_competition_standings(uuid,uuid) is 'Official standings: finished fixtures only, 3/1/0 points, goal difference, goals scored and deterministic label tie-break.';
comment on function public.club_player_statistics(uuid,uuid,uuid,integer,integer) is 'Competition scope includes guest participants and all official goals/assists; null competition aggregates stable roster player ID across internal competitions, honoring career flags. No external results yet. RLS invoker, member only, paginated.';
