'use strict';
const test=require('node:test'),a=require('node:assert/strict'),{create,PROJECT}=require('../assets/supabase/client.js');
const uid='35100000-0000-4000-8000-000000000001',club='35100000-0000-4000-8000-000000000002',member='35100000-0000-4000-8000-000000000003',other='35100000-0000-4000-8000-000000000004',url='http://127.0.0.1/app.html?uat=original-write';
function harness({enabled=true,writable=true,role='OWNER',demo=false}={}){
 let actor=uid;const objects=new Map(),calls=[];
 const rows={contract:'GASBOLA_ORIGINAL_ROWS_V1',userId:uid,readOnly:true,demo,clubs:[{id:club,role,status:'APPROVED',member_status:'APPROVED',membership_id:member,demo}],profile:{revision:1},players:[],agendas:[],seasons:[],attendance:[]};
 const mock={auth:{getUser:async()=>({data:{user:{id:actor,is_anonymous:false}}})},rpc:async n=>{a.equal(n,'get_original_workspace_rows');return {data:rows}},storage:{from(bucket){a.equal(bucket,'gasbola-media');return {list:async(folder,{search})=>{calls.push(['list',folder,search]);return {data:objects.has(folder+'/'+search)?[{name:search}]:[]}},download:async(k,options,request)=>{calls.push(['download',k,options?.cacheNonce,request?.cache]);return {data:objects.get(k)}},upload:async(k,b)=>{calls.push(['save',k]);objects.set(k,b);return {data:{path:k}}},remove:async ks=>{calls.push(['remove',...ks]);ks.forEach(k=>objects.delete(k));return {data:[]}}}}}};
 const api=create({sdk:{createClient:()=>mock},config:{enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:'http://127.0.0.1/app.html',migrationReadOnly:true,workspaceReadOnly:true,originalReadOnly:true,originalWriteCandidate:writable,originalClubCoverCandidate:enabled,originalJerseyAssets:true},url,storage:{}});
 return {api,calls,objects,actor:x=>actor=x};
}
test('cover uses exact dedicated path, read-back verification and delete; jersey remains separate',async()=>{const h=harness();await h.api.readOriginalWorkspace();const b=new Blob([new Uint8Array(100)],{type:'image/webp'});a.equal(await h.api.originalCover(club,'read'),null);a.equal((await h.api.originalCover(club,'save',b)).size,100);a.ok(h.objects.has('cover/'+club+'/profile.webp'));await h.api.originalJersey(club,'primary','save',b);await h.api.originalCover(club,'remove');a.equal(await h.api.originalCover(club,'read'),null);a.ok(h.objects.has('jersey/'+club+'/primary.webp'));await a.rejects(h.api.originalCover(other,'read'),/FORBIDDEN/);await a.rejects(h.api.originalCover(club,'save',new Blob(['bad'],{type:'image/jpeg'})),/INVALID_MEDIA/);});
test('default-off, demo, readonly, non-owner and changed actor do not dispatch unauthorized storage mutations',async()=>{for(const cfg of [{enabled:false},{demo:true},{writable:false},{role:'MEMBER'}]){const h=harness(cfg);await h.api.readOriginalWorkspace();await a.rejects(h.api.originalCover(club,'save',new Blob([new Uint8Array(100)],{type:'image/webp'})),/FORBIDDEN/);a.equal(h.calls.length,0)}const h=harness();await h.api.readOriginalWorkspace();h.actor(other);await a.rejects(h.api.originalCover(club,'read'),/WORKSPACE_CHANGED/);a.equal(h.calls.length,0)});

test('same-size jersey replacements verify the new pixels on a fresh authenticated download',async()=>{
 const h=harness();
 await h.api.readOriginalWorkspace();
 const bytes=value=>new Blob([new Uint8Array(100).fill(value)],{type:'image/webp'});
 const first=await h.api.originalJersey(club,'secondary','save',bytes(7));
 const second=await h.api.originalJersey(club,'secondary','save',bytes(23));
 a.deepEqual(new Uint8Array(await first.arrayBuffer()),new Uint8Array(100).fill(7));
 a.deepEqual(new Uint8Array(await second.arrayBuffer()),new Uint8Array(100).fill(23));
 const reads=h.calls.filter(call=>call[0]==='download');
 a.equal(reads.length,2);
 for(const [,key,nonce,cache] of reads){
  a.equal(key,'jersey/'+club+'/secondary.webp');
  a.ok(nonce);
  a.equal(cache,'no-store');
 }
 a.notEqual(reads[0][2],reads[1][2]);
});
