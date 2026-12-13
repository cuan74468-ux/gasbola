/* Pure candidate contract for the existing media ledger. No RPC, provider upload, or credit reservation.
 * Bind trusted decoded reference receipt, normalized skill input, exact price revision and separate
 * provider-transfer consent before an EDIT_IMAGE job may eventually be admitted.
 */
import {normalizeJerseyBrief,jerseyManifest} from './jersey-skill.mjs';
const id=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const need=(v,c='JERSEY_ADMISSION_INVALID')=>{if(!v)throw Error(c)};
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const roles=jerseyManifest.wrapper.referenceRoles.map(x=>x.role);
export async function prepareJerseyQuote({authority,requestId,input,inspection,policy}){
 need(authority?.trusted===true&&authority.admin===true&&authority.demo===false&&authority.role==='OWNER'&&authority.clubStatus==='APPROVED'&&authority.memberStatus==='APPROVED'&&id(authority.actor)&&id(authority.clubId)&&id(authority.sessionId)&&id(requestId),'FORBIDDEN');
 const {actor,clubId,sessionId}=authority,task=jerseyManifest.id,version=jerseyManifest.version;
 need(inspection?.contract==='GASBOLA_JERSEY_REFERENCE_CHECK_V1'&&inspection.clubId===clubId&&inspection.task===task&&inspection.version===version&&inspection.structuralCheckOnly===false&&inspection.executionEnabled===false&&inspection.providerTransferEnabled===false&&inspection.consentRecorded===false&&inspection.reviewRequired===true&&sha(inspection.manifestDigest)&&Array.isArray(inspection.references)&&inspection.references.length>=1&&inspection.references.length<=3);
 const references=inspection.references.map(x=>{
  need(exact(x,['role','projectId','revision','assetId','digest','bytes','mime','width','height','sanitizedDigest','sanitizedBytes'])&&roles.includes(x.role)&&id(x.projectId)&&id(x.assetId)&&Number.isSafeInteger(x.revision)&&x.revision>=1&&x.revision<2147483647&&sha(x.digest)&&sha(x.sanitizedDigest)&&x.mime==='image/png'&&Number.isSafeInteger(x.bytes)&&x.bytes>=45&&x.bytes<=524288&&Number.isSafeInteger(x.sanitizedBytes)&&x.sanitizedBytes>=45&&x.sanitizedBytes<=2097152&&Number.isSafeInteger(x.width)&&x.width>=1&&x.width<=1200&&Number.isSafeInteger(x.height)&&x.height>=1&&x.height<=1200);
  return {role:x.role,projectId:x.projectId,revision:x.revision,assetId:x.assetId,digest:x.digest,bytes:x.bytes,mime:x.mime,width:x.width,height:x.height,sanitizedDigest:x.sanitizedDigest,sanitizedBytes:x.sanitizedBytes};
 }).sort((a,b)=>roles.indexOf(a.role)-roles.indexOf(b.role));
 need(references[0].role==='CLUB_CREST'&&new Set(references.map(x=>x.role)).size===references.length&&new Set(references.map(x=>x.projectId+'/'+x.assetId)).size===references.length&&new Set(references.map(x=>x.sanitizedDigest)).size===references.length);
 const versions=new Map();for(const r of references){need(!versions.has(r.projectId)||versions.get(r.projectId)===r.revision);versions.set(r.projectId,r.revision)}
 const manifestDigest=await digest({task,version,actor,clubId,references});need(manifestDigest===inspection.manifestDigest,'JERSEY_REFERENCE_STALE');
 need(exact(policy,['actor','sessionId','clubId','task','version','mode','model','resolution','policyRevision','mediaRevision','estimatedIdr','creditUnits'])&&policy.actor===actor&&policy.sessionId===sessionId&&policy.clubId===clubId&&policy.task===task&&policy.version===version&&policy.mode==='EDIT_IMAGE'&&policy.model==='gpt-image-2-img2img'&&policy.resolution==='1k'&&['policyRevision','mediaRevision'].every(k=>Number.isSafeInteger(policy[k])&&policy[k]>=0)&&Number.isSafeInteger(policy.estimatedIdr)&&policy.estimatedIdr>0&&policy.estimatedIdr<=1000000&&Number.isSafeInteger(policy.creditUnits)&&policy.creditUnits>=1&&policy.creditUnits<=100000,'AI_POLICY_INVALID');
 const brief=normalizeJerseyBrief(input);
 const canonical={actor,clubId,sessionId,requestId,task,version,mode:policy.mode,model:policy.model,resolution:policy.resolution,aspect:'16:9',brief,manifestDigest,references,policyRevision:policy.policyRevision,mediaRevision:policy.mediaRevision,estimatedIdr:policy.estimatedIdr,creditUnits:policy.creditUnits};
 const inputDigest=await digest(canonical);
 return {canonical,inputDigest};
}
export async function prepareJerseyAdmission({authority,requestId,input,inspection,policy,consent}){
 const {canonical,inputDigest}=await prepareJerseyQuote({authority,requestId,input,inspection,policy});
 const {manifestDigest}=canonical;
 need(exact(consent,['provider','termsVersion','requestId','manifestDigest','inputDigest','confirmed'])&&consent.provider==='AIPORT'&&consent.termsVersion==='AIPORT_REFERENCE_TRANSFER_V1'&&consent.requestId===requestId&&consent.manifestDigest===manifestDigest&&consent.inputDigest===inputDigest&&consent.confirmed===true,'AI_CONFIRMATION_REQUIRED');
 return {contract:'GASBOLA_JERSEY_ADMISSION_CANDIDATE_V1',canonical,inputDigest,consent:{...consent},durableAdmission:false,providerTransferEnabled:false,executionEnabled:false};
}
