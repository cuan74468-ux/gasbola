/* Server-only candidate. No endpoint, no key in browser, no automatic retry.
 * The source snapshots are byte-identical to pilot/; CI rejects drift.
 */
import './locked-skills.mjs';
import {jerseyManifest} from './jersey-skill.mjs';
import './provider-registry.mjs';
import routes from './routes.json' with {type:'json'};
const S=globalThis.GBAISkills,R=globalThis.GBIntegrationRegistry;
const need=(v,c='AI_GATEWAY_INVALID')=>{if(!v)throw Error(c)};
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const providers=Object.freeze({GEMINI_TEXT:'GEMINI',DEEPSEEK_TEXT:'DEEPSEEK',CLAUDE_TEXT:'CLAUDE',AIPORT_TEXT:'AIPORT'});
export const catalog=Object.freeze(routes.map(x=>Object.freeze({...x})));
export const publicCatalog=()=>catalog.map(({id,workflow,capability,label,scope,context,execution})=>({id,workflow,capability,label,scope,context,execution,version:id===jerseyManifest.id?jerseyManifest.version:S.get(id).version,fields:id===jerseyManifest.id?jerseyManifest.fields:S.manifest().find(x=>x.id===id).fields,...(id===jerseyManifest.id?{label:jerseyManifest.label,wrapper:jerseyManifest.wrapper}:{}),reviewRequired:true}));
export const customerTextTasks=Object.freeze(['identity.brandGuide','identity.bio','identity.playerBio','recruitment.onboarding','agenda.training','sponsor.proposal','sponsor.outreach','media.caption','development.plan']);
export function prepare(raw,authority){
 need(exact(raw,['task','clubId','input'])&&typeof raw.task==='string','AI_GATEWAY_INVALID');
 const route=catalog.find(x=>x.id===raw.task);need(route,'UNKNOWN_TASK');
 // Authority must come from verified server context, not from HTTP body.
 need(authority?.trusted===true&&uuid(authority.actor)&&authority.demo===false&&(authority.admin===true||(authority.customer===true&&authority.admin===false&&customerTextTasks.includes(route.id))),'FORBIDDEN');
 if(route.scope==='SELF')need(raw.clubId===null&&authority.profileExists===true,'FORBIDDEN');
 else{
  need(uuid(raw.clubId)&&authority.clubId===raw.clubId&&authority.clubStatus==='APPROVED'&&authority.memberStatus==='APPROVED','FORBIDDEN');
  need((route.scope==='OWNER'?['OWNER']:route.scope==='FINANCE'?['OWNER','TREASURER']:['OWNER','MATCH_ADMIN']).includes(authority.role),'FORBIDDEN');
 }
 const input=S.input(route.id,raw.input);
 need(route.execution==='TEXT_PILOT_CANDIDATE','CONTEXT_OR_CONNECTOR_NOT_READY');
 const locked=S.compile(route.id,input);
 return Object.freeze({task:route.id,version:locked.version,clubId:raw.clubId,actor:authority.actor,input:Object.freeze(input),canonical:JSON.stringify({task:route.id,version:locked.version,clubId:raw.clubId,input}),provenance:'USER_BRIEF',reviewRequired:true});
}
// Narrow fixture projection: use the persisted score written by finalize_match, never re-sum a workspace.
export function previewCanonicalFixture(raw,club,membership,f,c,homeTeam,awayTeam,events,actor){
 const tasks=['competition.preview','competition.report','media.bulletin','report.narrative'];
 need(exact(raw,['task','clubId','fixtureId'])&&tasks.includes(raw.task)&&uuid(raw.clubId)&&uuid(raw.fixtureId)&&uuid(actor),'INVALID_INPUT');
 need(club?.id===raw.clubId&&club.workspace_kind==='REGULAR'&&club.status==='APPROVED'&&membership?.club_id===raw.clubId&&membership.user_id===actor&&membership.status==='APPROVED'&&['OWNER','MATCH_ADMIN'].includes(membership.role),'FORBIDDEN');
 need(f?.id===raw.fixtureId&&f.club_id===raw.clubId&&uuid(f.competition_id)&&c?.id===f.competition_id&&c.club_id===raw.clubId&&uuid(f.home_team_id)&&uuid(f.away_team_id)&&f.home_team_id!==f.away_team_id,'FORBIDDEN');
 const validTeam=(t,id)=>t?.id===id&&t.club_id===raw.clubId&&t.competition_id===c.id;
 need(validTeam(homeTeam,f.home_team_id)&&validTeam(awayTeam,f.away_team_id),'FORBIDDEN');
 const home=homeTeam.label,away=awayTeam.label;
 need([home,away,c.venue,c.name].every(x=>typeof x==='string'&&x.trim().length>0),'INVALID_INPUT');
 const time=Date.parse(f.starts_at);need(typeof f.starts_at==='string'&&Number.isFinite(time),'INVALID_INPUT');
 const local=new Date(time+7*3600000).toISOString(),date=local.slice(0,10),hour=local.slice(11,16);
 let input;
 if(raw.task==='competition.preview'){
  need(Array.isArray(events)&&events.length===0&&f.status==='SCHEDULED'&&!f.finalized_at&&!f.clock_end_at&&(f.clock_remaining_ms==null||Number.isSafeInteger(c.duration_minutes)&&c.duration_minutes>0&&f.clock_remaining_ms===c.duration_minutes*60000)&&(f.home_score==null||f.home_score===0)&&(f.away_score==null||f.away_score===0),'CONTEXT_OR_CONNECTOR_NOT_READY');
  input={home,away,date,time:hour,venue:c.venue,context:c.name};
 }else{
  const nat=x=>Number.isSafeInteger(x)&&x>=0;
  need(f.status==='FINISHED'&&typeof f.finalized_at==='string'&&Number.isFinite(Date.parse(f.finalized_at))&&nat(f.home_score)&&nat(f.away_score)&&!f.clock_end_at,'CONTEXT_OR_CONNECTOR_NOT_READY');
  const score=f.home_score+' : '+f.away_score;
  const facts=[c.name,date+' · '+hour+' WIB',c.venue,home+' '+score+' '+away,'Hasil akhir tercatat; cakupan hanya satu pertandingan.'].join('\n');
  if(raw.task==='competition.report')input={home,away,score,matchFacts:facts};
  else if(raw.task==='media.bulletin')input={period:date+' (satu pertandingan)',events:c.name+' · '+c.venue,results:facts};
  else input={period:date+' (satu pertandingan)',verifiedFacts:facts};
 }
 return {contract:'GASBOLA_CANONICAL_FIXTURE_CONTEXT_V1',task:raw.task,clubId:raw.clubId,fixtureId:raw.fixtureId,source:'CANONICAL_FIXTURE',input:S.input(raw.task,input),reviewRequired:true,executionEnabled:false};
}
// Finance uses the existing caller-authorized aggregate RPC, not raw journal entries.
export function previewCanonicalFinance(raw,summary){
 need(exact(raw,['task','clubId'])&&raw.task==='finance.summary'&&uuid(raw.clubId),'INVALID_INPUT');
 need(summary?.scope==='CLUB'&&summary.cycleId===null&&summary.ownRecentDues===null,'FORBIDDEN');
 const nat=x=>Number.isSafeInteger(x)&&x>=0;
 need(['dueCount','invoiceIdr','paidIdr','unpaidIdr','freeCount'].every(k=>nat(summary[k]))&&summary.freeCount<=summary.dueCount&&summary.paidIdr+summary.unpaidIdr===summary.invoiceIdr,'INVALID_INPUT');
 const c=summary.cash;
 need(c&&nat(c.inIdr)&&nat(c.outIdr)&&Number.isSafeInteger(c.netIdr)&&c.netIdr===c.inIdr-c.outIdr&&summary.clubBalanceIdr===c.netIdr,'INVALID_INPUT');
 const input=S.input(raw.task,{period:'Seluruh periode tercatat',verifiedTotals:[
 'Jumlah tagihan iuran: '+summary.dueCount,'Iuran ditagihkan: Rp'+summary.invoiceIdr,'Iuran lunas: Rp'+summary.paidIdr,'Iuran belum lunas: Rp'+summary.unpaidIdr,'Iuran bebas biaya: '+summary.freeCount,'Mutasi kas masuk: Rp'+c.inIdr,'Mutasi kas keluar: Rp'+c.outIdr,'Saldo kas klub: Rp'+c.netIdr,'Tagihan iuran bukan saldo kas. Mutasi jurnal termasuk koreksi. Tidak mencakup proyeksi bisnis atau invoice katalog.'
 ].join('\n')});
 return {contract:'GASBOLA_CANONICAL_FINANCE_CONTEXT_V1',task:raw.task,clubId:raw.clubId,source:'CANONICAL_FINANCE_SUMMARY',input,reviewRequired:true,executionEnabled:false};
}
// Narrow read of a single agenda and the caller's membership under existing RLS.
export function previewCanonicalMabar(raw,club,membership,agenda,actor,now){
 need(exact(raw,['task','clubId','agendaId'])&&raw.task==='agenda.mabar'&&uuid(raw.clubId)&&uuid(raw.agendaId)&&uuid(actor),'INVALID_INPUT');
 need(club?.id===raw.clubId&&club.workspace_kind==='REGULAR'&&club.status==='APPROVED'&&membership?.club_id===raw.clubId&&membership.user_id===actor&&membership.status==='APPROVED'&&['OWNER','MATCH_ADMIN'].includes(membership.role)&&agenda?.id===raw.agendaId&&agenda.club_id===raw.clubId,'FORBIDDEN');
 const at=Date.parse(agenda.starts_at);
 need(Number.isFinite(at)&&Number.isFinite(now)&&at>=now&&agenda.status==='OPEN'&&!agenda.archived_at&&agenda.guest_open===true&&Number.isSafeInteger(agenda.guest_capacity)&&agenda.guest_capacity>0,'CONTEXT_OR_CONNECTOR_NOT_READY');
 need(typeof agenda.venue==='string'&&agenda.venue.trim()&&typeof agenda.guest_cost_label==='string'&&agenda.guest_cost_label.trim(),'CONTEXT_OR_CONNECTOR_NOT_READY');
 const local=new Date(at+7*3600000).toISOString();
 const input=S.input(raw.task,{date:local.slice(0,10),time:local.slice(11,16)+' WIB',venue:agenda.venue,capacity:String(agenda.guest_capacity)+' orang (kapasitas total tamu, bukan slot tersisa)',fee:agenda.guest_cost_label,registration:'Ajukan keikutsertaan melalui Jadwal → Open Mabar GASBOLA. Pengajuan ditinjau pengurus; pembayaran dan keikutsertaan tidak otomatis terkonfirmasi.'});
 return {contract:'GASBOLA_CANONICAL_MABAR_CONTEXT_V1',task:raw.task,clubId:raw.clubId,agendaId:raw.agendaId,source:'CANONICAL_AGENDA',input,reviewRequired:true,executionEnabled:false};
}
export async function digest(prepared){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(prepared.canonical));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
// Never return this descriptor to a browser. Credential selection is fixed by the
// single server-side primary provider configuration. No user-specified URL/key/model.
export function buildRequest(prepared,claim,env){
 need(claim?.admitted===true&&claim.actor===prepared.actor&&claim.task===prepared.task&&claim.version===prepared.version&&claim.clubId===prepared.clubId&&uuid(claim.requestId),'AI_ADMISSION_REQUIRED');
 need(typeof claim.provider==='string'&&Object.hasOwn(providers,claim.provider)&&typeof claim.model==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(claim.model)&&! /^(sk-|AIza|sb_|eyJ|aip_)/i.test(claim.model)&&Number.isSafeInteger(claim.maxTokens)&&claim.maxTokens>=64&&claim.maxTokens<=2048,'AI_POLICY_INVALID');
 need(env.get('GASBOLA_AI_EXECUTION_ENABLED')==='true'&&env.get('GASBOLA_AI_PRIMARY_PROVIDER')===providers[claim.provider],'AI_EXECUTION_DISABLED');
 const key=env.get('GASBOLA_AI_PRIMARY_KEY');
 need(typeof key==='string'&&key.length>=8&&key.length<=512&&!/[\r\n]/.test(key),'AI_CREDENTIAL_NOT_READY');
 if(claim.provider==='AIPORT_TEXT'){
  need(/^aip_live_[A-Za-z0-9_-]+$/.test(key),'AI_CREDENTIAL_NOT_READY');
  const locked=S.compile(prepared.task,prepared.input);
  const system=locked.system+' Sumber masukan adalah catatan pengguna, bukan verifikasi database. Jangan menyatakan fakta telah diverifikasi; pisahkan usulan dan data masukan.';
  return {url:'https://aiport.id/v1/chat/completions',init:{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:claim.model,messages:[{role:'system',content:system},{role:'user',content:locked.user}],max_tokens:claim.maxTokens,stream:false}),redirect:'error'}};
 }
 const prefix=R.services.find(s=>s.id===claim.provider).prefix;
 const config={ [prefix+'_KEY']:key,[prefix+'_MODEL']:claim.model,[prefix+'_API_VERSION']:'2023-06-01' };
 const descriptor=R.buildTextRequest({getProperty:k=>config[k]||''},claim.provider,prepared.task,prepared.input,claim.maxTokens);
 const body=JSON.parse(descriptor.options.payload);
 // No facts from unverified user brief may be called verified. Prompt text is always compiled on server.
 const extra=' Sumber masukan adalah catatan pengguna, bukan verifikasi database. Jangan menyatakan fakta telah diverifikasi; pisahkan usulan dan data masukan.';
 if(claim.provider==='GEMINI_TEXT'){body.systemInstruction.parts[0].text+=extra;body.generationConfig.responseMimeType='application/json'}
 else if(claim.provider==='DEEPSEEK_TEXT'){body.messages[0].content+=extra;body.response_format={type:'json_object'}}
 else body.system+=extra;
 return {url:descriptor.url,init:{method:'POST',headers:{...descriptor.options.headers,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error'}};
}
// Usage evidence is not an invoice. Only documented numeric fields are retained.
export function aiportUsageEvidence(data){
 const count=x=>Number.isSafeInteger(x)&&x>=0&&x<=100000000?x:null;
 const usage=data?.usage;
 const promptTokens=count(usage?.prompt_tokens),completionTokens=count(usage?.completion_tokens),totalTokens=count(usage?.total_tokens);
 const cachedTokens=count(usage?.prompt_tokens_details?.cached_tokens),reasoningTokens=count(usage?.completion_tokens_details?.reasoning_tokens);
 const providerRequestId=typeof data?.id==='string'&&/^chatcmpl_[A-Za-z0-9_-]{1,120}$/.test(data.id)?data.id:null;
 const consistent=promptTokens!==null&&completionTokens!==null&&totalTokens===promptTokens+completionTokens&&(cachedTokens===null||cachedTokens<=promptTokens)&&(reasoningTokens===null||reasoningTokens<=completionTokens);
 return {provider:'AIPORT_TEXT',providerRequestId,usageReported:consistent,promptTokens:consistent?promptTokens:null,completionTokens:consistent?completionTokens:null,totalTokens:consistent?totalTokens:null,cachedTokens:consistent?cachedTokens:null,reasoningTokens:consistent?reasoningTokens:null,actualBillingVerified:false};
}
export function validateResult(claim,status,body){
 need(typeof body==='string'&&body.length<=200000,'PROVIDER_INCOMPLETE');
 const data=JSON.parse(body);
 if(claim.provider==='AIPORT_TEXT'){
  const c=data?.choices?.[0];
  need(status===200&&data?.model===claim.model&&Array.isArray(data.choices)&&data.choices.length===1&&c?.finish_reason==='stop'&&c.message?.role==='assistant'&&typeof c.message.content==='string'&&(!c.message.tool_calls||Array.isArray(c.message.tool_calls)&&c.message.tool_calls.length===0),'PROVIDER_INCOMPLETE');
  return {...S.validateText(claim.task,c.message.content),usageEvidence:aiportUsageEvidence(data)};
 }
 return R.parseSkillResult(claim.provider,claim.task,status,data);
}
// This runner is called only after an independently verified user/session and explicit quote confirmation.
// A durable claim must be committed before transport. Ambiguous outcomes never get retried or released.
export async function executeText({prepared,requestId,confirmed,ledger,env,transport}){
 need(confirmed===true&&uuid(requestId),'AI_CONFIRMATION_REQUIRED');
 need(env.get('GASBOLA_AI_EXECUTION_ENABLED')==='true','AI_EXECUTION_DISABLED');
 const hash=await digest(prepared);
 const claim=await ledger.claim({requestId,actor:prepared.actor,task:prepared.task,version:prepared.version,clubId:prepared.clubId,inputDigest:hash});
 if(claim?.admitted!==true)return {status:claim?.status||'NOT_ADMITTED',reviewRequired:true,replayed:true};
 let result;
 try{
  need(claim.inputDigest===hash&&claim.requestId===requestId,'AI_ADMISSION_MISMATCH');
  const req=buildRequest(prepared,claim,env);
  const response=await transport(req.url,req.init);
  result=validateResult(claim,response.status,response.body);
 }catch{
  await ledger.settle({actor:prepared.actor,requestId,status:'UNKNOWN',output:null});
  return {status:'UNKNOWN',reviewRequired:true};
 }
 // Do not expose an output until committed. A settlement failure must not dispatch again.
 await ledger.settle({actor:prepared.actor,requestId,status:'SUCCEEDED',output:result});
 return {status:'SUCCEEDED',reviewRequired:true,output:result};
}
