const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),P=require('../pilot/domain'),I=require('../pilot/integrity');
let n=0;const ctx={day:'2026-12-03',now:'2026-12-03T07:00:00Z',id:()=>String(++n).padStart(16,'0'),rand:()=>0},owner={uid:'owner',name:'Owner'},other={uid:'other',name:'Other'},player={uid:'player',name:'Player'},admin={uid:'admin',name:'Admin',admin:true};
const run=(s,a,action,p)=>P.mutate(s,a,{action,requestId:'test-creator-'+(++n),...p},ctx);
const identity={name:'Creator FC',city:'City',venue:'Pitch',sport:'MINI_SOCCER'};
test('one-member creator prepares competition and business without fake players, private across clubs and roles',()=>{
 const s=P.empty();run(s,owner,'club.request',identity);const clubId=s.clubs[0].id;run(s,admin,'club.review',{clubId,approve:true});
 run(s,other,'club.request',{...identity,name:'Other FC'});const otherId=s.clubs[1].id;run(s,admin,'club.review',{clubId:otherId,approve:true});
 const c=s.clubs[0],draft={payment:'DANA',offers:[{category:'MEMBERSHIP',title:'Iuran bulanan',price:50000},{category:'MABAR',title:'Main sore',price:25000}]};
 run(s,owner,'club.businessDraft',{clubId,draft});run(s,owner,'club.careerDefaults',{clubId,counting:{goals:false,assists:true}});
 assert.deepEqual(c.businessDraft,draft);assert.equal(P.view(s,owner).features.creatorDrafts,true);assert.deepEqual(P.view(s,owner).clubs[0].businessDraft,draft);assert.ok(!P.view(s,other).clubs.some(c=>c.businessDraft));
 assert.throws(()=>run(s,other,'club.businessDraft',{clubId,draft}),/FORBIDDEN/);
 assert.throws(()=>run(s,owner,'club.businessDraft',{clubId,draft:{...draft,offers:[{...draft.offers[0],price:-1}]}}),/INVALID_INPUT/);
 assert.throws(()=>run(s,owner,'club.businessDraft',{clubId,draft:{...draft,offers:[draft.offers[0],draft.offers[0]]}}),/INVALID_INPUT/);
 assert.throws(()=>run(s,owner,'club.careerDefaults',{clubId,counting:{goals:'true',assists:true}}),/INVALID_INPUT/);
 const leaguePlan={venue:'Pitch',n:2,count:2,duration:12,days:[{date:'2026-12-04',time:'19:00'}]};
 run(s,owner,'season.create',{clubId,name:'Future league',start:'2026-12-04',end:'2026-12-04',cap:14,leaguePlan});
 const season=s.seasons[0],seasonId=season.id,prep={playersPerTeam:7,teams:[{label:'Merah',color:'#ff0000'},{label:'Putih',color:'#eeeeee'}]};
 run(s,owner,'plan.configure',{clubId,seasonId,preparation:prep});
 const points=Array.from({length:7},(_,i)=>({x:10+i*10,y:90-i*10}));
 run(s,owner,'plan.formation',{clubId,seasonId,teamId:'T1',points});
 run(s,owner,'plan.formation',{clubId,seasonId,teamId:'T2',points});
 assert.deepEqual(season.draftFormations.T1,points);assert.equal(season.entries.length,0);assert.equal(s.comps.length,0);assert.equal(s.members.filter(m=>m.clubId===clubId).length,1);assert.equal(s.cash.length,0);
 assert.throws(()=>run(s,other,'plan.formation',{clubId,seasonId,teamId:'T1',points}),/FORBIDDEN/);
 assert.throws(()=>run(s,owner,'plan.formation',{clubId,seasonId,teamId:'T3',points}),/INVALID_INPUT/);
 assert.throws(()=>run(s,owner,'plan.formation',{clubId,seasonId,teamId:'T1',points:[...points.slice(1),{x:100,y:50}]}),/INVALID_INPUT/);
 assert.throws(()=>run(s,owner,'competition.create',{clubId,seasonId,...leaguePlan}),/LEAGUE_NOT_READY/);
 assert.ok(I.inspect(s).ok);const corrupt=structuredClone(s);corrupt.seasons[0].draftFormations.T1[0].x=999;assert.ok(I.inspect(corrupt).issues.includes('DRAFT_FORMATION'));
 const env={};vm.runInNewContext(fs.readFileSync('gas/pilot/Pilot.gs','utf8'),env);assert.ok(env.GBIntegrity.inspect(s).ok);const cloned=structuredClone(s);env.GBPilot.mutate(cloned,owner,{action:'club.businessDraft',clubId,draft,requestId:'test-parity-00001'},ctx);assert.deepEqual(JSON.parse(JSON.stringify(cloned.clubs[0].businessDraft)),draft);
 // Owner can still use existing QRIS or no QRIS; drafts never create real billing.
 run(s,owner,'club.businessDraft',{clubId,draft:{payment:'EXISTING_QRIS',offers:[]}});
 run(s,player,'club.join',{clubId});run(s,owner,'member.review',{clubId,memberId:s.members.at(-1).id,approve:true});
 assert.equal(P.view(s,player).clubs.find(c=>c.id===clubId).businessDraft,undefined);assert.throws(()=>run(s,player,'club.businessDraft',{clubId,draft}),/FORBIDDEN/);
 // A format change explicitly invalidates obsolete position slots.
 run(s,owner,'plan.configure',{clubId,seasonId,preparation:{...prep,playersPerTeam:5}});assert.equal(season.draftFormations,undefined);
 run(s,owner,'plan.formation',{clubId,seasonId,teamId:'T1',points:points.slice(0,5)});
 run(s,owner,'season.clearPlan',{clubId,seasonId,reason:'Change plan'});assert.equal(season.draftFormations,undefined);assert.ok(I.inspect(s).ok);
});
test('draft formation maps only real members on full roster and club defaults do not alter historical scores',()=>{
 const s=P.empty();run(s,owner,'club.request',identity);const clubId=s.clubs[0].id;run(s,admin,'club.review',{clubId,approve:true});
 const actors=[owner,...Array.from({length:9},(_,i)=>({uid:'p'+i,name:'Player '+i}))];for(const a of actors.slice(1)){run(s,a,'club.join',{clubId});run(s,owner,'member.review',{clubId,memberId:s.members.at(-1).id,approve:true})}
 const date=ctx.day;run(s,owner,'day.create',{clubId,date,time:'19:00',venue:'Pitch',capacity:10,agendaPlan:{n:2,count:1,duration:12}});const d=s.days[0],dayId=d.id;
 const prep={playersPerTeam:5,teams:[{label:'Merah',color:'#ff0000'},{label:'Putih',color:'#eeeeee'}]},points=Array.from({length:5},(_,i)=>({x:20+i*10,y:90-i*15}));
 run(s,owner,'plan.configure',{clubId,dayId,preparation:prep});for(const teamId of ['T1','T2'])run(s,owner,'plan.formation',{clubId,dayId,teamId,points});
 for(const a of actors)run(s,a,'day.rsvp',{clubId,dayId,status:'PRESENT'});
 run(s,owner,'competition.create',{clubId,dayId,name:'Internal',venue:'Pitch',kind:'SINGLE',days:[{date,time:'19:00'}],n:2,count:1,duration:12});
 const comp=s.comps[0],f=comp.fixtures[0];for(const t of comp.teams){assert.equal(t.players.length,5);assert.deepEqual(t.formation.map(({x,y})=>({x,y})),points);assert.ok(t.formation.every(p=>t.players.some(m=>m.id===p.id)))}
 run(s,owner,'club.careerDefaults',{clubId,counting:{goals:false,assists:false}});
 run(s,owner,'match.event',{clubId,compId:comp.id,fixtureId:f.id,event:{kind:'GOAL',memberId:comp.teams[0].players[0].id}});
 run(s,owner,'match.finish',{clubId,compId:comp.id,fixtureId:f.id,played:comp.teams.flatMap(t=>t.players.map(m=>m.id))});
 assert.deepEqual(f.careerCounting,{goals:false,assists:false});assert.equal(require('../v4/competition').standings(comp)[0].gf,1);
 run(s,owner,'club.careerDefaults',{clubId,counting:{goals:true,assists:true}});assert.deepEqual(f.careerCounting,{goals:false,assists:false});assert.ok(I.inspect(s).ok);
});

test('creator can prepare a closed future season while a different season accepts players',()=>{
 const s=P.empty();run(s,owner,'club.request',identity);const clubId=s.clubs[0].id;run(s,admin,'club.review',{clubId,approve:true});
 const base={clubId,start:'2026-12-04',end:'2026-12-20',cap:14};
 run(s,owner,'season.create',{...base,name:'Active season'});run(s,owner,'season.create',{...base,name:'Next draft',registrationOpen:false});
 const [active,draft]=s.seasons;assert.equal(active.open,true);assert.equal(draft.open,false);
 assert.throws(()=>run(s,owner,'season.reopen',{clubId,seasonId:draft.id}),/SEASON_WINDOW/);
 assert.throws(()=>run(s,owner,'season.create',{...base,name:'Invalid',registrationOpen:'false'}),/INVALID_INPUT/);
 assert.throws(()=>run(s,owner,'season.join',{clubId,seasonId:draft.id}),/SEASON_WINDOW/);
 run(s,owner,'season.close',{clubId,seasonId:active.id});run(s,owner,'season.reopen',{clubId,seasonId:draft.id});
 assert.equal(draft.open,true);assert.equal(active.open,false);assert.ok(I.inspect(s).ok);
});

test('independent GAS Creator smoke uses only synthetic in-memory state and no demo dependency',()=>{
 const env={};vm.runInNewContext(fs.readFileSync('gas/pilot/Pilot.gs','utf8'),env);
 const result=JSON.parse(JSON.stringify(env.gbCreatorSmoke_()));
 assert.deepEqual(result,{status:'PASS',members:1,draftOffers:1,draftSlots:7,officialMatches:0,realWrites:0});
});

test('registered account can prepare its own unpublished club without administrator approval, while operations stay blocked',()=>{
 const M=require('../pilot/media'),C=require('../pilot/cms'),s=P.empty();
 assert.equal(P.view(s,owner).features.privateCreatorSetup,true);
 run(s,owner,'club.request',{...identity,privateSetup:true});const clubId=s.clubs[0].id,c=s.clubs[0],mid=s.members[0].id;
 const draft={payment:'DANA',offers:[{category:'MEMBERSHIP',title:'Iuran bulanan',price:50000}]};
 run(s,owner,'club.businessDraft',{clubId,draft});run(s,owner,'club.careerDefaults',{clubId,counting:{goals:false,assists:true}});
 run(s,owner,'club.social',{clubId,social:[]});
 run(s,owner,'club.settings',{clubId,settings:{memberCap:28,admission:'OPEN',rules:'Aturan klub',agendaCap:14,waitlistEnabled:true,playerFee:25000,goalkeeperFee:0,seasonCap:14,teams:2,duration:12,cycleFee:50000,gkFree:true}});
 const leaguePlan={venue:'Pitch',n:2,count:2,duration:12,days:[{date:'2026-12-04',time:'19:00'}]};
 run(s,owner,'season.create',{clubId,name:'Draft league',start:'2026-12-04',end:'2026-12-20',cap:14,registrationOpen:true,leaguePlan});
 const season=s.seasons[0],seasonId=season.id,prep={playersPerTeam:7,teams:[{label:'Merah',color:'#ff0000'},{label:'Putih',color:'#eeeeee'}]};
 run(s,owner,'plan.configure',{clubId,seasonId,preparation:prep});
 const points=Array.from({length:7},(_,i)=>({x:10+i*10,y:90-i*10}));
 run(s,owner,'plan.formation',{clubId,seasonId,teamId:'T1',points});
 run(s,owner,'day.create',{clubId,date:'2026-12-04',time:'19:00',venue:'Pitch',capacity:14,agendaPlan:{n:2,count:1,duration:12}});
 const dayId=s.days[0].id;run(s,owner,'plan.configure',{clubId,dayId,preparation:prep});
 const v=P.view(s,owner);assert.equal(c.status,'PENDING');assert.equal(v.myMemberships[0].status,'PENDING');assert.equal(v.clubs[0].privateSetup,true);assert.equal(v.clubs[0].inviteCode,undefined);assert.deepEqual(v.clubs[0].businessDraft,draft);assert.equal(v.seasons[0].open,false);assert.equal(v.days.length,1);assert.equal(v.members.length,1);assert.equal(v.comps.length,0);assert.equal(v.cash.length,0);assert.equal(v.directory.length,0);
 assert.equal(P.view(s,other).clubs.length,0);assert.equal(P.view(s,other).seasons.length,0);assert.equal(P.view(s,other).days.length,0);assert.equal(P.view(s,other).guestOffers.length,0);
 assert.throws(()=>run(s,other,'club.setup.enable',{clubId}),/FORBIDDEN/);
 assert.throws(()=>run(s,other,'club.businessDraft',{clubId,draft}),/FORBIDDEN/);
 assert.throws(()=>run(s,other,'club.join',{clubId}),/NOT_FOUND/);
 for(const [action,p] of [['club.review',{approve:true}],['club.invite.rotate',{}],['season.reopen',{seasonId}],['season.join',{seasonId}],['season.add',{seasonId,memberId:mid}],['day.rsvp',{dayId,status:'PRESENT'}],['guest.configure',{dayId}],['competition.create',{seasonId,...leaguePlan}],['cycle.create',{start:ctx.day,end:ctx.day,fee:1}],['cash.expense',{amount:1}],['sparring.create',{}]])assert.throws(()=>run(s,owner,action,{clubId,...p}),/FORBIDDEN/);
 assert.equal(M.target(s,owner,{kind:'CLUB',subject:clubId},true),'CLUB:'+clubId);assert.throws(()=>M.target(s,other,{kind:'CLUB',subject:clubId},false),/NOT_FOUND/);
 assert.equal(M.squadSlot(s,owner,'S|'+seasonId+'|T1',true).source.id,seasonId);assert.throws(()=>M.squadSlot(s,other,'S|'+seasonId+'|T1',false),/FORBIDDEN/);
 C.apply(s,owner,{action:'club.cms.save',clubId,slot:'cover',title:'Draft',body:'Konten privat',requestId:'creator-private-01'},ctx.now);
 assert.equal(C.project(s,owner,false).docs[0].draft.title,'Draft');assert.equal(C.project(s,other,false).docs.length,0);assert.throws(()=>C.apply(s,owner,{action:'club.cms.publish',clubId,slot:'cover',reason:'Publish',requestId:'creator-private-02'},ctx.now),/FORBIDDEN/);
 assert.ok(I.inspect(s).ok);const env={};vm.runInNewContext(fs.readFileSync('gas/pilot/Pilot.gs','utf8'),env);assert.ok(env.GBIntegrity.inspect(s).ok);assert.ok(env.GBCms.inspect(s));
 run(s,admin,'club.review',{clubId,approve:true});assert.equal(c.privateSetup,undefined);assert.equal(c.status,'APPROVED');assert.equal(s.members[0].status,'APPROVED');assert.deepEqual(P.view(s,owner).clubs[0].businessDraft,draft);assert.equal(P.view(s,owner).directory.length,1);assert.deepEqual(season.draftFormations.T1,points);run(s,owner,'season.reopen',{clubId,seasonId});assert.equal(season.open,true);assert.ok(I.inspect(s).ok);
});
test('legacy pending owner can enable private setup without bypassing verification or losing history',()=>{
 const s=P.empty();run(s,owner,'club.request',identity);const c=s.clubs[0],clubId=c.id,draft={payment:'DANA',offers:[]};
 assert.throws(()=>run(s,owner,'club.businessDraft',{clubId,draft}),/FORBIDDEN/);run(s,owner,'club.setup.enable',{clubId});run(s,owner,'club.businessDraft',{clubId,draft});run(s,owner,'club.withdraw',{clubId,reason:'Change plan'});
 assert.equal(c.status,'REJECTED');assert.equal(c.privateSetup,undefined);assert.equal(P.view(s,owner).clubs[0].businessDraft,undefined);assert.equal(s.audit.length,4);assert.ok(I.inspect(s).ok);
});
