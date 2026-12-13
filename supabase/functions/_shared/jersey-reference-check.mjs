/* Jersey reference inspection, within canonical AI gateway.
 * Read-only candidate: caller JWT and existing creative project RPC/Storage, never service role.
 * A manifest is an inspection receipt, NOT permission to send bytes to a provider.
 */
import {jerseyManifest} from './jersey-skill.mjs';
import {sanitizeJerseyPng} from './jersey-png.mjs';
const PROJECT='https://vtguqdxzexxztocspakr.supabase.co',MAX=524288;
const roles=jerseyManifest.wrapper.referenceRoles.map(x=>x.role);
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const rev=x=>Number.isSafeInteger(x)&&x>0&&x<2147483647;
const need=(v,c='JERSEY_REFERENCE_DENIED')=>{if(!v)throw Error(c)};
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
async function boundedPng(res){
 need(res.status===200&&(res.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()==='image/png'&&res.body);
 const len=res.headers.get('content-length');need(len===null||/^\d{1,7}$/.test(len)&&Number(len)<=MAX);
 const reader=res.body.getReader(),chunks=[];let n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;need(n<=MAX);chunks.push(value)}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 const bytes=new Uint8Array(n);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.byteLength}
 const clean=await sanitizeJerseyPng(bytes);
 return {info:{digest:await sha(bytes),bytes:n,mime:'image/png',width:clean.width,height:clean.height,sanitizedDigest:await sha(clean.bytes),sanitizedBytes:clean.bytes.length},clean:clean.bytes};
}
export async function inspectJerseyReferences({body,user,rpc,env,fetcher,userHeaders,privatePayload=null}){
 need(env.get('GASBOLA_AI_JERSEY_REFERENCE_CHECK_ENABLED')==='true','AI_EXECUTION_DISABLED');
 need(env.get('SUPABASE_URL')===PROJECT&&id(user?.id)&&user.is_anonymous===false,'FORBIDDEN');
 need(exact(body,['op','clubId','references'])&&body.op==='jerseyReferenceCheck'&&id(body.clubId)&&Array.isArray(body.references)&&body.references.length>=1&&body.references.length<=3,'INVALID_INPUT');
 const seenRoles=new Set(),seenAssets=new Set(),projects=new Map();
 const refs=body.references.map(x=>{
  need(exact(x,['role','projectId','revision','assetId','consent'])&&roles.includes(x.role)&&!seenRoles.has(x.role)&&id(x.projectId)&&id(x.assetId)&&!seenAssets.has(x.projectId+'/'+x.assetId)&&rev(x.revision)&&x.consent===true,'JERSEY_REFERENCE_DENIED');
  seenRoles.add(x.role);seenAssets.add(x.projectId+'/'+x.assetId);
  need(!projects.has(x.projectId)||projects.get(x.projectId)===x.revision,'JERSEY_REFERENCE_STALE');projects.set(x.projectId,x.revision);return x;
 }).sort((a,b)=>roles.indexOf(a.role)-roles.indexOf(b.role));
 need(seenRoles.has('CLUB_CREST'),'JERSEY_REFERENCE_DENIED');
 const admin=async()=>{const a=await rpc('get_ai_gateway_control',{});need(a?.contract==='GASBOLA_AI_CONTROL_V1'&&a.actor===user.id,'FORBIDDEN')};
 const get=async(projectId,revision)=>{
  const x=await rpc('creative_project_command',{p_club:body.clubId,p_project:projectId,p_op:'GET',p_revision:null,p_title:null,p_doc:null,p_asset:null});
  need(x?.contract==='GASBOLA_CREATIVE_PROJECT_V1'&&x.id===projectId&&x.clubId===body.clubId&&x.publicationEnabled===false,'FORBIDDEN');
  need(x.revision===revision,'JERSEY_REFERENCE_STALE');
  need(Array.isArray(x.assets)&&x.assets.length<=8&&new Set(x.assets.map(a=>a?.id)).size===x.assets.length&&x.document?.demo===false&&Array.isArray(x.document.layers)&&x.document.layers.length<=32);
  return x;
 };
 const check=(x,r)=>need(x.assets.some(a=>a?.id===r.assetId&&a.retired===false&&a.path===r.projectId+'/'+r.assetId+'.png')&&x.document.layers.some(l=>l?.type==='image'&&l.id==='jersey-'+r.role&&l.name==='JERSEY_REF:'+r.role&&l.src==='asset:'+r.assetId),'JERSEY_REFERENCE_DENIED');
 await admin();
 const before=new Map();for(const [projectId,revision] of projects)before.set(projectId,await get(projectId,revision));
 for(const r of refs)check(before.get(r.projectId),r);
 const result=[],payload=[];
 for(const r of refs){
  const res=await fetcher(PROJECT+'/storage/v1/object/authenticated/gasbola-creative/'+r.projectId+'/'+r.assetId+'.png',{method:'GET',headers:{...userHeaders,'Cache-Control':'no-cache, no-store'},redirect:'error',signal:AbortSignal.timeout(15000)});
  const {info,clean}=await boundedPng(res);
  result.push({role:r.role,projectId:r.projectId,revision:r.revision,assetId:r.assetId,...info});
  if(privatePayload)payload.push({role:r.role,bytes:clean});
 }
 need(new Set(result.map(x=>x.sanitizedDigest)).size===result.length,'JERSEY_REFERENCE_DENIED');
 // Storage/CDN can cache authorized reads. The independent live RPC rechecks owner,
 // regular club status, suspension, project revision and retirement after byte reads.
 // It does not grant atomic admission for a later provider transfer.
 const after=new Map();for(const [projectId,revision] of projects)after.set(projectId,await get(projectId,revision));
 for(const r of refs)check(after.get(r.projectId),r);
 await admin();
 if(privatePayload){need(Array.isArray(privatePayload)&&privatePayload.length===0);privatePayload.push(...payload)}
 const canonical=JSON.stringify({task:'identity.jersey',version:jerseyManifest.version,actor:user.id,clubId:body.clubId,references:result});
 return {contract:'GASBOLA_JERSEY_REFERENCE_CHECK_V1',clubId:body.clubId,task:'identity.jersey',version:jerseyManifest.version,references:result,manifestDigest:await sha(new TextEncoder().encode(canonical)),structuralCheckOnly:false,consentRecorded:false,providerTransferEnabled:false,executionEnabled:false,estimatedOnly:false,reviewRequired:true};
}
