'use strict';
const test=require('node:test'),a=require('node:assert/strict'),{create,PROJECT}=require('../assets/supabase/client.js');
const uuid=n=>'35700000-0000-4000-8000-'+String(n).padStart(12,'0'),user=uuid(1),club=uuid(2),other=uuid(3);
const jpeg=Buffer.from('ffd8'+'ab'.repeat(20)+'ffd9','hex').toString('base64');
const old=Buffer.from('ffd8'+'cd'.repeat(20)+'ffd9','hex');
const migrated='legacy-regular-'+'a'.repeat(64)+'.jpg';
function harness({enabled=true,writable=true,demo=false,role='OWNER',legacy=true,clubStatus='APPROVED',legacyName=migrated}={}){
 let actor=user,corruptReceipt=false,corruptReadback=false,readAfterWrite=false,offline=false,rows=new Map(),calls=[];
 const snap={contract:'GASBOLA_ORIGINAL_ROWS_V1',userId:user,readOnly:true,demo,clubs:[{id:club,role,status:clubStatus,member_status:clubStatus,membership_id:uuid(4),demo}],profile:null,players:[],agendas:[],seasons:[],attendance:[]};
 const receipt=(kind,target)=>({contract:'GASBOLA_IDENTITY_MEDIA_V1',kind,subjectId:target,...(rows.get(kind+target)||{revision:0,jpeg:null})});
 const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:actor,is_anonymous:false}}})},rpc:async(name,args)=>{
  calls.push([name,args]);
  if(name==='get_original_workspace_rows')return {data:snap};
  if(name==='get_migrated_media')return {data:legacy?[{kind:args.p_club?'CLUB':'PROFILE',clubId:args.p_club,seasonId:null,teamSlot:null,objectName:legacyName}]:[]};
  const {p_kind:kind,p_club:c,p_revision:rev,p_jpeg:image}=args,target=c||actor,key=kind+target;
  if(name==='get_identity_media'){const r=receipt(kind,target);if(corruptReadback&&readAfterWrite)r.jpeg=jpeg===r.jpeg?null:jpeg;return {data:r}}
  if(name==='save_identity_media'){const before=receipt(kind,target);if(rev!==before.revision)return {error:{code:'40001'}};rows.set(key,{revision:rev+1,jpeg:image});readAfterWrite=true;if(offline)throw Error('offline');const r=receipt(kind,target);if(corruptReceipt)r.subjectId=other;return {data:r}}
  throw Error('unexpected RPC '+name);
 },storage:{from(bucket){a.equal(bucket,'gasbola-media');return {download:async name=>{a.equal(name,migrated);calls.push(['download',name]);return {data:new Blob([old],{type:'image/jpeg'})}}}}}}}},config:{enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:'http://127.0.0.1/app.html',migrationReadOnly:true,workspaceReadOnly:true,originalReadOnly:true,originalWriteCandidate:writable,originalIdentityMediaCandidate:enabled},url:'http://127.0.0.1/app.html',storage:{}});
 return {api,calls,actor:x=>actor=x,corruptReceipt:()=>corruptReceipt=true,corruptReadback:()=>corruptReadback=true,offline:()=>offline=true};
}
test('enabled identity media reads legacy once, confirms exact save with independent read, and removal never resurrects old photo',async()=>{
 const h=harness(),v=h.api;await v.readOriginalWorkspace();
 a.deepEqual(await v.identityMediaState('PROFILE'),{revision:0,jpeg:old.toString('base64')});
 a.deepEqual(await v.identityMediaWrite('PROFILE',undefined,0,jpeg),{revision:1,jpeg});
 a.deepEqual(h.calls.slice(-2).map(x=>x[0]),['save_identity_media','get_identity_media']);
 await a.rejects(v.identityMediaWrite('PROFILE',undefined,0,jpeg),/40001/);
 a.deepEqual(await v.identityMediaWrite('PROFILE',undefined,1,null),{revision:2,jpeg:null});
 a.deepEqual(await v.identityMediaState('PROFILE'),{revision:2,jpeg:null});
 a.equal(h.calls.filter(x=>x[0]==='download').length,1);
 a.deepEqual(await v.identityMediaWrite('CLUB',club,0,jpeg),{revision:1,jpeg});
 a.deepEqual(await v.identityMediaState('CLUB',club),{revision:1,jpeg});
});
test('identity media denies disabled, demo, foreign club, wrong role, pending owner, read-only and changed account',async()=>{
 for(const cfg of [{enabled:false},{demo:true},{writable:false},{role:'MEMBER'},{clubStatus:'PENDING'}]){
  const h=harness(cfg);await h.api.readOriginalWorkspace();
  await a.rejects(h.api.identityMediaWrite('CLUB',club,0,jpeg),/FORBIDDEN/);a.equal(h.calls.length,1);
 }
 const h=harness();await h.api.readOriginalWorkspace();
 await a.rejects(h.api.identityMediaState('CLUB',other),/FORBIDDEN/);
 await a.rejects(h.api.identityMediaWrite('PROFILE',other,0,jpeg),/INVALID_INPUT/);
 h.actor(other);await a.rejects(h.api.identityMediaWrite('PROFILE',undefined,0,jpeg),/WORKSPACE_CHANGED|SESSION_CHANGED/);a.equal(h.calls.length,1);
});
test('receipt or readback mismatch and ambiguous transport cannot be treated as success',async()=>{
 for(const mode of ['corruptReceipt','corruptReadback','offline']){
  const h=harness({legacy:false});await h.api.readOriginalWorkspace();h[mode]();
  await a.rejects(h.api.identityMediaWrite('PROFILE',undefined,0,jpeg),/INVALID_MEDIA|MEDIA_SAVE_NOT_VERIFIED|offline/);
  a.equal(h.calls.filter(x=>x[0]==='save_identity_media').length,1);
 }
 const h=harness({legacy:false});await h.api.readOriginalWorkspace();h.offline();
 await a.rejects(h.api.identityMediaWrite('PROFILE',undefined,0,jpeg),/offline/);
 a.deepEqual(await h.api.identityMediaState('PROFILE'),{revision:1,jpeg});
});

test('canonical legacy fallback accepts only the exact migrated JPEG object name',async()=>{for(const legacyName of ['legacy-regular-'+'a'.repeat(64)+'Xjpg','legacy-regular-'+'a'.repeat(64)+'.png','legacy-regular-'+'a'.repeat(64)+'\\Xjpg','other/'+migrated]){const h=harness({legacyName});await h.api.readOriginalWorkspace();await a.rejects(h.api.identityMediaState('PROFILE'),/INVALID_WORKSPACE_RESPONSE/);a.equal(h.calls.filter(x=>x[0]==='download').length,0)}});
