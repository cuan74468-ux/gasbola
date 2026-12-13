/* Read-only quote + explicit consent + durable admission + fixed provider transport. */
import {playerPhotoOperation} from './player-photo-reference.mjs';
import {photoProviderAuth,submitPlayerPhoto} from './player-photo-provider.mjs';
import {privateMediaStore} from './ai-media-storage.mjs';
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)};
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const states=['RESERVED','SUBMITTING','UNKNOWN','PENDING','PROCESSING','IMPORTING','IMPORTED','PROVIDER_FAILED','CANCELLED'];
export async function playerPhotoRun({body,user,identity,rpc,env,fetcher,userHeaders,transport}){
 need(['GASBOLA_AI_PLAYER_PHOTO_DISPATCH_ENABLED','GASBOLA_AI_CUSTOMER_MEDIA_IMPORT_ENABLED','GASBOLA_AI_MEDIA_IMPORT_ENABLED','GASBOLA_AI_CUSTOMER_MEDIA_DOWNLOAD_ENABLED','GASBOLA_AI_MEDIA_DOWNLOAD_ENABLED'].every(k=>env.get(k)==='true'),'AI_EXECUTION_DISABLED');
 need(exact(body,['op','requestId','reference','input','quote','confirmed','transferConsent'])&&body.op==='playerPhotoRun');
 need(body.confirmed===true&&body.transferConsent===true,'AI_CONFIRMATION_REQUIRED');
 photoProviderAuth(env);
 const prepared={};
 const current=await playerPhotoOperation({body:{op:'playerPhotoQuote',requestId:body.requestId,reference:body.reference,input:body.input},user,identity,rpc,env,fetcher,userHeaders,privateResult:prepared});
 const q=current.quote;need(exact(body.quote,Object.keys(q))&&Object.keys(q).every(k=>body.quote[k]===q[k]),'AI_QUOTE_CHANGED');
 const c=prepared.canonical,consent={provider:'AIPORT',termsVersion:'AIPORT_SELF_PHOTO_TRANSFER_V1',requestId:c.requestId,manifestDigest:q.manifestDigest,inputDigest:q.inputDigest,confirmed:true,selfConsent:true};
 await privateMediaStore(env,fetcher,{actor:c.actor,requestId:c.requestId,capability:'IMAGE'}).checkReady();
 const r=await rpc('customer_ai_photo_reserve',{...identity,p_request:c.requestId,p_canonical:JSON.stringify(c),p_consent:consent},true);
 need(r?.requestId===c.requestId&&states.includes(r.state)&&typeof r.replayed==='boolean','AI_STATUS_UNCERTAIN');
 const out=r.state==='RESERVED'?await submitPlayerPhoto({...prepared,consent,env,rpc,transport}):{state:r.state,replayed:true};
 need(states.includes(out.state)&&typeof out.replayed==='boolean','AI_STATUS_UNCERTAIN');
 return {contract:'GASBOLA_PLAYER_PHOTO_RUN_V1',requestId:c.requestId,state:out.state,replayed:out.replayed,reviewRequired:true,actualBillingVerified:false};
}
