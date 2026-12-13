const test=require('node:test'),a=require('node:assert/strict'),s=require('../assets/brand/sporting-services.js'),catalog=require('../assets/brand/creative-services.js');
const club={id:'club',name:'Klub A',color:'#123456'},today='2026-12-13';
const home={id:'h',label:'Tim H'},away={id:'a',label:'Tim A'};
const players=[{id:'p',name:'Pemain P',teamId:'h',position:'GK'},{id:'q',name:'Pemain Q',teamId:'a',position:'FW'}];
const f={id:'f',home:'h',away:'a',date:today,time:'19:00',status:'FINISHED',played:['p','q'],motm:'p',startingLineup:{size:1,home:['p'],away:['q']},fixtureLineup:players,lineupLockedAt:'2026-12-13T12:00:00Z'};
const c={id:'c',clubId:'club',name:'Liga A',format:'LEAGUE_TABLE',teams:[home,away],fixtures:[f]};
const rank=()=>[{id:'h',label:'Tim H',sportingRank:1,main:1,win:1,draw:0,loss:0,gf:2,ga:0,points:3},{id:'a',label:'Tim A',sportingRank:2,main:1,win:0,draw:0,loss:1,gf:0,ga:2,points:0}];
const get=(kind,comps=[c],days=[])=>s.advanced(kind,club,days,comps,{today,score:()=> '2 : 0',rank,participants:()=>players});
test('starter lists never reconstruct unstored players and enforce team membership',()=>{
 const rows=get('lineup');a.equal(rows.length,2);a.deepEqual(rows[0].table,[['1','Pemain P','GK']]);
 a.equal(get('lineup',[{...c,fixtures:[{...f,startingLineup:null}]}]).length,0);
 a.equal(get('lineup',[{...c,fixtures:[{...f,startingLineup:{size:1,home:['q'],away:['p']}}]}]).length,0);
 a.equal(get('lineup',[{...c,clubId:'other'}]).length,0);
});
test('MOTM only from final confirmed participants and actual result award',()=>{
 a.equal(get('motm')[0].rows[0][1],'Pemain P');
 a.equal(get('motm',[{...c,fixtures:[{...f,status:'SCHEDULED'}]}]).length,0);
 a.equal(get('motm',[{...c,fixtures:[{...f,played:['q']}]}]).length,0);
 const d={id:'d',clubId:'club',status:'CLOSED',date:today,time:'20:00',external:{opponent:'Klub B'},externalResult:{motm:'x',scoreFor:1,scoreAgainst:1,players:[{id:'x',name:'Pemain X'}]}};
 a.equal(get('motm',[],[d])[0].rows[0][1],'Pemain X');
 a.equal(get('motm',[],[{...d,externalResult:{...d.externalResult,motm:'missing'}}]).length,0);
});
test('standings use supplied canonical ranking and final records',()=>{
 const m=get('standings')[0];a.deepEqual(m.table[0],['1','Tim H','1','1','0','0','2–0','3']);a.match(s.caption(m),/Tim H/);
 a.equal(get('standings',[{...c,format:'FRIENDLY'}]).length,0);a.equal(get('standings',[{...c,fixtures:[{...f,status:'SCHEDULED'}]}]).length,0);
 const shared=s.advanced('standings',club,[],[c],{today,rank:()=>rank().map(x=>({...x,sportingRank:1})),score:()=>'',participants:()=>[]})[0];a.equal(shared.table[1][0],'1');
});
test('recruitment respects admission state and no private invitation data',()=>{
 const snap={demo:false,available:5,club:{name:'Klub A',admission:'OPEN',sport:'FUTSAL',city:'Kota',venue:'Lapangan'}};
 a.match(s.caption(s.recruitment(club,snap)[0]),/Slot anggota: 5/);
 a.equal(s.recruitment(club,{...snap,available:0}).length,0);
 a.equal(s.recruitment(club,{...snap,club:{...snap.club,admission:'CLOSED'}}).length,0);
 a.match(s.caption(s.recruitment(club,{...snap,club:{...snap.club,admission:'INVITE'}})[0]),/Hubungi pengurus/);
});
test('advanced contracts remain gated and table rendering includes actual names',()=>{
 for(const id of ['lineup','motm','standings'])a.match(catalog.renderPhase('MANAGE',{readyOutputs:[id]}),new RegExp('data-id="'+id+'"'));
 a.doesNotMatch(catalog.renderPhase('MANAGE',{}),/sportingServiceOpen/);
 const seen=[],g={fillRect(){},measureText(t){return {width:t.length*12}},fillText(t){seen.push(t)}};
 s.paint({getContext:()=>g},get('lineup')[0]);a.ok(seen.includes('Pemain P'));
});
