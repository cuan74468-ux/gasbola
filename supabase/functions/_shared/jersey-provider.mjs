/* Existing AIport media protocol, dedicated Jersey dispatch only after durable claim.
 * Retains exact sanitized bytes from fresh caller-scoped inspection. No URL from client.
 * No retries: ambiguous upload/submit remains UNKNOWN; receipt commit errors remain fenced.
 */
import {jerseyLockedPrompt} from './jersey-skill.mjs';
import {acceptedJob} from './aiport-media.mjs';
const need=(v,c='JERSEY_DISPATCH_INVALID')=>{if(!v)throw Error(c)};
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
export function jerseyProviderAuth(env){
 need(['GASBOLA_AI_JERSEY_DISPATCH_ENABLED','GASBOLA_AI_EXECUTION_ENABLED','GASBOLA_AI_MEDIA_ENABLED'].every(k=>env.get(k)==='true'),'AI_EXECUTION_DISABLED');
 const key=env.get('GASBOLA_AI_PRIMARY_KEY');need(env.get('GASBOLA_AI_PRIMARY_PROVIDER')==='AIPORT'&&typeof key==='string'&&key.length<=512&&/^aip_live_[A-Za-z0-9_-]+$/.test(key),'AI_CREDENTIAL_NOT_READY');
 return {Authorization:'Bearer '+key};
}
function uploadUrl(body,status){
 need(status===200&&typeof body==='string'&&body.length<=32000,'MEDIA_PROVIDER_INVALID');
 let x,u;try{x=JSON.parse(body);u=new URL(x.url)}catch{throw Error('MEDIA_PROVIDER_INVALID')}
 need(x.type==='image'&&typeof x.url==='string'&&x.url.length<=2048&&['https://cdn.aiport.id','https://uploads.aiport.id'].includes(u.origin)&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/uploads\/[A-Za-z0-9_./-]+$/.test(u.pathname)&&!u.pathname.includes('..')&&!u.pathname.includes('//'),'MEDIA_URL_INVALID');
 return u.href;
}
export async function submitJersey({admitted,payload,env,rpc,transport}){
 const c=admitted.canonical,consent=admitted.consent,requestId=c.requestId;
 jerseyProviderAuth(env);
 const prompt=jerseyLockedPrompt(c.brief,c.references.map(r=>r.role));
 need(Array.isArray(payload)&&payload.length===c.references.length);
 // Independent digest check before irreversible claim, copy to prevent later mutation.
 const copies=[];
 for(let i=0;i<payload.length;i++){const p=payload[i],r=c.references[i];need(p.role===r.role&&p.bytes instanceof Uint8Array&&p.bytes.length===r.sanitizedBytes&&p.bytes.length<=2097152&&await sha(p.bytes)===r.sanitizedDigest);copies.push({role:p.role,bytes:p.bytes.slice()})}
 const scope={p_actor:c.actor,p_session:c.sessionId,p_request:requestId,p_club:c.clubId,p_canonical:JSON.stringify(c),p_consent:consent};
 const claim=await rpc('claim_ai_jersey_job',scope,true);
 if(claim?.admitted===false){need(['SUBMITTING','UNKNOWN','PENDING','PROCESSING','IMPORTING','IMPORTED','PROVIDER_FAILED','CANCELLED'].includes(claim.state));return {state:claim.state,replayed:true}}
 let receipt;
 try{
  need(claim?.admitted===true&&claim.actor===c.actor&&claim.clubId===c.clubId&&claim.sessionId===c.sessionId&&claim.requestId===requestId&&claim.task===c.task&&claim.version===c.version&&claim.inputDigest===admitted.inputDigest&&claim.manifestDigest===c.manifestDigest&&claim.mode==='EDIT_IMAGE'&&claim.provider==='AIPORT_MEDIA'&&claim.model==='gpt-image-2-img2img'&&claim.resolution==='1k');
  const images=[];
  for(const p of copies){
   const form=new FormData();form.append('file',new Blob([p.bytes],{type:'image/png'}),p.role.toLowerCase()+'.png');
   const res=await transport('https://aiport.id/v1/image/upload',{method:'POST',headers:jerseyProviderAuth(env),body:form,redirect:'error'});
   images.push(uploadUrl(res.body,res.status));
  }
  need(new Set(images).size===images.length,'MEDIA_URL_INVALID');
  const res=await transport('https://aiport.id/v1/image/img2img',{method:'POST',headers:{...jerseyProviderAuth(env),'Content-Type':'application/json'},body:JSON.stringify({model:'gpt-image-2-img2img',prompt,images,aspect_ratio:'16:9',resolution:'1k'}),redirect:'error'});
  receipt=acceptedJob(res.status,res.body);
 }catch{
  const state=await rpc('transition_ai_media_job',{p_actor:c.actor,p_request:requestId,p_action:'UNKNOWN',p_data:{}},true);
  need(state?.state==='UNKNOWN'&&state.actualBillingVerified===false);return {state:'UNKNOWN',replayed:false};
 }
 // A failed receipt commit must not attempt another POST or erase the claim.
 const state=await rpc('transition_ai_media_job',{p_actor:c.actor,p_request:requestId,p_action:'RECEIPT',p_data:{providerJobId:receipt}},true);
 need(state?.state==='PENDING'&&state.actualBillingVerified===false);
 return {state:'PENDING',replayed:false};
}
