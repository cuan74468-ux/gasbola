'use strict';
const test=require('node:test'),a=require('node:assert/strict'),{create,PROJECT}=require('../assets/supabase/client.js');
globalThis.GasbolaLegacyBridge=require('../assets/supabase/legacy-rpc-bridge.js');
const uuid=n=>'35100000-0000-4000-8000-'+String(n).padStart(12,'0'),user=uuid(1),club=uuid(2),member=uuid(3),player=uuid(4),agenda=uuid(5),req=uuid(6),manual=uuid(7);
const url='http://127.0.0.1/app.html?uat=original-write';
const cfg={enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:'http://127.0.0.1/app.html',migrationReadOnly:true,workspaceReadOnly:true,originalReadOnly:true};
function snapshot(demo=false){return {contract:'GASBOLA_ORIGINAL_ROWS_V1',userId:user,readOnly:true,demo,clubs:[{id:club,role:'OWNER',status:'APPROVED',member_status:'APPROVED',membership_id:member,demo}],profile:{revision:3,username:'old'},players:[{id:player,club_id:club,membership_id:member,status:'APPROVED',revision:2},{id:manual,club_id:club,membership_id:null,status:'APPROVED',revision:7}],agendas:[{id:agenda,club_id:club,revision:5}],seasons:[],attendance:[{agenda_id:agenda,club_id:club,player_id:player,revision:8}]}}
function memoryStorage(){const values=new Map();return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)}}
function harness(enabled=true,d=snapshot(),storage=memoryStorage(),receiptEnabled=false,recoveryStorage=storage,recoveryLock=async(_uid,work)=>work()){let fail=null,actor=user,receipt=null;const calls=[];const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:actor,is_anonymous:false}}})},rpc:async(n,args)=>{calls.push([n,args]);if(n==='get_original_workspace_rows')return {data:d};if(n==='get_original_request_status')return {data:receipt};if(fail){const x=fail;fail=null;if(x==='throw')throw Error('offline');return {error:x}}return {data:{ok:true}}}}}},config:{...cfg,originalWriteCandidate:enabled,originalMatchdayPilot:enabled,originalRequestStatus:receiptEnabled},url,storage,recoveryStorage,recoveryLock});return {api,calls,storage,fail:x=>fail=x,actor:x=>actor=x,receipt:x=>receipt=x}}
const cmd=(action,epoch,extra={})=>({action,clubId:club,rev:epoch,requestId:req,...extra});
test('original candidate is explicit and default route cannot write, even with a valid read snapshot',async()=>{const h=harness(false),d=await h.api.readOriginalWorkspace();await a.rejects(h.api.mutateOriginal(cmd('roster.add',d.epoch,{name:'New'})),/MIGRATION_READ_ONLY/);a.equal(h.calls.length,1)});
test('original candidate resolves canonical rows, uses exact request id, invalidates snapshot after success',async()=>{const h=harness(),d=await h.api.readOriginalWorkspace();await h.api.mutateOriginal(cmd('roster.rename',d.epoch,{memberId:manual,name:'Changed'}));a.deepEqual(h.calls[1],['manage_club_manual_roster',{p_club:club,p_player:manual,p_action:'RENAME',p_expected_revision:7,p_name:'Changed',p_request:req}]);await a.rejects(h.api.mutateOriginal(cmd('roster.add',d.epoch,{name:'New'})),/FORBIDDEN/);const next=await h.api.readOriginalWorkspace();a.ok(next.epoch>d.epoch);await a.rejects(h.api.mutateOriginal(cmd('day.rsvp',d.epoch,{dayId:agenda,status:'PRESENT'})),/STALE/);await h.api.mutateOriginal(cmd('day.rsvp',next.epoch,{dayId:agenda,status:'PRESENT'}));a.equal(h.calls.at(-1)[1].p_player,player);a.equal(h.calls.at(-1)[1].p_expected_revision,8)});
test('demo, foreign club, unknown action, generic RPC and changed identity never dispatch a mutation',async()=>{const demo=harness(true,snapshot(true)),d=await demo.api.readOriginalWorkspace();await a.rejects(demo.api.mutateOriginal(cmd('roster.add',d.epoch,{name:'New'})),/FORBIDDEN/);a.equal(demo.calls.length,1);const h=harness(),v=await h.api.readOriginalWorkspace();await a.rejects(h.api.mutateOriginal(cmd('roster.add',v.epoch,{clubId:uuid(99),name:'New'})),/FORBIDDEN/);await a.rejects(h.api.mutateOriginal(cmd('unrecognized.action',v.epoch,{amount:1})),/MATCHDAY_PILOT_SCOPE/);await a.rejects(h.api.mutateOriginal(cmd('sparring.create',v.epoch,{amount:1})),/MATCHDAY_PILOT_SCOPE/);await a.rejects(h.api.rpc('save_my_profile'),/MIGRATION_READ_ONLY/);h.actor(uuid(98));await a.rejects(h.api.mutateOriginal(cmd('roster.add',v.epoch,{name:'New'})),/WORKSPACE_CHANGED/);a.equal(h.calls.length,1)});
test('backend stale response is translated and ambiguous transport outcome blocks further saves',async()=>{const h=harness(),d=await h.api.readOriginalWorkspace(),p=cmd('roster.add',d.epoch,{name:'New'});h.fail({code:'40001',message:'STALE'});await a.rejects(h.api.mutateOriginal(p),/STALE/);h.fail('throw');await a.rejects(h.api.mutateOriginal(p),/ORIGINAL_RECOVERY_REQUIRED/);const after=await h.api.readOriginalWorkspace();await a.rejects(h.api.mutateOriginal(cmd('roster.add',after.epoch,{name:'Other'})),/ORIGINAL_RECOVERY_REQUIRED/);a.equal(h.calls.length,4)});

test('uncertain commit marker survives same-tab adapter reload and contains no payload',async()=>{
 const h=harness(),d=await h.api.readOriginalWorkspace();h.fail('throw');
 await a.rejects(h.api.mutateOriginal(cmd('roster.add',d.epoch,{name:'Private name'})),/ORIGINAL_RECOVERY_REQUIRED/);
 a.equal(h.storage.getItem('gb.original.pending.v1:'+user),req);
 const fresh=harness(true,snapshot(),h.storage),v=await fresh.api.readOriginalWorkspace();
 await a.rejects(fresh.api.mutateOriginal(cmd('roster.add',v.epoch,{name:'Another'})),/ORIGINAL_RECOVERY_REQUIRED/);a.equal(fresh.calls.length,1);
});
test('known rollback and confirmed success clear marker, ambiguous SQLSTATE 40003 does not',async()=>{
 const h=harness(),d=await h.api.readOriginalWorkspace(),p=cmd('roster.add',d.epoch,{name:'New'});
 h.fail({code:'40001',message:'STALE'});await a.rejects(h.api.mutateOriginal(p),/STALE/);a.equal(h.storage.getItem('gb.original.pending.v1:'+user),null);
 await h.api.mutateOriginal(p);a.equal(h.storage.getItem('gb.original.pending.v1:'+user),null);
 const v=await h.api.readOriginalWorkspace();h.fail({code:'40003',message:'STATEMENT_COMPLETION_UNKNOWN'});
 await a.rejects(h.api.mutateOriginal(cmd('roster.add',v.epoch,{name:'Unknown'})),/ORIGINAL_RECOVERY_REQUIRED/);a.equal(h.storage.getItem('gb.original.pending.v1:'+user),req);
});
test('unavailable recovery storage denies mutation before RPC dispatch',async()=>{
 const h=harness(true,snapshot(),{}),d=await h.api.readOriginalWorkspace();await a.rejects(h.api.mutateOriginal(cmd('roster.add',d.epoch,{name:'New'})),/ORIGINAL_RECOVERY_REQUIRED/);a.equal(h.calls.length,1);
});

test('receipt recovery is disabled unless explicitly configured; marker remains intact',async()=>{
 const h=harness();h.storage.setItem('gb.original.pending.v1:'+user,req);await h.api.readOriginalWorkspace();
 a.equal(h.api.getOriginalRecovery().available,false);await a.rejects(h.api.recoverOriginalRequest(),/MIGRATION_READ_ONLY/);a.equal(h.calls.length,1);
});
test('only exact committed server receipt unlocks; unknown, ambiguous, malformed and mismatched receipts never clear or replay',async()=>{
 const h=harness(true,snapshot(),memoryStorage(),true);h.storage.setItem('gb.original.pending.v1:'+user,req);const v=await h.api.readOriginalWorkspace();
 const reply=status=>({contract:'GASBOLA_ORIGINAL_REQUEST_STATUS_V1',requestId:req,status});
 a.equal(h.api.getOriginalRecovery().available,true);
 for(const status of ['UNKNOWN','AMBIGUOUS']){h.receipt(reply(status));a.equal(await h.api.recoverOriginalRequest(),status);a.equal(h.storage.getItem('gb.original.pending.v1:'+user),req);await a.rejects(h.api.mutateOriginal(cmd('roster.add',v.epoch,{name:'Do not replay'})),/ORIGINAL_RECOVERY_REQUIRED/)}
 for(const malformed of [{...reply('COMMITTED'),requestId:uuid(99)},{...reply('COMMITTED'),payload:{}},null]){h.receipt(malformed);await a.rejects(h.api.recoverOriginalRequest(),/INVALID_RESPONSE/);a.equal(h.storage.getItem('gb.original.pending.v1:'+user),req)}
 h.receipt(reply('COMMITTED'));a.equal(await h.api.recoverOriginalRequest(),'COMMITTED');a.equal(h.storage.getItem('gb.original.pending.v1:'+user),null);
 a.equal(h.calls.filter(x=>x[0]!=='get_original_workspace_rows'&&x[0]!=='get_original_request_status').length,0);
 await a.rejects(h.api.mutateOriginal(cmd('roster.add',v.epoch,{name:'Old snapshot'})),/FORBIDDEN/);
 const fresh=await h.api.readOriginalWorkspace();a.equal(h.api.getOriginalRecovery(),null);await h.api.mutateOriginal(cmd('roster.add',fresh.epoch,{name:'New request',requestId:uuid(98)}));
});
test('changed account and demo cannot query recovery receipt',async()=>{
 const h=harness(true,snapshot(),memoryStorage(),true);h.storage.setItem('gb.original.pending.v1:'+user,req);await h.api.readOriginalWorkspace();h.actor(uuid(99));await a.rejects(h.api.recoverOriginalRequest(),/WORKSPACE_CHANGED/);a.equal(h.calls.length,1);a.equal(h.storage.getItem('gb.original.pending.v1:'+user),req);
 const demo=harness(true,snapshot(true),h.storage,true);await demo.api.readOriginalWorkspace();a.equal(demo.api.getOriginalRecovery(),null);await a.rejects(demo.api.recoverOriginalRequest(),/ORIGINAL_RECOVERY_REQUIRED/);a.equal(demo.calls.length,1);
});

test('browser-wide request survives a closed tab and blocks another tab until receipt is confirmed',async()=>{
 const durable=memoryStorage(),first=harness(true,snapshot(),memoryStorage(),true,durable),v=await first.api.readOriginalWorkspace();
 first.fail('throw');await a.rejects(first.api.mutateOriginal(cmd('roster.add',v.epoch,{name:'Private'})),/ORIGINAL_RECOVERY_REQUIRED/);
 const key='gb.original.pending.v1:'+user;a.equal(first.storage.getItem(key),null);a.equal(durable.getItem(key),req);
 const second=harness(true,snapshot(),memoryStorage(),true,durable),next=await second.api.readOriginalWorkspace();
 await a.rejects(second.api.mutateOriginal(cmd('roster.add',next.epoch,{name:'Other'})),/ORIGINAL_RECOVERY_REQUIRED/);a.equal(second.calls.length,1);
 second.receipt({contract:'GASBOLA_ORIGINAL_REQUEST_STATUS_V1',requestId:req,status:'COMMITTED'});
 a.equal(await second.api.recoverOriginalRequest(),'COMMITTED');a.equal(durable.getItem(key),null);
});
test('legacy marker is retained; conflicting legacy and durable markers fail closed',async()=>{
 const legacy=memoryStorage(),durable=memoryStorage(),key='gb.original.pending.v1:'+user;legacy.setItem(key,req);
 const h=harness(true,snapshot(),legacy,true,durable),v=await h.api.readOriginalWorkspace();
 await a.rejects(h.api.mutateOriginal(cmd('roster.add',v.epoch,{name:'Other'})),/ORIGINAL_RECOVERY_REQUIRED/);
 durable.setItem(key,uuid(99));a.equal(h.api.getOriginalRecovery().available,false);
 await a.rejects(h.api.recoverOriginalRequest(),/ORIGINAL_RECOVERY_REQUIRED/);a.equal(h.calls.length,1);
 a.equal(legacy.getItem(key),req);a.equal(durable.getItem(key),uuid(99));
});
test('unavailable browser lock or persistent storage prevents dispatch',async()=>{
 for(const h of [harness(true,snapshot(),memoryStorage(),true,null),harness(true,snapshot(),memoryStorage(),true,memoryStorage(),async()=>{throw Error('BUSY')})]){
  const v=await h.api.readOriginalWorkspace();await a.rejects(h.api.mutateOriginal(cmd('roster.add',v.epoch,{name:'Other'})),/ORIGINAL_RECOVERY_REQUIRED|BUSY/);a.equal(h.calls.length,1);
 }
});
test('matchday pilot never dispatches finance, platform, sponsor, guest or unsupported extension mutations',async()=>{
 const h=harness(),d=await h.api.readOriginalWorkspace();
 for(const action of ['cash.expense','due.pay','cycle.create','club.businessDraft','platform.club.status','club.review','role.request','guest.configure','formation.save','sparring.create','club.settings','season.clearPlan']){
  await a.rejects(h.api.mutateOriginal(cmd(action,d.epoch)),/MATCHDAY_PILOT_SCOPE/);
 }
 a.equal(h.calls.length,1);
});
test('server journal reserves then executes atomic operation; independent device can inspect and cancel pending request',async()=>{
 const rpc='create_club_internal_game_atomic',journal=new Map(),calls=[];
 let disconnect=false;
 const status=(requestId=null,state='NONE',operation=null)=>({contract:'GASBOLA_MATCHDAY_RECOVERY_V1',requestId,status:state,operation});
 function device(){
  const storage=memoryStorage();
  const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:user,is_anonymous:false}}})},rpc:async(n,args)=>{calls.push(n);
   if(n==='get_original_workspace_rows')return {data:snapshot()};
   if(n==='matchday_recovery_inspect')return {data:args.p_request?journal.get(args.p_request)||status():[...journal.values()].find(j=>j.status==='PENDING')||status()};
   const id=args?.p_args?.p_request||args?.p_request;
   if(n==='matchday_recovery_reserve'){const pending=[...journal.values()].find(j=>j.status==='PENDING');if(pending)return {data:pending};const j=status(id,'PENDING',rpc);journal.set(id,j);return {data:j}}
   if(n==='matchday_recovery_execute'){if(disconnect)throw Error('offline');const j=status(id,'COMMITTED',rpc);journal.set(id,j);return {data:j}}
   if(n==='matchday_recovery_cancel'){const j=status(id,'CANCELLED',rpc);journal.set(id,j);return {data:j}}
   throw Error('unexpected RPC '+n);
  }}}},config:{...cfg,originalWriteCandidate:true,originalMatchdayPilot:true,originalServerRecoveryCandidate:true,originalAtomicGameCandidate:true},url,storage});
  return {api,storage};
 }
 const first=device(),v=await first.api.readOriginalWorkspace();
 const payload=cmd('day.create',v.epoch,{date:'2027-01-02',time:'19:00',venue:'Arena',capacity:20,agendaPlan:{n:2,duration:20,count:1,format:'FRIENDLY',legs:1}});
 disconnect=true;
 await a.rejects(first.api.mutateOriginal(payload),/ORIGINAL_RECOVERY_REQUIRED/);
 a.equal(journal.get(req).status,'PENDING');a.equal(first.storage.getItem('gb.original.pending.v1:'+user),req);
 const second=device(),w=await second.api.readOriginalWorkspace();
 a.equal(second.storage.getItem('gb.original.pending.v1:'+user),null);
 a.equal(second.api.getOriginalRecovery().requestId,req);a.equal(second.api.getOriginalRecovery().cancellable,true);
 await a.rejects(second.api.mutateOriginal({...payload,rev:w.epoch,requestId:uuid(99)}),/ORIGINAL_RECOVERY_REQUIRED/);
 a.equal(await second.api.cancelOriginalRequest(),'CANCELLED');
 const fresh=await first.api.readOriginalWorkspace();a.equal(first.api.getOriginalRecovery(),null);
 disconnect=false;
 await first.api.mutateOriginal({...payload,rev:fresh.epoch,requestId:uuid(99)});
 a.equal(journal.get(uuid(99)).status,'COMMITTED');a.equal(calls.includes(rpc),false);
});

test('journal read uses the browser lock, clears only exact terminal marker, then reads current server pending',async()=>{
 const storage=memoryStorage(),key='gb.original.pending.v1:'+user,other=uuid(98),rpc='create_club_internal_game_atomic',calls=[];storage.setItem(key,req);let locked=false;
 const status=(requestId,state)=>({contract:'GASBOLA_MATCHDAY_RECOVERY_V1',requestId,status:state,operation:rpc});
 const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:user,is_anonymous:false}}})},rpc:async(n,args)=>{if(n==='get_original_workspace_rows')return {data:snapshot()};a.equal(n,'matchday_recovery_inspect');a.equal(locked,true);calls.push(args.p_request);return {data:args.p_request===req?status(req,'CANCELLED'):status(other,'PENDING')}}}}},config:{...cfg,originalWriteCandidate:true,originalMatchdayPilot:true,originalServerRecoveryCandidate:true,originalAtomicGameCandidate:true},url,storage,recoveryLock:async(uid,work)=>{a.equal(uid,user);a.equal(locked,false);locked=true;try{return await work()}finally{locked=false}}});
 await api.readOriginalWorkspace();a.deepEqual(calls,[req,null]);a.equal(storage.getItem(key),null);a.equal(api.getOriginalRecovery().requestId,other);
});
test('sign-out during journal reservation never executes or clears the pending request',async()=>{
 const storage=memoryStorage(),key='gb.original.pending.v1:'+user,operation='create_club_internal_game_atomic';let api;const calls=[];
 const status=(id=null,state='NONE',op=null)=>({contract:'GASBOLA_MATCHDAY_RECOVERY_V1',requestId:id,status:state,operation:op});
 api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:user,is_anonymous:false}}})},rpc:async(n,args)=>{calls.push(n);if(n==='get_original_workspace_rows')return {data:snapshot()};if(n==='matchday_recovery_inspect')return {data:status()};if(n==='matchday_recovery_reserve'){api.clear();return {data:status(args.p_args.p_request,'PENDING',operation)}}throw Error('unexpected RPC '+n)}}}},config:{...cfg,originalWriteCandidate:true,originalMatchdayPilot:true,originalServerRecoveryCandidate:true,originalAtomicGameCandidate:true},url,storage});
 const v=await api.readOriginalWorkspace();await a.rejects(api.mutateOriginal(cmd('day.create',v.epoch,{date:'2027-01-02',time:'19:00',venue:'Arena',capacity:20,agendaPlan:{n:2,duration:20,count:1,format:'FRIENDLY',legs:1}})),/SESSION_CHANGED/);a.equal(calls.includes('matchday_recovery_execute'),false);a.equal(storage.getItem(key),req);
});

test('club creation uses the same journal only after the explicit onboarding gate; demo cannot create',async()=>{
 const p={name:'Klub baru',city:'City',venue:'Arena',sport:'FUTSAL',defaultPlayersPerTeam:5};
 for(const [enabled,demo] of [[false,false],[true,true],[true,false]]){
  const d={...snapshot(demo),clubs:[],players:[],agendas:[],attendance:[]},calls=[],storage=memoryStorage();
  const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:user,is_anonymous:false}}})},rpc:async(n,args)=>{calls.push([n,args]);if(n==='get_original_workspace_rows')return {data:d};if(n==='matchday_recovery_inspect')return {data:{contract:'GASBOLA_MATCHDAY_RECOVERY_V1',requestId:null,status:'NONE',operation:null}};if(['matchday_recovery_reserve','matchday_recovery_execute'].includes(n))return {data:{contract:'GASBOLA_MATCHDAY_RECOVERY_V1',requestId:args.p_args.p_request,status:n.endsWith('reserve')?'PENDING':'COMMITTED',operation:args.p_rpc}};throw Error('unexpected '+n)}}}},config:{...cfg,originalWriteCandidate:true,originalMatchdayPilot:true,originalServerRecoveryCandidate:true,originalOnboardingCandidate:enabled},url,storage});
  const v=await api.readOriginalWorkspace(),command=cmd('club.request',v.epoch,{...p,clubId:''});
  if(!enabled||demo){await a.rejects(api.mutateOriginal(command),/MATCHDAY_PILOT_SCOPE|FORBIDDEN/);a.equal(calls.some(x=>x[0]==='matchday_recovery_reserve'),false);continue}
  await api.mutateOriginal(command);const writes=calls.filter(x=>x[0].startsWith('matchday_recovery_')&&x[0]!=='matchday_recovery_inspect');a.deepEqual(writes.map(x=>x[0]),['matchday_recovery_reserve','matchday_recovery_execute']);a.equal(writes[0][1].p_rpc,'request_my_club');a.equal(writes[0][1].p_args.p_club,req);a.deepEqual(writes[0][1],writes[1][1]);
 }
});

test('guarded invite is explicitly gated, owner-only and never journals the one-time code',async()=>{
 for(const variant of ['disabled','demo','member','success','offline','stale','pending','invalid']){
  const data=snapshot(variant==='demo');Object.assign(data.clubs[0],{revision:4,admission_mode:'OPEN',role:variant==='member'?'MEMBER':'OWNER'});
  const calls=[],storage=memoryStorage(),key='gb.original.pending.v1:'+user,other=uuid(99);let inspected=0;
  const status=(requestId=null,state='NONE',operation=null)=>({contract:'GASBOLA_MATCHDAY_RECOVERY_V1',requestId,status:state,operation});
  const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:user,is_anonymous:false}}})},rpc:async(n,args)=>{calls.push([n,args]);if(n==='get_original_workspace_rows')return {data};if(n==='matchday_recovery_inspect'){inspected++;return {data:variant==='pending'&&inspected>1?status(other,'PENDING','save_my_profile'):status()}}if(n==='get_original_request_status')return {data:{contract:'GASBOLA_ORIGINAL_REQUEST_STATUS_V1',requestId:req,status:'COMMITTED'}};if(n==='rotate_club_invite'){if(variant==='offline')throw Error('network lost');if(variant==='stale')return {error:{code:'40001',message:'STALE'}};return {data:{club_id:variant==='invalid'?other:club,revision:5,admission_mode:'OPEN',code_revealed:true,code:'A'.repeat(32)}}}throw Error('unexpected '+n)}}}},config:{...cfg,originalWriteCandidate:true,originalMatchdayPilot:true,originalServerRecoveryCandidate:true,originalRequestStatus:true,originalOnboardingCandidate:true,originalInviteCandidate:variant!=='disabled'},url,storage});
  const v=await api.readOriginalWorkspace(),command=cmd('club.invite.rotate',v.epoch);
  if(variant==='success'){const result=await api.mutateOriginal(command);a.equal(result.code,'A'.repeat(32));a.equal(storage.getItem(key),null)}
  else if(variant==='offline'||variant==='invalid'){await a.rejects(api.mutateOriginal(command),/ORIGINAL_RECOVERY_REQUIRED/);a.equal(storage.getItem(key),req);a.equal(api.getOriginalRecovery().legacy,true);a.equal(await api.recoverOriginalRequest(),'COMMITTED');a.equal(storage.getItem(key),null)}
  else if(variant==='stale'){await a.rejects(api.mutateOriginal(command),/STALE/);a.equal(storage.getItem(key),null);a.equal(api.getOriginalRecovery(),null)}
  else if(variant==='pending'){await a.rejects(api.mutateOriginal(command),/ORIGINAL_RECOVERY_REQUIRED/);a.equal(api.getOriginalRecovery().requestId,other);a.equal(storage.getItem(key),null)}
  else {await a.rejects(api.mutateOriginal(command),/MATCHDAY_PILOT_SCOPE|FORBIDDEN/);a.equal(storage.getItem(key),null)}
  a.equal(calls.some(x=>x[0]==='matchday_recovery_reserve'||x[0]==='matchday_recovery_execute'),false);
  a.equal(calls.filter(x=>x[0]==='rotate_club_invite').length,['success','offline','stale','invalid'].includes(variant)?1:0);
 }
});

test('manual finance uses fenced journal, denies demo and member, and is gated off by default',async()=>{
 for(const variant of ['disabled','demo','member','owner','treasurer']){
  const data=snapshot(variant==='demo');Object.assign(data.clubs[0],{revision:4,role:variant==='member'?'MEMBER':variant==='treasurer'?'TREASURER':'OWNER'});data.cycles=[];data.dues=[];data.cash=[];
  const calls=[],storage=memoryStorage(),key='gb.original.pending.v1:'+user;
  const status=(requestId=null,state='NONE',operation=null)=>({contract:'GASBOLA_MATCHDAY_RECOVERY_V1',requestId,status:state,operation});
  const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:user,is_anonymous:false}}})},rpc:async(n,args)=>{calls.push([n,args]);if(n==='get_original_workspace_rows')return {data};if(n==='matchday_recovery_inspect')return {data:status()};if(['matchday_recovery_reserve','matchday_recovery_execute'].includes(n))return {data:status(args.p_args.p_request,n.endsWith('reserve')?'PENDING':'COMMITTED',args.p_rpc)};throw Error('unexpected '+n)}}}},config:{...cfg,originalWriteCandidate:true,originalMatchdayPilot:true,originalServerRecoveryCandidate:true,originalFinanceCandidate:variant!=='disabled'},url,storage});
  const v=await api.readOriginalWorkspace(),command=cmd('cycle.create',v.epoch,{start:'2027-01-01',end:'2027-01-31',fee:20000,gkFree:true});
  if(['owner','treasurer'].includes(variant)){await api.mutateOriginal(command);const writes=calls.filter(x=>['matchday_recovery_reserve','matchday_recovery_execute'].includes(x[0]));a.equal(writes.length,2);a.equal(writes[0][1].p_rpc,'manage_club_finance');a.equal(writes[0][1].p_args.p_action,'CREATE_CYCLE');a.deepEqual(writes[0][1],writes[1][1])}else{await a.rejects(api.mutateOriginal(command),/MATCHDAY_PILOT_SCOPE|FORBIDDEN/);a.equal(calls.some(x=>x[0]==='matchday_recovery_reserve'),false)}
  a.equal(calls.some(x=>x[0]==='manage_club_finance'),false);a.equal(storage.getItem(key),null);
 }
});

test('Open Mabar: candidate flag, verified offer, own withdrawal and owner-only configuration',async()=>{
 for(const variant of ['disabled','demo','owner','member','guest','withdraw','private']){
  const data=snapshot(variant==='demo'),offer=uuid(90),host=uuid(91),application=uuid(92);
  data.clubs[0].role=variant==='member'?'MEMBER':'OWNER';data.agendas[0].capacity=4;
  const calls=[],storage=memoryStorage(),status=(requestId=null,state='NONE',operation=null)=>({contract:'GASBOLA_MATCHDAY_RECOVERY_V1',requestId,status:state,operation});
  const guestState={contract:'GASBOLA_CANONICAL_GUEST_STATE_V1',userId:user,paymentEnabled:false,guestOffers:variant==='private'?[]:[{id:offer,club_id:host,guest_open:true,status:'OPEN',remaining:2}],ownGuests:variant==='withdraw'?[{id:application,club_id:host,agenda_id:offer,status:'APPROVED',revision:1}]:[],guestApplicationAgendas:variant==='withdraw'?[{id:offer,club_id:host}]:[]};
  const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:user,is_anonymous:false}}})},rpc:async(n,args)=>{calls.push([n,args]);if(n==='get_original_workspace_rows')return {data:structuredClone(data)};if(n==='get_canonical_guest_state')return {data:guestState};if(n==='matchday_recovery_inspect')return {data:status()};if(['matchday_recovery_reserve','matchday_recovery_execute'].includes(n))return {data:status(args.p_args.p_request,n.endsWith('reserve')?'PENDING':'COMMITTED',args.p_rpc)};throw Error('unexpected '+n)}}}},config:{...cfg,originalWriteCandidate:true,originalMatchdayPilot:true,originalServerRecoveryCandidate:true,originalGuestCandidate:variant!=='disabled'},url,storage});
  const v=await api.readOriginalWorkspace();
  const p=variant==='withdraw'?cmd('guest.withdraw',v.epoch,{clubId:'',guestId:application}):['guest','private'].includes(variant)?cmd('guest.apply',v.epoch,{clubId:'',dayId:offer,position:'FW'}):cmd('guest.configure',v.epoch,{dayId:agenda,open:true,cap:2,cost:'Gratis',caption:''});
  if(['owner','guest','withdraw'].includes(variant)){await api.mutateOriginal(p);const w=calls.filter(x=>x[0]==='matchday_recovery_reserve'||x[0]==='matchday_recovery_execute');a.equal(w.length,2);a.equal(w[0][1].p_rpc,'manage_club_agenda_guest');a.deepEqual(w[0][1],w[1][1]);a.equal(w[0][1].p_args.p_action,variant==='owner'?'CONFIGURE':variant==='guest'?'APPLY':'WITHDRAW')}
  else{await a.rejects(api.mutateOriginal(p),/MATCHDAY_PILOT_SCOPE|FORBIDDEN/);a.equal(calls.some(x=>x[0]==='matchday_recovery_reserve'),false)}
  a.equal(calls.some(x=>x[0]==='manage_club_agenda_guest'),false);a.equal(storage.getItem('gb.original.pending.v1:'+user),null);
 }
});

test('canonical club defaults are scoped, journaled and never rewrite admission',async()=>{
 const settings={rules:'Hadir tepat waktu',agendaCap:20,waitlistEnabled:true,playerFee:15000,goalkeeperFee:0,seasonCap:32,teams:4,duration:12,cycleFee:50000,gkFree:true};
 for(const variant of ['owner','member','demo','disabled','foreign','invalid','admission']){
  const data=snapshot(variant==='demo');data.clubs[0].revision=4;data.clubs[0].role=variant==='member'?'MEMBER':'OWNER';
  const calls=[],storage=memoryStorage(),status=(requestId=null,state='NONE',operation=null)=>({contract:'GASBOLA_MATCHDAY_RECOVERY_V1',requestId,status:state,operation});
  const defaults={contract:'GASBOLA_CLUB_DEFAULTS_V1',userId:user,clubs:[{clubId:variant==='foreign'?uuid(98):club,settings:variant==='invalid'?{...settings,teams:99}:settings}]};
  const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:user,is_anonymous:false}}})},rpc:async(n,args)=>{calls.push([n,args]);if(n==='get_original_workspace_rows')return {data:structuredClone(data)};if(n==='get_canonical_club_defaults')return {data:defaults};if(n==='matchday_recovery_inspect')return {data:status()};if(['matchday_recovery_reserve','matchday_recovery_execute'].includes(n))return {data:status(args.p_args.p_request,n.endsWith('reserve')?'PENDING':'COMMITTED',args.p_rpc)};throw Error('unexpected '+n)}}}},config:{...cfg,originalWriteCandidate:true,originalMatchdayPilot:true,originalServerRecoveryCandidate:true,originalClubDefaultsCandidate:variant!=='disabled'},url,storage});
  if(['foreign','invalid'].includes(variant)){await a.rejects(api.readOriginalWorkspace(),/INVALID_WORKSPACE_RESPONSE/);continue}
  const v=await api.readOriginalWorkspace();
  if(variant==='owner'){a.deepEqual(v.rows.clubDefaults,defaults.clubs);await api.mutateOriginal(cmd('club.settings',v.epoch,{settings}));const w=calls.filter(x=>x[0]==='matchday_recovery_reserve'||x[0]==='matchday_recovery_execute');a.equal(w.length,2);a.equal(w[0][1].p_rpc,'save_canonical_club_defaults');a.deepEqual(w[0][1],w[1][1]);a.deepEqual(w[0][1].p_args,{p_club:club,p_revision:4,p_settings:settings,p_request:req})}
  else{await a.rejects(api.mutateOriginal(cmd('club.settings',v.epoch,{settings:variant==='admission'?{...settings,admission:'OPEN'}:settings})),/MATCHDAY_PILOT_SCOPE|FORBIDDEN|UNMAPPED_LEGACY_FIELD/);a.equal(calls.some(x=>x[0]==='matchday_recovery_reserve'),false)}
  a.equal(calls.some(x=>x[0]==='save_canonical_club_defaults'),false);a.equal(storage.getItem('gb.original.pending.v1:'+user),null);
 }
});

test('canonical biography uses own identity revision and never dispatches a direct write',async()=>{
 const bio={age:23,heightCm:175,foot:'RIGHT',playingStyle:'Playmaker',bio:'Suka sepak bola.'};
 for(const variant of ['regular','no-club','demo','disabled','wrong-actor','bad-response','extra-field','no-profile','null-bio']){
  const data=snapshot(variant==='demo');
  if(variant==='no-club'){data.clubs=[];data.players=[];data.agendas=[];data.attendance=[];}
  if(variant==='no-profile')data.profile=null;
  const calls=[],storage=memoryStorage(),status=(requestId=null,state='NONE',operation=null)=>({contract:'GASBOLA_MATCHDAY_RECOVERY_V1',requestId,status:state,operation});
  const result={contract:'GASBOLA_PLAYER_BIO_V1',userId:variant==='wrong-actor'?uuid(99):user,bio:variant==='bad-response'?{...bio,age:12}:['null-bio','no-profile'].includes(variant)?null:bio};
  const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:user,is_anonymous:false}}})},rpc:async(n,args)=>{calls.push([n,args]);if(n==='get_original_workspace_rows')return {data:structuredClone(data)};if(n==='get_canonical_player_bio')return {data:result};if(n==='matchday_recovery_inspect')return {data:status()};if(['matchday_recovery_reserve','matchday_recovery_execute'].includes(n))return {data:status(args.p_args.p_request,n.endsWith('reserve')?'PENDING':'COMMITTED',args.p_rpc)};throw Error('unexpected '+n)}}}},config:{...cfg,originalWriteCandidate:true,originalMatchdayPilot:true,originalServerRecoveryCandidate:true,originalPlayerBioCandidate:variant!=='disabled'},url,storage});
  if(['wrong-actor','bad-response'].includes(variant)){await a.rejects(api.readOriginalWorkspace(),/INVALID_WORKSPACE_RESPONSE/);continue}
  const v=await api.readOriginalWorkspace(),p=cmd('profile.bio',v.epoch,{clubId:'',bio:variant==='extra-field'?{...bio,userId:uuid(99)}:bio});
  if(['regular','no-club','null-bio'].includes(variant)){
   a.deepEqual(v.rows.playerBio,result.bio);await api.mutateOriginal(p);
   const w=calls.filter(x=>['matchday_recovery_reserve','matchday_recovery_execute'].includes(x[0]));a.equal(w.length,2);a.equal(w[0][1].p_rpc,'save_canonical_player_bio');a.deepEqual(w[0][1],w[1][1]);a.deepEqual(w[0][1].p_args,{p_request:req,p_revision:3,p_bio:bio});
  }else{await a.rejects(api.mutateOriginal(p),/FORBIDDEN|MATCHDAY_PILOT_SCOPE|UNMAPPED_LEGACY_FIELD/);a.equal(calls.some(x=>x[0]==='matchday_recovery_reserve'),false)}
  a.equal(calls.some(x=>x[0]==='save_canonical_player_bio'),false);
  a.equal(storage.getItem('gb.original.pending.v1:'+user),null);
 }
});

test('canonical social profiles reject foreign scope and private-link leaks and fence owner writes',async()=>{
 const links=[{platform:'INSTAGRAM',url:'https://instagram.com/clubtest',visible:true},{platform:'YOUTUBE',url:'https://youtube.com/@privatechannel',visible:false}];
 for(const variant of ['owner','own-profile','member','demo','disabled','foreign','foreign-player','wrong-actor','private-club-leak','private-player-leak','unsafe-url','clear']){
  const data=snapshot(variant==='demo');data.clubs[0].revision=4;data.clubs[0].role=['member','private-club-leak','private-player-leak'].includes(variant)?'MEMBER':'OWNER';
  const calls=[],storage=memoryStorage(),status=(requestId=null,state='NONE',operation=null)=>({contract:'GASBOLA_MATCHDAY_RECOVERY_V1',requestId,status:state,operation});
  const result={contract:'GASBOLA_SOCIAL_V1',userId:variant==='wrong-actor'?uuid(99):user,own:links,clubs:[{clubId:variant==='foreign'?uuid(98):club,links:variant==='member'?links.slice(0,1):links}],players:[{clubId:club,playerId:variant==='foreign-player'?uuid(97):player,links:variant==='private-player-leak'?links:links.slice(0,1)}]};
  if(variant==='private-player-leak')result.clubs[0].links=links.slice(0,1);
  const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:user,is_anonymous:false}}})},rpc:async(n,args)=>{calls.push([n,args]);if(n==='get_original_workspace_rows')return {data:structuredClone(data)};if(n==='get_canonical_social')return {data:result};if(n==='matchday_recovery_inspect')return {data:status()};if(['matchday_recovery_reserve','matchday_recovery_execute'].includes(n))return {data:status(args.p_args.p_request,n.endsWith('reserve')?'PENDING':'COMMITTED',args.p_rpc)};throw Error('unexpected '+n)}}}},config:{...cfg,originalWriteCandidate:true,originalMatchdayPilot:true,originalServerRecoveryCandidate:true,originalSocialCandidate:variant!=='disabled'},url,storage});
  if(['foreign','foreign-player','wrong-actor','private-club-leak','private-player-leak'].includes(variant)){await a.rejects(api.readOriginalWorkspace(),/INVALID_WORKSPACE_RESPONSE/);continue}
  const v=await api.readOriginalWorkspace(),own=variant==='own-profile',selected=variant==='clear'?[]:variant==='unsafe-url'?[{platform:'INSTAGRAM',url:'https://instagram.com.evil.test/user',visible:true}]:links;
  const p=cmd(own?'profile.social':'club.social',v.epoch,{clubId:own?'':club,social:selected});
  if(['owner','own-profile','clear'].includes(variant)){
   a.deepEqual(v.rows.socialState,result);await api.mutateOriginal(p);
   const w=calls.filter(x=>['matchday_recovery_reserve','matchday_recovery_execute'].includes(x[0]));a.equal(w.length,2);a.equal(w[0][1].p_rpc,'save_canonical_social');a.deepEqual(w[0][1],w[1][1]);a.deepEqual(w[0][1].p_args,{p_request:req,p_revision:own?3:4,p_club:own?null:club,p_links:selected});
  }else{await a.rejects(api.mutateOriginal(p),/FORBIDDEN|MATCHDAY_PILOT_SCOPE|INVALID_INPUT|UNMAPPED_LEGACY_FIELD/);a.equal(calls.some(x=>x[0]==='matchday_recovery_reserve'),false)}
  a.equal(calls.some(x=>x[0]==='save_canonical_social'),false);a.equal(storage.getItem('gb.original.pending.v1:'+user),null);
 }
});

test('creative transport gate denies disabled flag, demo, foreign club and member before RPC',async()=>{for(const [enabled,d,requested] of [[false,snapshot(),club],[true,snapshot(true),club],[true,snapshot(),uuid(99)],[true,{...snapshot(),clubs:[{...snapshot().clubs[0],role:'MEMBER'}]},club]]){const calls=[];const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:user,is_anonymous:false}}})},rpc:async(n,args)=>{calls.push(n);return {data:d}}}}},config:{...cfg,originalWriteCandidate:true,originalMatchdayPilot:true,originalCreativeProjectsCandidate:enabled},url,storage:memoryStorage()});await api.readOriginalWorkspace();const before=calls.length;await a.rejects(api.creativeProject({clubId:requested,op:'LIST'}),/FORBIDDEN/);a.equal(calls.length,before)}});

// Existing server journal only; no direct write, no asset deletion.
test('canonical season clear uses journal and retains guard against unauthorized or locked plan',async()=>{
 const season=uuid(26),status=(requestId=null,state='NONE',operation=null)=>({contract:'GASBOLA_MATCHDAY_RECOVERY_V1',requestId,status:state,operation});
 for(const variant of ['owner','matchAdmin','member','foreign','draft','official','disabled','stale','demo']){
  const data=snapshot(variant==='demo'),calls=[];data.clubs[0].role=variant==='member'?'MEMBER':variant==='matchAdmin'?'MATCH_ADMIN':'OWNER';data.seasons=[{id:season,club_id:variant==='foreign'?uuid(99):club,revision:8,plan_teams:2}];data.formationDrafts=variant==='draft'?[{club_id:club,season_id:season}]:[];data.competitions=variant==='official'?[{id:uuid(27),club_id:club,season_id:season}]:[];
  const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:user,is_anonymous:false}}})},rpc:async(n,args)=>{calls.push([n,args]);if(n==='get_original_workspace_rows')return {data};if(n==='matchday_recovery_inspect')return {data:status()};if(['matchday_recovery_reserve','matchday_recovery_execute'].includes(n))return {data:status(args.p_args.p_request,n.endsWith('reserve')?'PENDING':'COMMITTED',args.p_rpc)};throw Error('unexpected '+n)}}}},config:{...cfg,originalWriteCandidate:true,originalMatchdayPilot:true,originalServerRecoveryCandidate:true,originalAtomicSeasonCandidate:variant!=='disabled'},url,storage:memoryStorage()});
  const view=await api.readOriginalWorkspace(),payload=cmd('season.clearPlan',variant==='stale'?view.epoch-1:view.epoch,{seasonId:season,reason:'Koreksi kalender'});
  if(['owner','matchAdmin'].includes(variant)){await api.mutateOriginal(payload);const w=calls.filter(x=>['matchday_recovery_reserve','matchday_recovery_execute'].includes(x[0]));a.equal(w.length,2);a.deepEqual(w[0][1],w[1][1]);a.deepEqual(w[0][1],{p_rpc:'save_club_season_plan',p_args:{p_club:club,p_season:season,p_revision:8,p_teams:null,p_duration:null,p_count:null,p_format:null,p_legs:null,p_days:null,p_venue:null,p_preparation:null,p_request:req}});a.equal(calls.some(x=>x[0]==='save_club_season_plan'),false)}
  else{await a.rejects(api.mutateOriginal(payload),/FORBIDDEN|DRAFT_RECONCILIATION_REQUIRED|SCHEDULE_LOCKED|MATCHDAY_PILOT_SCOPE|STALE/);a.equal(calls.some(x=>['matchday_recovery_reserve','matchday_recovery_execute','save_club_season_plan'].includes(x[0])),false)}
 }
});
