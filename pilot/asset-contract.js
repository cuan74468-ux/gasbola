/* Private asset/document version and publication contract. Pure; no live storage. */
(function(root){'use strict';
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)},clone=x=>JSON.parse(JSON.stringify(x)),id=x=>typeof x==='string'&&/^[A-Za-z0-9._:-]{1,100}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x),sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),types={IMAGE:['image/jpeg','image/png','image/webp'],DOCUMENT:['application/pdf','application/json','text/plain'],VIDEO:['video/mp4']};
const roles=['OWNER','MATCH_ADMIN','TREASURER','MEMBER'];
function blank(){return {assets:[],publications:[]}}
function auth(a,club,write=false){need(a?.trusted===true&&id(a.uid)&&a.clubId===club&&a.status==='APPROVED'&&roles.includes(a.role)&&a.demo===false,'FORBIDDEN');if(write)need(a.role==='OWNER','FORBIDDEN')}
function asset(s,idValue){const r=s.assets.find(x=>x.id===idValue);need(r,'NOT_FOUND');return r}
function version(a,v){const r=a.versions.find(x=>x.id===v);need(r,'NOT_FOUND');return r}
function safeLabel(x){need(typeof x==='string'&&x.trim().length>=2&&x.length<=120);return x.trim()}
function metadata(p,evidence){need(p&&id(p.id)&&sha(p.digest)&&Number.isSafeInteger(p.bytes)&&p.bytes>0&&p.bytes<=8*1024*1024&&id(p.storageRef)&&evidence?.verified===true&&evidence.storageRef===p.storageRef&&evidence.digest===p.digest&&evidence.bytes===p.bytes&&evidence.mime===p.mime,'STORAGE_UNVERIFIED');return {id:p.id,digest:p.digest,bytes:p.bytes,mime:p.mime,storageRef:p.storageRef}}
function apply(state,actor,req,evidence){
 need(state&&Array.isArray(state.assets)&&Array.isArray(state.publications)&&state.assets.length<=1000&&state.publications.length<=1000,'ASSET_INTEGRITY');need(req&&id(req.clubId)&&id(req.assetId),'INVALID_INPUT');auth(actor,req.clubId,true);
 const s=clone(state),p=req.version;
 if(req.action==='asset.create'){
  need(s.assets.length<1000&&!s.assets.some(x=>x.id===req.assetId)&&Object.hasOwn(types,req.kind)&&types[req.kind].includes(p?.mime)&&typeof req.personal==='boolean');
  need(evidence?.clubId===req.clubId,'FORBIDDEN');const v=metadata(p,evidence);
  s.assets.push({id:req.assetId,clubId:req.clubId,ownerUid:actor.uid,kind:req.kind,label:safeLabel(req.label),personal:req.personal,versions:[v],current:v.id,archived:false});
 }else{
  const r=asset(s,req.assetId);need(r.clubId===req.clubId,'FORBIDDEN');need(!r.archived,'INVALID_STATE');need(req.expectedVersion===r.current,'STALE');
  if(req.action==='asset.revise'){
   need(r.versions.length<50&&types[r.kind].includes(p?.mime)&&!r.versions.some(v=>v.id===p.id),'INVALID_INPUT');need(evidence?.clubId===req.clubId,'FORBIDDEN');const v=metadata(p,evidence);r.versions.push(v);r.current=v.id;
  }else if(req.action==='asset.publish'){
   need(id(req.publicationId)&&!s.publications.some(x=>x.id===req.publicationId)&&s.publications.length<1000&&req.reviewed===true&&req.visibility==='PUBLIC'&&evidence?.approved===true&&evidence.clubId===r.clubId&&evidence.assetId===r.id&&evidence.versionId===r.current,'REVIEW_REQUIRED');
   need(!r.personal,'CONSENT_REQUIRED'); // explicit conservative block until consent adapter implemented
   s.publications.push({id:req.publicationId,clubId:r.clubId,assetId:r.id,versionId:r.current,status:'PUBLISHED'});
  }else if(req.action==='asset.withdraw'){
   const q=s.publications.find(x=>x.id===req.publicationId);need(q&&q.clubId===r.clubId&&q.assetId===r.id&&q.status==='PUBLISHED','NOT_FOUND');q.status='WITHDRAWN';
  }else if(req.action==='asset.archive'){
   need(!s.publications.some(q=>q.assetId===r.id&&q.status==='PUBLISHED'),'PUBLICATION_ACTIVE');r.archived=true;
  }else throw Error('ACTION_DENIED');
 }
 return s
}
function privateView(s,a,club){auth(a,club,true);return clone(s.assets.filter(r=>r.clubId===club))}
function publicView(s){return s.publications.filter(p=>p.status==='PUBLISHED').map(p=>{const a=asset(s,p.assetId),v=version(a,p.versionId);need(a.clubId===p.clubId&&!a.personal&&!a.archived,'ASSET_INTEGRITY');return {id:p.id,kind:a.kind,label:a.label,versionId:v.id,mime:v.mime}})}
const api=Object.freeze({blank,apply,privateView,publicView});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBAssetContract=api;
})(globalThis);
