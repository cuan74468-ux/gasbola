/* Read only. No provider transfer, reservation, or raw image in response. */
import {sanitizeJerseyPng} from './jersey-png.mjs';
import {playerPhotoManifest as M,normalizePlayerPhotoBrief,playerPhotoLockedPrompt} from './player-photo-skill.mjs';
const PROJECT='https://vtguqdxzexxztocspakr.supabase.co',MAX=524288;
const id=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const need=(v,c='PHOTO_REFERENCE_DENIED')=>{if(!v)throw Error(c)};
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
const digest=x=>sha(new TextEncoder().encode(JSON.stringify(x)));
const pos=(x,max)=>Number.isSafeInteger(x)&&x>0&&x<=max;
async function readPng(res,size,privateResult=null){
 need(res.status===200&&res.body&&(res.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()==='image/png');
 const length=res.headers.get('content-length');need(length===null||/^\d{1,7}$/.test(length)&&Number(length)===size);
 const reader=res.body.getReader(),parts=[];let n=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;need(n<=MAX&&n<=size);parts.push(value)}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 need(n===size);const bytes=new Uint8Array(n);let off=0;for(const c of parts){bytes.set(c,off);off+=c.byteLength}
 let clean;try{clean=await sanitizeJerseyPng(bytes)}catch{throw Error('PHOTO_REFERENCE_DENIED')}
 need(clean.width>=320&&clean.height>=320&&clean.width<=1200&&clean.height<=1200);
 if(privateResult)privateResult.bytes=clean.bytes.slice();
 return {mime:'image/png',bytes:n,digest:await sha(bytes),width:clean.width,height:clean.height,sanitizedDigest:await sha(clean.bytes),sanitizedBytes:clean.bytes.length};
}
export async function playerPhotoOperation({body,user,identity,rpc,env,fetcher,userHeaders,privateResult=null}){
 const quote=body?.op==='playerPhotoQuote';
 need(env.get('GASBOLA_AI_PLAYER_PHOTO_REFERENCE_ENABLED')==='true','AI_EXECUTION_DISABLED');
 if(quote)need(['GASBOLA_AI_PLAYER_PHOTO_QUOTE_ENABLED','GASBOLA_AI_EXECUTION_ENABLED','GASBOLA_AI_MEDIA_ENABLED'].every(k=>env.get(k)==='true'),'AI_EXECUTION_DISABLED');
 need(env.get('SUPABASE_URL')===PROJECT&&id(user?.id)&&user.is_anonymous===false&&identity?.p_actor===user.id&&id(identity.p_session),'FORBIDDEN');
 need(exact(body,quote?['op','requestId','reference','input']:['op','reference'])&&(quote||body.op==='playerPhotoReferenceCheck'),'INVALID_INPUT');
 const r=body.reference;need(exact(r,['projectId','revision','assetId','selfConsent'])&&id(r.projectId)&&id(r.assetId)&&pos(r.revision,2147483646)&&r.selfConsent===true);
 if(quote)need(id(body.requestId),'INVALID_INPUT');
 const brief=quote?normalizePlayerPhotoBrief(body.input):null,args={...identity,p_project:r.projectId,p_revision:r.revision,p_asset:r.assetId};
 const authority=async()=>{const a=await rpc('customer_ai_photo_reference',args,true);need(exact(a,['contract','actor','sessionId','projectId','revision','assetId','path','bytes'])&&a.contract==='GASBOLA_PLAYER_PHOTO_REFERENCE_AUTHORITY_V1'&&a.actor===user.id&&a.sessionId===identity.p_session&&a.projectId===r.projectId&&a.revision===r.revision&&a.assetId===r.assetId&&a.path===r.projectId+'/'+r.assetId+'.png'&&pos(a.bytes,MAX)&&a.bytes>=45,'FORBIDDEN');return a};
 const policy=async()=>{const q=await rpc('customer_ai_photo_quote',identity,true);need(exact(q,['contract','actor','sessionId','task','version','mode','model','resolution','policyRevision','mediaRevision','estimatedIdr','creditUnits','dispatchEnabled'])&&q.contract==='GASBOLA_PLAYER_PHOTO_POLICY_V1'&&q.actor===user.id&&q.sessionId===identity.p_session&&q.task===M.task&&q.version===M.version&&q.mode==='EDIT_IMAGE'&&q.model==='gpt-image-2-img2img'&&q.resolution==='1k'&&q.dispatchEnabled===false&&['policyRevision','mediaRevision'].every(k=>Number.isSafeInteger(q[k])&&q[k]>=0)&&pos(q.estimatedIdr,1000000)&&pos(q.creditUnits,100000),'AI_POLICY_INVALID');return q};
 const a=await authority(),q=quote?await policy():null;
 const res=await fetcher(PROJECT+'/storage/v1/object/authenticated/gasbola-creative/'+a.path,{method:'GET',headers:{...userHeaders,'Cache-Control':'no-cache, no-store'},redirect:'error',signal:AbortSignal.timeout(15000)});
 const info=await readPng(res,a.bytes,privateResult),fresh=await authority();need(Object.keys(a).every(k=>a[k]===fresh[k]),'PHOTO_REFERENCE_STALE');
 const reference={role:'SELF_PORTRAIT',projectId:r.projectId,revision:r.revision,assetId:r.assetId,...info},manifestDigest=await digest({actor:user.id,task:M.task,version:M.version,reference});
 const base={task:M.task,version:M.version,promptVersion:M.promptVersion,reference,manifestDigest,identityVerified:false,consentRecorded:false,providerTransferEnabled:false,executionEnabled:false,reviewRequired:true};
 if(!quote)return {contract:'GASBOLA_PLAYER_PHOTO_REFERENCE_V1',...base};
 const q2=await policy();need(Object.keys(q).every(k=>q[k]===q2[k]),'AI_QUOTE_CHANGED');
 const promptDigest=await sha(new TextEncoder().encode(playerPhotoLockedPrompt(brief)));
 const canonical={actor:user.id,sessionId:identity.p_session,requestId:body.requestId,task:M.task,version:M.version,promptVersion:M.promptVersion,aspect:'1:1',brief,promptDigest,manifestDigest,reference,mode:q.mode,model:q.model,resolution:q.resolution,policyRevision:q.policyRevision,mediaRevision:q.mediaRevision,estimatedIdr:q.estimatedIdr,creditUnits:q.creditUnits};
 const inputDigest=await digest(canonical);
 if(privateResult){need(quote&&privateResult.bytes instanceof Uint8Array);privateResult.canonical=canonical;privateResult.inputDigest=inputDigest;}
 return {contract:'GASBOLA_PLAYER_PHOTO_QUOTE_V1',...base,quote:{requestId:body.requestId,inputDigest,manifestDigest,promptDigest,mode:q.mode,model:q.model,resolution:q.resolution,policyRevision:q.policyRevision,mediaRevision:q.mediaRevision,estimatedIdr:q.estimatedIdr,creditUnits:q.creditUnits},estimatedOnly:true,actualBillingVerified:false,dispatchEnabled:false};
}
