'use strict';
(() => {
  const dayMs = 86400000;
  const dateOnly = d => d.toISOString().slice(0, 10);
  const asUTC = s => new Date(s + 'T00:00:00Z');
  const dateLabel = new Intl.DateTimeFormat('id-ID', {day:'numeric',month:'short',year:'numeric', timeZone:'UTC'});
  function week(date) {
    const d = asUTC(date);
    d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
    return dateOnly(d);
  }
  function period(start) {
    return dateLabel.format(asUTC(start)) + ' – ' + dateLabel.format(new Date(+asUTC(start) + 6 * dayMs));
  }
  function collect(state, {personal, clubId, today, nowTime}, score) {
    const active = new Set(state.clubs.filter(c => c.status === 'APPROVED').map(c => c.id));
    const membership = new Map(state.myMemberships.filter(m => m.status === 'APPROVED' && active.has(m.clubId) &&
      (!clubId || m.clubId === clubId)).map(m => [m.clubId, m.id]));
    const entries = [];
    function add(date, time, fields) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(+asUTC(date))) return;
      entries.push({date, time:time || '', ...fields});
    }
    for (const comp of state.comps) {
      const member = membership.get(comp.clubId);
      if (!member) continue;
      const teams = new Map(comp.teams.map(t => [t.id,t]));
      for (const f of comp.fixtures) {
        if (!['FINISHED','SCHEDULED'].includes(f.status)) continue;
        const finished = f.status === 'FINISHED';
        const home = teams.get(f.home), away = teams.get(f.away);
        if (personal && !(finished ? f.played.includes(member) :
          [home,away].some(t => t?.players?.some(p => ((f.replacements||[]).find(r=>r.outId===p.id&&r.teamId===t.id)?.player?.id||p.id) === member)))) continue;
        const name = (home?.label || 'Tuan rumah') + ' – ' + (away?.label || 'Tamu');
        const stats = [1,0,0,0,0,Number(member === f.motm)];
        if (finished && personal) for (const e of f.events) {
          if (e.memberId === member) {
            if (e.kind === 'GOAL' && f.careerCounting?.goals !== false) stats[1]++;
            if (e.kind === 'SAVE') stats[3]++;
            if (e.kind === 'OWN_GOAL') stats[4]++;
          }
          if (e.kind === 'GOAL' && e.assistId === member && f.careerCounting?.assists !== false) stats[2]++;
        }
        add(f.date, f.time, {name, detail:[state.clubs.find(c=>c.id===comp.clubId)?.name, comp.name, comp.venue].filter(Boolean).join(' · '),
          kind:finished?'result':'fixture', score:finished?score(f):'', stats});
      }
    }
    for (const d of state.days) {
      const member = membership.get(d.clubId);
      if (!member || d.status === 'CANCELLED') continue;
      const name = state.clubs.find(c=>c.id===d.clubId)?.name || 'Klub';
      const x = d.externalResult;
      if (d.external && x) {
        const player = (x.players || []).find(p=>p.id===member);
        if (!personal || player) {
          const stats = personal ? [1,x.careerCounting?.goals===false?0:player.goals,x.careerCounting?.assists===false?0:player.assists,player.saves,player.ownGoals,Number(x.motm===member)] : [0,0,0,0,0,0];
          add(d.date,d.time,{kind:'result',name:name+' – '+d.external.opponent,detail:[name,'Lawan tim lain',d.venue].filter(Boolean).join(' · '),score:x.scoreFor+' : '+x.scoreAgainst,stats});
        }
        continue;
      }
      if (personal && !state.attendance.some(a => a.dayId === d.id && a.memberId === member && a.status === 'PRESENT')) continue;
      add(d.date,d.time,{kind:'agenda',name:d.venue || 'Agenda klub',detail:name});
    }
    entries.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
    const current = week(today);
    const weeks = [...new Set([current,...entries.map(e=>week(e.date))])].sort().reverse();
    function edition(start) {
      const items = entries.filter(e=>week(e.date)===start);
      const results = items.filter(e=>e.kind==='result').reverse();
      const schedule = items.filter(e=>e.kind!=='result');
      const stats = [0,0,0,0,0,0];
      if (personal) for (const r of results) r.stats.forEach((n,i)=>stats[i]+=n);
      const next = schedule.find(e=>e.date>today || (e.date===today && (!e.time || e.time >= nowTime)));
      return {period:period(start), results, schedule, stats, next};
    }
    return {current, weeks, edition};
  }
  const api = {collect,period,formatDate:date=>dateLabel.format(asUTC(date))};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.GBBulletin = api;
})();
