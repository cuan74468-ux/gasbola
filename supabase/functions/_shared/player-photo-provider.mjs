/* Dedicated photo reference transfer. No retry, client URL or prompt. */
import {playerPhotoLockedPrompt} from './player-photo-skill.mjs';
import {acceptedJob} from './aiport-media.mjs';
const need=(v,c='PHOTO_DISPATCH_INVALID')=>{if(!v)throw Error(c)};
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
export function photoProviderAuth(env){
 need(['GASBOLA_AI_PLAYER_PHOTO_DISPATCH_ENABLED','GASBOLA_AI_EXECUTION_ENABLED','GASBOLA_AI_MEDIA_ENABLED'].every(k=>env.get(k)==='true'),'AI_EXECUTION_DISABLED');
 const key=env.get('GASBOLA_AI_PRIMARY_KEY');need(env.get('GASBOLA_AI_PRIMARY_PROVIDER')==='AIPORT'&&typeof key==='string'&&key.length<=512&&/^aip_live_[A-Za-z0-9_-]+$/.test(key),'AI_CREDENTIAL_NOT_READY');
 return {Authorization:'Bearer '+key};
}
function uploadUrl(body,status){
 need(status===200&&typeof body==='string'&&body.length<=32000,'MEDIA_PROVIDER_INVALID');
 let x,u;try{x=JSON.parse(body);u=new URL(x.url)}catch{throw Error('MEDIA_PROVIDER_INVALID')}
 need(x.type==='image'&&typeof x.url==='string'&&x.url.length<=2048&&['https://cdn.aiport.id','https://uploads.aiport.id'].includes(u.origin)&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/uploads\/[A-Za-z0-9_./-]+$/.test(u.pathname)&&!u.pathname.includes('..')&&!u.pathname.includes('//'),'MEDIA_URL_INVALID');
 return u.href;
}

export async function submitPlayerPhoto({canonical:c,inputDigest,consent,bytes,env,rpc,transport}){
 photoProviderAuth(env);
 const prompt=playerPhotoLockedPrompt(c.brief),encoder=new TextEncoder();
 need(c.task==='identity.photo'&&c.version==='1.0.0'&&c.promptVersion==='PHOTO_SELF_PORTRAIT_V1'&&c.aspect==='1:1'&&c.mode==='EDIT_IMAGE'&&c.model==='gpt-image-2-img2img'&&c.resolution==='1k'&&c.reference?.role==='SELF_PORTRAIT'&&await sha(encoder.encode(prompt))===c.promptDigest&&await sha(encoder.encode(JSON.stringify(c)))===inputDigest);
 need(bytes instanceof Uint8Array&&bytes.length===c.reference.sanitizedBytes&&bytes.length<=2097152&&await sha(bytes)===c.reference.sanitizedDigest);
 const copy=bytes.slice(),scope={p_actor:c.actor,p_session:c.sessionId,p_request:c.requestId,p_canonical:JSON.stringify(c),p_consent:consent};
 const claim=await rpc('customer_ai_photo_claim',scope,true);
 if(claim?.admitted===false){need(['SUBMITTING','UNKNOWN','PENDING','PROCESSING','IMPORTING','IMPORTED','PROVIDER_FAILED','CANCELLED'].includes(claim.state));return {state:claim.state,replayed:true}}
 let receipt;
 try{
  need(claim?.admitted===true&&claim.actor===c.actor&&claim.clubId===null&&claim.sessionId===c.sessionId&&claim.requestId===c.requestId&&claim.task===c.task&&claim.version===c.version&&claim.inputDigest===inputDigest&&claim.manifestDigest===c.manifestDigest&&claim.mode==='EDIT_IMAGE'&&claim.provider==='AIPORT_MEDIA'&&claim.model==='gpt-image-2-img2img'&&claim.resolution==='1k');
  const form=new FormData();form.append('file',new Blob([copy],{type:'image/png'}),'self-portrait.png');
  const uploaded=await transport('https://aiport.id/v1/image/upload',{method:'POST',headers:photoProviderAuth(env),body:form,redirect:'error'});
  const image=uploadUrl(uploaded.body,uploaded.status);
  const result=await transport('https://aiport.id/v1/image/img2img',{method:'POST',headers:{...photoProviderAuth(env),'Content-Type':'application/json'},body:JSON.stringify({model:'gpt-image-2-img2img',prompt,images:[image],aspect_ratio:'1:1',resolution:'1k'}),redirect:'error'});
  receipt=acceptedJob(result.status,result.body);
 }catch{
  const x=await rpc('customer_ai_media_transition',{p_actor:c.actor,p_request:c.requestId,p_action:'UNKNOWN',p_data:{}},true);need(x?.state==='UNKNOWN'&&x.actualBillingVerified===false);return {state:'UNKNOWN',replayed:false};
 }
 const state=await rpc('customer_ai_media_transition',{p_actor:c.actor,p_request:c.requestId,p_action:'RECEIPT',p_data:{providerJobId:receipt}},true);
 need(state?.state==='PENDING'&&state.actualBillingVerified===false);return {state:'PENDING',replayed:false};
}
