/* Private external media admission journal. Internal contract only; no network, URL, or client write route.
 * Store metadata, never binary. The trusted storage adapter must independently prove privacy and read bytes.
 */
(function(root){'use strict';
const D=typeof module==='object'&&module.exports?require('./document-store'):root.GBDocumentStore;
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)},exact=(o,k)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x)),id=x=>typeof x==='string'&&/^[A-Za-z0-9-]{16,100}$/.test(x),uid=x=>typeof x==='string'&&x.length>0&&x.length<=100,sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x,label=x=>typeof x==='string'&&x.trim()===x&&x.length>=2&&x.length<=120&&!/[\u0000-\u001f\u007f]/.test(x),copy=x=>JSON.parse(JSON.stringify(x));
const storageId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{16,160}$/.test(x);
const MAX_BYTES=8*1024*1024,TOTAL_BYTES=64*1024*1024,MAX_RECORDS=24,PER_CLUB=8,types=Object.freeze({'image/jpeg':'IMAGE','image/png':'IMAGE','image/webp':'IMAGE','video/mp4':'VIDEO'}),providers=Object.freeze(['DRIVE_PRIVATE','OBJECT_PRIVATE']),rows=s=>s.privateMediaIntents===undefined?[]:s.privateMediaIntents;
function inspect(s){try{
 const all=rows(s);need(Array.isArray(all)&&all.length<=MAX_RECORDS&&JSON.stringify(all).length<=32000,'MEDIA_STORAGE_INTEGRITY');const ids=new Set(),requests=new Set(),refs=new Set(),clubs=new Map(),assets=new Map();let total=0;
 for(const x of all){need(exact(x,['id','assetId','clubId','account','requestId','expectedVersion','label','mime','bytes','digest','provider','objectKey','createdAt','status','storageRef','verifiedAt'])&&id(x.id)&&!ids.has(x.id)&&id(x.assetId)&&uid(x.clubId)&&uid(x.account)&&id(x.requestId)&&!requests.has(x.account+'|'+x.requestId)&&label(x.label)&&Object.hasOwn(types,x.mime)&&Number.isSafeInteger(x.bytes)&&x.bytes>=20&&x.bytes<=MAX_BYTES&&sha(x.digest)&&providers.includes(x.provider)&&x.objectKey==='gb-media-v1-'+x.id&&date(x.createdAt)&&['PENDING','UNKNOWN','READY'].includes(x.status)&&s.clubs.some(c=>c.id===x.clubId),'MEDIA_STORAGE_INTEGRITY');
 const prev=assets.get(x.assetId);need(x.expectedVersion===(prev?.id||null)&&(!prev||prev.status==='READY'&&prev.clubId===x.clubId&&prev.label===x.label&&types[prev.mime]===types[x.mime]),'MEDIA_STORAGE_INTEGRITY');
 if(x.status==='READY'){need(storageId(x.storageRef)&&!refs.has(x.provider+'|'+x.storageRef)&&date(x.verifiedAt)&&x.verifiedAt>=x.createdAt,'MEDIA_STORAGE_INTEGRITY');refs.add(x.provider+'|'+x.storageRef)}else need(x.storageRef===null&&x.verifiedAt===null,'MEDIA_STORAGE_INTEGRITY');
 ids.add(x.id);requests.add(x.account+'|'+x.requestId);assets.set(x.assetId,x);clubs.set(x.clubId,(clubs.get(x.clubId)||0)+1);total+=x.bytes;need(clubs.get(x.clubId)<=PER_CLUB&&total<=TOTAL_BYTES,'MEDIA_STORAGE_CAPACITY')
 }return true}catch{return false}}
function authorize(s,a,club,cfg){need(D.allowed(s,a,club,cfg),'FORBIDDEN');need(inspect(s),'MEDIA_STORAGE_INTEGRITY')}
function project(x){return {id:x.id,assetId:x.assetId,clubId:x.clubId,label:x.label,kind:types[x.mime],mime:x.mime,bytes:x.bytes,status:x.status,createdAt:x.createdAt,verifiedAt:x.verifiedAt,private:true}}
function begin(s,a,q,cfg,ctx){
 need(exact(q,['clubId','assetId','expectedVersion','requestId','label','mime','bytes','digest'])&&id(q.assetId)&&id(q.requestId)&&(q.expectedVersion===null||id(q.expectedVersion))&&typeof q.label==='string'&&label(q.label.trim())&&Object.hasOwn(types,q.mime)&&Number.isSafeInteger(q.bytes)&&q.bytes>=20&&q.bytes<=MAX_BYTES&&sha(q.digest)&&providers.includes(ctx?.provider)&&Number.isSafeInteger(ctx.now)&&typeof ctx.id==='function','INVALID_INPUT');
 authorize(s,a,q.clubId,cfg);const all=rows(s),receipt=all.find(x=>x.account===a.uid&&x.requestId===q.requestId);
 if(receipt){need(['clubId','assetId','expectedVersion','mime','bytes','digest'].every(k=>receipt[k]===q[k])&&receipt.label===q.label.trim()&&receipt.provider===ctx.provider,'REQUEST_CONFLICT');return {...project(receipt),replayed:true}}
 const prev=all.filter(x=>x.assetId===q.assetId).at(-1);need(!prev||prev.clubId===q.clubId,'FORBIDDEN');need(q.expectedVersion===(prev?.id||null),'STALE');need(!prev||prev.status==='READY'&&prev.label===q.label.trim()&&types[prev.mime]===types[q.mime],'INVALID_STATE');
 need(all.length<MAX_RECORDS&&all.filter(x=>x.clubId===q.clubId).length<PER_CLUB&&all.reduce((n,x)=>n+x.bytes,0)+q.bytes<=TOTAL_BYTES,'MEDIA_STORAGE_CAPACITY');
 const versionId=ctx.id(),x={id:versionId,assetId:q.assetId,clubId:q.clubId,account:a.uid,requestId:q.requestId,expectedVersion:q.expectedVersion,label:q.label.trim(),mime:q.mime,bytes:q.bytes,digest:q.digest,provider:ctx.provider,objectKey:'gb-media-v1-'+versionId,createdAt:new Date(ctx.now).toISOString(),status:'PENDING',storageRef:null,verifiedAt:null};
 const next=[...copy(all),x];need(inspect({...s,privateMediaIntents:next}),'MEDIA_STORAGE_INTEGRITY');s.privateMediaIntents=next;return {...project(x),replayed:false}
}
function worker(s,versionId,authority){need(authority?.trusted===true&&authority.role==='MEDIA_WORKER'&&authority.versionId===versionId,'FORBIDDEN');need(inspect(s),'MEDIA_STORAGE_INTEGRITY');const x=rows(s).find(v=>v.id===versionId);need(x&&x.clubId===authority.clubId&&x.provider===authority.provider,'FORBIDDEN');return x}
function signature(bytes,mime){const at=i=>bytes[i]&255,ascii=(i,n)=>Array.from({length:n},(_,j)=>String.fromCharCode(at(i+j))).join('');
 if(mime==='image/jpeg')return at(0)===255&&at(1)===216&&at(bytes.length-2)===255&&at(bytes.length-1)===217;
 if(mime==='image/png')return [137,80,78,71,13,10,26,10].every((n,i)=>at(i)===n)&&ascii(12,4)==='IHDR';
 if(mime==='image/webp')return ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP';
 return mime==='video/mp4'&&ascii(4,4)==='ftyp'
}
function verifyBytes(x,adapter,ctx){
 need(adapter?.provider===x.provider&&typeof adapter.readPrivate==='function'&&typeof ctx?.sha256Bytes==='function','STORAGE_UNVERIFIED');
 // Adapter is trusted server infrastructure, not a client receipt. It must independently verify access/ownership.
 const result=adapter.readPrivate({objectKey:x.objectKey,storageRef:x.storageRef,expectedBytes:x.bytes,mime:x.mime});
 need(exact(result,['objectKey','storageRef','mime','bytes','privacyVerified'])&&result.objectKey===x.objectKey&&storageId(result.storageRef)&&(!x.storageRef||x.storageRef===result.storageRef)&&result.mime===x.mime&&result.privacyVerified===true&&Array.isArray(result.bytes)&&result.bytes.length===x.bytes&&result.bytes.every(b=>Number.isInteger(b)&&b>=-128&&b<=255)&&signature(result.bytes,x.mime)&&ctx.sha256Bytes(result.bytes)===x.digest,'STORAGE_UNVERIFIED');
 return result
}
function verify(s,versionId,authority,adapter,ctx){const x=worker(s,versionId,authority);need(Number.isSafeInteger(ctx?.now),'INVALID_INPUT');const v=verifyBytes(x,adapter,ctx);if(x.status==='READY')return {...project(x),replayed:true};const next=copy(rows(s)),r=next.find(y=>y.id===x.id);r.status='READY';r.storageRef=v.storageRef;r.verifiedAt=new Date(ctx.now).toISOString();need(inspect({...s,privateMediaIntents:next}),'MEDIA_STORAGE_INTEGRITY');s.privateMediaIntents=next;return {...project(r),replayed:false}}
function markUnknown(s,versionId,authority){const x=worker(s,versionId,authority);need(['PENDING','UNKNOWN'].includes(x.status),'INVALID_STATE');if(x.status==='UNKNOWN')return {...project(x),replayed:true};const next=copy(rows(s));next.find(y=>y.id===x.id).status='UNKNOWN';need(inspect({...s,privateMediaIntents:next}),'MEDIA_STORAGE_INTEGRITY');s.privateMediaIntents=next;return {...project({...x,status:'UNKNOWN'}),replayed:false}}
function list(s,a,club,cfg){authorize(s,a,club,cfg);return rows(s).filter(x=>x.clubId===club).map(project)}
function read(s,a,club,versionId,cfg,adapter,ctx){authorize(s,a,club,cfg);const x=rows(s).find(v=>v.clubId===club&&v.id===versionId&&v.status==='READY');need(x,'NOT_FOUND');const v=verifyBytes(x,adapter,ctx);return {metadata:project(x),bytes:v.bytes}}
function summary(s){need(inspect(s),'MEDIA_STORAGE_INTEGRITY');const all=rows(s);return {records:all.length,maxRecords:MAX_RECORDS,reservedBytes:all.reduce((n,x)=>n+x.bytes,0),maxBytes:TOTAL_BYTES,pending:all.filter(x=>x.status==='PENDING').length,unknown:all.filter(x=>x.status==='UNKNOWN').length,ready:all.filter(x=>x.status==='READY').length,adapterActivated:false}}
const api=Object.freeze({inspect,begin,verify,markUnknown,list,read,summary,MAX_BYTES,validSignature:signature});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBPrivateMediaStore=api;
})(globalThis);
