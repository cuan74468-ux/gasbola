'use strict';
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GBCareer=api;})(typeof window==='undefined'?globalThis:window,function(){
  const list=x=>Array.isArray(x)?x:[];
  const active=state=>new Set(list(state.clubs).filter(c=>c.status==='APPROVED').map(c=>c.id));
  function own(state,clubId=''){
    const clubs=active(state);
    return list(state.myMemberships).filter(m=>m.status==='APPROVED'&&clubs.has(m.clubId)&&(!clubId||m.clubId===clubId));
  }
  function performance(state, clubId='', memberId=''){
    const allowed=own(state,clubId), scope=new Set(allowed.map(m=>m.clubId));
    const memberships=memberId?list(state.members).filter(m=>m.id===memberId&&m.status==='APPROVED'&&scope.has(m.clubId)):allowed;
    const ids=new Map(memberships.map(m=>[m.clubId,m.id])), totals=[0,0,0,0,0,0], matches=[];
    let cleanSheets=0;
    for(const c of list(state.comps)){
      const id=ids.get(c.clubId);if(!id)continue;
      const teams=new Map(list(c.teams).map(t=>[t.id,t]));
      for(const f of list(c.fixtures)){
        if(f.status!=='FINISHED'||!list(f.played).includes(id))continue;
        if(list(f.cleanSheets).includes(id))cleanSheets++;
        const stats=[1,0,0,0,0,Number(f.motm===id)];let h=0,a=0;
        for(const e of list(f.events)){
          if(e.memberId===id){if(e.kind==='GOAL'&&f.careerCounting?.goals!==false)stats[1]++;else if(e.kind==='SAVE')stats[3]++;else if(e.kind==='OWN_GOAL')stats[4]++;}
          if(e.kind==='GOAL'&&e.assistId===id&&f.careerCounting?.assists!==false)stats[2]++;
          if(e.kind==='GOAL'||e.kind==='OWN_GOAL'){
            if(!f.home||!f.away||(e.teamId!==f.home&&e.teamId!==f.away))continue;
            if(e.kind==='GOAL'?e.teamId===f.home:e.teamId===f.away)h++;else a++;
          }
        }
        const home=teams.get(f.home),away=teams.get(f.away);
        const contains=t=>list(t?.players).some(p=>(list(f.replacements).find(r=>r.outId===p.id&&r.teamId===t.id)?.player?.id||p.id)===id);const side=contains(home)?'HOME':contains(away)?'AWAY':'';
        const form=!side?'':h===a?'S':(side==='HOME'?h>a:a>h)?'M':'K';
        stats.forEach((n,i)=>totals[i]+=n);
        matches.push({date:f.date||'',time:f.time||'',club:list(state.clubs).find(x=>x.id===c.clubId)?.name||'',competition:c.name||'Pertandingan',home:home?.label||'Tim A',away:away?.label||'Tim B',score:h+' : '+a,form,stats});
      }
    }
    for(const d of list(state.days)){
      const id=ids.get(d.clubId),x=d.externalResult,m=list(x?.players).find(p=>p.id===id);if(!id||!m)continue;
      const stats=[1,x.careerCounting?.goals===false?0:m.goals,x.careerCounting?.assists===false?0:m.assists,m.saves,m.ownGoals,Number(x.motm===id)];
      stats.forEach((n,i)=>totals[i]+=n);if(x.cleanSheet===id)cleanSheets++;
      const name=list(state.clubs).find(c=>c.id===d.clubId)?.name||'Klub';
      matches.push({date:d.date,time:d.time,club:name,competition:'Lawan tim lain',home:name,away:d.external.opponent,score:x.scoreFor+' : '+x.scoreAgainst,form:x.scoreFor===x.scoreAgainst?'S':x.scoreFor>x.scoreAgainst?'M':'K',stats});
    }
    matches.sort((a,b)=>(b.date+'T'+b.time).localeCompare(a.date+'T'+a.time));
    return {totals,matches,cleanSheets};
  }
  function clubSummary(state,clubId){
    if(!own(state,clubId).length)return null;
    const roster=list(state.members).filter(m=>m.clubId===clubId&&m.status==='APPROVED');
    const comps=list(state.comps).filter(c=>c.clubId===clubId),fixtures=comps.flatMap(c=>list(c.fixtures));
    const counts={GK:0,DF:0,MF:0,FW:0};
    for(const m of roster)if(Object.prototype.hasOwnProperty.call(counts,m.position))counts[m.position]++;
    return {roster:roster.length,counts,competitions:comps.length,finished:fixtures.filter(f=>f.status==='FINISHED').length+list(state.days).filter(d=>d.clubId===clubId&&d.externalResult).length,scheduled:fixtures.filter(f=>f.status==='SCHEDULED').length};
  }
  // Observed match frequencies, not scouting ratings. Missing denominators remain unknown.
  function attributes(perf){
    const matches=list(perf?.matches),known=matches.filter(m=>['M','S','K'].includes(m.form)),n=matches.length;
    const rate=(label,short,rows,predicate)=>{
      const count=rows.filter(predicate).length,total=rows.length;
      return {label,short,count,total,value:total?Math.round(100*count/total):null};
    };
    return [
      rate('Cetak gol','GOL',matches,m=>m.stats[1]>0),
      rate('Beri assist','AST',matches,m=>m.stats[2]>0),
      rate('Penyelamatan','SAVE',matches,m=>m.stats[3]>0),
      rate('Pemain terbaik','MOTM',matches,m=>m.stats[5]>0),
      rate('Menang bersama tim','WIN',known,m=>m.form==='M'),
      rate('Kontribusi gol / assist','G+A',matches,m=>m.stats[1]>0||m.stats[2]>0)
    ];
  }
  function milestones(perf){
    const chronological=list(perf?.matches).filter(m=>typeof m.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(m.date)).slice().sort((a,b)=>(a.date+'T'+(a.time||'')).localeCompare(b.date+'T'+(b.time||'')));
    return [
      ['Debut tercatat',chronological[0]],
      ['Gol pertama tercatat',chronological.find(m=>m.stats?.[1]>0)],
      ['Assist pertama tercatat',chronological.find(m=>m.stats?.[2]>0)],
      ['MOTM pertama tercatat',chronological.find(m=>m.stats?.[5]>0)]
    ].filter(x=>x[1]).sort((a,b)=>(a[1].date+'T'+(a[1].time||'')).localeCompare(b[1].date+'T'+(b[1].time||'')));
  }
  return {own,performance,clubSummary,attributes,milestones};
});
