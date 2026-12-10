'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('assets/v043b/pilot.js','utf8');
test('display order follows chronological calendar rather than immutable insertion number',()=>{
 const fn=s.split('\n').find(x=>x.startsWith('function fixtureOrder(')),order=vm.runInNewContext(fn+';fixtureOrder',{chronological:(a,b)=>(a.date+a.time).localeCompare(b.date+b.time)});
 const a1={id:'1',number:1,date:'2026-12-18',time:'21:13'},a2={id:'2',number:2,date:'2026-12-18',time:'21:00'},c={fixtures:[a1,a2]};a.equal(order(c,a2),1);a.equal(order(c,a1),2);
});
test('planned match card shares official scoreboard layout without fabricating score or activity actions',()=>{
 const start=s.indexOf('function plannedFixtureCard('),end=s.indexOf('function prepareMatchFromCard(',start);
 let manual=false;const render=vm.runInNewContext(s.slice(start,end)+';plannedFixtureCard',{E:String,can:()=>true,dashboardWritable:()=>true,manualSeasonAllowed:()=>manual,squadName:t=>t.label,trashButton:(label,action)=>'<button data-a="'+action+'">'+label+'</button>',btn:(label,action,id)=>'<button data-a="'+action+'" data-id="'+id+'">'+label+'</button>'});
 const html=render({id:'S1'},true,[{id:'T1',label:'Merah'},{id:'T2',label:'Biru'}],'S|S1',{home:'T1',away:'T2',date:'2026-12-18',time:'21:00'},0,true);
 a.match(html,/LAGA #1/);a.match(html,/gb-reference-score/);a.match(html,/– : –/);a.match(html,/prepareMatchFromCard/);a.match(html,/editLeague/);a.doesNotMatch(html,/eventTeam|Simulasi|0 : 0|undefined menit/);
 manual=true;const teams=[{id:'T1',label:'Merah'},{id:'T2',label:'Biru'}],f={home:'T1',away:'T2',date:'2026-12-18',time:'21:00'},one=render({id:'S1',leaguePlan:{count:1,duration:15}},true,teams,'S|S1',f,0,true),two=render({id:'S1',leaguePlan:{count:2,duration:15}},true,teams,'S|S1',f,0,true);a.match(one,/15 menit/);a.match(one,/manualSeasonFixture/);a.doesNotMatch(one,/manualSeasonSwap|manualSeasonRemove/);a.match(two,/manualSeasonSwap/);a.match(two,/manualSeasonRemove/);
});

test('inline clock controls use shared server clock and hide writes from read-only users',()=>{
 const start=s.indexOf('function inlineFixtureClock('),end=s.indexOf('let inlineClockTick',start);
 let shared=true,writable=true;
 const render=vm.runInNewContext(s.slice(start,end)+';inlineFixtureClock',{feature:()=>shared,dashboardWritable:()=>writable,E:String,remaining:k=>k.left,clockText:String,btn:(label,action,id)=>'<button data-a="'+action+'">'+label+'</button>'});
 const c={id:'c',duration:15},f={id:'f',status:'SCHEDULED',clock:{left:900000,end:0}};
 a.match(render(c,f,true),/clockStart/);a.match(render(c,f,true),/clockReset/);a.doesNotMatch(render(c,f,true),/clockPause/);
 a.match(render(c,{...f,clock:{left:800000,end:1}},true),/clockPause/);
 writable=false;a.doesNotMatch(render(c,f,true),/clockStart|clockReset/);
 a.doesNotMatch(render(c,f,false),/clockStart|clockReset/);
 a.equal(render(c,{...f,status:'FINISHED'},true),'');
 shared=false;a.equal(render(c,f,true),'');
});

test('manual season calendar is grouped and sorted with real team slots, rejects overlaps',()=>{
 const start=s.indexOf('function manualSeasonDays('),end=s.indexOf('function manualSeasonFixtureEditor(',start);
 const calc=vm.runInNewContext(s.slice(start,end)+';manualSeasonDays',{today:()=> '2026-12-09',chronological:(a,b)=>(a.date+a.time).localeCompare(b.date+b.time)});
 const q={start:'2026-12-18',end:'2026-12-20',leaguePlan:{n:4,duration:13}};
 const rows=[{home:'T3',away:'T4',date:'2026-12-19',time:'19:00'},{home:'T2',away:'T3',date:'2026-12-18',time:'21:13'},{home:'T1',away:'T2',date:'2026-12-18',time:'21:00'}];
 a.deepEqual(JSON.parse(JSON.stringify(calc(rows,q))),[{date:'2026-12-18',time:'21:00',matches:[[1,2,'21:00'],[2,3,'21:13']]},{date:'2026-12-19',time:'19:00',matches:[[3,4,'19:00']]}]);
 a.throws(()=>calc([rows[2],{...rows[1],time:'21:12'}],q),/bertabrakan/);a.throws(()=>calc([{...rows[0],home:'T8'}],q));a.throws(()=>calc([{...rows[0],home:'T4'}],q));a.throws(()=>calc([{...rows[0],time:'23:55'}],q));
 const slotStart=s.indexOf('function nextScheduleSlot('),slotEnd=s.indexOf('function fixtureEditor(',slotStart);const slot=vm.runInNewContext(s.slice(slotStart,slotEnd)+';nextDraftFixtureSlot',{today:()=> '2026-12-09',scoped:()=>[{duration:20,fixtures:[{date:'2026-12-18',time:'21:26'}]}]});const result=slot({date:'2026-12-18',time:'21:00'},{duration:13},false,rows.filter(x=>x.date==='2026-12-18').sort((a,b)=>a.time.localeCompare(b.time)));a.equal(result.date,'2026-12-18');a.equal(result.time,'21:46');a.equal(slot({date:'2026-12-18',time:'23:45'},{duration:15},false,[{date:'2026-12-18',time:'23:45'}]),null);
});

test('discipline never increments score or own goals and remains in player stats',()=>{const F=require('../assets/v042b/competition.js'),f={home:'A',away:'B',status:'FINISHED',played:['p'],events:['GOAL','YELLOW_CARD','RED_CARD','FOUL','SAVE','ASSIST'].map(kind=>({kind,teamId:'A',memberId:'p'}))};const fn=s.split('\n').find(x=>x.startsWith('function score(f)'));a.equal(vm.runInNewContext(fn+';score') (f),'1 : 0');a.deepEqual(F.score(f),{home:1,away:0});const stats=F.stats([{fixtures:[f]}],'p');a.equal(stats.ownGoals,0);a.equal(stats.yellowCards,1);a.equal(stats.redCards,1);a.equal(stats.fouls,1);a.equal(stats.goals,1);});

test('official card matches write permissions for demo, regular owner, member and final fixture',()=>{
 const start=s.indexOf('function matchCardActions('),end=s.indexOf('function officialFixtureScoreboard(',start);
 let writable=false,shared=false;const state={demo:true};
 const render=vm.runInNewContext(s.slice(start,end)+';matchCardActions',{state,dashboardWritable:()=>writable,feature:()=>shared,btn:(label,action,id)=>'<button data-a="'+action+'" data-id="'+id+'">'+label+'</button>'});
 const c={id:'c'},f={id:'f',status:'SCHEDULED'};
 let html=render(c,f,true);a.match(html,/Cuan Hoki.*hanya-baca/);a.match(html,/data-a="shareMatch"/);a.doesNotMatch(html,/data-a="(event|finish|clock)"/);
 state.demo=false;shared=true;html=render(c,f,true);a.match(html,/Ruang kerja hanya-baca/);a.match(html,/Lihat timer/);a.doesNotMatch(html,/data-a="(event|finish)"/);
 writable=true;html=render(c,f,true);a.match(html,/data-a="event"/);a.match(html,/data-a="finish"/);a.doesNotMatch(html,/hanya-baca/);
 for(const output of [render(c,f,false),render(c,{...f,status:'FINISHED'},true)])a.doesNotMatch(output,/data-a="(event|finish)"/);
});
test('read-only match history retains events without edit or void controls',()=>{
 const start=s.indexOf('function matchEventRow('),end=s.indexOf('const formatLabels=',start);
 let writable=false;
 const render=vm.runInNewContext(s.slice(start,end)+';matchEventRow',{GBCompetition:{participants:()=>[{id:'p',name:'Player'}]},mname:String,E:String,dashboardWritable:()=>writable,feature:()=>true,matchActionIcon:(label,action)=>'<button data-a="'+action+'">'+label+'</button>'});
 const c={id:'c'},f={id:'f',status:'SCHEDULED'},e={id:'e',kind:'YELLOW_CARD',memberId:'p',minute:5};
 a.match(render(c,f,e,true),/Kartu kuning/);a.doesNotMatch(render(c,f,e,true),/data-a="(editEvent|void)"/);
 writable=true;a.match(render(c,f,e,true),/data-a="editEvent"/);a.match(render(c,f,e,true),/data-a="void"/);
 a.doesNotMatch(render(c,f,e,false),/data-a="(editEvent|void)"/);a.doesNotMatch(render(c,{...f,status:'FINISHED'},e,true),/data-a="(editEvent|void)"/);
});

test('match plan exposes participant and team preparation even when enough players exist',()=>{
 const start=s.indexOf('function matchPlanReadiness('),end=s.indexOf('function openOfficialCompetition(',start);
 let people=[{id:'p1'}],writable=true,preparation=true;const ctx={approved:()=>people,state:{attendance:[]},cid:'c',dayGuests:()=>[],can:()=>true,dashboardWritable:()=>writable,privateSetupActive:()=>false,seasonEditable:()=>true,rosterSeasonAllowed:()=>true,rosterCanAdd:()=>true,feature:k=>k==='competitionPreparation'?preparation:true,originalMode:true,E:String,empty:String,btn:(label,action,id)=>'<button data-a="'+action+'" data-id="'+id+'">'+label+'</button>'};
 const render=vm.runInNewContext(s.slice(start,end)+';plannedMatchEntry',ctx),q={id:'S',leaguePlan:{n:2},entries:[{memberId:'p1'}]};
 let html=render(q,true,true);a.match(html,/1 peserta siap/);a.match(html,/data-a="rosterSeason"/);a.match(html,/data-a="prepareCompetition"/);a.doesNotMatch(html,/data-a="publishLeague"/);
 people.push({id:'p2'});q.entries.push({memberId:'p2'});html=render(q,true,true);a.match(html,/data-a="publishLeague"/);a.match(html,/data-a="rosterSeason"/);
 q.preparation={teams:[{}]};a.doesNotMatch(render(q,true,true),/data-a="publishLeague"/);
 preparation=false;a.doesNotMatch(render(q,true,true),/data-a="prepareCompetition"/);writable=false;a.equal(render(q,true,true),'');
});
test('publication routes directly to official score panel and closes preparation dialog',()=>{
 const start=s.indexOf('function openOfficialCompetition('),end=s.indexOf('function purgeRetiredMatchSimulation(',start);
 const ctx={scoped:()=>[{id:'C',dayId:'D'}],privateSetupActive:()=>false,matchdayFocus:'',matchdayPanel:'auto',scheduleSection:'',scheduleCompetition:'',closed:false,route:'',change:t=>{ctx.route=t},$:id=>id==='dialog'?{open:true,close:()=>{ctx.closed=true}}:{querySelectorAll:()=>[]}};
 vm.runInNewContext(s.slice(start,end)+';openOfficialCompetition("C")',ctx);
 a.equal(ctx.matchdayFocus,'D');a.equal(ctx.matchdayPanel,'scores');a.equal(ctx.scheduleCompetition,'C');a.equal(ctx.route,'schedule');a.equal(ctx.closed,true);
});

test('bulk roster names reject duplicates, existing players, oversize input and normalize spacing',()=>{
 const start=s.indexOf('function bulkRosterNames('),end=s.indexOf('function bulkRosterEligible(',start);
 const parse=vm.runInNewContext(s.slice(start,end)+';bulkRosterNames');
 a.deepEqual(Array.from(parse('Andi  Saputra\nBudi\n',['Existing'])),['Andi Saputra','Budi']);
 a.throws(()=>parse('Andi\nandi',[]),/berulang/);a.throws(()=>parse('Budi',['budi']),/sudah ada/);
 a.throws(()=>parse(Array.from({length:41},(_,i)=>'Pemain '+i).join('\n'),[]),/40/);
 a.throws(()=>parse('X'.repeat(61),[]),/60/);
});
test('canonical scoreboard has exactly one activity action per team and no false write controls',()=>{
 const start=s.indexOf('function officialFixtureScoreboard('),end=s.indexOf('function draftFixtures(',start);
 let writable=true;const render=vm.runInNewContext(s.slice(start,end)+';officialFixtureScoreboard',{competitionScope:()=>'',dashboardWritable:()=>writable,feature:()=>true,E:String,squadName:t=>t.label,score:()=> '0 : 0'});
 const c={id:'C',teams:[{id:'A',label:'Merah'},{id:'B',label:'Biru'}]},f={id:'F',home:'A',away:'B',status:'SCHEDULED'};
 a.equal((render(c,f,true).match(/data-a="eventTeam"/g)||[]).length,2);a.match(render(c,f,true),/Gol \/ Aktivitas/);
 writable=false;a.doesNotMatch(render(c,f,true),/data-a="eventTeam"|<button/);
});

test('bulk roster panel writes canonical actions sequentially, validates capacity and stops after failure without replay',async()=>{
 const start=s.indexOf('function bulkRosterNames('),end=s.indexOf('function rosterSeasonSelect(',start);
 const q={id:'S',clubId:'C',entries:[],cap:3},people=[{id:'P',name:'Existing',position:'FW'}],calls=[];
 let names='New A\nNew B',selected=['P'],failAt=2,closed=false;
 const button={},status={},dialog={open:true,close(){closed=true;this.open=false}},form={isConnected:true,querySelector:()=>button,querySelectorAll:()=>[button]};
 const ctx={originalMode:true,cid:'C',leaving:false,busy:false,dashboardWritable:()=>true,find:()=>q,rosterSeasonAllowed:()=>true,rosterScopeEnabled:()=>true,approved:()=>people,members:()=>people,mname:id=>id,positions:[['FW','Forward']],E:String,empty:String,settingsSelect:()=>'',openPanel:()=>{},$:id=>({gbBulkRoster:form,gbBulkStatus:status,gbBulkAll:null,dialog})[id],FormData:class{getAll(){return selected}get(k){return k==='names'?names:'FW'}},mutate:async(action,payload)=>{calls.push({action,payload});return calls.length!==failAt}};
 const panel=vm.runInNewContext(s.slice(start,end)+';bulkRosterPanel',ctx);panel('S|S');
 const submit=()=>form.onsubmit({preventDefault(){}});
 q.cap=2;await submit();a.match(status.textContent,/kuota/);a.equal(calls.length,0);
 q.cap=3;await submit();a.equal(calls.length,2);a.equal(calls[0].action,'season.add');a.equal(calls[0].payload.clubId,'C');a.equal(calls[1].action,'roster.add');a.equal(calls[1].payload.name,'New A');a.match(status.textContent,/1 dari 3 pemain tersimpan/);
 await submit();a.equal(calls.length,2);a.equal(button.disabled,false);button.onclick();a.equal(closed,true);
});

test('second yellow is derived without synthetic red or a score change and void restores eligibility',()=>{
 const F=require('../assets/v042b/competition.js'),c={disciplinePolicy:{secondYellow:true,redBan:1,yellowLimit:3,yellowBan:1},fixtures:[]};
 const f={home:'A',away:'B',status:'FINISHED',played:['p','q'],events:[{id:'goal',kind:'GOAL',teamId:'A',memberId:'p'},{id:'y1',kind:'YELLOW_CARD',teamId:'A',memberId:'p'},{id:'y2',kind:'YELLOW_CARD',teamId:'A',memberId:'p'},{id:'red',kind:'RED_CARD',teamId:'B',memberId:'q'}]};c.fixtures=[f];
 let d=F.discipline(c,f);a.deepEqual([...d.dismissed],['p','q']);a.deepEqual([...d.secondYellowEvents],['y2']);
 a.deepEqual(F.score(f),{home:1,away:0});const p=F.stats([c],'p');a.equal(p.yellowCards,2);a.equal(p.redCards,undefined);a.equal(p.secondYellowDismissals,1);a.equal(F.stats([c],'q').redCards,1);
 f.events=f.events.filter(e=>e.id!=='y1');d=F.discipline(c,f);a.deepEqual([...d.dismissed],['q']);a.equal(d.secondYellowEvents.size,0);a.equal(F.stats([c],'p').secondYellowDismissals,undefined);
 c.disciplinePolicy=null;a.equal(F.discipline(c,f).dismissed.size,0);a.deepEqual(F.score(f),{home:1,away:0});
});
test('discipline configuration remains opt-in and owner only before fixture use',()=>{
 const start=s.indexOf('function disciplinePolicyEditable('),end=s.indexOf('function disciplinePolicyPanel(',start);
 let owner=true,writable=true,enabled=true,pristine=true;const render=vm.runInNewContext(s.slice(start,end)+';disciplinePolicySummary',{originalMode:true,feature:()=>enabled,dashboardWritable:()=>writable,can:()=>owner,cid:'C',fixtureEditable:()=>pristine,empty:String,btn:(label,action)=>'<button data-a="'+action+'">'+label+'</button>'});
 const c={id:'Z',clubId:'C',fixtures:[{}]};a.match(render(c),/pencatatan saja/);a.match(render(c),/disciplinePolicy/);
 owner=false;a.equal(render(c),'');owner=true;writable=false;a.equal(render(c),'');writable=true;enabled=false;a.equal(render(c),'');enabled=true;pristine=false;a.equal(render(c),'');
 c.disciplinePolicy={secondYellow:true,redBan:1,yellowLimit:3,yellowBan:2};a.match(render(c),/Kuning kedua = pengusiran/);a.match(render(c),/3 kuning = 2 laga skors/);a.doesNotMatch(render(c),/data-a="disciplinePolicy"/);
});

test('formation eligibility excludes only suspended players of this fixture and team, never infers history',()=>{
 const start=s.indexOf('function eligibleFixtureFormationRows('),end=s.indexOf('function fixtureLineupPanel(',start);
 const pick=vm.runInNewContext(s.slice(start,end)+';eligibleFixtureFormationRows');
 const f={fixtureLineup:[{id:'p',teamId:'A',x:20,y:50},{id:'q',teamId:'A',x:35,y:50},{id:'r',teamId:'B'}],suspended:['p'],formationEligibleOnly:true};
 a.deepEqual(Array.from(pick(f,'A'),p=>p.id),['q']);a.deepEqual(Array.from(pick(f,'B'),p=>p.id),['r']);
 a.deepEqual(Array.from(pick({...f,formationEligibleOnly:false},'A'),p=>p.id),['p','q']);a.deepEqual(Array.from(pick({fixtureLineup:[]},'A')),[]);
});

test('substitution uses incoming identity without goals or assists',()=>{
 const F=require('../assets/v042b/competition.js'),f={home:'A',away:'B',status:'FINISHED',played:['out','in'],events:[{kind:'SUBSTITUTION',memberId:'out',incomingId:'in',assistId:null,teamId:'A'}]};
 a.deepEqual(F.score(f),{home:0,away:0});for(const id of ['out','in']){const x=F.stats([{fixtures:[f]}],id);a.equal(x.main,1);a.equal(x.assists,0);a.equal(x.goals,0)}
});

 test('recorded substitution projection distinguishes unknown, known playing and substituted out',()=>{
 const start=s.indexOf('function recordedPlayingState('),end=s.indexOf('function substitutionPanel(',start);
 const project=vm.runInNewContext(s.slice(start,end)+';recordedPlayingState');
 const f={events:[{kind:'GOAL',memberId:'a',assistId:'b'},{kind:'YELLOW_CARD',memberId:'bench'}]};
 let x=project(f);a.deepEqual([...x.active],['a','b']);a.equal(x.active.has('bench'),false);a.equal(x.out.size,0);
 f.events.push({kind:'SUBSTITUTION',memberId:'a',incomingId:'c'});x=project(f);a.deepEqual([...x.active],['b','c']);a.deepEqual([...x.out],['a']);
 f.events.push({kind:'SUBSTITUTION',memberId:'c',incomingId:'a'});x=project(f);a.deepEqual([...x.active],['b','a']);a.deepEqual([...x.out],['c']);
 });

 test('finalization requires both substitution players but does not infer appearances from bench cards',()=>{
 const start=s.indexOf('function requiredPlayedEventIds('),end=s.indexOf('function substitutionPanel(',start);
 const collect=vm.runInNewContext(s.slice(start,end)+';requiredPlayedEventIds');
 const f={events:[{kind:'GOAL',memberId:'a',assistId:'b'},{kind:'SUBSTITUTION',memberId:'a',incomingId:'c'},{kind:'YELLOW_CARD',memberId:'bench'},{kind:'RED_CARD',memberId:'bench2'},{kind:'FOUL',memberId:'d'}]};
 a.deepEqual([...collect(f,true)],['a','b','c','d']);a.deepEqual([...collect(f,false)],['a','b','c','bench','bench2','d']);
 });

 test('locked lineup projects starters, substitutes, bench cards and active dismissal',()=>{
 const start=s.indexOf('function lockedLineupState('),end=s.indexOf('// Only recorded activity',start);const project=vm.runInNewContext(s.slice(start,end)+';lockedLineupState');const c={disciplinePolicy:{secondYellow:true}},f={home:'H',away:'A',startingLineup:{home:['h'],away:['a'],limit:1,reentry:false},lineupLockedAt:'2026-12-09',events:[{kind:'SUBSTITUTION',memberId:'h',incomingId:'h2',teamId:'H'},{kind:'YELLOW_CARD',memberId:'bench'},{kind:'RED_CARD',memberId:'h2'}]};const x=project(c,f);a.deepEqual([...x.active],['a']);a.deepEqual([...x.appeared],['h','a','h2']);a.deepEqual([...x.dismissed],['h2']);a.equal(x.counts.H,1);a.equal(project(c,{...f,lineupLockedAt:null}),null);a.equal(project(c,{events:[]}),null);
 });

 test('configured fixture exposes kickoff instead of premature activity or finalization',()=>{
 const start=s.indexOf('function matchCardActions('),end=s.indexOf('function officialFixtureScoreboard(',start);const render=vm.runInNewContext(s.slice(start,end)+';matchCardActions',{dashboardWritable:()=>true,feature:()=>true,btn:(label,action)=>action,state:{}});const c={id:'c',duration:10};const f={id:'f',status:'SCHEDULED',startingLineup:{home:['h'],away:['a']},lineupLockedAt:null};const draft=render(c,f,true);a.match(draft,/clockStart/);a.doesNotMatch(draft,/\bevent\b|\bfinish\b|\bsubstitution\b/);const live=render(c,{...f,lineupLockedAt:'locked'},true);a.match(live,/event/);a.match(live,/finish/);a.match(live,/substitution/);
 });

 test('dismissal replacement consumes a vacancy once in projection without incrementing substitution counter or score',()=>{
 const start=s.indexOf('function lockedLineupState('),end=s.indexOf('// Only recorded activity',start);const project=vm.runInNewContext(s.slice(start,end)+';lockedLineupState');const c={disciplinePolicy:{secondYellow:true}},f={home:'H',away:'A',startingLineup:{home:['h'],away:['a'],limit:1,reentry:true,dismissalReplacement:true},lineupLockedAt:'locked',events:[{kind:'SUBSTITUTION',memberId:'h',incomingId:'h2',teamId:'H'},{kind:'RED_CARD',memberId:'bench'},{kind:'RED_CARD',memberId:'h2'}]};let x=project(c,f);a.deepEqual([...x.vacancies],['h2']);a.deepEqual([...x.active],['a']);f.events.push({kind:'DISMISSAL_REPLACEMENT',memberId:'h2',incomingId:'h',teamId:'H'});x=project(c,f);a.deepEqual([...x.vacancies],[]);a.deepEqual([...x.active],['a','h']);a.equal(x.counts.H,1);a.equal(x.dismissed.has('h2'),true);const F=require('../assets/v042b/competition.js');a.deepEqual(F.score(f),{home:0,away:0});
 });

test('match activity eligibility is shared by actor, assist and submit without inventing a lineup',()=>{
 const start=s.indexOf('function matchActivityEligibility('),end=s.indexOf('function matchActivity(',start);
 const ps=s.indexOf('function lockedLineupState('),pe=s.indexOf('function requiredPlayedEventIds(',ps);
 const F=require('../assets/v042b/competition.js');
 let enabled=true;
 const eligibility=vm.runInNewContext(s.slice(ps,pe)+s.slice(start,end)+';matchActivityEligibility',{feature:()=>enabled,GBCompetition:F});
 const c={disciplinePolicy:{secondYellow:true,redBan:0,yellowLimit:0}},f={home:'H',away:'A',suspended:['s'],events:[{kind:'SUBSTITUTION',memberId:'out',incomingId:'in',teamId:'H'},{kind:'RED_CARD',memberId:'red',teamId:'H'},{kind:'YELLOW_CARD',memberId:'yellow',teamId:'H'},{kind:'YELLOW_CARD',memberId:'yellow',teamId:'H'}]};
 for(const kind of ['GOAL','OWN_GOAL','SAVE']){
  const reason=eligibility(c,f,kind);
  a.equal(reason('out'),'PLAYER_SUBSTITUTED_OUT');a.equal(reason('red'),'PLAYER_DISMISSED');a.equal(reason('yellow'),'PLAYER_DISMISSED');a.equal(reason('s'),'PLAYER_SUSPENDED');a.equal(reason('in'),'');a.equal(reason('unknown'),'');
  const edit=eligibility(c,f,kind,true);a.equal(edit('out'),'');a.equal(edit('red'),'');a.equal(edit('s'),'PLAYER_SUSPENDED');
 }
 const bench=eligibility(c,f,'YELLOW_CARD');a.equal(bench('out'),'');a.equal(bench('red'),'');a.equal(bench('s'),'PLAYER_SUSPENDED');
 const locked={...f,startingLineup:{home:['out','red','yellow'],away:['a']},lineupLockedAt:'locked'};
 for(const kind of ['GOAL','OWN_GOAL','SAVE','FOUL']){const reason=eligibility(c,locked,kind);a.equal(reason('unknown'),'PLAYER_NOT_ACTIVE');a.equal(reason('out'),'PLAYER_NOT_ACTIVE');a.equal(reason('in'),'');}
 a.equal(eligibility(c,locked,'RED_CARD')('unknown'),'');
 enabled=false;a.equal(eligibility(c,f,'GOAL')('out'),'');a.equal(eligibility({...c,disciplinePolicy:null},f,'GOAL')('red'),'');
 const activity=s.slice(end,s.indexOf('function prepSource(',end));
 a.match(activity,/choices=available\.filter\(m=>!eligibility\(m\.id\)\)/);a.match(activity,/m\.id!==actor\.id&&!eligibility\(m\.id\)/);a.match(activity,/reason=eligibility\(p\.memberId\)/);
});

test('finalization awards follow actual players and locked appearance history',()=>{
 const start=s.indexOf('function matchFinalizationSelection('),end=s.indexOf('function finishMatchPanel(',start);
 const F=require('../assets/v042b/competition.js'),choose=vm.runInNewContext(s.slice(start,end)+';matchFinalizationSelection',{GBCompetition:F});
 const c={teams:[{id:'H',players:[{id:'h',position:'GK'},{id:'h2',position:'FW'},{id:'bench',position:'GK'},{id:'ban',position:'GK'}]},{id:'A',players:[{id:'a',position:'GK'},{id:'a2',position:'FW'}]}]},f={home:'H',away:'A',events:[],suspended:['ban']};
 const required=new Set(['h','a','h2']),ids=x=>Array.from(x,p=>p.id);
 let x=choose(c,f,['h','a','h2'],required,true);a.equal(x.reason,'');a.deepEqual(ids(x.players),['h','h2','a']);a.deepEqual(ids(x.keepers),['h','a']);
 a.equal(choose(c,f,['h','a','bench'],required,true).reason,'STARTING_LINEUP_PLAYED_MISMATCH');
 a.equal(choose(c,f,['h','a','h2','bench'],required,true).reason,'STARTING_LINEUP_PLAYED_MISMATCH');
 a.equal(choose(c,f,['h','a'],required,false).reason,'EVENT_OR_MOTM_NOT_PLAYED');
 a.equal(choose(c,f,['h','h2'],new Set(),false).reason,'INVALID_PLAYED');
 a.equal(choose(c,f,['h','a','ban'],new Set(),false).reason,'INVALID_PLAYED');
 a.equal(choose(c,f,['h','a','a'],new Set(),false).reason,'INVALID_PLAYED');
 const ownGoal={...f,events:[{kind:'OWN_GOAL',teamId:'H',memberId:'h2'}]};a.deepEqual(F.score(ownGoal),{home:0,away:1});
 x=choose(c,ownGoal,['h','h2','a'],new Set(['h2']),false);a.equal(x.reason,'');a.deepEqual(ids(x.keepers),['a']);
 const awayOwnGoal={...f,events:[{kind:'OWN_GOAL',teamId:'A',memberId:'a2'}]};a.deepEqual(F.score(awayOwnGoal),{home:1,away:0});
 x=choose(c,awayOwnGoal,['h','a','a2'],new Set(['a2']),false);a.equal(x.reason,'');a.deepEqual(ids(x.keepers),['h']);
 const panel=s.slice(end,s.indexOf('function keeperFields(',end));a.match(panel,/type="hidden" name="played"/);a.match(panel,/selection\.players\.some/);a.match(panel,/validCleanSheets\(c,f,played,keepers\)/);a.match(panel,/ps\.filter\(\(\[v\]\)=>allowed\.has\(v\)\)/);
});

test('official standings and player appearances follow final results, shared sporting rank and correction',()=>{
 const F=require('../assets/v042b/competition.js'),start=s.indexOf('function sportingRankedRows('),end=s.indexOf('function disciplinePolicyEditable(',start);
 const ui=vm.runInNewContext(s.slice(start,end)+';({sportingRankedRows,standingsTable})',{E:String,squadName:t=>t.label});
 const teams=[{id:'A',label:'Alpha',players:[{id:'a',name:'Alpha player'}]},{id:'B',label:'Beta',players:[{id:'b',name:'Beta player'}]},{id:'C',label:'Charlie',players:[{id:'c',name:'Charlie player'}]}];
 const ab={home:'A',away:'B',status:'FINISHED',played:['a','b'],events:[{kind:'GOAL',memberId:'a',teamId:'A'},{kind:'OWN_GOAL',memberId:'b',teamId:'B'}]},ac={home:'A',away:'C',status:'FINISHED',played:['a','c'],events:[{kind:'GOAL',memberId:'a',teamId:'A'},{kind:'OWN_GOAL',memberId:'c',teamId:'C'}]},bc={home:'B',away:'C',status:'SCHEDULED',played:[],events:[{kind:'GOAL',memberId:'b',teamId:'B'}]};
 const c={teams,fixtures:[ab,ac,bc]},values=rows=>Array.from(rows,r=>[r.id,r.main,r.win,r.draw,r.loss,r.gf,r.ga,r.points,r.sportingRank]);
 let ranked=ui.sportingRankedRows(F.standings(c));a.deepEqual(values(ranked),[['A',2,2,0,0,4,0,6,1],['B',1,0,0,1,0,2,0,2],['C',1,0,0,1,0,2,0,2]]);
 for(const compact of [false,true]){const html=ui.standingsTable(F.standings(c),teams,'C|1',compact);a.match(html,/<td>2<\/td><th scope="row">Beta/);a.match(html,/<td>2<\/td><th scope="row">Charlie/);a.match(html,/Peringkat bersama/);}
 a.equal(F.stats([c],'a').main,2);a.equal(F.stats([c],'a').goals,2);a.equal(F.stats([c],'b').goals,0);a.equal(F.stats([c],'b').ownGoals,1);
 ab.status='SCHEDULED';a.equal(F.stats([c],'a').main,1);a.equal(F.stats([c],'b').ownGoals,0);a.equal(F.standings(c).find(r=>r.id==='A').points,3);
 ab.events=[{kind:'OWN_GOAL',memberId:'a',teamId:'A'}];ab.status='FINISHED';a.equal(F.stats([c],'a').main,2);a.equal(F.stats([c],'a').goals,1);a.equal(F.stats([c],'a').ownGoals,1);a.deepEqual(F.score(ab),{home:0,away:1});a.equal(F.standings(c).find(r=>r.id==='B').points,3);
 const blank=F.standings({teams,fixtures:[]});a.deepEqual(Array.from(ui.sportingRankedRows(blank),r=>r.sportingRank),[null,null,null]);a.match(ui.standingsTable(blank,teams,'C|1'),/peringkat belum terbentuk/);
 const table=s.slice(s.indexOf('function tables('),s.indexOf('function sessionAwardEligible('));a.match(table,/\['main','Penampilan pemain/);a.match(table,/Belum ada pertandingan final untuk statistik pemain/);
 const share=s.slice(s.indexOf('function shareCompetition('),s.indexOf('const plusDate',s.indexOf('function shareCompetition(')));a.match(share,/sportingRankedRows\(GBCompetition\.standings\(c\)\)/);
});

test('official recap numbers follow actual chronological fixture order and exclude unfinished games',()=>{
 const start=s.indexOf('function matchdayRecapRows('),end=s.indexOf('function matchdayRecapPoster(',start),order=s.split('\n').find(x=>x.startsWith('function fixtureOrder('));
 const early={id:'early',number:3,date:'2026-12-01',time:'18:00',home:'A',away:'B',status:'FINISHED',events:[]},late={...early,id:'late',number:1,time:'20:00'},mid={...early,id:'mid',number:2,time:'19:00',status:'SCHEDULED'};
 const c={dayId:'d',teams:[{id:'A',label:'Alpha'},{id:'B',label:'Beta'}],fixtures:[late,mid,early]},F=require('../assets/v042b/competition.js');
 const api=vm.runInNewContext(order+'\n'+s.slice(start,end)+';({matchdayRecapRows,matchdayRecapText})',{chronological:(a,b)=>(a.date+a.time).localeCompare(b.date+b.time),scoped:()=>[c],club:()=>({name:'Club'}),score:f=>{const v=F.score(f);return v.home+' : '+v.away}});
 const day={id:'d',date:'2026-12-01',venue:'Pitch'},rows=api.matchdayRecapRows(day);
 a.deepEqual(Array.from(rows,r=>r.detail),['Laga #1 · 2026-12-01 18:00 WIB','Laga #3 · 2026-12-01 20:00 WIB']);
 a.match(api.matchdayRecapText(day),/Rekap sementara/);a.match(api.matchdayRecapText(day),/2\/3 laga selesai/);
 mid.status='FINISHED';a.match(api.matchdayRecapText(day),/Rekap hasil pertandingan/);
 late.status='SCHEDULED';a.equal(api.matchdayRecapRows(day).length,2);
});

test('external result selection mirrors official totals and award eligibility',()=>{
 const start=s.indexOf('function externalResultSelection('),end=s.indexOf('function externalResultPanel(',start),choose=vm.runInNewContext(s.slice(start,end)+';externalResultSelection');
 const players=[{id:'gk',position:'GK'},{id:'fw',position:'FW'},{id:'bench',position:'GK'}],rows=[{id:'gk',goals:0,assists:1,saves:3,ownGoals:0},{id:'fw',goals:2,assists:0,saves:0,ownGoals:0},{id:'bench',goals:0,assists:0,saves:0,ownGoals:0}],played=['gk','fw'];
 let x=choose(players,played,rows,3,0,'fw','gk');a.equal(x.reason,'');a.deepEqual(Array.from(x.keepers,p=>p.id),['gk']);
 a.match(choose(players,played,rows,1,0,'','').reason,/total gol/);
 a.match(choose(players,played,rows,3,1,'','gk').reason,/Clean sheet/);
 a.match(choose(players,played,rows,3,0,'bench','').reason,/MOTM/);
 a.match(choose(players,played,rows,3,0,'','fw').reason,/Clean sheet/);
 a.match(choose(players,['fw'],rows,3,0,'','').reason,/Centang pemain/);
 a.match(choose(players,played,[rows[0],{...rows[1],assists:1},rows[2]],3,0,'','').reason,/total gol/);
 a.match(choose(players,played,[rows[0],{...rows[1],ownGoals:1},rows[2]],3,0,'','').reason,/total gol/);
 a.match(choose(players,played,rows,3.5,0,'','').reason,/bilangan bulat/);
 a.equal(choose(players,played,rows,3,1,'fw','').reason,'');
 const guard=s.slice(s.indexOf('function externalResultEditable('),start),allowed=vm.runInNewContext(guard+';externalResultEditable',{cid:'c',feature:()=>true,dashboardWritable:()=>true,privateSetupActive:()=>false,can:(...r)=>r.includes('MATCH_ADMIN'),today:()=> '2026-12-10',scoped:()=>[]});
 const day={clubId:'c',external:{},status:'OPEN',date:'2026-12-10'};
 a.equal(allowed(day),true);a.equal(allowed({...day,externalResult:{}}),false);a.equal(allowed({...day,archivedAt:'x'}),false);a.equal(allowed({...day,clubId:'other'}),false);
});

test('season roster preserves administrative enrollment and enforces identity and position quotas',()=>{
 const start=s.indexOf('function rosterSeasonAllowed('),end=s.indexOf('function rosterSeasonPanel(',start);
 const context={feature:()=>true,cid:'c',dashboardWritable:()=>true,seasonEditable:()=>true,privateSetupActive:()=>false};
 const api=vm.runInNewContext(s.slice(start,end)+';({rosterSeasonAllowed,seasonRosterCapacityBlock,seasonRosterMemberBlock})',context);
 const q={clubId:'c',cap:3,goalkeeperCap:1,open:false,entries:[{memberId:'gk',position:'GK'}],absences:[{memberId:'abs'}]},m=(id,position='FW',status='APPROVED')=>({id,position,status});
 a.equal(api.rosterSeasonAllowed(q),true);a.equal(api.rosterSeasonAllowed({...q,clubId:'other'}),false);
 a.equal(api.seasonRosterMemberBlock(q,m('gk','GK')),'Sudah terdaftar');a.equal(api.seasonRosterMemberBlock(q,m('abs')),'Berhalangan');a.equal(api.seasonRosterMemberBlock(q,m('old','FW','INACTIVE')),'Nonaktif');
 a.equal(api.seasonRosterMemberBlock(q,m('new','GK')),'Kuota posisi penuh.');a.equal(api.seasonRosterMemberBlock(q,m('new')),'');
 const full={...q,entries:[...q.entries,{memberId:'a',position:'FW'},{memberId:'b',position:'FW'}]};a.equal(api.seasonRosterCapacityBlock(full,'FW'),'Kuota peserta penuh.');
 a.equal(api.seasonRosterCapacityBlock({...q,entries:[{memberId:'a',position:'FW'},{memberId:'b',position:'FW'}]},'FW'),'Kuota posisi penuh.');
 context.dashboardWritable=()=>false;a.equal(api.rosterSeasonAllowed(q),false);
});
