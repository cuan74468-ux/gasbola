/* Visual job journal: reference-free, bounded, internal preparation only.
 * No network dispatch, credit reservation, actual billing, or automatic retry.
 * State and private output linkage must be committed atomically by a future trusted worker.
 */
(function(root){'use strict';
const W=typeof module==='object'&&module.exports?require('./visual-wrapper'):root.GBVisualWrapper;
const R=typeof module==='object'&&module.exports?require('./integration-registry'):root.GBIntegrationRegistry;
const D=typeof module==='object'&&module.exports?require('./document-store'):root.GBDocumentStore;
const M=typeof module==='object'&&module.exports?require('./private-media-store'):root.GBPrivateMediaStore;
const S=typeof module==='object'&&module.exports?require('./ai-skills'):root.GBAISkills;
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)},exact=(o,k)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(k=>Object.hasOwn(o,k)),id=x=>typeof x==='string'&&/^[A-Za-z0-9-]{16,100}$/.test(x),uid=x=>typeof x==='string'&&x.length>0&&x.length<=100,hash=x=>typeof x==='string'&&/^(?:[a-f0-9]{64}|[A-Za-z0-9_-]{43})$/.test(x),iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x,copy=x=>JSON.parse(JSON.stringify(x));
const connectors={IMAGE:['GEMINI_IMAGE','FLUX_IMAGE','SEEDREAM_IMAGE'],VIDEO:['GEMINI_OMNI_VIDEO']},protocols={GEMINI_IMAGE:'INTERACTIONS',GEMINI_OMNI_VIDEO:'INTERACTIONS',FLUX_IMAGE:'ASYNC_POLL',SEEDREAM_IMAGE:'SYNC_IMAGE_URL'},rows=s=>s.visualJobs===undefined?[]:s.visualJobs,MAX=16;
function inspect(s){try{
 const all=rows(s);need(M.inspect(s)&&Array.isArray(all)&&all.length<=MAX&&JSON.stringify(all).length<=32000,'VISUAL_JOB_INTEGRITY');const ids=new Set(),reqs=new Set(),outputs=new Set(),providerIds=new Set();
 for(const j of all){const skill=S.get(j.task);need(exact(j,['id','account','clubId','requestId','task','skillVersion','capability','connector','model','policyRev','credits','inputDigest','createdAt','expiresAt','aspect','duration','protocol','status','providerJobId','outputVersionId','updatedAt'])&&id(j.id)&&!ids.has(j.id)&&uid(j.account)&&uid(j.clubId)&&id(j.requestId)&&!reqs.has(j.account+'|'+j.requestId)&&s.clubs.some(c=>c.id===j.clubId)&&skill.capability===j.capability&&skill.version===j.skillVersion&&!skill.referenceRequired&&connectors[j.capability]?.includes(j.connector)&&protocols[j.connector]===j.protocol&&typeof j.model==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(j.model)&&Number.isSafeInteger(j.policyRev)&&j.policyRev>=1&&Number.isSafeInteger(j.credits)&&j.credits>=1&&j.credits<=10000&&hash(j.inputDigest)&&iso(j.createdAt)&&iso(j.expiresAt)&&Date.parse(j.expiresAt)-Date.parse(j.createdAt)===300000&&iso(j.updatedAt)&&j.updatedAt>=j.createdAt&&['PREPARED','SUBMISSION_UNKNOWN','ACCEPTED','OUTPUT_READY','CANCELLED'].includes(j.status),'VISUAL_JOB_INTEGRITY');
 need(j.capability==='VIDEO'?['16:9','9:16'].includes(j.aspect)&&[4,6,8].includes(j.duration):['1:1','4:5','16:9','9:16'].includes(j.aspect)&&j.duration===null,'VISUAL_JOB_INTEGRITY');
 if(['ACCEPTED','OUTPUT_READY'].includes(j.status)){need(typeof j.providerJobId==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(j.providerJobId)&&!providerIds.has(j.connector+'|'+j.providerJobId),'VISUAL_JOB_INTEGRITY');providerIds.add(j.connector+'|'+j.providerJobId)}else need(j.providerJobId===null,'VISUAL_JOB_INTEGRITY');
 if(j.status==='OUTPUT_READY'){const out=(s.privateMediaIntents||[]).find(x=>x.id===j.outputVersionId);need(out&&out.status==='READY'&&out.clubId===j.clubId&&out.account===j.account&&out.assetId===j.id&&out.expectedVersion===null&&out.requestId===j.id&&out.mime.startsWith(j.capability==='VIDEO'?'video/':'image/')&&!outputs.has(out.id),'VISUAL_JOB_INTEGRITY');outputs.add(out.id)}else need(j.outputVersionId===null,'VISUAL_JOB_INTEGRITY');
 ids.add(j.id);reqs.add(j.account+'|'+j.requestId)
 }return true}catch{return false}}
function view(j,now=Date.now()){return {id:j.id,task:j.task,connector:j.connector,model:j.model,aspect:j.aspect,duration:j.duration,estimatedCredits:j.credits,status:j.status,expired:j.status==='PREPARED'&&now>=Date.parse(j.expiresAt),expiresAt:j.expiresAt,outputVersionId:j.outputVersionId,executionEnabled:false,reviewRequired:true}}
function prepare(s,a,q,props,cfg,ctx){
 need(exact(q,['brief','requestId'])&&id(q.requestId)&&Number.isSafeInteger(ctx?.now)&&typeof ctx.id==='function'&&typeof ctx.digest==='function','INVALID_INPUT');
 need(D.allowed(s,a,q.brief?.clubId,cfg),'FORBIDDEN');need(inspect(s),'VISUAL_JOB_INTEGRITY');
 const v=W.resolve(s,a,q.brief,cfg,ctx);need(v.plan&&v.blockers.length===0&&v.references.length===0,'REFERENCE_PERMISSION_REQUIRED');
 const policy=R.readPolicy(props),p=policy.entries.find(e=>e.task===v.task);need(p&&connectors[v.capability]?.includes(p.connector),'CONNECTOR_NOT_READY');
 const request=W.buildRequest(s,a,q.brief,props,cfg,ctx);need(request.connector===p.connector&&request.policyRev===policy.rev,'STALE');
 const inputDigest=ctx.digest(JSON.stringify({clubId:v.clubId,account:a.uid,task:v.task,skillVersion:v.skillVersion,input:v.input,aspect:v.aspect,duration:v.duration,connector:request.connector,model:request.model,policyRev:policy.rev,credits:p.credits}));
 const all=rows(s),old=all.find(j=>j.account===a.uid&&j.requestId===q.requestId);if(old){need(old.inputDigest===inputDigest,'REQUEST_CONFLICT');return {...view(old,ctx.now),replayed:true}}
 need(all.length<MAX&&all.filter(j=>j.clubId===v.clubId&&(['SUBMISSION_UNKNOWN','ACCEPTED'].includes(j.status)||j.status==='PREPARED'&&ctx.now<Date.parse(j.expiresAt))).length<3,'VISUAL_JOB_CAPACITY');
 const at=new Date(ctx.now).toISOString(),j={id:ctx.id(),account:a.uid,clubId:v.clubId,requestId:q.requestId,task:v.task,skillVersion:v.skillVersion,capability:v.capability,connector:request.connector,model:request.model,policyRev:policy.rev,credits:p.credits,inputDigest,createdAt:at,expiresAt:new Date(ctx.now+300000).toISOString(),aspect:v.aspect,duration:v.duration,protocol:request.protocol,status:'PREPARED',providerJobId:null,outputVersionId:null,updatedAt:at};
 const next=[...copy(all),j];need(inspect({...s,visualJobs:next}),'VISUAL_JOB_INTEGRITY');s.visualJobs=next;return {...view(j,ctx.now),replayed:false}
}
function cancel(s,a,club,jobId,cfg,ctx){need(D.allowed(s,a,club,cfg)&&inspect(s),'FORBIDDEN');const j=rows(s).find(x=>x.id===jobId&&x.clubId===club&&x.account===a.uid);need(j,'NOT_FOUND');if(j.status==='CANCELLED')return {...view(j),replayed:true};need(j.status==='PREPARED','INVALID_STATE');const next=copy(rows(s)),v=next.find(x=>x.id===jobId);v.status='CANCELLED';v.updatedAt=new Date(ctx.now).toISOString();need(inspect({...s,visualJobs:next}),'VISUAL_JOB_INTEGRITY');s.visualJobs=next;return {...view(v),replayed:false}}
// Internal simulation only: deliberately require a synthetic authority; no GAS runtime route calls this.
function simulate(s,jobId,command,evidence,auth,ctx){
 need(auth?.trusted===true&&auth.synthetic===true&&auth.role==='VISUAL_TEST_WORKER'&&auth.jobId===jobId,'FORBIDDEN');need(inspect(s)&&Number.isSafeInteger(ctx?.now),'VISUAL_JOB_INTEGRITY');const next=copy(rows(s)),j=next.find(x=>x.id===jobId&&x.account===auth.account&&x.clubId===auth.clubId);need(j,'FORBIDDEN');
 if(command==='SUBMIT'){need(j.status==='PREPARED'&&ctx.now<Date.parse(j.expiresAt)&&evidence===null,'INVALID_STATE');j.status='SUBMISSION_UNKNOWN'}
 else if(command==='ACCEPT'){need(j.status==='SUBMISSION_UNKNOWN'&&exact(evidence,['providerJobId'])&&typeof evidence.providerJobId==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(evidence.providerJobId),'INVALID_STATE');j.status='ACCEPTED';j.providerJobId=evidence.providerJobId}
 else if(command==='OUTPUT'){need(j.status==='ACCEPTED'&&exact(evidence,['outputVersionId'])&&id(evidence.outputVersionId),'INVALID_STATE');j.status='OUTPUT_READY';j.outputVersionId=evidence.outputVersionId}
 else throw Error('ACTION_DENIED');
 j.updatedAt=new Date(ctx.now).toISOString();need(inspect({...s,visualJobs:next}),'VISUAL_JOB_INTEGRITY');s.visualJobs=next;return view(j)
}
function list(s,a,club,cfg){need(D.allowed(s,a,club,cfg)&&inspect(s),'FORBIDDEN');return rows(s).filter(j=>j.clubId===club&&j.account===a.uid).map(j=>view(j))}
function summary(s,now=Date.now()){need(inspect(s),'VISUAL_JOB_INTEGRITY');const counts={PREPARED:0,SUBMISSION_UNKNOWN:0,ACCEPTED:0,OUTPUT_READY:0,CANCELLED:0};for(const j of rows(s))counts[j.status]++;return {counts,expired:rows(s).filter(j=>j.status==='PREPARED'&&now>=Date.parse(j.expiresAt)).length,capacity:MAX,executionEnabled:false,creditReservationEnabled:false}}
const api=Object.freeze({inspect,prepare,cancel,list,summary,simulate});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBVisualJobs=api;
})(globalThis);
