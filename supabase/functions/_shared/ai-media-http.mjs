/* Authenticated media operations within existing gateway. Initial pilot is no-reference only. */
import {prepareMedia,prepareCustomerMediaQuote,mediaDigest,mediaRequest,submitMedia,importMediaResult} from './aiport-media.mjs';
import {mediaLedger} from './ai-media-ledger.mjs';
import {privateMediaStore} from './ai-media-storage.mjs';
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)};
const allowed=['identity.logo','identity.jersey','recruitment.poster','media.poster','media.video'];
const states=['RESERVED','SUBMITTING','UNKNOWN','PENDING','PROCESSING','IMPORTING','PROVIDER_FAILED','IMPORTED','CANCELLED'];
const checkStatus=(x,requestId)=>{
 if(exact(x,['state'])&&x.state==='NOT_FOUND')return x;
 need(exact(x,['state','requestId','task','clubId','capability','estimatedIdr','canImport','assetReady','reviewRequired','actualBillingVerified'])&&x.requestId===requestId&&states.includes(x.state)&&typeof x.task==='string'&&(x.clubId===null||id(x.clubId))&&['IMAGE','VIDEO'].includes(x.capability)&&Number.isSafeInteger(x.estimatedIdr)&&x.estimatedIdr>0&&typeof x.canImport==='boolean'&&x.assetReady===(x.state==='IMPORTED')&&(!x.canImport||['PENDING','PROCESSING','IMPORTING'].includes(x.state))&&x.reviewRequired===true&&x.actualBillingVerified===false,'AI_STATUS_UNCERTAIN');
 return x;
};
// Separate customer quote route: only validates and estimates, never reserves or sends provider requests.
async function customerMediaEstimate({body,user,identity,rpc,env}){
 need(env.get('GASBOLA_AI_CUSTOMER_MEDIA_QUOTE_ENABLED')==='true'&&env.get('GASBOLA_AI_EXECUTION_ENABLED')==='true'&&env.get('GASBOLA_AI_MEDIA_ENABLED')==='true','AI_EXECUTION_DISABLED');
 need(exact(body,['op','task','clubId','input','options'])&&body.op==='customerMediaQuote'&&id(body.clubId)&&identity?.p_actor===user.id&&id(identity.p_session));
 need(['identity.logo','media.video'].includes(body.task),'CONTEXT_OR_CONNECTOR_NOT_READY');
 need(body.task==='identity.logo'?exact(body.options,['aspect'])&&body.options.aspect==='1:1':exact(body.options,['aspect','duration'])&&body.options.aspect==='9:16'&&body.options.duration===6);
 const q=await rpc('customer_ai_media_quote',{...identity,p_task:body.task,p_club:body.clubId},true);
 need(exact(q,['contract','actor','sessionId','task','clubId','role','policyRevision','mediaRevision','estimatedIdr','creditUnits','model','mode','resolution','dispatchEnabled','actualBillingVerified'])&&q.contract==='GASBOLA_CUSTOMER_MEDIA_QUOTE_V1'&&q.actor===user.id&&q.sessionId===identity.p_session&&q.task===body.task&&q.clubId===body.clubId&&q.dispatchEnabled===false&&q.actualBillingVerified===false,'FORBIDDEN');
 const prepared=prepareCustomerMediaQuote({task:body.task,clubId:body.clubId,input:body.input,options:body.options},{trusted:true,actor:user.id,customer:true,admin:false,demo:false,clubId:body.clubId,clubStatus:'APPROVED',memberStatus:'APPROVED',role:q.role});
 need(q.mode===prepared.mode&&Number.isSafeInteger(q.policyRevision)&&q.policyRevision>=0&&Number.isSafeInteger(q.mediaRevision)&&q.mediaRevision>=0&&Number.isSafeInteger(q.estimatedIdr)&&q.estimatedIdr>0&&q.estimatedIdr<=1000000&&Number.isSafeInteger(q.creditUnits)&&q.creditUnits>0&&q.creditUnits<=100000,'AI_POLICY_INVALID');
 need(q.mode==='TEXT_IMAGE'?q.model==='gpt-image-2'&&q.resolution==='1k':q.mode==='TEXT_VIDEO'&&q.model==='seedance-2.0-fast'&&q.resolution==='720p','AI_POLICY_INVALID');
 return {prepared,estimate:{inputDigest:await mediaDigest(prepared),policyRevision:q.policyRevision,mediaRevision:q.mediaRevision,estimatedIdr:q.estimatedIdr,creditUnits:q.creditUnits,model:q.model,mode:q.mode,resolution:q.resolution}};
}
export async function customerMediaQuote(args){
 const {estimate}=await customerMediaEstimate(args);
 return {quote:estimate,estimatedOnly:true,reviewRequired:true,actualBillingVerified:false,dispatchEnabled:false};
}
const customerTasks=['identity.logo','media.video','identity.photo'];
const customerScope=(task,clubId)=>task==='identity.photo'?clubId===null:id(clubId);
const customerStatus=(x,requestId)=>{
 if(exact(x,['state'])&&x.state==='NOT_FOUND')return x;
 need(exact(x,['state','requestId','task','clubId','capability','estimatedIdr','canImport','assetReady','reviewRequired','actualBillingVerified'])&&x.requestId===requestId&&states.includes(x.state)&&customerTasks.includes(x.task)&&customerScope(x.task,x.clubId)&&x.capability===(x.task==='media.video'?'VIDEO':'IMAGE')&&Number.isSafeInteger(x.estimatedIdr)&&x.estimatedIdr>0&&typeof x.canImport==='boolean'&&typeof x.assetReady==='boolean'&&(!x.assetReady||x.state==='IMPORTED')&&(!x.canImport||['PENDING','PROCESSING','IMPORTING'].includes(x.state))&&x.reviewRequired===true&&x.actualBillingVerified===false,'AI_STATUS_UNCERTAIN');
 return x;
};
export async function customerMediaOperation({body,user,identity,rpc,env,fetcher,transport}){
 need(identity?.p_actor===user.id&&id(identity.p_session),'FORBIDDEN');
 const call=(name,args)=>rpc('customer_ai_media_'+name,{...identity,...args},true);
 const own=async requestId=>customerStatus(await call('status',{p_request:requestId}),requestId);
 if(body.op==='customerMediaHistory'){
  need(exact(body,['op','task','clubId'])&&customerTasks.includes(body.task)&&customerScope(body.task,body.clubId));
  const h=await call('history',{p_task:body.task,p_club:body.clubId,p_limit:20});
  need(exact(h,['jobs','actualBillingVerified'])&&h.actualBillingVerified===false&&Array.isArray(h.jobs)&&h.jobs.length<=20&&new Set(h.jobs.map(j=>j?.requestId)).size===h.jobs.length&&h.jobs.every(j=>exact(j,['requestId','task','clubId','state','estimatedIdr','createdAt'])&&id(j.requestId)&&j.task===body.task&&j.clubId===body.clubId&&states.includes(j.state)&&Number.isSafeInteger(j.estimatedIdr)&&j.estimatedIdr>0&&typeof j.createdAt==='string'&&Number.isFinite(Date.parse(j.createdAt))),'AI_STATUS_UNCERTAIN');
  return h;
 }
 if(body.op==='customerMediaRun'){
  // Do not create a paid job unless independent recovery and delivery routes are configured.
  need(['GASBOLA_AI_CUSTOMER_MEDIA_RUN_ENABLED','GASBOLA_AI_CUSTOMER_MEDIA_IMPORT_ENABLED','GASBOLA_AI_MEDIA_IMPORT_ENABLED','GASBOLA_AI_CUSTOMER_MEDIA_DOWNLOAD_ENABLED','GASBOLA_AI_MEDIA_DOWNLOAD_ENABLED'].every(k=>env.get(k)==='true'),'AI_EXECUTION_DISABLED');
  need(exact(body,['op','task','clubId','input','options','requestId','quote','confirmed'])&&id(body.requestId));
  need(body.confirmed===true,'AI_CONFIRMATION_REQUIRED');
  const {prepared,estimate}=await customerMediaEstimate({body:{op:'customerMediaQuote',task:body.task,clubId:body.clubId,input:body.input,options:body.options},user,identity,rpc,env});
  need(exact(body.quote,Object.keys(estimate))&&Object.keys(estimate).every(k=>body.quote[k]===estimate[k]),'AI_QUOTE_CHANGED');
  const scope={actor:user.id,requestId:body.requestId,sessionId:identity.p_session,clubId:body.clubId,task:prepared.task,version:prepared.version,capability:prepared.capability,inputDigest:estimate.inputDigest,mode:estimate.mode,model:estimate.model,resolution:estimate.resolution,origin:'CUSTOMER'};
  // Validate credential, model and bucket before HOLD or claim; no provider request here.
  mediaRequest(prepared,{...scope,admitted:true,provider:'AIPORT_MEDIA'},env);
  await privateMediaStore(env,fetcher,scope).checkReady();
  const ledger=mediaLedger(rpc,scope),r=await ledger.reserve(estimate);
  if(r.state==='RESERVED')await submitMedia({prepared,requestId:body.requestId,confirmed:true,ledger,env,transport});
  return own(body.requestId);
 }
 need(['customerMediaStatus','customerMediaCancel','customerMediaImport','customerMediaDownload'].includes(body.op)&&exact(body,['op','requestId'])&&id(body.requestId));
 if(body.op==='customerMediaCancel'){
  const d=await call('cancel',{p_request:body.requestId});
  need(exact(d,['requestId','modality','state','cancelled','actualBillingVerified'])&&d.requestId===body.requestId&&d.modality==='MEDIA'&&states.includes(d.state)&&d.cancelled===(d.state==='CANCELLED')&&d.actualBillingVerified===false,'AI_STATUS_UNCERTAIN');return d;
 }
 if(body.op==='customerMediaImport')need(env.get('GASBOLA_AI_CUSTOMER_MEDIA_IMPORT_ENABLED')==='true'&&env.get('GASBOLA_AI_MEDIA_IMPORT_ENABLED')==='true','AI_EXECUTION_DISABLED');
 if(body.op==='customerMediaDownload')need(env.get('GASBOLA_AI_CUSTOMER_MEDIA_DOWNLOAD_ENABLED')==='true'&&env.get('GASBOLA_AI_MEDIA_DOWNLOAD_ENABLED')==='true','AI_EXECUTION_DISABLED');
 const current=await own(body.requestId);
 if(body.op==='customerMediaStatus')return current;
 if(body.op==='customerMediaImport'){
  if(current.state==='NOT_FOUND'||!current.canImport)return current;
  const c=await call('context',{p_request:body.requestId});
  need(exact(c,['actor','requestId','sessionId','clubId','task','version','capability','inputDigest','mode','model','resolution'])&&c.actor===user.id&&c.requestId===body.requestId&&c.sessionId===identity.p_session&&c.task===current.task&&c.clubId===current.clubId&&c.capability===current.capability,'FORBIDDEN');
  const ledger=mediaLedger(rpc,{...c,origin:'CUSTOMER'}),store=privateMediaStore(env,fetcher,c);
  await store.checkReady();
  await importMediaResult({actor:user.id,requestId:body.requestId,ledger,env,fetcher,store});
  return own(body.requestId);
 }
 need(current.state==='IMPORTED'&&current.assetReady,'FORBIDDEN');
 const a=await call('asset',{p_request:body.requestId});
 const fields=['actor','requestId','task','clubId','capability','path','digest','mime','bytes'];
 need(exact(a,fields)&&a.actor===user.id&&a.requestId===body.requestId&&a.task===current.task&&a.clubId===current.clubId&&a.capability===current.capability,'FORBIDDEN');
 const download=await privateMediaStore(env,fetcher,a).signDownload(a);
 const fresh=await call('asset',{p_request:body.requestId});
 need(exact(fresh,fields)&&fields.every(k=>fresh[k]===a[k]),'FORBIDDEN');
 return {...download,requestId:body.requestId,reviewRequired:true};
}
export async function mediaOperation({body,user,rpc,env,fetcher,transport}){
 const own=async requestId=>checkStatus(await rpc('get_ai_media_job',{p_request:requestId}),requestId);
 if(body.op==='mediaHistory'){
  need(exact(body,['op','task','clubId'])&&typeof body.task==='string'&&body.task.length<=100&&(body.clubId===null||id(body.clubId)));
  const h=await rpc('list_my_ai_media_jobs',{p_task:body.task,p_club:body.clubId,p_limit:20});
  need(exact(h,['jobs','actualBillingVerified'])&&h.actualBillingVerified===false&&Array.isArray(h.jobs)&&h.jobs.length<=20&&new Set(h.jobs.map(j=>j?.requestId)).size===h.jobs.length&&h.jobs.every(j=>exact(j,['requestId','task','clubId','state','estimatedIdr','createdAt'])&&id(j.requestId)&&j.task===body.task&&j.clubId===body.clubId&&states.includes(j.state)&&Number.isSafeInteger(j.estimatedIdr)&&j.estimatedIdr>0&&typeof j.createdAt==='string'&&Number.isFinite(Date.parse(j.createdAt))),'AI_STATUS_UNCERTAIN');
  return h;
 }
 if(body.op==='mediaDownload'){
  need(exact(body,['op','requestId'])&&id(body.requestId));
  // Service-role signing bypasses RLS: separate release gate, default OFF.
  need(env.get('GASBOLA_AI_MEDIA_DOWNLOAD_ENABLED')==='true','AI_EXECUTION_DISABLED');
  const current=await own(body.requestId);
  need(current.state==='IMPORTED'&&current.assetReady,'FORBIDDEN');
  const a=await rpc('get_my_ai_media_asset',{p_request:body.requestId});
  need(a?.actor===user.id&&a.requestId===body.requestId&&a.task===current.task&&a.clubId===current.clubId&&a.capability===current.capability,'FORBIDDEN');
  const store=privateMediaStore(env,fetcher,a),download=await store.signDownload(a);
  const fresh=await rpc('get_my_ai_media_asset',{p_request:body.requestId});
  need(fresh?.actor===a.actor&&fresh?.requestId===a.requestId&&fresh?.path===a.path&&fresh?.digest===a.digest&&fresh?.mime===a.mime&&fresh?.bytes===a.bytes,'FORBIDDEN');
  return {...download,requestId:body.requestId,reviewRequired:true};
 }
 if(body.op==='mediaStatus'||body.op==='mediaImport'){
  need(exact(body,['op','requestId'])&&id(body.requestId));
  const current=await own(body.requestId);
  if(body.op==='mediaStatus'||current.state==='NOT_FOUND'||!current.canImport)return current;
  // Import never re-submits production; it remains available after a paid kill switch.
  need(env.get('GASBOLA_AI_MEDIA_IMPORT_ENABLED')==='true','AI_EXECUTION_DISABLED');
  const resume=await rpc('get_ai_media_resume_scope',{p_request:body.requestId});
  need(resume?.actor===user.id&&resume.requestId===body.requestId&&id(resume.sessionId),'FORBIDDEN');
  const c=await rpc('get_ai_media_worker_context',{p_actor:user.id,p_request:body.requestId,p_session:resume.sessionId},true);
  need(c?.actor===user.id&&c.requestId===body.requestId&&c.task===current.task&&c.clubId===current.clubId&&c.capability===current.capability&&c.sessionId===resume.sessionId,'FORBIDDEN');
  const ledger=mediaLedger(rpc,c),store=privateMediaStore(env,fetcher,c);
  await store.checkReady();
  await importMediaResult({actor:user.id,requestId:body.requestId,ledger,env,fetcher,store});
  return own(body.requestId);
 }
 const guided=body.op==='guidedMediaRun';
 if(guided){need(env.get('GASBOLA_AI_GUIDED_MEDIA_RUN_ENABLED')==='true','AI_EXECUTION_DISABLED');need(['identity.logo','media.video'].includes(body.task),'CONTEXT_OR_CONNECTOR_NOT_READY');need(body.task==='identity.logo'?exact(body.options,['aspect'])&&body.options.aspect==='1:1':exact(body.options,['aspect','duration'])&&body.options.aspect==='9:16'&&body.options.duration===6);}
 const quote=body.op==='mediaQuote',run=body.op==='mediaRun'||guided;
 need(quote?exact(body,['op','task','clubId','input','options']):run&&exact(body,['op','task','clubId','input','options','requestId','quote','confirmed']));
 need(allowed.includes(body.task)&&id(body.clubId),'CONTEXT_OR_CONNECTOR_NOT_READY');
 need(env.get('GASBOLA_AI_EXECUTION_ENABLED')==='true'&&env.get('GASBOLA_AI_MEDIA_ENABLED')==='true','AI_EXECUTION_DISABLED');
 // Jersey v2 requires server-resolved private references and an EDIT_IMAGE admission contract. Never fall back to the old text-only route.
 need(body.task!=='identity.jersey','CONTEXT_OR_CONNECTOR_NOT_READY');
 // Restrict video to one duration until cost policy is parameter-specific. Never silently crop ratio.
 need(body.task==='media.video'?exact(body.options,['aspect','duration'])&&['16:9','9:16','1:1'].includes(body.options.aspect)&&body.options.duration===6:exact(body.options,['aspect'])&&['1:1','4:5','16:9','9:16'].includes(body.options.aspect));
 const q=await rpc('quote_ai_media_job',{p_task:body.task,p_club:body.clubId});
 need(q?.contract==='GASBOLA_MEDIA_QUOTE_V1'&&q.actor===user.id&&id(q.sessionId)&&q.task===body.task&&q.clubId===body.clubId,'FORBIDDEN');
 const prepared=prepareMedia({task:body.task,clubId:body.clubId,input:body.input,options:body.options},{trusted:true,actor:user.id,admin:true,demo:false,clubId:body.clubId,clubStatus:'APPROVED',memberStatus:'APPROVED',role:q.role});
 const inputDigest=await mediaDigest(prepared);
 need(q.mode===prepared.mode&&Number.isSafeInteger(q.policyRevision)&&q.policyRevision>=0&&Number.isSafeInteger(q.mediaRevision)&&q.mediaRevision>=0&&Number.isSafeInteger(q.estimatedIdr)&&q.estimatedIdr>0&&q.estimatedIdr<=1000000,'AI_POLICY_INVALID');
 const requestId=run?body.requestId:'00000000-0000-4000-8000-000000000000';
 need(id(requestId));
 const scope={actor:user.id,requestId,sessionId:q.sessionId,clubId:body.clubId,task:prepared.task,version:prepared.version,capability:prepared.capability,inputDigest,mode:q.mode,model:q.model,resolution:q.resolution};
 // Pure validation only, no AIport POST or upload at quote time.
 mediaRequest(prepared,{...scope,admitted:true,provider:'AIPORT_MEDIA'},env);
 const store=privateMediaStore(env,fetcher,scope);await store.checkReady();
 need(Number.isSafeInteger(q.creditUnits)&&q.creditUnits>=0&&q.creditUnits<=100000,'AI_POLICY_INVALID');
 const estimate={inputDigest,policyRevision:q.policyRevision,mediaRevision:q.mediaRevision,estimatedIdr:q.estimatedIdr,creditUnits:q.creditUnits,model:q.model,mode:q.mode,resolution:q.resolution};
 if(quote)return {quote:estimate,estimatedOnly:true,reviewRequired:true,actualBillingVerified:false};
 need(body.confirmed===true,'AI_CONFIRMATION_REQUIRED');
 need(exact(body.quote,Object.keys(estimate))&&Object.keys(estimate).every(k=>body.quote[k]===estimate[k]),'AI_QUOTE_CHANGED');
 const ledger=mediaLedger(rpc,scope);
 const r=await ledger.reserve(estimate);
 if(r.state==='RESERVED')await submitMedia({prepared,requestId,confirmed:true,ledger,env,transport});
 return own(requestId);
}
