/* Candidate HTTP boundary. No automatic retries, no client-configurable URL or provider. */
import {prepare,digest,executeText,publicCatalog,buildRequest,customerTextTasks,previewCanonicalFixture,previewCanonicalFinance,previewCanonicalMabar} from './ai-gateway-core.mjs';
import {mediaOperation,customerMediaQuote,customerMediaOperation} from './ai-media-http.mjs';
import {inspectJerseyReferences} from './jersey-reference-check.mjs';
import {jerseyOperation} from './jersey-gateway.mjs';
import {playerPhotoOperation} from './player-photo-reference.mjs';
import {playerPhotoRun} from './player-photo-gateway.mjs';
const ORIGIN='https://cuan74468-ux.github.io';
const PROJECT='https://vtguqdxzexxztocspakr.supabase.co';
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)};
const headers={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin','Content-Type':'application/json'};
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers});
async function bounded(stream,max){
 if(!stream)return '';const reader=stream.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let n=0,s='';
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;need(n<=max,'PAYLOAD_LIMIT');s+=decoder.decode(value,{stream:true})}return s+decoder.decode()}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}
// Only call after the fixed Supabase Auth endpoint accepts this exact bearer token.
// The DB independently verifies session ownership, expiry, profile and nonanonymous identity.
function verifiedSession(auth,user){
 try{const part=auth.slice(7).split('.')[1];need(part.length<=8192&&part.length%4!==1,'AUTH_REQUIRED');const bytes=Uint8Array.from(atob(part.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(part.length/4)*4,'=')),c=>c.charCodeAt(0));const claims=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));need(claims.sub===user.id&&claims.role==='authenticated'&&id(claims.session_id)&&Number.isSafeInteger(claims.exp)&&claims.exp>Math.floor(Date.now()/1000),'AUTH_REQUIRED');return {p_actor:user.id,p_session:claims.session_id}}catch{throw Error('AUTH_REQUIRED')}
}
export function handler(env,fetcher=fetch){
 const call=async(url,options,max=200000)=>{
  const response=await fetcher(url,{...options,redirect:'error',signal:AbortSignal.timeout(25000)});
  return {status:response.status,body:await bounded(response.body,max)};
 };
 return async req=>{
  try{
   if(req.headers.get('origin')!==ORIGIN)return json({error:'ORIGIN_DENIED'},403);
   if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
   if(req.method!=='POST')return json({error:'METHOD_NOT_ALLOWED'},405);
   need(env.get('SUPABASE_URL')===PROJECT,'PROJECT_MISMATCH');
   const auth=req.headers.get('authorization')||'';
   need(/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(auth)&&auth.length<=8192,'AUTH_REQUIRED');
   need((req.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()==='application/json','INVALID_INPUT');
   const pub=env.get('SUPABASE_ANON_KEY'),svc=env.get('SUPABASE_SERVICE_ROLE_KEY');need(pub&&svc,'CONFIG_REQUIRED');
   const userHeaders={apikey:pub,Authorization:auth};
   const who=await call(PROJECT+'/auth/v1/user',{method:'GET',headers:userHeaders},24000);
   need(who.status===200,'AUTH_REQUIRED');
   const user=JSON.parse(who.body);need(id(user.id)&&user.is_anonymous===false,'AUTH_REQUIRED');
   const rpc=async(name,args,worker=false)=>{
    const h=worker?{apikey:svc,Authorization:'Bearer '+svc}:userHeaders;
    const res=await call(PROJECT+'/rest/v1/rpc/'+name,{method:'POST',headers:{...h,'Content-Type':'application/json'},body:JSON.stringify(args)},40000);
    if(res.status!==200){let e;try{e=JSON.parse(res.body)}catch{};throw Error(['AI_CREDIT_STALE','AI_CREDIT_GRANT_LIMIT','AI_QUOTE_CHANGED','AI_EXECUTION_DISABLED','AI_BUDGET_LIMIT','REQUEST_CONFLICT','AI_POLICY_CHANGED','AI_TASK_POLICY_REQUIRED','AI_CREDIT_INSUFFICIENT','AI_CREDIT_PRICE_REQUIRED','JERSEY_REFERENCE_STALE','JERSEY_ADMISSION_INVALID','JERSEY_DISPATCH_DISABLED','AI_CONFIRMATION_REQUIRED','FORBIDDEN'].includes(e?.message)?e.message:'RPC_DENIED')}
    return JSON.parse(res.body);
   };
   // AIport catalog is a read-only, fixed-host operation; no prompt, user data, or paid generation.
   const aiportModels=async()=>{
    const key=env.get('GASBOLA_AI_PRIMARY_KEY');
    need(env.get('GASBOLA_AI_PRIMARY_PROVIDER')==='AIPORT'&&typeof key==='string'&&key.length>=8&&key.length<=512&&/^aip_live_[A-Za-z0-9_-]+$/.test(key),'AI_CREDENTIAL_NOT_READY');
    const r=await call('https://aiport.id/v1/models',{method:'GET',headers:{Authorization:'Bearer '+key,Accept:'application/json'}});
    need(r.status===200,'AI_CATALOG_UNAVAILABLE');
    const data=JSON.parse(r.body);
    need(data?.object==='list'&&Array.isArray(data.data)&&data.data.length>0&&data.data.length<=500,'AI_CATALOG_UNAVAILABLE');
    const models=data.data.map(m=>{need(m?.object==='model'&&typeof m.id==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(m.id)&&! /^(sk-|AIza|sb_|eyJ|aip_)/i.test(m.id),'AI_CATALOG_UNAVAILABLE');return m.id});
    need(new Set(models).size===models.length,'AI_CATALOG_UNAVAILABLE');
    return models.sort();
   };
   // Read committed results through the caller's authorization, including after worker settlement.
   const ownStatus=async requestId=>{
    const state=await rpc('get_ai_gateway_job',{p_request:requestId});
    if(exact(state,['status'])&&state.status==='NOT_FOUND')return state;
    need(exact(state,['status','requestId','task','clubId','estimatedIdr','output','reviewRequired'])&&state.requestId===requestId&&['RESERVED','RUNNING','SUCCEEDED','UNKNOWN','CANCELLED'].includes(state.status)&&typeof state.task==='string'&&(state.clubId===null||id(state.clubId))&&Number.isSafeInteger(state.estimatedIdr)&&state.estimatedIdr>0&&state.reviewRequired===true,'AI_STATUS_UNCERTAIN');
    need(state.status==='SUCCEEDED'?state.output&&typeof state.output==='object'&&!Array.isArray(state.output)&&state.output.task===state.task&&state.output.reviewRequired===true:state.output===null,'AI_STATUS_UNCERTAIN');
    return {...state,actualBillingVerified:false};
   };
   const body=JSON.parse(await bounded(req.body,16000));
   const customer=['customerCatalog','customerEntitlement','customerQuote','customerRun','customerStatus','customerHistory','customerCancel'].includes(body?.op);
   const customerIdentity=customer?verifiedSession(auth,user):null;
   if(['entitlementAdminRead','entitlementAdminSave','customerCreditAdminRead','customerCreditAdminGrant'].includes(body?.op)){
    need(env.get('GASBOLA_AI_ENTITLEMENT_ADMIN_ENABLED')==='true','AI_EXECUTION_DISABLED');
    const control=await rpc('get_ai_gateway_control',{});need(control?.contract==='GASBOLA_AI_CONTROL_V1'&&control.actor===user.id,'FORBIDDEN');
    if(body.op==='customerCreditAdminRead'||body.op==='customerCreditAdminGrant'){
     const identity=verifiedSession(auth,user);
     const canGrant=env.get('GASBOLA_AI_CUSTOMER_CREDIT_ADMIN_ENABLED')==='true';
     const amount=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000000;
     const balance=x=>exact(x,['available','held','spent'])&&Object.values(x).every(amount);
     const units=x=>Number.isSafeInteger(x)&&x>=1&&x<=1000;
     const reason=x=>typeof x==='string'&&x.trim()===x&&x.length>=3&&x.length<=240&&!/[\u0000-\u001f\u007f]/.test(x);
     const scoped=x=>x?.actor===user.id&&x.target===body.target&&x.cashValue===false&&x.paymentsEnabled===false;
     const receipt=x=>exact(x,['contract','actor','target','requestId','units','available','held','spent','cashValue','paymentsEnabled'])&&
       x.contract==='GASBOLA_CUSTOMER_CREDIT_GRANT_V1'&&scoped(x)&&id(body.requestId)&&x.requestId===body.requestId&&
       units(x.units)&&amount(x.available)&&amount(x.held)&&amount(x.spent);
     need(id(body.target)&&body.target!==user.id);
     if(body.op==='customerCreditAdminRead'){
      need(exact(body,['op','target','requestId'])&&(body.requestId===null||id(body.requestId)));
      const d=await rpc('get_ai_customer_credit_admin',{p_target:body.target,p_request:body.requestId});
      need(exact(d,['contract','actor','target','enabled','balance','history','receipt','cashValue','paymentsEnabled'])&&
        d.contract==='GASBOLA_CUSTOMER_CREDIT_ADMIN_V1'&&scoped(d)&&typeof d.enabled==='boolean'&&balance(d.balance)&&
        (d.receipt===null||receipt(d.receipt))&&Array.isArray(d.history)&&d.history.length<=5&&d.history.every(h=>
         exact(h,['requestId','units','createdAt','reason'])&&id(h.requestId)&&units(h.units)&&reason(h.reason)&&
         typeof h.createdAt==='string'&&Number.isFinite(Date.parse(h.createdAt))),'AI_STATUS_UNCERTAIN');
      return json({...d,enabled:d.enabled&&canGrant});
     }
     need(canGrant,'AI_EXECUTION_DISABLED');
     need(exact(body,['op','target','requestId','units','reason','balance','confirmed'])&&body.confirmed===true&&
       id(body.requestId)&&units(body.units)&&reason(body.reason)&&balance(body.balance));
     let d;
     try{
      d=await rpc('grant_ai_customer_credit_admin',{...identity,p_target:body.target,p_request:body.requestId,
       p_units:body.units,p_reason:body.reason,p_balance:body.balance},true);
     }catch(e){
      if(!['AI_CREDIT_STALE','AI_CREDIT_GRANT_LIMIT','AI_EXECUTION_DISABLED'].includes(e.message))throw e;
      return json({contract:'GASBOLA_CUSTOMER_CREDIT_DECLINED_V1',actor:user.id,target:body.target,
        requestId:body.requestId,code:e.message,automaticRetry:false});
     }
     need(receipt(d)&&d.units===body.units&&d.available===body.balance.available+body.units&&
       d.held===body.balance.held&&d.spent===body.balance.spent,'AI_STATUS_UNCERTAIN');
     return json(d);
    }
    if(body.op==='entitlementAdminRead'){
     need(exact(body,['op','search','target'])&&(body.target===null?typeof body.search==='string'&&body.search.trim().length>=2&&body.search.trim().length<=80:id(body.target)&&body.search===null));
     const d=await rpc('get_ai_customer_entitlement_admin',{p_search:body.search,p_target:body.target});need(d?.actor===user.id&&d.contract===(body.target===null?'GASBOLA_AI_ENTITLEMENT_SEARCH_V1':'GASBOLA_AI_ENTITLEMENT_ADMIN_V1'),'FORBIDDEN');return json(d);
    }
    need(exact(body,['op','requestId','target','task','revision','enabled','reason'])&&id(body.requestId)&&id(body.target)&&[...customerTextTasks,'identity.logo','media.video','identity.photo'].includes(body.task)&&Number.isSafeInteger(body.revision)&&body.revision>=0&&typeof body.enabled==='boolean'&&typeof body.reason==='string'&&body.reason.trim().length>=3&&body.reason.trim().length<=240);
    const d=await rpc('save_ai_customer_entitlement_admin',{p_request:body.requestId,p_target:body.target,p_task:body.task,p_revision:body.revision,p_enabled:body.enabled,p_reason:body.reason});
    need(d?.contract==='GASBOLA_AI_ENTITLEMENT_CHANGE_V1'&&d.target===body.target&&d.task===body.task&&d.requestId===body.requestId&&d.enabled===body.enabled&&d.revision===body.revision+1&&d.paymentsEnabled===false,'AI_STATUS_UNCERTAIN');return json(d);
   }
   const customerRpc=(name,args)=>rpc('customer_ai_text_'+name,{...customerIdentity,...args},true);
   const customerStatus=async requestId=>{
    const x=await customerRpc('status',{p_request:requestId});
    if(exact(x,['status'])&&x.status==='NOT_FOUND')return x;
    need(exact(x,['status','requestId','task','clubId','estimatedIdr','output','reviewRequired','actualBillingVerified'])&&x.requestId===requestId&&customerTextTasks.includes(x.task)&&(x.clubId===null||id(x.clubId))&&['RESERVED','RUNNING','SUCCEEDED','UNKNOWN','CANCELLED'].includes(x.status)&&Number.isSafeInteger(x.estimatedIdr)&&x.estimatedIdr>0&&x.reviewRequired===true&&x.actualBillingVerified===false,'AI_STATUS_UNCERTAIN');
    // A revoked club member may see own job metadata, never generated club content.
    if(x.status==='SUCCEEDED'&&x.output===null)return {...x,outputRestricted:true};
    need(x.status==='SUCCEEDED'?x.output&&typeof x.output==='object'&&!Array.isArray(x.output)&&x.output.task===x.task&&x.output.reviewRequired===true:x.output===null,'AI_STATUS_UNCERTAIN');
    return x;
   };
   if(customer&&['customerCatalog','customerEntitlement'].includes(body.op)){
    const media=['identity.logo','media.video'].includes(body.task),photo=body.task==='identity.photo';
    need(exact(body,['op','task','clubId'])&&(photo?body.clubId===null:media?id(body.clubId):customerTextTasks.includes(body.task)&&(body.clubId===null||id(body.clubId))));
    const x=await rpc('get_my_ai_service_entitlement',{p_task:body.task,p_club:body.clubId});
    need(x?.contract==='GASBOLA_AI_USER_ENTITLEMENT_V1'&&x.actor===user.id&&x.task===body.task&&x.clubId===body.clubId&&x.scopeEligible===true&&x.executionEnabled===false&&x.paymentsEnabled===false&&x.cashValue===false,'FORBIDDEN');
    // Do not expose internal model policy, keys, or other balances.
    need(['policyEnabled','entitled','creditEnabled','sufficientCredit'].every(k=>typeof x[k]==='boolean')&&['available','held','spent'].every(k=>Number.isSafeInteger(x[k])&&x[k]>=0)&&(x.creditUnits===null||Number.isSafeInteger(x.creditUnits)&&x.creditUnits>0),'AI_POLICY_INVALID');
    const entitlement={contract:x.contract,actor:x.actor,task:x.task,clubId:x.clubId,scopeEligible:true,policyEnabled:x.policyEnabled,entitled:x.entitled,creditEnabled:x.creditEnabled,creditUnits:x.creditUnits,available:x.available,held:x.held,spent:x.spent,sufficientCredit:x.sufficientCredit,executionEnabled:false,paymentsEnabled:false,cashValue:false};
    if(body.op==='customerEntitlement')return json(entitlement);
    if(photo){const flags=['GASBOLA_AI_PLAYER_PHOTO_REFERENCE_ENABLED','GASBOLA_AI_PLAYER_PHOTO_QUOTE_ENABLED','GASBOLA_AI_PLAYER_PHOTO_DISPATCH_ENABLED','GASBOLA_AI_EXECUTION_ENABLED','GASBOLA_AI_MEDIA_ENABLED','GASBOLA_AI_CUSTOMER_MEDIA_IMPORT_ENABLED','GASBOLA_AI_MEDIA_IMPORT_ENABLED','GASBOLA_AI_CUSTOMER_MEDIA_DOWNLOAD_ENABLED','GASBOLA_AI_MEDIA_DOWNLOAD_ENABLED'];
     const ready=flags.every(k=>env.get(k)==='true')&&x.policyEnabled&&x.entitled&&x.creditEnabled&&x.sufficientCredit&&x.creditUnits>0&&await rpc('customer_ai_photo_ready',verifiedSession(auth,user),true)===true;
     return json({pilotOnly:true,executionEnabled:false,skills:publicCatalog().filter(s=>s.id===body.task),entitlement,playerPhotoRunReady:!!ready});}
    if(media){const readyFlags=['GASBOLA_AI_CUSTOMER_MEDIA_QUOTE_ENABLED','GASBOLA_AI_CUSTOMER_MEDIA_RUN_ENABLED','GASBOLA_AI_EXECUTION_ENABLED','GASBOLA_AI_MEDIA_ENABLED','GASBOLA_AI_CUSTOMER_MEDIA_IMPORT_ENABLED','GASBOLA_AI_MEDIA_IMPORT_ENABLED','GASBOLA_AI_CUSTOMER_MEDIA_DOWNLOAD_ENABLED','GASBOLA_AI_MEDIA_DOWNLOAD_ENABLED'];
     const ready=readyFlags.every(k=>env.get(k)==='true')&&x.policyEnabled&&x.entitled&&x.creditEnabled&&x.sufficientCredit&&x.creditUnits>0&&await rpc('customer_ai_media_ready',{...verifiedSession(auth,user),p_task:body.task,p_club:body.clubId},true)===true;
     return json({pilotOnly:true,executionEnabled:false,skills:publicCatalog().filter(s=>s.id===body.task),entitlement,customerMediaRunReady:!!ready});}
    return json({pilotOnly:true,executionEnabled:false,skills:publicCatalog().filter(s=>s.id===body.task),entitlement,customerTextRunReady:env.get('GASBOLA_AI_CUSTOMER_TEXT_ENABLED')==='true'&&env.get('GASBOLA_AI_EXECUTION_ENABLED')==='true'&&x.policyEnabled&&x.entitled&&x.creditEnabled&&x.sufficientCredit&&x.creditUnits>0});
   }
   if(customer&&body.op==='customerStatus'){need(exact(body,['op','requestId'])&&id(body.requestId));return json(await customerStatus(body.requestId))}
   if(customer&&body.op==='customerHistory'){
    need(exact(body,['op','task','clubId'])&&customerTextTasks.includes(body.task)&&(body.clubId===null||id(body.clubId)));
    const h=await customerRpc('history',{p_task:body.task,p_club:body.clubId,p_limit:20});
    need(exact(h,['jobs','actualBillingVerified'])&&h.actualBillingVerified===false&&Array.isArray(h.jobs)&&h.jobs.length<=20&&new Set(h.jobs.map(j=>j.requestId)).size===h.jobs.length&&h.jobs.every(j=>exact(j,['requestId','task','clubId','status','estimatedIdr','createdAt'])&&id(j.requestId)&&j.task===body.task&&j.clubId===body.clubId&&['RESERVED','RUNNING','SUCCEEDED','UNKNOWN','CANCELLED'].includes(j.status)&&Number.isSafeInteger(j.estimatedIdr)&&j.estimatedIdr>0&&typeof j.createdAt==='string'&&Number.isFinite(Date.parse(j.createdAt))),'AI_STATUS_UNCERTAIN');
    return json(h);
   }
   if(customer&&body.op==='customerCancel'){
    need(exact(body,['op','requestId'])&&id(body.requestId));const d=await customerRpc('cancel',{p_request:body.requestId});
    need(exact(d,['requestId','modality','state','cancelled','actualBillingVerified'])&&d.requestId===body.requestId&&d.modality==='TEXT'&&['RESERVED','RUNNING','SUCCEEDED','UNKNOWN','CANCELLED'].includes(d.state)&&d.cancelled===(d.state==='CANCELLED')&&d.actualBillingVerified===false,'AI_STATUS_UNCERTAIN');return json(d);
   }
   if(['jerseyQuote','jerseyReservePilot','jerseyRunPilot'].includes(body?.op))return json(await jerseyOperation({body,user,rpc,env,fetcher,userHeaders,transport:(url,init)=>call(url,init,32000)}));
   if(body?.op==='playerPhotoRun')return json(await playerPhotoRun({body,user,identity:verifiedSession(auth,user),rpc,env,fetcher,userHeaders,transport:(url,init)=>call(url,init,32000)}));
   if(['playerPhotoReferenceCheck','playerPhotoQuote'].includes(body?.op))return json(await playerPhotoOperation({body,user,identity:verifiedSession(auth,user),rpc,env,fetcher,userHeaders}));
   if(body?.op==='jerseyReferenceCheck')return json(await inspectJerseyReferences({body,user,rpc,env,fetcher,userHeaders}));
   if(body?.op==='customerMediaQuote')return json(await customerMediaQuote({body,user,identity:verifiedSession(auth,user),rpc,env}));
   if(['customerMediaRun','customerMediaStatus','customerMediaHistory','customerMediaCancel','customerMediaImport','customerMediaDownload'].includes(body?.op))return json(await customerMediaOperation({body,user,identity:verifiedSession(auth,user),rpc,env,fetcher,transport:(url,init)=>call(url,init,32000)}));
   if(['mediaQuote','mediaRun','guidedMediaRun','mediaStatus','mediaImport','mediaDownload','mediaHistory'].includes(body?.op))return json(await mediaOperation({body,user,rpc,env,fetcher,transport:(url,init)=>call(url,init,32000)}));
   if(exact(body,['op','modality','requestId'])&&body.op==='cancelUnclaimed'){
    need(['TEXT','MEDIA'].includes(body.modality)&&id(body.requestId));
    const d=await rpc('cancel_my_unclaimed_ai_job',{p_modality:body.modality,p_request:body.requestId});
    need(d?.requestId===body.requestId&&d.modality===body.modality&&typeof d.cancelled==='boolean'&&d.cancelled===(d.state==='CANCELLED')&&d.actualBillingVerified===false,'AI_STATUS_UNCERTAIN');
    return json(d);
   }
   if(exact(body,['op','requestId'])&&body.op==='status'){
    need(id(body.requestId));return json(await ownStatus(body.requestId));
   }
   if(exact(body,['op','task','clubId'])&&body.op==='history'){
    need(typeof body.task==='string'&&body.task.length<=100&&(body.clubId===null||id(body.clubId)));
    const h=await rpc('list_my_ai_gateway_jobs',{p_task:body.task,p_club:body.clubId,p_limit:20});
    need(exact(h,['jobs','actualBillingVerified'])&&h.actualBillingVerified===false&&Array.isArray(h.jobs)&&h.jobs.length<=20&&h.jobs.every(j=>exact(j,['requestId','task','clubId','status','estimatedIdr','createdAt'])&&id(j.requestId)&&j.task===body.task&&j.clubId===body.clubId&&['RESERVED','RUNNING','SUCCEEDED','UNKNOWN','CANCELLED'].includes(j.status)&&Number.isSafeInteger(j.estimatedIdr)&&j.estimatedIdr>0&&typeof j.createdAt==='string'&&Number.isFinite(Date.parse(j.createdAt))),'AI_STATUS_UNCERTAIN');
    return json(h);
   }
   if(exact(body,['op'])&&body.op==='creditRead'){
    const d=await rpc('get_my_ai_promo_credit',{});need(d?.contract==='GASBOLA_PROMO_CREDIT_V1'&&d.actor===user.id&&d.cashValue===false&&d.paymentsEnabled===false,'FORBIDDEN');return json(d);
   }
   if(exact(body,['op','dayUtc'])&&body.op==='billingRead'){
    need(typeof body.dayUtc==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(body.dayUtc));
    const d=await rpc('get_my_ai_billing_evidence',{p_day:body.dayUtc});need(d?.contract==='GASBOLA_AI_BILLING_V1'&&d.actor===user.id&&d.dayUtc===body.dayUtc&&Array.isArray(d.jobs)&&d.jobs.length<=40&&d.actualBillingVerified===false,'FORBIDDEN');return json(d);
   }
   if(exact(body,['op','modality','requestId','receipt','statementRef','amountIdr','confirmed'])&&body.op==='billingRecord'){
    need(body.confirmed===true&&['TEXT','MEDIA'].includes(body.modality)&&id(body.requestId)&&typeof body.receipt==='string'&&/^(chatcmpl_|job_)[A-Za-z0-9_-]{1,120}$/.test(body.receipt)&&typeof body.statementRef==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{2,79}$/.test(body.statementRef)&&! /^(sk-|AIza|sb_|eyJ|aip_)/i.test(body.statementRef)&&typeof body.amountIdr==='string'&&/^(0|[1-9][0-9]{0,9})(\.[0-9]{1,4})?$/.test(body.amountIdr));
    const d=await rpc('record_my_ai_billing_evidence',{p_modality:body.modality,p_job:body.requestId,p_receipt:body.receipt,p_statement:body.statementRef,p_amount:body.amountIdr});
    need(d?.requestId===body.requestId&&d.modality===body.modality&&d.operatorRecorded===true&&d.actualBillingVerified===false,'AI_STATUS_UNCERTAIN');return json(d);
   }
   if(exact(body,['op'])&&body.op==='mediaControl'){
    const d=await rpc('get_ai_media_control',{});need(d?.contract==='GASBOLA_MEDIA_CONTROL_V1'&&d.actor===user.id&&d.actualBillingVerified===false,'FORBIDDEN');return json(d);
   }
   if(exact(body,['op'])&&body.op==='contextReadiness'){
    const d=await rpc('get_ai_gateway_control',{});need(d?.contract==='GASBOLA_AI_CONTROL_V1'&&d.actor===user.id,'FORBIDDEN');
    return json({contract:'GASBOLA_CANONICAL_CONTEXT_READINESS_V1',actor:user.id,previewTasks:['competition.preview','competition.report','finance.summary','agenda.mabar','media.bulletin','report.narrative'],executionEnabled:false,reviewRequired:true});
   }
   if(body?.op==='contextPreview'&&['finance.summary','agenda.mabar'].includes(body.task)){
    const finance=body.task==='finance.summary';
    need(exact(body,finance?['op','task','clubId']:['op','task','clubId','agendaId'])&&id(body.clubId)&&(finance||id(body.agendaId)));
    const admin=async()=>{const d=await rpc('get_ai_gateway_control',{});need(d?.contract==='GASBOLA_AI_CONTROL_V1'&&d.actor===user.id,'FORBIDDEN')};
    await admin();
    // Fixed tables and whitelisted fields, caller JWT only. No arbitrary query input.
    const single=async(table,select,filters)=>{
     const query=new URLSearchParams({select,limit:'2',...filters});
     const res=await call(PROJECT+'/rest/v1/'+table+'?'+query,{method:'GET',headers:userHeaders},16000);
     need(res.status===200,'FORBIDDEN');const rows=JSON.parse(res.body);
     need(Array.isArray(rows)&&rows.length===1,'FORBIDDEN');return rows[0];
    };
    let projection;
    if(finance){
     const summary=await rpc('get_club_finance_summary',{p_club:body.clubId,p_cycle:null});
     projection=previewCanonicalFinance({task:body.task,clubId:body.clubId},summary);
    }else{
     const club=await single('clubs','id,status,workspace_kind',{id:'eq.'+body.clubId});
     const membership=await single('club_memberships','club_id,user_id,status,role',{club_id:'eq.'+body.clubId,user_id:'eq.'+user.id});
     need(club.id===body.clubId&&club.status==='APPROVED'&&club.workspace_kind==='REGULAR'&&membership.club_id===body.clubId&&membership.user_id===user.id&&membership.status==='APPROVED'&&['OWNER','MATCH_ADMIN'].includes(membership.role),'FORBIDDEN');
     const agenda=await single('club_agendas','id,club_id,starts_at,venue,status,archived_at,guest_open,guest_capacity,guest_cost_label',{id:'eq.'+body.agendaId,club_id:'eq.'+body.clubId});
     // Recheck membership before returning scoped facts.
     const fresh=await single('club_memberships','club_id,user_id,status,role',{club_id:'eq.'+body.clubId,user_id:'eq.'+user.id});
     projection=previewCanonicalMabar({task:body.task,clubId:body.clubId,agendaId:body.agendaId},club,fresh,agenda,user.id,Date.now());
    }
    await admin();return json(projection);
   }
   if(body?.op==='contextPreview'&&['competition.preview','competition.report','media.bulletin','report.narrative'].includes(body.task)){
    need(exact(body,['op','task','clubId','fixtureId'])&&id(body.clubId)&&id(body.fixtureId));
    const admin=async()=>{const d=await rpc('get_ai_gateway_control',{});need(d?.contract==='GASBOLA_AI_CONTROL_V1'&&d.actor===user.id,'FORBIDDEN')};
    await admin();
    // Exact RLS reads with fixed projections. No full workspace, roster, notes or service role.
    const read=async(table,select,filters,limit='2')=>{
     const q=new URLSearchParams({select,limit,...filters});
     const res=await call(PROJECT+'/rest/v1/'+table+'?'+q,{method:'GET',headers:userHeaders},16000);
     need(res.status===200,'FORBIDDEN');const rows=JSON.parse(res.body);
     need(Array.isArray(rows)&&rows.length<=Number(limit),'FORBIDDEN');return rows;
    };
    const one=async(...args)=>{const rows=await read(...args);need(rows.length===1,'FORBIDDEN');return rows[0]};
    const clubFilter={id:'eq.'+body.clubId};
    const membershipFilter={club_id:'eq.'+body.clubId,user_id:'eq.'+user.id};
    const membershipFields='club_id,user_id,status,role';
    const club=await one('clubs','id,status,workspace_kind',clubFilter);
    const member=await one('club_memberships',membershipFields,membershipFilter);
    need(club.id===body.clubId&&club.status==='APPROVED'&&club.workspace_kind==='REGULAR'&&member.club_id===body.clubId&&member.user_id===user.id&&member.status==='APPROVED'&&['OWNER','MATCH_ADMIN'].includes(member.role),'FORBIDDEN');
    const fixtureFields='id,club_id,competition_id,home_team_id,away_team_id,starts_at,status,clock_remaining_ms,clock_end_at,home_score,away_score,finalized_at,revision';
    const fixtureFilter={id:'eq.'+body.fixtureId,club_id:'eq.'+body.clubId};
    const f=await one('match_fixtures',fixtureFields,fixtureFilter);
    need(f.id===body.fixtureId&&f.club_id===body.clubId&&id(f.competition_id)&&id(f.home_team_id)&&id(f.away_team_id)&&f.home_team_id!==f.away_team_id&&Number.isSafeInteger(f.revision),'FORBIDDEN');
    const competitionFilter={id:'eq.'+f.competition_id,club_id:'eq.'+body.clubId};
    const c=await one('club_competitions','id,club_id,name,venue,duration_minutes,revision',competitionFilter);
    const team=id=>one('competition_teams','id,club_id,competition_id,label',{id:'eq.'+id,club_id:'eq.'+body.clubId,competition_id:'eq.'+f.competition_id});
    const home=await team(f.home_team_id),away=await team(f.away_team_id);
    const events=body.task==='competition.preview'?await read('match_events','id',{club_id:'eq.'+body.clubId,competition_id:'eq.'+f.competition_id,fixture_id:'eq.'+f.id,voided_at:'is.null'},'1'):[];
    // Reject changed fixture/competition during multi-read; recheck membership and admin before returning.
    const fresh=await one('match_fixtures',fixtureFields,fixtureFilter);
    const freshCompetition=await one('club_competitions','id,club_id,name,venue,duration_minutes,revision',competitionFilter);
    const same=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>a[k]===b[k]);
    need(same(f,fresh)&&same(c,freshCompetition),'CONTEXT_OR_CONNECTOR_NOT_READY');
    const current=await one('club_memberships',membershipFields,membershipFilter);
    const projection=previewCanonicalFixture({task:body.task,clubId:body.clubId,fixtureId:body.fixtureId},club,current,f,c,home,away,events,user.id);
    await admin();return json(projection);
   }
   if(exact(body,['op'])&&body.op==='providerCheck'){
    const control=await rpc('get_ai_gateway_control',{});
    need(control?.contract==='GASBOLA_AI_CONTROL_V1'&&control.actor===user.id,'FORBIDDEN');
    const models=await aiportModels();
    // Recheck after external request before revealing account-specific catalog metadata.
    const fresh=await rpc('get_ai_gateway_control',{});
    need(fresh?.contract==='GASBOLA_AI_CONTROL_V1'&&fresh.actor===user.id,'FORBIDDEN');
    return json({provider:'AIPORT_TEXT',catalogVerified:true,models,actualBillingVerified:false,paidExecutionTested:false});
   }
   if(exact(body,['op'])&&body.op==='catalog'){
    // Metadata only, never prompts or secret status. Admin authorization remains on quote and reserve.
    return json({skills:publicCatalog(),executionEnabled:false,pilotOnly:true,...(env.get('GASBOLA_AI_GUIDED_TEXT_RUN_ENABLED')==='true'&&env.get('GASBOLA_AI_EXECUTION_ENABLED')==='true'?{guidedTextRunReady:true}:{}),...(env.get('GASBOLA_AI_JERSEY_REFERENCE_CHECK_ENABLED')==='true'?{jerseyReferenceCheckReady:true}:{}),...(env.get('GASBOLA_AI_JERSEY_QUOTE_ENABLED')==='true'&&env.get('GASBOLA_AI_JERSEY_REFERENCE_CHECK_ENABLED')==='true'&&env.get('GASBOLA_AI_EXECUTION_ENABLED')==='true'&&env.get('GASBOLA_AI_MEDIA_ENABLED')==='true'?{jerseyQuoteReady:true}:{}),...(['GASBOLA_AI_JERSEY_QUOTE_ENABLED','GASBOLA_AI_JERSEY_REFERENCE_CHECK_ENABLED','GASBOLA_AI_EXECUTION_ENABLED','GASBOLA_AI_MEDIA_ENABLED','GASBOLA_AI_JERSEY_RESERVE_PILOT_ENABLED','GASBOLA_AI_JERSEY_DISPATCH_ENABLED'].every(k=>env.get(k)==='true')?{jerseyRunReady:true}:{}),...(env.get('GASBOLA_AI_GUIDED_MEDIA_RUN_ENABLED')==='true'&&env.get('GASBOLA_AI_EXECUTION_ENABLED')==='true'&&env.get('GASBOLA_AI_MEDIA_ENABLED')==='true'?{guidedMediaRunReady:true}:{}),mediaPilotTasks:env.get('GASBOLA_AI_EXECUTION_ENABLED')==='true'&&env.get('GASBOLA_AI_MEDIA_ENABLED')==='true'?['identity.logo','recruitment.poster','media.poster','media.video']:[]});
   }
   const guidedRun=body?.op==='guidedRun';
   if(guidedRun){need(env.get('GASBOLA_AI_GUIDED_TEXT_RUN_ENABLED')==='true','AI_EXECUTION_DISABLED');need(['identity.brandGuide','identity.bio','identity.playerBio','recruitment.onboarding','agenda.training','sponsor.proposal','sponsor.outreach','media.caption','development.plan'].includes(body.task),'CONTEXT_OR_CONNECTOR_NOT_READY');}
   if(customer){need(env.get('GASBOLA_AI_CUSTOMER_TEXT_ENABLED')==='true','AI_EXECUTION_DISABLED');need(customerTextTasks.includes(body.task),'CONTEXT_OR_CONNECTOR_NOT_READY');}
   const isQuote=body?.op==='quote'||body?.op==='customerQuote',isRun=body?.op==='run'||guidedRun||body?.op==='customerRun';
   need(isQuote?exact(body,['op','task','clubId','input']):isRun&&exact(body,['op','task','clubId','input','requestId','quote','confirmed']));
   need(typeof body.task==='string'&&body.task.length<=100&&(body.clubId===null||id(body.clubId)));
   need(env.get('GASBOLA_AI_EXECUTION_ENABLED')==='true','AI_EXECUTION_DISABLED');
   const quoteArgs={p_task:body.task,p_club:body.clubId};
   const q=customer?await customerRpc('quote',quoteArgs):await rpc('quote_ai_gateway_job',quoteArgs);
   need(q?.contract==='GASBOLA_AI_QUOTE_V1'&&q.actor===user.id&&q.task===body.task&&q.clubId===body.clubId,'FORBIDDEN');
   const prepared=prepare({task:body.task,clubId:body.clubId,input:body.input},{trusted:true,actor:user.id,admin:!customer,customer,demo:false,profileExists:body.clubId===null,clubId:body.clubId,clubStatus:'APPROVED',memberStatus:'APPROVED',role:q.role});
   const hash=await digest(prepared);
   need(Number.isSafeInteger(q.policyRevision)&&Number.isSafeInteger(q.providerRevision)&&Number.isSafeInteger(q.estimatedIdr)&&q.estimatedIdr>0,'AI_POLICY_INVALID');
   // Ensure key, provider and model are compatible before offering a quote; no network.
   buildRequest(prepared,{admitted:true,actor:user.id,task:prepared.task,version:prepared.version,clubId:prepared.clubId,requestId:'00000000-0000-4000-8000-000000000000',provider:q.provider,model:q.model,maxTokens:q.maxTokens},env);
   if(q.provider==='AIPORT_TEXT')need((await aiportModels()).includes(q.model),'AI_MODEL_UNAVAILABLE');
   need(Number.isSafeInteger(q.creditUnits)&&q.creditUnits>=(customer?1:0)&&q.creditUnits<=100000,'AI_POLICY_INVALID');
   const quote={inputDigest:hash,policyRevision:q.policyRevision,providerRevision:q.providerRevision,estimatedIdr:q.estimatedIdr,creditUnits:q.creditUnits,provider:q.provider,model:q.model};
   if(isQuote)return json({quote,reviewRequired:true,estimatedOnly:true,actualBillingVerified:false});
   need(body.confirmed===true&&id(body.requestId),'AI_CONFIRMATION_REQUIRED');
   need(exact(body.quote,Object.keys(quote))&&Object.keys(quote).every(k=>body.quote[k]===quote[k]),'AI_QUOTE_CHANGED');
   const reserveArgs={p_request:body.requestId,p_task:prepared.task,p_club:prepared.clubId,p_digest:hash,p_policy_revision:q.policyRevision,p_provider_revision:q.providerRevision,p_estimate:q.estimatedIdr,p_credit_units:q.creditUnits};
   const reserved=customer?await customerRpc('reserve',reserveArgs):await rpc('reserve_ai_gateway_job',reserveArgs);
   need(reserved?.requestId===body.requestId&&reserved.estimatedIdr===q.estimatedIdr,'AI_ADMISSION_MISMATCH');
   if(reserved.status!=='RESERVED')return json(await (customer?customerStatus(body.requestId):ownStatus(body.requestId)));
   await executeText({prepared,requestId:body.requestId,confirmed:true,env,transport:(url,init)=>call(url,init),ledger:{
    claim:args=>rpc('claim_ai_gateway_job',{p_actor:args.actor,p_request:args.requestId,p_digest:args.inputDigest},true),
    settle:args=>rpc('settle_ai_gateway_job',{p_actor:args.actor,p_request:args.requestId,p_status:args.status,p_output:args.output},true)
   }});
   return json(await (customer?customerStatus(body.requestId):ownStatus(body.requestId)));
  }catch(e){
   const safe=['PHOTO_INPUT_INVALID','PHOTO_REFERENCE_DENIED','PHOTO_REFERENCE_STALE','JERSEY_DISPATCH_DISABLED','JERSEY_ADMISSION_INVALID','JERSEY_INPUT_INVALID','JERSEY_REFERENCE_DENIED','JERSEY_REFERENCE_STALE','AUTH_REQUIRED','INVALID_INPUT','PAYLOAD_LIMIT','UNKNOWN_TASK','SKILL_INPUT_INVALID','FORBIDDEN','AI_GATEWAY_INVALID','CONTEXT_OR_CONNECTOR_NOT_READY','AI_EXECUTION_DISABLED','AI_CREDENTIAL_NOT_READY','AI_POLICY_INVALID','AI_QUOTE_CHANGED','AI_BUDGET_LIMIT','REQUEST_CONFLICT','AI_CONFIRMATION_REQUIRED','AI_POLICY_CHANGED','AI_TASK_POLICY_REQUIRED','AI_CATALOG_UNAVAILABLE','AI_MODEL_UNAVAILABLE','AI_CREDIT_INSUFFICIENT','AI_CREDIT_PRICE_REQUIRED','RPC_DENIED'];
   const code=safe.includes(e?.message)?e.message:'AI_REQUEST_UNCERTAIN';
   return json({error:code,automaticRetry:false},code==='AUTH_REQUIRED'?401:code==='FORBIDDEN'||code==='RPC_DENIED'?403:code==='AI_REQUEST_UNCERTAIN'?503:400);
  }
 };
}
