'use strict';
const test=require('node:test'),a=require('node:assert/strict'),{create,PROJECT}=require('../assets/supabase/client.js');
globalThis.GasbolaLegacyBridge=require('../assets/supabase/legacy-rpc-bridge.js');
const uuid=n=>'35100000-0000-4000-8000-'+String(n).padStart(12,'0'),user=uuid(1),club=uuid(2),member=uuid(3),player=uuid(4),agenda=uuid(5),req=uuid(6),manual=uuid(7);
const url='http://127.0.0.1/app.html?uat=original-write';
const cfg={enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:'http://127.0.0.1/app.html',migrationReadOnly:true,workspaceReadOnly:true,originalReadOnly:true};
function snapshot(demo=false){return {contract:'GASBOLA_ORIGINAL_ROWS_V1',userId:user,readOnly:true,demo,clubs:[{id:club,role:'OWNER',status:'APPROVED',member_status:'APPROVED',membership_id:member,demo}],profile:{revision:3,username:'old'},players:[{id:player,club_id:club,membership_id:member,status:'APPROVED',revision:2},{id:manual,club_id:club,membership_id:null,status:'APPROVED',revision:7}],agendas:[{id:agenda,club_id:club,revision:5}],seasons:[],attendance:[{agenda_id:agenda,club_id:club,player_id:player,revision:8}]}}
function memoryStorage(){const values=new Map();return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)}}
function harness(enabled=true,d=snapshot(),storage=memoryStorage()){let fail=null,actor=user;const calls=[];const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:actor,is_anonymous:false}}})},rpc:async(n,args)=>{calls.push([n,args]);if(n==='get_original_workspace_rows')return {data:d};if(fail){const x=fail;fail=null;if(x==='throw')throw Error('offline');return {error:x}}return {data:{ok:true}}}}}},config:{...cfg,originalWriteCandidate:enabled},url,storage});return {api,calls,storage,fail:x=>fail=x,actor:x=>actor=x}}
const cmd=(action,epoch,extra={})=>({action,clubId:club,rev:epoch,requestId:req,...extra});
test('original candidate is explicit and default route cannot write, even with a valid read snapshot',async()=>{const h=harness(false),d=await h.api.readOriginalWorkspace();await a.rejects(h.api.mutateOriginal(cmd('roster.add',d.epoch,{name:'New'})),/MIGRATION_READ_ONLY/);a.equal(h.calls.length,1)});
test('original candidate resolves canonical rows, uses exact request id, invalidates snapshot after success',async()=>{const h=harness(),d=await h.api.readOriginalWorkspace();await h.api.mutateOriginal(cmd('roster.rename',d.epoch,{memberId:manual,name:'Changed'}));a.deepEqual(h.calls[1],['manage_club_manual_roster',{p_club:club,p_player:manual,p_action:'RENAME',p_expected_revision:7,p_name:'Changed',p_request:req}]);await a.rejects(h.api.mutateOriginal(cmd('roster.add',d.epoch,{name:'New'})),/FORBIDDEN/);const next=await h.api.readOriginalWorkspace();a.ok(next.epoch>d.epoch);await a.rejects(h.api.mutateOriginal(cmd('day.rsvp',d.epoch,{dayId:agenda,status:'PRESENT'})),/STALE/);await h.api.mutateOriginal(cmd('day.rsvp',next.epoch,{dayId:agenda,status:'PRESENT'}));a.equal(h.calls.at(-1)[1].p_player,player);a.equal(h.calls.at(-1)[1].p_expected_revision,8)});
test('demo, foreign club, unknown action, generic RPC and changed identity never dispatch a mutation',async()=>{const demo=harness(true,snapshot(true)),d=await demo.api.readOriginalWorkspace();await a.rejects(demo.api.mutateOriginal(cmd('roster.add',d.epoch,{name:'New'})),/FORBIDDEN/);a.equal(demo.calls.length,1);const h=harness(),v=await h.api.readOriginalWorkspace();await a.rejects(h.api.mutateOriginal(cmd('roster.add',v.epoch,{clubId:uuid(99),name:'New'})),/FORBIDDEN/);await a.rejects(h.api.mutateOriginal(cmd('unrecognized.action',v.epoch,{amount:1})),/LEGACY_ACTION_NOT_MAPPED/);await a.rejects(h.api.mutateOriginal(cmd('sparring.create',v.epoch,{amount:1})),/EXTENSION_NOT_READY/);await a.rejects(h.api.rpc('save_my_profile'),/MIGRATION_READ_ONLY/);h.actor(uuid(98));await a.rejects(h.api.mutateOriginal(cmd('roster.add',v.epoch,{name:'New'})),/WORKSPACE_CHANGED/);a.equal(h.calls.length,1)});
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
