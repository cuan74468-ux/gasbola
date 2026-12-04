/* Private library on existing snapshot: immutable JPEG versions and indexed persisted drafts.
 * No public link, external storage, consent inference or provider execution.
 */
(function(root){'use strict';
const D=typeof module==='object'&&module.exports?require('./document-store'):root.GBDocumentStore;
const C=typeof module==='object'&&module.exports?require('./ai-credit-store'):root.GBAICreditStore;
const M=typeof module==='object'&&module.exports?require('./media'):root.GBMedia;
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)},copy=x=>JSON.parse(JSON.stringify(x)),id=x=>typeof x==='string'&&/^[A-Za-z0-9-]{16,100}$/.test(x),uid=x=>typeof x==='string'&&x.length>0&&x.length<=100,rows=s=>s.privateImages===undefined?[]:s.privateImages,exact=(o,k)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const label=x=>typeof x==='string'&&x.trim().length>=2&&x.length<=120&&!/[\u0000-\u001f\u007f]/.test(x),hash=x=>typeof x==='string'&&/^(?:[a-f0-9]{64}|[A-Za-z0-9_-]{43})$/.test(x),jpeg=x=>typeof x==='string'&&x.length>=28&&x.length<=24000&&x.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(x);
const lifecycle=s=>s.privateImageLifecycle===undefined?[]:s.privateImageLifecycle;
function latest(s,assetId){return lifecycle(s).filter(e=>e.assetId===assetId).at(-1)||null}
function archived(s,assetId){return latest(s,assetId)?.status==='ARCHIVED'}
function inspect(s){try{
 const all=rows(s);need(Array.isArray(all)&&all.length<=12&&JSON.stringify(all).length<=100000,'ASSET_INTEGRITY');const ids=new Set(),requests=new Set(),versions=new Set(),clubs=new Map();
 for(const a of all){need(exact(a,['id','clubId','ownerUid','label','versions'])&&id(a.id)&&!ids.has(a.id)&&uid(a.ownerUid)&&uid(a.clubId)&&s.clubs.some(c=>c.id===a.clubId)&&label(a.label)&&Array.isArray(a.versions)&&a.versions.length>=1&&a.versions.length<=4,'ASSET_INTEGRITY');ids.add(a.id);clubs.set(a.clubId,(clubs.get(a.clubId)||0)+1);need(clubs.get(a.clubId)<=4,'ASSET_CAPACITY');
 for(const v of a.versions){need(exact(v,['id','requestId','actor','at','jpeg','digest'])&&id(v.id)&&!versions.has(v.id)&&id(v.requestId)&&uid(v.actor)&&!requests.has(v.actor+'|'+v.requestId)&&typeof v.at==='string'&&v.at.length<=40&&jpeg(v.jpeg)&&hash(v.digest),'ASSET_INTEGRITY');versions.add(v.id);requests.add(v.actor+'|'+v.requestId)}
 }
 const events=lifecycle(s);need(Array.isArray(events)&&events.length<=48&&JSON.stringify(events).length<=24000,'ASSET_INTEGRITY');const eventIds=new Set(),prior=new Map();
 for(const e of events){need(exact(e,['id','assetId','clubId','actor','requestId','at','status','expectedEvent','expectedVersion'])&&id(e.id)&&!eventIds.has(e.id)&&id(e.requestId)&&uid(e.actor)&&typeof e.at==='string'&&Number.isFinite(Date.parse(e.at))&&new Date(e.at).toISOString()===e.at&&['ACTIVE','ARCHIVED'].includes(e.status),'ASSET_INTEGRITY');const a=all.find(x=>x.id===e.assetId&&x.clubId===e.clubId),previous=prior.get(e.assetId);need(a&&a.versions.some(v=>v.id===e.expectedVersion)&&e.expectedEvent===(previous?.id||null)&&e.status!==(previous?.status||'ACTIVE')&&!requests.has(e.actor+'|'+e.requestId),'ASSET_INTEGRITY');eventIds.add(e.id);requests.add(e.actor+'|'+e.requestId);prior.set(e.assetId,e)}
 return true}catch{return false}}
function authorize(s,a,club,cfg){need(a&&D.allowed(s,a,club,cfg),'FORBIDDEN');need(inspect(s)&&D.inspect(s)&&C.inspect(s),'ASSET_INTEGRITY')}
function verified(v,ctx){need(ctx&&typeof ctx.decode==='function'&&typeof ctx.encode==='function'&&typeof ctx.digest==='function','INVALID_INPUT');const b=ctx.decode(v.jpeg);M.validate(b,true);need(ctx.encode(b)===v.jpeg&&ctx.digest(v.jpeg)===v.digest,'ASSET_INTEGRITY');return v}
function save(s,a,q,cfg,ctx){
 need(exact(q,['clubId','assetId','expectedVersion','requestId','label','jpeg'])&&id(q.assetId)&&id(q.requestId)&&(q.expectedVersion===null||id(q.expectedVersion))&&label(q.label)&&jpeg(q.jpeg)&&typeof ctx?.id==='function'&&Number.isSafeInteger(ctx.now),'INVALID_INPUT');
 authorize(s,a,q.clubId,cfg);const all=rows(s),digest=ctx.digest(q.jpeg);verified({jpeg:q.jpeg,digest},ctx);
 const old=all.flatMap(r=>r.versions.map((v,i)=>({r,v,i}))).find(x=>x.v.actor===a.uid&&x.v.requestId===q.requestId);
 if(old){need(old.r.clubId===q.clubId&&old.r.id===q.assetId&&old.r.label===q.label.trim()&&old.v.digest===digest&&old.v.jpeg===q.jpeg&&(old.i===0?null:old.r.versions[old.i-1].id)===q.expectedVersion,'REQUEST_CONFLICT');return {assetId:q.assetId,versionId:old.v.id,replayed:true}}
 const next=copy(all);let r=next.find(x=>x.id===q.assetId);
 if(r){need(r.clubId===q.clubId,'FORBIDDEN');need(!archived(s,r.id),'INVALID_STATE');need(r.label===q.label.trim(),'INVALID_INPUT');need(r.versions.at(-1).id===q.expectedVersion,'STALE');need(r.versions.length<4,'ASSET_CAPACITY')}
 else{need(q.expectedVersion===null,'STALE');need(next.length<12&&next.filter(x=>x.clubId===q.clubId).length<4,'ASSET_CAPACITY');r={id:q.assetId,clubId:q.clubId,ownerUid:a.uid,label:q.label.trim(),versions:[]};next.push(r)}
 const v={id:ctx.id(),requestId:q.requestId,actor:a.uid,at:new Date(ctx.now).toISOString(),jpeg:q.jpeg,digest};r.versions.push(v);need(inspect({...s,privateImages:next}),'ASSET_CAPACITY');s.privateImages=next;
 return {assetId:r.id,versionId:v.id,replayed:false}
}
function changeStatus(s,a,q,cfg,ctx){
 need(exact(q,['clubId','assetId','expectedEvent','expectedVersion','requestId','status'])&&id(q.assetId)&&id(q.requestId)&&id(q.expectedVersion)&&(q.expectedEvent===null||id(q.expectedEvent))&&['ACTIVE','ARCHIVED'].includes(q.status)&&typeof ctx?.id==='function'&&Number.isSafeInteger(ctx.now),'INVALID_INPUT');
 authorize(s,a,q.clubId,cfg);const asset=rows(s).find(r=>r.clubId===q.clubId&&r.id===q.assetId);need(asset,'NOT_FOUND');const events=lifecycle(s),previous=latest(s,q.assetId),receipt=events.find(e=>e.actor===a.uid&&e.requestId===q.requestId);
 if(receipt){need(['clubId','assetId','expectedEvent','expectedVersion','status'].every(k=>receipt[k]===q[k]),'REQUEST_CONFLICT');return {assetId:asset.id,eventId:receipt.id,status:receipt.status,replayed:true}}
 need((previous?.id||null)===q.expectedEvent&&asset.versions.at(-1).id===q.expectedVersion,'STALE');need((previous?.status||'ACTIVE')!==q.status,'INVALID_STATE');need(events.length<48,'ASSET_CAPACITY');
 const e={id:ctx.id(),assetId:asset.id,clubId:asset.clubId,actor:a.uid,requestId:q.requestId,at:new Date(ctx.now).toISOString(),status:q.status,expectedEvent:q.expectedEvent,expectedVersion:q.expectedVersion},next=[...copy(events),e];need(inspect({...s,privateImageLifecycle:next}),'ASSET_INTEGRITY');s.privateImageLifecycle=next;return {assetId:asset.id,eventId:e.id,status:e.status,replayed:false}
}
function list(s,a,club,cfg){authorize(s,a,club,cfg);
 const images=rows(s).filter(x=>x.clubId===club).map(x=>({kind:'IMAGE',id:x.id,label:x.label,currentVersion:x.versions.at(-1).id,status:archived(s,x.id)?'ARCHIVED':'ACTIVE',statusEvent:latest(s,x.id)?.id||null,versions:x.versions.map(v=>({id:v.id,at:v.at})),private:true}));
 const documents=D.list(s,a,club,cfg).map(x=>({kind:'DOCUMENT',id:x.id,label:x.versions.at(-1).data.title,currentVersion:String(x.rev),versions:x.versions.map(v=>({id:String(v.rev),at:v.at})),private:true}));
 const drafts=(s.aiJobOutputs||[]).filter(o=>o.account===a.uid&&o.clubId===club).map(o=>({kind:'AI_DRAFT',id:o.id,label:o.task,currentVersion:'1',versions:[{id:'1'}],reviewRequired:true,private:true}));
 return {assets:[...images,...documents,...drafts],publicationEnabled:false}
}
function get(s,a,q,cfg,ctx){need(exact(q,['clubId','kind','assetId','versionId'])&&typeof q.assetId==='string'&&typeof q.versionId==='string','INVALID_INPUT');authorize(s,a,q.clubId,cfg);
 if(q.kind==='IMAGE'){const r=rows(s).find(x=>x.clubId===q.clubId&&x.id===q.assetId),v=r?.versions.find(x=>x.id===q.versionId);need(v,'NOT_FOUND');verified(v,ctx);return {kind:'IMAGE',id:r.id,versionId:v.id,label:r.label,mime:'image/jpeg',jpeg:v.jpeg,private:true}}
 if(q.kind==='DOCUMENT'){const r=D.list(s,a,q.clubId,cfg).find(x=>x.id===q.assetId),v=r?.versions.find(x=>String(x.rev)===q.versionId);need(v,'NOT_FOUND');return {kind:'DOCUMENT',id:r.id,versionId:q.versionId,data:v.data,private:true}}
 if(q.kind==='AI_DRAFT'){const o=(s.aiJobOutputs||[]).find(x=>x.id===q.assetId&&x.account===a.uid&&x.clubId===q.clubId);need(o&&q.versionId==='1','NOT_FOUND');return {kind:'AI_DRAFT',id:o.id,versionId:'1',draft:copy(o.draft),private:true}}
 throw Error('ACTION_DENIED')
}
const api=Object.freeze({inspect,save,list,get,changeStatus,archived});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBPrivateLibrary=api;
})(globalThis);
