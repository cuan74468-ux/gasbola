'use strict';
const test=require('node:test'),a=require('node:assert/strict'),S=require('../assets/brand/creative-studio.js'),L=require('../assets/brand/creative-project-library.js');
if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:require('node:crypto').webcrypto});
const ids=n=>'12345678-0000-4000-8000-'+String(n).padStart(12,'0'),png='data:image/png;base64,iVBORw0KGgo=';
function fixture(){let seq=1,active=true,fail='',calls=[],projects=new Map(),files=new Map();const clone=x=>JSON.parse(JSON.stringify(x));const invoke=async x=>{calls.push(x.op);const p=projects.get(x.id);if(x.op==='LIST')return {contract:'GASBOLA_CREATIVE_PROJECT_V1',projects:[...projects.values()].map(({id,title,revision})=>({id,title,revision}))};if(x.op==='GET')return clone(p);if(x.op==='DOWNLOAD')return files.get(x.assetId);if(x.op==='UPLOAD'){files.set(x.assetId,x.blob);if(fail==='UPLOAD')throw Error('NETWORK');return true}if(x.op==='REMOVE'){files.delete(x.assetId);return true}if(x.op==='SAVE'&&!p){const r={contract:'GASBOLA_CREATIVE_PROJECT_V1',id:x.id,clubId:null,title:x.title,revision:1,document:clone(x.document),assets:[],publicationEnabled:false};projects.set(x.id,r);return clone(r)}if(x.revision!==p.revision)throw Error('40001');p.revision++;if(x.op==='SAVE'){p.document=clone(x.document);p.title=x.title;if(fail==='FINAL_SAVE')throw Error('NETWORK')}if(x.op==='RESERVE')p.assets.push({id:x.assetId,retired:false,path:x.id+'/'+x.assetId+'.png'});if(x.op==='RETIRE')p.assets.find(a=>a.id===x.assetId).retired=true;if(x.op==='RELEASE')p.assets=p.assets.filter(a=>a.id!==x.assetId);return clone(p)};return {api:L.create({invoke,validate:S.validate,current:()=>active,randomUUID:()=>ids(seq++)}),projects,calls,fail:v=>{fail=v},close:()=>{active=false}}}
function design(){const p=S.template('player');return {...p,layers:[...p.layers,{...p.layers[0],id:'photo1',type:'image',src:png},{...p.layers[0],id:'photo2',type:'image',src:png}]}}
test('cloud save deduplicates images, hydrates, retains revisions and cleans only unused assets',async()=>{const f=fixture(),p=design(),saved=await f.api.save(p,'Design A',{asNew:true});a.equal(saved.revision,3);a.equal(f.calls.filter(x=>x==='UPLOAD').length,1);a.equal((await f.api.list()).length,1);const r=await f.api.open(saved.id);a.deepEqual(r.project,S.validate(p));const edited={...p,layers:p.layers.filter(l=>l.type!=='image')};const updated=await f.api.save(edited,'Design A');a.equal(updated.revision,4);a.equal(updated.unusedAssets,1);await f.api.cleanup();a.equal(f.projects.get(saved.id).assets.length,0)});
test('invalid input and stale revisions do not dispatch writes; lost upload requires explicit reopen',async()=>{const f=fixture(),p=design();await a.rejects(f.api.save({...p,demo:true},'Demo'),/INVALID_PROJECT/);a.equal(f.calls.length,0);f.fail('UPLOAD');await a.rejects(f.api.save(p,'Design A'),/PROJECT_REFRESH_REQUIRED/);const count=f.calls.length;await a.rejects(f.api.save(p,'Design A'),/PROJECT_REFRESH_REQUIRED/);a.equal(f.calls.length,count);const id=f.api.status().uncertain;f.fail('');await f.api.open(id);a.equal(f.api.status().uncertain,null);await f.api.cleanup();const r=await f.api.save(p,'Design A');f.projects.get(r.id).revision++;await a.rejects(f.api.save(p,'Design A'),/STALE/);f.close();await a.rejects(f.api.list(),/WORKSPACE_CHANGED/)});

test('lost final save response verifies exact cloud content without replacing the local draft',async()=>{
 const f=fixture(),p=design();f.fail('FINAL_SAVE');await a.rejects(f.api.save(p,'Design A',{asNew:true}),/PROJECT_REFRESH_REQUIRED/);
 const id=f.api.status().uncertain;const calls=f.calls.length;f.fail('');
 await a.rejects(f.api.verifySaved(p,'Different title'),/PROJECT_DRAFT_DIFFERS/);
 a.equal(f.api.status().uncertain,id);a.equal(f.api.status().id,null);
 const r=await f.api.verifySaved(p,'Design A');a.equal(r.id,id);a.equal(r.revision,3);a.equal(f.api.status().uncertain,null);a.deepEqual(r.project,S.validate(p));
 a.ok(f.calls.slice(calls).every(op=>['GET','DOWNLOAD'].includes(op)));
});
test('partial upload recovery cannot claim the entire draft saved or clear uncertainty',async()=>{
 const f=fixture(),p=design();f.fail('UPLOAD');await a.rejects(f.api.save(p,'Partial',{asNew:true}),/PROJECT_REFRESH_REQUIRED/);
 const id=f.api.status().uncertain;f.fail('');const calls=f.calls.length;
 await a.rejects(f.api.verifySaved(p,'Partial'),/PROJECT_DRAFT_DIFFERS/);
 a.equal(f.api.status().uncertain,id);a.ok(f.calls.slice(calls).every(op=>['GET','DOWNLOAD'].includes(op)));
 await a.rejects(f.api.save(p,'Partial'),/PROJECT_REFRESH_REQUIRED/);
});

test('failed canvas preparation or a concurrent revision change cannot rebind the current draft',async()=>{
 const f=fixture(),p=design(),first=await f.api.save(p,'First',{asNew:true}),second=await f.api.save(p,'Second',{asNew:true});
 await a.rejects(f.api.open(first.id,{prepare:async()=>{throw Error('DECODE_FAILED')}}),/DECODE_FAILED/);
 a.equal(f.api.status().id,second.id);a.equal(f.api.status().revision,second.revision);
 await a.rejects(f.api.open(first.id,{prepare:async()=>{f.projects.get(first.id).revision++}}),/STALE/);
 a.equal(f.api.status().id,second.id);
 const r=await f.api.open(first.id,{prepare:async doc=>{a.deepEqual(doc,S.validate(p))}});
 a.equal(r.id,first.id);a.equal(f.api.status().revision,r.revision);
});

test('failed reopen of bound project blocks stale writes without losing the local binding',async()=>{
 const f=fixture(),p=design(),saved=await f.api.save(p,'Bound',{asNew:true});
 f.projects.get(saved.id).revision++;
 await a.rejects(f.api.open(saved.id,{prepare:async()=>{throw Error('DECODE_FAILED')}}),/DECODE_FAILED/);
 a.equal(f.api.status().id,saved.id);a.equal(f.api.status().revision,saved.revision);a.equal(f.api.status().blocked,true);
 const count=f.calls.length;
 await a.rejects(f.api.save(p,'Bound'),/PROJECT_REFRESH_REQUIRED/);
 await a.rejects(f.api.cleanup(),/PROJECT_REFRESH_REQUIRED/);
 await a.rejects(f.api.remove(),/PROJECT_REFRESH_REQUIRED/);
 a.equal(f.calls.length,count);
 const recovered=await f.api.open(saved.id,{prepare:async()=>{}});
 a.equal(f.api.status().blocked,false);a.equal(recovered.revision,saved.revision+1);
 await f.api.save(p,'Bound');
});
