const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),P=require('../pilot/domain'),I=require('../pilot/integrity');
test('club playing format: optional backwards-compatible field, validated by sport, owner-only and GAS parity',()=>{
 const env={};vm.runInNewContext(fs.readFileSync('gas/pilot/Pilot.gs','utf8'),env);
 for(const [D,J] of [[P,I],[env.GBPilot,env.GBIntegrity]]){
 let n=0;const ctx={day:'2026-12-03',now:'2026-12-03T07:00:00Z',id:()=>String(++n).padStart(16,'0'),rand:()=>0};
 const owner={uid:'o',name:'Owner'},other={uid:'p',name:'Other'},admin={uid:'a',name:'Admin',admin:true},identity={name:'Real FC',city:'City',venue:'Pitch'};
 const run=(s,a,action,p)=>D.mutate(s,a,{action,requestId:'format-request-'+(++n),...p},ctx);
 for(const [sport,sizes] of [['MINI_SOCCER',[5,6,7,8,9,10]],['FUTSAL',[5]],['FOOTBALL',[11]]]){
  for(const value of sizes){const s=D.empty();run(s,owner,'club.request',{...identity,sport,defaultPlayersPerTeam:value,privateSetup:true});assert.equal(s.clubs[0].defaultPlayersPerTeam,value);assert.equal(D.view(s,owner).features.clubPlayingFormat,true);assert.ok(J.inspect(s).ok);run(s,admin,'club.review',{clubId:s.clubs[0].id,approve:true});assert.equal(s.clubs[0].defaultPlayersPerTeam,value)}
  for(const bad of [4,12,'7',null,...[5,6,7,8,9,10,11].filter(x=>!sizes.includes(x))]){const s=D.empty();assert.throws(()=>run(s,owner,'club.request',{...identity,sport,defaultPlayersPerTeam:bad}),/INVALID_INPUT/);assert.equal(s.clubs.length,0)}
 }
 const s=D.empty();run(s,owner,'club.request',{...identity,sport:'MINI_SOCCER',privateSetup:true});const c=s.clubs[0],clubId=c.id;assert.equal(c.defaultPlayersPerTeam,undefined);assert.ok(J.inspect(s).ok);
 assert.throws(()=>run(s,other,'club.edit',{...identity,clubId,defaultPlayersPerTeam:8}),/FORBIDDEN/);
 assert.throws(()=>run(s,owner,'club.edit',{...identity,clubId,defaultPlayersPerTeam:11}),/INVALID_INPUT/);
 run(s,owner,'club.edit',{...identity,clubId,defaultPlayersPerTeam:8});assert.equal(c.defaultPlayersPerTeam,8);
 run(s,owner,'club.edit',{...identity,clubId});assert.equal(c.defaultPlayersPerTeam,8);
 const corrupted=JSON.parse(JSON.stringify(s));corrupted.clubs[0].defaultPlayersPerTeam=11;assert.ok(J.inspect(corrupted).issues.includes('CLUB_PLAYING_FORMAT'));
 assert.ok(J.inspect(s).ok);
 }
});
