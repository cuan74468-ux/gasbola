const test=require('node:test'),a=require('node:assert/strict'),s=require('../assets/brand/sporting-services.js'),c=require('../assets/brand/creative-services.js');
const club={id:'club1',name:'Klub A',color:'#123456'},today='2026-12-13';
const day={id:'d1',clubId:'club1',date:today,time:'19:00',venue:'Lapangan',status:'OPEN',external:{opponent:'Klub B'},openGuest:true,guestCost:'Rp 20.000',guestCap:10};
const comp={id:'c1',clubId:'club1',name:'Liga',duration:20,teams:[{id:'a',label:'Tim A'},{id:'b',label:'Tim B'}],fixtures:[{id:'f1',home:'a',away:'b',date:today,time:'20:00',status:'SCHEDULED',events:[]}]};
const get=(kind,days=[day],comps=[comp])=>s.collect(kind,club,days,comps,today,()=> '3 : 1',()=>true);
test('scheduled and final records are separated and scoped',()=>{
 a.equal(get('matchday').length,2);a.equal(get('matchday',[{...day,clubId:'other'}],[{...comp,clubId:'other'}]).length,0);
 a.equal(get('matchday',[{...day,externalResult:{scoreFor:1,scoreAgainst:0}}],[{...comp,fixtures:[{...comp.fixtures[0],events:[{}]}]}]).length,0);
 a.equal(get('matchday',[{...day,date:'2026-02-30'}],[]).length,0);a.equal(get('match-result').length,0);
 const results=get('match-result',[{...day,externalResult:{scoreFor:2,scoreAgainst:1}}],[{...comp,fixtures:[{...comp.fixtures[0],status:'FINISHED'}]}]);
 a.equal(results.length,2);a.ok(results.some(x=>x.home==='Klub A'&&x.marker==='2 : 1'));a.ok(results.some(x=>x.home==='Tim A'&&x.marker==='3 : 1'));
});
test('mabar uses verified fee and total quota; no automatic admission',()=>{
 const rows=get('mabar');a.equal(rows.length,1);a.match(s.caption(rows[0]),/10 orang \(total\)/);a.match(s.caption(rows[0]),/persetujuan pengurus/);
 a.equal(s.collect('mabar',club,[day],[],today,()=>'',()=>false).length,0);a.equal(get('mabar',[{...day,openGuest:false}],[]).length,0);a.equal(get('mabar',[{...day,guestCost:''}],[]).length,0);
});
test('player stats and scope-specific routes',()=>{
 const m=s.player({name:'Pemain',identity:'GK',scope:'Semua klub',stats:[8,0,1,12,0,2]});a.equal(m.rows[3][1],'12');a.throws(()=>s.player({name:'Pemain',scope:'Klub',stats:[1]}));
 a.match(c.renderPhase('BUILD',{personal:true,readyOutputs:['player-card']}),/data-id="player-card"/);a.doesNotMatch(c.renderPhase('BUILD',{owner:true,readyOutputs:['player-card']}),/data-id="player-card"/);a.match(c.renderPhase('MANAGE',{readyOutputs:['matchday']}),/data-id="matchday"/);
});
test('fixed composition preserves exact source values and dimensions',()=>{
 const seen=[],g={fillRect(){},measureText(t){return {width:t.length*15}},fillText(t){seen.push(t)}},canvas={getContext:()=>g};
 s.paint(canvas,get('matchday')[0]);a.equal(canvas.width,1080);a.equal(canvas.height,1350);a.ok(seen.includes('Klub B'));a.ok(seen.includes('VS'));
});
