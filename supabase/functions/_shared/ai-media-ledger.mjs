/* Internal server adapter, never imported by a browser. RPC callback must use service_role. */
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const need=(v,c='MEDIA_LEDGER_INVALID')=>{if(!v)throw Error(c)};
const states=['RESERVED','SUBMITTING','UNKNOWN','PENDING','PROCESSING','IMPORTING','PROVIDER_FAILED','IMPORTED','CANCELLED'];
const plain=x=>!!(x&&typeof x==='object'&&!Array.isArray(x));
export function mediaLedger(rpc,{actor,requestId,sessionId,clubId,task,version,capability,inputDigest,mode,model,resolution,origin='ADMIN_PILOT'}){
 need(typeof rpc==='function'&&uuid(actor)&&uuid(requestId)&&uuid(sessionId)&&(clubId===null||uuid(clubId))&&typeof task==='string'&&typeof version==='string'&&sha(inputDigest)&&['IMAGE','VIDEO'].includes(capability));
 need(['ADMIN_PILOT','CUSTOMER'].includes(origin));
 const customer=origin==='CUSTOMER';
 if(customer)need(task==='identity.photo'?clubId===null&&capability==='IMAGE'&&mode==='EDIT_IMAGE':['identity.logo','media.video'].includes(task)&&uuid(clubId),'FORBIDDEN');
 let importLease=null;
 const scope=x=>need(x?.actor===actor&&x.requestId===requestId,'FORBIDDEN');
 const transition=async(action,data)=>rpc(customer?'customer_ai_media_transition':'transition_ai_media_job',{p_actor:actor,p_request:requestId,p_action:action,p_data:data},true);
 const state=async(action,data,expected)=>{const r=await transition(action,data);need(plain(r)&&r.state===expected&&r.actualBillingVerified===false);return r};
 return Object.freeze({
  async reserve({policyRevision,mediaRevision,estimatedIdr,creditUnits}){
   need(!customer||task!=='identity.photo','FORBIDDEN');
   need(Number.isSafeInteger(policyRevision)&&policyRevision>=0&&Number.isSafeInteger(mediaRevision)&&mediaRevision>=0&&Number.isSafeInteger(estimatedIdr)&&estimatedIdr>0&&estimatedIdr<=1000000&&Number.isSafeInteger(creditUnits)&&creditUnits>=0&&creditUnits<=100000);
   const r=await rpc(customer?'customer_ai_media_reserve':'reserve_ai_media_job',{p_actor:actor,p_session:sessionId,p_request:requestId,p_task:task,p_club:clubId,p_digest:inputDigest,p_policy_revision:policyRevision,p_media_revision:mediaRevision,p_estimate:estimatedIdr,p_credit_units:creditUnits},true);
   need(plain(r)&&r.requestId===requestId&&states.includes(r.state)&&typeof r.replayed==='boolean');return r;
  },
  async claim(x){
   need(!customer||task!=='identity.photo','FORBIDDEN');
   scope(x);need(x.task===task&&x.clubId===clubId&&x.inputDigest===inputDigest);
   const r=await rpc(customer?'customer_ai_media_claim':'claim_ai_media_job',{p_actor:actor,p_request:requestId,p_digest:inputDigest,...(customer?{p_session:sessionId}:{})},true);
   need(plain(r));if(r.admitted===false){need(states.includes(r.state));return r}
   need(r.admitted===true&&r.actor===actor&&r.requestId===requestId&&r.clubId===clubId&&r.task===task&&r.version===version&&r.inputDigest===inputDigest&&r.provider==='AIPORT_MEDIA'&&r.mode===mode&&r.model===model&&r.resolution===resolution);return r;
  },
  async recordProviderJob(x){scope(x);need(typeof x.providerJobId==='string'&&/^job_[A-Za-z0-9_-]{4,120}$/.test(x.providerJobId));return state('RECEIPT',{providerJobId:x.providerJobId},'PENDING')},
  async uncertain(x){scope(x);return state('UNKNOWN',{},'UNKNOWN')},
  async importClaim(x){scope(x);const lease=crypto.randomUUID();const r=await transition('IMPORT_CLAIM',{sessionId,lease});need(plain(r));if(r.admitted===false){need(states.includes(r.state));return r}need(r.admitted===true&&r.actor===actor&&r.requestId===requestId&&r.capability===capability&&typeof r.providerJobId==='string'&&/^job_[A-Za-z0-9_-]{4,120}$/.test(r.providerJobId)&&r.lease===lease);importLease=lease;return r},
  async deferImport(x){scope(x);need(['PENDING','PROCESSING','PROVIDER_FAILED'].includes(x.state));need(uuid(importLease));return state('IMPORT_DEFER',{state:x.state,lease:importLease},x.state)},
  async commitImport(x){scope(x);need(sha(x.digest)&&Number.isSafeInteger(x.bytes)&&x.bytes>=12&&x.bytes<=8388608);const ext=({'image/png':'png','image/jpeg':'jpg','image/webp':'webp','video/mp4':'mp4'})[x.mime];need(ext&&(capability==='VIDEO'?ext==='mp4':ext!=='mp4')&&x.path==='ai-private/'+actor+'/'+requestId+'/'+x.digest+'.'+ext);need(uuid(importLease));return state('IMPORT_COMMIT',{path:x.path,digest:x.digest,mime:x.mime,bytes:x.bytes,lease:importLease},'IMPORTED')}
 });
}
