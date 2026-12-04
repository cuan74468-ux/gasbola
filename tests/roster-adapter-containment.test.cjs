'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const P=require('../pilot/domain'),I=require('../pilot/integrity');
const clone=x=>JSON.parse(JSON.stringify(x));
test('GAS dispatch containment: default deny, opt-in, replay after disable, preserve roster and future attendance',()=>{
  const gas=fs.readFileSync('gas/pilot/Pilot.gs','utf8');
  const dispatchSource=gas.split(/\r?\n/).find(line=>line.startsWith('function gbpDispatch_('));
  a.ok(dispatchSource&&dispatchSource.endsWith('}'));
  let n=0,state=P.empty(),writes=0;
  const owner={uid:'OWNER',name:'Owner'},other={uid:'OTHER',name:'Other'},admin={uid:'ADMIN',name:'Admin',admin:true};
  const id=()=>String(++n).padStart(20,'0'),ctx={id,now:'2026-12-04T01:00:00Z',day:'2026-12-04',rand:()=>0};
  for(const actor of [owner,other]){
    P.mutate(state,actor,{action:'club.request',requestId:'fixture-'+id(),name:actor.name+' FC',city:'City',venue:'Pitch',sport:'FUTSAL'},ctx);
    P.mutate(state,admin,{action:'club.review',requestId:'fixture-'+id(),clubId:state.clubs.at(-1).id,approve:true},ctx);
  }
  const clubId=state.clubs[0].id;
  P.mutate(state,owner,{action:'day.create',requestId:'fixture-'+id(),clubId,date:'2026-12-05',time:'19:00',venue:'Pitch',capacity:8},ctx);
  const dayId=state.days[0].id;
  const props=new Map([['GB_PILOT_ENABLED','true']]);
  const sh={},ss={getSheetByName:()=>sh},scope={
    GBP_TAB:'pilot_state_v1',GBPilot:P,GBIntegrity:I,
    GBPlatform:{workspaceActor:x=>x,workspaceAction:()=>{},playerView:(s,x,p)=>p.view(s,x)},
    GBCms:{project:()=>({}),inspect:()=>true},
    gbaNeed_:(x,m)=>{if(!x)throw Error(m)},gbaProps_:()=>({getProperty:k=>props.get(k)??null}),
    gbaLock_:f=>f(),gbaDb_:()=>ss,gbpActor_:(_c,p)=>p.actor,
    gbpRead_:()=>clone(state),gbDemoContext_:(_ss,_a,s)=>({sh,state:s,demo:false}),
    gbaRate_:()=>{},CacheService:{getScriptCache:()=>({})},
    gbaHash_:x=>crypto.createHash('sha256').update(x).digest('hex'),
    gbDraftLogoSnapshot_:()=>null,Utilities:{formatDate:()=>ctx.day,getUuid:id},
    gbpWrite_:(_c,_sh,s)=>{state=clone(s);writes++},console
  };
  vm.createContext(scope);vm.runInContext(gas.split(/\r?\n/).find(line=>line.startsWith('function gbpRosterAllowed_('))+'\n'+dispatchSource,scope);
  const dispatch=(action,actor=owner,payload)=>scope.gbpDispatch_({db:'isolated'},{action,actor,payload});
  const view=(actor=owner)=>dispatch('pilot.view',actor);
  const req=(action,p)=>({action,clubId,rev:state.rev,requestId:'request-'+id(),...p});
  const add=req('roster.add',{name:'Adi'});
  const before=clone(state);
  a.equal(view().features.persistentClubRosterCreate,false);
  a.throws(()=>dispatch('pilot.mutate',owner,add),/ACTION_DENIED/);
  a.deepEqual(state,before);a.equal(writes,0);
  props.set('GB_ROSTER_ADD_ENABLED','true');
  a.equal(view().features.persistentClubRosterCreate,false);
  a.throws(()=>dispatch('pilot.mutate',owner,add),/ACTION_DENIED/);
  props.set('GB_ROSTER_CLUB_ALLOWLIST',clubId);
  a.equal(view().features.persistentClubRosterCreate,true);
  a.equal(view(other).features.persistentClubRosterCreate,false);
  a.throws(()=>dispatch('pilot.mutate',other,req('roster.add',{clubId:state.clubs[1].id,name:'Outside'})),/ACTION_DENIED/);
  a.throws(()=>dispatch('pilot.mutate',other,add),/FORBIDDEN/);
  a.equal(writes,0);
  dispatch('pilot.mutate',owner,add);
  const player=state.members.find(m=>m.playerOnly);
  a.ok(player);a.equal(writes,1);a.equal(player.uid,null);
  props.set('GB_ROSTER_ADD_ENABLED','false');
  a.equal(view().features.persistentClubRosterCreate,false);
  const saved=clone(state);
  dispatch('pilot.mutate',owner,add); // exact receipt replay, even with stale revision
  a.deepEqual(state,saved);a.equal(writes,1);
  a.throws(()=>dispatch('pilot.mutate',owner,{...add,name:'Changed'}),/INVALID_REQUEST/);
  a.throws(()=>dispatch('pilot.mutate',owner,req('roster.add',{name:'New'})),/ACTION_DENIED/);
  a.deepEqual(state,saved);
  dispatch('pilot.mutate',owner,req('day.adminRsvp',{dayId,memberId:player.id,status:'PRESENT',reason:'Hadir'}));
  a.equal(writes,2);a.equal(state.attendance.find(r=>r.memberId===player.id).status,'PRESENT');
  a.equal(view().members.find(m=>m.id===player.id).name,'Adi · P001');
  a.equal(view(other).members.some(m=>m.id===player.id),false);
  a.equal(I.inspect(state).ok,true);
});
