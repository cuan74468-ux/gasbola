/* Jersey-specific quote/reserve bridge inside existing authenticated gateway.
 * Default off; reserve pilot is deliberately not offered in customer UI.
 * Never calls AIport, never claims/dispatches a job. No client-supplied inspection,
 * canonical JSON, policy, provider URL or service credential is accepted.
 */
import {inspectJerseyReferences} from './jersey-reference-check.mjs';
import {prepareJerseyQuote,prepareJerseyAdmission} from './jersey-admission.mjs';
import {jerseyProviderAuth,submitJersey} from './jersey-provider.mjs';
import {privateMediaStore} from './ai-media-storage.mjs';
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)};
export async function jerseyOperation({body,user,rpc,env,fetcher,userHeaders,transport}){
 const dispatch=body.op==='jerseyRunPilot',reserve=body.op==='jerseyReservePilot'||dispatch;
 need(body.op==='jerseyQuote'||reserve);
 need(env.get('GASBOLA_AI_JERSEY_QUOTE_ENABLED')==='true'&&env.get('GASBOLA_AI_JERSEY_REFERENCE_CHECK_ENABLED')==='true'&&env.get('GASBOLA_AI_EXECUTION_ENABLED')==='true'&&env.get('GASBOLA_AI_MEDIA_ENABLED')==='true','AI_EXECUTION_DISABLED');
 if(reserve)need(env.get('GASBOLA_AI_JERSEY_RESERVE_PILOT_ENABLED')==='true','AI_EXECUTION_DISABLED');
 if(dispatch)jerseyProviderAuth(env);
 const fields=['op','clubId','requestId','input','references'];
 need(exact(body,reserve?[...fields,'quote','confirmed','transferConsent']:fields)&&id(body.clubId)&&id(body.requestId)&&id(user.id));
 if(reserve)need(body.confirmed===true&&body.transferConsent===true,'AI_CONFIRMATION_REQUIRED');
 const task='identity.jersey',args={p_task:task,p_club:body.clubId};
 const readPolicy=async()=>{
  const q=await rpc('quote_ai_media_job',args);
  need(exact(q,['contract','actor','sessionId','task','clubId','role','policyRevision','mediaRevision','estimatedIdr','creditUnits','model','mode','resolution','version'])&&q.contract==='GASBOLA_MEDIA_QUOTE_V1'&&q.actor===user.id&&id(q.sessionId)&&q.task===task&&q.clubId===body.clubId&&q.role==='OWNER','FORBIDDEN');
  const {contract,role,...policy}=q;return policy;
 };
 const policy=await readPolicy();
 const payload=dispatch?[]:null;
 const inspection=await inspectJerseyReferences({body:{op:'jerseyReferenceCheck',clubId:body.clubId,references:body.references},user,rpc,env,fetcher,userHeaders,privatePayload:payload});
 const fresh=await readPolicy();need(Object.keys(policy).every(k=>policy[k]===fresh[k]),'AI_QUOTE_CHANGED');
 const authority={trusted:true,admin:true,demo:false,actor:user.id,clubId:body.clubId,sessionId:policy.sessionId,clubStatus:'APPROVED',memberStatus:'APPROVED',role:'OWNER'};
 const prepared=await prepareJerseyQuote({authority,requestId:body.requestId,input:body.input,inspection,policy});
 const quote={requestId:body.requestId,inputDigest:prepared.inputDigest,manifestDigest:inspection.manifestDigest,version:policy.version,mode:policy.mode,model:policy.model,resolution:policy.resolution,policyRevision:policy.policyRevision,mediaRevision:policy.mediaRevision,estimatedIdr:policy.estimatedIdr,creditUnits:policy.creditUnits};
 if(!reserve)return {contract:'GASBOLA_JERSEY_QUOTE_V1',clubId:body.clubId,quote,estimatedOnly:true,actualBillingVerified:false,executionEnabled:false,providerTransferEnabled:false,reviewRequired:true};
 need(exact(body.quote,Object.keys(quote))&&Object.keys(quote).every(k=>body.quote[k]===quote[k]),'AI_QUOTE_CHANGED');
 const consent={provider:'AIPORT',termsVersion:'AIPORT_REFERENCE_TRANSFER_V1',requestId:body.requestId,manifestDigest:quote.manifestDigest,inputDigest:quote.inputDigest,confirmed:true};
 const admitted=await prepareJerseyAdmission({authority,requestId:body.requestId,input:body.input,inspection,policy,consent});
 if(dispatch){const store=privateMediaStore(env,fetcher,{actor:user.id,requestId:body.requestId,sessionId:policy.sessionId,clubId:body.clubId,task,version:policy.version,capability:'IMAGE',inputDigest:admitted.inputDigest,mode:policy.mode,model:policy.model,resolution:policy.resolution});await store.checkReady()}
 const result=await rpc('reserve_ai_jersey_job',{p_actor:user.id,p_session:policy.sessionId,p_request:body.requestId,p_club:body.clubId,p_canonical:JSON.stringify(admitted.canonical),p_consent:admitted.consent},true);
 need(result?.requestId===body.requestId&&(dispatch?['RESERVED','CANCELLED','SUBMITTING','UNKNOWN','PENDING','PROCESSING','IMPORTING','IMPORTED','PROVIDER_FAILED']:['RESERVED','CANCELLED']).includes(result.state)&&typeof result.replayed==='boolean'&&result.consentRecorded===true&&result.providerTransferEnabled===false,'AI_STATUS_UNCERTAIN');
 if(dispatch){const out=result.state==='RESERVED'?await submitJersey({admitted,payload,env,rpc,transport}):{state:result.state,replayed:true};return {contract:'GASBOLA_JERSEY_RUN_PILOT_V1',requestId:body.requestId,clubId:body.clubId,state:out.state,replayed:out.replayed,reviewRequired:true,actualBillingVerified:false}}
 return {contract:'GASBOLA_JERSEY_RESERVATION_PILOT_V1',requestId:body.requestId,clubId:body.clubId,state:result.state,replayed:result.replayed,consentRecorded:true,executionEnabled:false,providerTransferEnabled:false,actualBillingVerified:false,canCancel:result.state==='RESERVED'};
}
