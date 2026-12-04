'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('gas/pilot/Pilot.gs','utf8');
const take=(start,end)=>src.slice(src.indexOf('function '+start+'('),src.indexOf('function '+end+'('));
function setup({busy=false,limit=0}={}){
 const cache=new Map(),now=Date.UTC(2026,11,4),key='rate:public-cms-docs:'+Math.floor(now/60000);
 if(limit)cache.set(key,String(limit));
 const calls={lock:0,release:0,read:0,timeout:null};
 const scope={Date:class extends Date{static now(){return now}},gbaNeed_:(v,m)=>{if(!v)throw Error(m)},CacheService:{getScriptCache:()=>({get:k=>cache.get(k)||null,put:(k,v)=>cache.set(k,v)})},LockService:{getScriptLock:()=>({tryLock:n=>{calls.lock++;calls.timeout=n;return !busy},releaseLock:()=>calls.release++})},gbaConfig_:()=>({db:'isolated'}),gbaDb_:()=>({getSheetByName:()=>({})}),gbpRead_:()=>{calls.read++;return {}},GBP_TAB:'pilot_state_v1',GBCms:{inspect:()=>true,publicView:()=>[{slot:'hero'}]},gbCmsAsset_:()=>({jpeg:'example'})};
 vm.createContext(scope);vm.runInContext(take('gbaPublicRead_','gbaDb_')+'\n'+take('gbaRate_','gbaBegin_')+'\n'+take('gbCmsPublic_','gbpDispatch_'),scope);
 return {scope,calls,cache};
}
test('public CMS rejects invalid asset identifiers without locking or DB read',()=>{const {scope,calls}=setup();a.throws(()=>scope.gbCmsPublic_({view:'cms_asset',id:'bad'}),/INVALID_REQUEST/);a.equal(calls.lock,0);a.equal(calls.read,0)});
test('public CMS fails fast under contention',()=>{const {scope,calls}=setup({busy:true});a.throws(()=>scope.gbCmsPublic_({view:'cms'}),/BUSY/);a.equal(calls.timeout,100);a.equal(calls.release,0);a.equal(calls.read,0)});
test('exhausted public rate budget never enters lock or reads database',()=>{const {scope,calls}=setup({limit:60});a.throws(()=>scope.gbCmsPublic_({view:'cms'}),/RATE_LIMIT/);a.equal(calls.lock,0);a.equal(calls.read,0)});
test('public read still holds lock for consistent projection and always releases on failure',()=>{const {scope,calls}=setup();a.equal(scope.gbCmsPublic_({view:'cms'}).docs[0].slot,'hero');a.equal(calls.release,1);a.equal(calls.read,1);a.throws(()=>scope.gbaPublicRead_('custom',2,()=>{throw Error('failure')}),/failure/);a.equal(calls.release,2)});
test('unexpected errors log only allowlisted route, never payload or raw exception',()=>{const logs=[],scope={gbaNeed_:(v,m)=>{if(!v)throw Error(m)},gbaConfig_:()=>({}),gbaBegin_:()=>{throw Error('PRIVATE_TOKEN_EXAMPLE')},gbaJson_:x=>x,console:{error:v=>logs.push(v)}};vm.createContext(scope);vm.runInContext(src.slice(src.indexOf('function doPost('),src.indexOf('/* V4 competition candidate.')),scope);const result=scope.doPost({postData:{contents:JSON.stringify({action:'auth.begin',challenge:'SECRET_INPUT'})}});a.equal(result.error,'AUTH_ERROR');a.deepEqual(logs,['GASBOLA_API_UNEXPECTED route=auth.begin']);});
