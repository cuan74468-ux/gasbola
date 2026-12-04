/* GASBOLA integration contract. Preparation is not activation; no network I/O here. */
(function(root){'use strict';
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)};
const freeze=x=>Object.freeze(x);
const services=freeze([
 ['GEMINI_TEXT','Gemini','TEXT','GB_INT_GEMINI_TEXT','ADAPTER'],
 ['DEEPSEEK_TEXT','DeepSeek','TEXT','GB_INT_DEEPSEEK_TEXT','ADAPTER'],
 ['CLAUDE_TEXT','Claude','TEXT','GB_INT_CLAUDE_TEXT','ADAPTER'],
 ['GEMINI_IMAGE','Gemini Image','IMAGE','GB_INT_GEMINI_IMAGE','PLANNED'],
 ['VEO_VIDEO','Veo','VIDEO','GB_INT_VEO_VIDEO','PLANNED'],
 ['DANA_MERCHANT','DANA Bisnis','PAYMENT','GB_INT_DANA_MERCHANT','PLANNED'],
 ['QRIS_PROVIDER','QRIS provider','PAYMENT','GB_INT_QRIS_PROVIDER','PLANNED'],
 ['WHATSAPP','WhatsApp Business','NOTIFICATION','GB_INT_WHATSAPP','PLANNED'],
 ['ASSET_STORAGE','Private asset storage','STORAGE','GB_INT_ASSET_STORAGE','PLANNED'],
 ['PUBLISHING','Publishing provider','PUBLISHING','GB_INT_PUBLISHING','PLANNED']
].map(([id,name,capability,prefix,implementation])=>freeze({id,name,capability,prefix,implementation})));
const tasks=freeze([
 ['club.announcement','TEXT','Pengumuman klub'],['sponsor.proposal','TEXT','Draf proposal sponsor'],
 ['sponsor.contract','TEXT','Draf perjanjian untuk review manusia'],['recruitment.caption','TEXT','Caption rekrutmen'],
 ['media.caption','TEXT','Caption publikasi'],['report.narrative','TEXT','Narasi laporan faktual'],
 ['identity.photo','IMAGE','Foto profil'],['identity.logo','IMAGE','Logo klub'],['media.poster','IMAGE','Poster'],
 ['media.video','VIDEO','Video promosi']
].map(([id,capability,label])=>freeze({id,capability,label})));
function get(id){const s=services.find(x=>x.id===id);need(s,'UNKNOWN_CONNECTOR');return s}
function task(id){const t=tasks.find(x=>x.id===id);need(t,'UNKNOWN_TASK');return t}
const modelValid=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(x);
const geminiModelValid=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(x);
const bounded=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
function config(props,id){
 const s=get(id),p=s.prefix,read=k=>props.getProperty(p+'_'+k)||'',model=read('MODEL'),key=read('KEY'),apiVersion=read('API_VERSION'),workspace=read('WORKSPACE');
 const validModel=(id==='GEMINI_TEXT'?geminiModelValid:modelValid)(model);
 return {service:s,model,key,apiVersion,workspace,configured:bounded(key,512)&&validModel&&(id!=='CLAUDE_TEXT'||['2023-06-01','2026-10-21'].includes(apiVersion))&&(!workspace||/^wrkspc_[A-Za-z0-9]{4,80}$/.test(workspace))};
}
const POLICY_KEY='GB_INT_TASK_POLICIES_V1';
function policyEntry(x){
 need(x&&Object.keys(x).length===4&&typeof x.task==='string'&&typeof x.connector==='string'&&Number.isSafeInteger(x.credits)&&x.credits>=1&&x.credits<=10000&&Number.isSafeInteger(x.maxTokens)&&x.maxTokens>=64&&x.maxTokens<=2048,'INVALID_INPUT');
 const t=task(x.task),s=get(x.connector);need(t.capability==='TEXT'&&s.capability===t.capability&&s.implementation==='ADAPTER','CONNECTOR_NOT_READY');
 return {task:t.id,connector:s.id,credits:x.credits,maxTokens:x.maxTokens}
}
function readPolicy(props){
 const raw=props.getProperty(POLICY_KEY);if(!raw)return {rev:0,entries:[],audit:[]};
 try{need(raw.length<=8000,'POLICY_INTEGRITY');const p=JSON.parse(raw);need(p&&Number.isSafeInteger(p.rev)&&p.rev>=0&&Array.isArray(p.entries)&&p.entries.length<=tasks.length&&Array.isArray(p.audit)&&p.audit.length<=20,'POLICY_INTEGRITY');
 const entries=p.entries.map(policyEntry);need(new Set(entries.map(e=>e.task)).size===entries.length,'POLICY_INTEGRITY');
 const audit=p.audit.map(a=>{need(a&&typeof a.at==='string'&&a.at.length<=40&&typeof a.actor==='string'&&/^[A-Za-z0-9_-]{20,100}$/.test(a.actor)&&Number.isSafeInteger(a.rev)&&a.rev>0&&a.rev<=p.rev&&typeof a.requestId==='string'&&/^[a-f0-9-]{36}$/i.test(a.requestId),'POLICY_INTEGRITY');return {at:a.at,actor:a.actor,rev:a.rev,requestId:a.requestId,entry:policyEntry(a.entry)}});
 need(new Set(audit.map(a=>a.requestId)).size===audit.length,'POLICY_INTEGRITY');return {rev:p.rev,entries,audit}
 }catch{throw Error('POLICY_INTEGRITY')}
}
function preparePolicy(props,req,authority){
 need(authority?.trusted===true&&authority.admin===true&&typeof authority.actor==='string'&&/^[A-Za-z0-9_-]{20,100}$/.test(authority.actor)&&typeof authority.at==='string'&&authority.at.length<=40,'FORBIDDEN');
 need(req&&Object.keys(req).length===3&&Number.isSafeInteger(req.rev)&&typeof req.requestId==='string'&&/^[a-f0-9-]{36}$/i.test(req.requestId),'INVALID_INPUT');
 const next=policyEntry(req.entry),p=readPolicy(props),prior=p.audit.find(a=>a.requestId===req.requestId);
 if(prior){need(prior.actor===authority.actor&&JSON.stringify(prior.entry)===JSON.stringify(next),'REQUEST_CONFLICT');return {policy:p,replayed:true}}
 need(req.rev===p.rev,'STALE');need(p.rev<Number.MAX_SAFE_INTEGER,'POLICY_INTEGRITY');
 const q={rev:p.rev+1,entries:[...p.entries.filter(e=>e.task!==next.task),next],audit:[...p.audit,{at:authority.at,actor:authority.actor,rev:p.rev+1,requestId:req.requestId,entry:next}].slice(-20)};
 need(JSON.stringify(q).length<=8000,'POLICY_INTEGRITY');return {policy:q,replayed:false}
}
function adminView(props){
 const p=readPolicy(props);return {executionEnabled:false,mode:'PREPARATION_ONLY',policyRev:p.rev,policyLastChange:p.audit.at(-1)?.at||null,services:services.map(s=>{
 const c=config(props,s.id);return {id:s.id,name:s.name,capability:s.capability,implementation:s.implementation,propertyPrefix:s.prefix,hasCredential:bounded(c.key,512),model:c.model&&(s.capability==='TEXT')&&modelValid(c.model)?c.model:'',configReady:s.implementation==='ADAPTER'&&c.configured,live:false};
 }),tasks:tasks.map(t=>{const policy=p.entries.find(x=>x.task===t.id);return {...t,enabled:false,priceConfigured:!!policy,policy:policy||null}})};
}
const instructions=freeze({
 'club.announcement':'Tulis pengumuman klub yang jelas.',
 'sponsor.proposal':'Susun draf proposal sponsor dari fakta dan manfaat yang diberikan. Tandai informasi yang belum disepakati.',
 'sponsor.contract':'Susun draf perjanjian untuk diperiksa pihak terkait dan penasihat hukum. Jangan menyatakan sudah disepakati.',
 'recruitment.caption':'Susun caption rekrutmen dari ketentuan yang diberikan.',
 'media.caption':'Susun caption publikasi klub.',
 'report.narrative':'Susun narasi laporan dari angka yang diberikan; jangan menghitung atau menambah fakta yang tidak tersedia.'
});
function buildTextRequest(props,connectorId,taskId,brief,maxTokens){
 const c=config(props,connectorId),t=task(taskId);need(c.service.implementation==='ADAPTER'&&c.service.capability==='TEXT'&&t.capability==='TEXT'&&c.configured,'CONNECTOR_NOT_READY');
 need(bounded(brief,4000)&&Number.isSafeInteger(maxTokens)&&maxTokens>=64&&maxTokens<=2048);
 const system='Bahasa Indonesia. '+instructions[taskId]+' Hanya gunakan fakta input; jangan mengarang statistik, sponsor, persetujuan atau pembayaran. Output draf teks untuk review manusia.';
 let url,headers,body;
 if(connectorId==='GEMINI_TEXT'){url='https://generativelanguage.googleapis.com/v1beta/models/'+c.model+':generateContent';headers={'x-goog-api-key':c.key};body={systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:brief}]}],generationConfig:{maxOutputTokens:maxTokens}}}
 else if(connectorId==='DEEPSEEK_TEXT'){url='https://api.deepseek.com/chat/completions';headers={Authorization:'Bearer '+c.key};body={model:c.model,messages:[{role:'system',content:system},{role:'user',content:brief}],max_tokens:maxTokens,stream:false}}
 else if(connectorId==='CLAUDE_TEXT'){url='https://api.anthropic.com/v1/messages';headers={Authorization:'Bearer '+c.key,'anthropic-version':c.apiVersion};if(c.workspace)headers['anthropic-workspace-id']=c.workspace;body={model:c.model,system,messages:[{role:'user',content:brief}],max_tokens:maxTokens}}
 else throw Error('UNKNOWN_CONNECTOR');
 // Server-only descriptor: never return or log it. Execution adapter is not connected.
 return {url,options:{method:'post',contentType:'application/json',headers,payload:JSON.stringify(body),muteHttpExceptions:true,followRedirects:false,validateHttpsCertificates:true}};
}
function parseText(id,status,data){
 need(status===200&&data&&typeof data==='object','PROVIDER_ERROR');let result;
 if(id==='GEMINI_TEXT'){const c=data.candidates?.[0];need(c?.finishReason==='STOP','PROVIDER_INCOMPLETE');result=c.content?.parts?.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('\n')}
 else if(id==='DEEPSEEK_TEXT'){const c=data.choices?.[0];need(c?.finish_reason==='stop','PROVIDER_INCOMPLETE');result=c.message?.content}
 else if(id==='CLAUDE_TEXT'){need(data.stop_reason==='end_turn'||data.stop_reason==='stop_sequence','PROVIDER_INCOMPLETE');result=data.content?.filter(p=>p.type==='text'&&typeof p.text==='string').map(p=>p.text).join('\n')}
 else throw Error('UNKNOWN_CONNECTOR');
 need(bounded(result,12000),'PROVIDER_INCOMPLETE');return result.trim()
}
const api=freeze({services,tasks,adminView,buildTextRequest,parseText,preparePolicy,POLICY_KEY});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBIntegrationRegistry=api;
})(globalThis);
