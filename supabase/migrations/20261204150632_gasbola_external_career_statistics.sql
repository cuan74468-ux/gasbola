create or replace function public.club_player_statistics(p_club uuid,p_competition uuid default null,p_player uuid default null,p_limit integer default 100,p_offset integer default 0)
returns table(identity_id uuid,player_id uuid,guest_id uuid,display_name text,played bigint,wins bigint,draws bigint,losses bigint,goals bigint,assists bigint,saves bigint,own_goals bigint,clean_sheets bigint,motm bigint)
language plpgsql stable security invoker set search_path='' as $$
begin
 if p_club is null or p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where m.club_id=p_club and m.user_id=auth.uid() and m.status='APPROVED' and c.status='APPROVED') or (p_competition is not null and not exists(select 1 from public.club_competitions c where c.club_id=p_club and c.id=p_competition)) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 return query with base as (
  select cp.id as pid,cp.competition_id,cp.player_id as plid,cp.guest_id as gid,cp.display_name as nm,cp.team_id as tid,case when p_competition is null then cp.player_id else cp.id end as key
  from public.competition_participants cp where cp.club_id=p_club and (p_competition is null or cp.competition_id=p_competition) and (p_competition is not null or cp.player_id is not null) and (p_player is null or cp.player_id=p_player)
 ), external_facts as (
  select ep.player_id as key,ep.display_name as nm,ep.goals,ep.assists,ep.saves,ep.own_goals,ep.clean_sheet,ep.motm,er.score_for as gf,er.score_against as ga,er.career_count_goals,er.career_count_assists,er.recorded_at,ep.agenda_id
  from public.external_match_players ep join public.external_match_results er on (er.club_id,er.agenda_id)=(ep.club_id,ep.agenda_id)
  where p_competition is null and ep.club_id=p_club and ep.player_id is not null and (p_player is null or ep.player_id=p_player)
 ), external_identities as (
  select distinct on (ef.key) ef.key,ef.nm from external_facts ef order by ef.key,ef.recorded_at desc,ef.agenda_id
 ), identities as (
  select distinct on (b.key) b.key,b.plid,b.gid,b.nm from base b order by b.key,b.competition_id desc,b.pid
 ), roster as (
  select pl.id as key,pl.id as plid,null::uuid as gid,pl.display_name as nm from public.club_players pl where p_competition is null and pl.club_id=p_club and pl.status in ('APPROVED','INACTIVE') and (p_player is null or pl.id=p_player)
 ), people as (
  select r.key,r.plid,r.gid,r.nm from roster r
  union all select i.key,i.plid,i.gid,i.nm from identities i where not exists(select 1 from roster r where r.key=i.key)
  union all select ei.key,ei.key,null::uuid,ei.nm from external_identities ei where not exists(select 1 from roster r where r.key=ei.key) and not exists(select 1 from identities i where i.key=ei.key)
 ), official as (
  select b.key,b.pid,b.competition_id,b.tid,f.id as fid,f.home_team_id,f.home_score,f.away_score,f.career_count_goals,f.career_count_assists,fp.clean_sheet,fp.motm,
  case when b.tid=f.home_team_id then f.home_score else f.away_score end as gf,
  case when b.tid=f.home_team_id then f.away_score else f.home_score end as ga
  from base b join public.fixture_participants fp on fp.club_id=p_club and fp.competition_id=b.competition_id and fp.participant_id=b.pid and fp.played
  join public.match_fixtures f on (f.club_id,f.competition_id,f.id)=(fp.club_id,fp.competition_id,fp.fixture_id) and f.status='FINISHED' and b.tid in (f.home_team_id,f.away_team_id)
 ), all_participation as (
  select o.key,o.gf,o.ga,o.clean_sheet,o.motm from official o
  union all select ef.key,ef.gf,ef.ga,ef.clean_sheet,ef.motm from external_facts ef
 ), participation as (
  select o.key,count(*) as mp,count(*) filter(where o.gf>o.ga) as w,count(*) filter(where o.gf=o.ga) as d,count(*) filter(where o.gf<o.ga) as l,count(*) filter(where o.clean_sheet) as cs,count(*) filter(where o.motm) as m
  from all_participation o group by o.key
 ), event_facts as (
  select o.key,count(*) filter(where e.event_type='GOAL' and (p_competition is not null or o.career_count_goals)) as g,0::bigint as a,count(*) filter(where e.event_type='SAVE') as sv,count(*) filter(where e.event_type='OWN_GOAL') as og
  from official o join public.match_events e on e.club_id=p_club and e.competition_id=o.competition_id and e.fixture_id=o.fid and e.participant_id=o.pid and e.voided_at is null group by o.key
  union all
  select o.key,0::bigint,count(*) filter(where p_competition is not null or o.career_count_assists),0::bigint,0::bigint
  from official o join public.match_events e on e.club_id=p_club and e.competition_id=o.competition_id and e.fixture_id=o.fid and e.assist_participant_id=o.pid and e.event_type='GOAL' and e.voided_at is null group by o.key
  union all
  select ef.key,case when ef.career_count_goals then ef.goals else 0 end::bigint,case when ef.career_count_assists then ef.assists else 0 end::bigint,ef.saves::bigint,ef.own_goals::bigint from external_facts ef
 ), totals as (
  select e.key,sum(e.g)::bigint as g,sum(e.a)::bigint as a,sum(e.sv)::bigint as sv,sum(e.og)::bigint as og from event_facts e group by e.key
 )
 select pe.key,pe.plid,pe.gid,pe.nm,coalesce(pa.mp,0),coalesce(pa.w,0),coalesce(pa.d,0),coalesce(pa.l,0),coalesce(t.g,0),coalesce(t.a,0),coalesce(t.sv,0),coalesce(t.og,0),coalesce(pa.cs,0),coalesce(pa.m,0)
 from people pe left join participation pa on pa.key=pe.key left join totals t on t.key=pe.key
 order by coalesce(t.g,0) desc,coalesce(t.a,0) desc,coalesce(pa.mp,0) desc,lower(pe.nm),pe.key limit p_limit offset p_offset;
end $$;
comment on function public.club_player_statistics(uuid,uuid,uuid,integer,integer) is 'Competition scope includes guest participants and all official internal goals/assists; null competition aggregates stable roster player ID across internal and external results honoring career flags. Guest excluded from club career. RLS invoker, member only, paginated.';
