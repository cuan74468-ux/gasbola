/* Provider dispatch admission ledger. Server-only; no public route or automatic retry. */
(function(root){'use strict';
const C=typeof module==='object'&&module.exports?require('./ai-credit-store'):root.GBAICreditStore;
const L=typeof module==='object'&&module.exports?require('./credit-journal'):root.GBCreditJournal;
const R=typeof module==='object'&&module.exports?require('./integration-registry'):root.GBIntegrationRegistry;
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)},clone=x=>JSON.parse(JSON.stringify(x)),exact=(o,k)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x)),id=x=>typeof x==='string'&&/^[A-Za-z0-9._:-]{1,100}$/.test(x)&&!['__proto__','prototype','constructor'].includes(x),num=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const connectors=['GEMINI_TEXT','DEEPSEEK_TEXT','CLAUDE_TEXT'],budgetConnectors=[...connectors,'GEMINI_IMAGE','FLUX_IMAGE','SEEDREAM_IMAGE','GEMINI_OMNI_VIDEO','SEEDANCE_VIDEO'],rows=s=>s.aiDispatchAdmissions===undefined?[]:s.aiDispatchAdmissions,KEY='GB_AI_DISPATCH_POLICY_V1';
function validatePolicy(p){
 need(exact(p,['dailyEstimatedIdr','providers'])&&num(p.dailyEstimatedIdr,1,1000000)&&Array.isArray(p.providers)&&p.providers.length>=1&&p.providers.length<=budgetConnectors.length,'DISPATCH_POLICY');
 const seen=new Set();for(const x of p.providers){need(exact(x,['connector','dailyCalls','estimatedIdrPerCall'])&&budgetConnectors.includes(x.connector)&&!seen.has(x.connector)&&num(x.dailyCalls,1,100)&&num(x.estimatedIdrPerCall,1,p.dailyEstimatedIdr),'DISPATCH_POLICY');seen.add(x.connector)}
 return {dailyEstimatedIdr:p.dailyEstimatedIdr,providers:p.providers.map(x=>({connector:x.connector,dailyCalls:x.dailyCalls,estimatedIdrPerCall:x.estimatedIdrPerCall}))}
}
function envelope(props){try{const raw=props.getProperty(KEY);if(!raw)return {rev:0,policy:null,audit:[]};need(raw.length<=8000,'DISPATCH_POLICY');const p=JSON.parse(raw);if(exact(p,['dailyEstimatedIdr','providers']))return {rev:0,policy:validatePolicy(p),audit:[]};need(exact(p,['rev','policy','audit'])&&num(p.rev,1,Number.MAX_SAFE_INTEGER)&&Array.isArray(p.audit)&&p.audit.length>=1&&p.audit.length<=20,'DISPATCH_POLICY');const ids=new Set();let last=0;for(const a of p.audit){need(exact(a,['rev','actor','requestId','at','policy'])&&num(a.rev,1,p.rev)&&a.rev>last&&typeof a.actor==='string'&&/^[A-Za-z0-9_-]{20,100}$/.test(a.actor)&&typeof a.requestId==='string'&&/^[a-f0-9-]{36}$/i.test(a.requestId)&&!ids.has(a.requestId)&&typeof a.at==='string'&&Number.isFinite(Date.parse(a.at)),'DISPATCH_POLICY');ids.add(a.requestId);last=a.rev;validatePolicy(a.policy)}const q=validatePolicy(p.policy);need(last===p.rev&&JSON.stringify(q)===JSON.stringify(validatePolicy(p.audit.at(-1).policy)),'DISPATCH_POLICY');return {rev:p.rev,policy:q,audit:p.audit}}catch{throw Error('DISPATCH_POLICY')}}
function policy(props){const p=envelope(props).policy;need(p,'DISPATCH_POLICY');return p}
function configure(props,req,auth){need(auth?.trusted===true&&auth.admin===true&&typeof auth.actor==='string'&&/^[A-Za-z0-9_-]{20,100}$/.test(auth.actor)&&typeof auth.at==='string'&&Number.isFinite(Date.parse(auth.at)),'FORBIDDEN');need(exact(req,['rev','requestId','policy'])&&num(req.rev,0,Number.MAX_SAFE_INTEGER)&&typeof req.requestId==='string'&&/^[a-f0-9-]{36}$/i.test(req.requestId),'INVALID_INPUT');need(props.getProperty('GB_AI_PROVIDER_DISPATCH_ENABLED')!=='true','ACTION_DENIED');const current=envelope(props),p=validatePolicy(req.policy),prior=current.audit.find(x=>x.requestId===req.requestId);if(prior){need(prior.actor===auth.actor&&JSON.stringify(validatePolicy(prior.policy))===JSON.stringify(p),'REQUEST_CONFLICT');return {envelope:current,replayed:true}}need(req.rev===current.rev&&current.rev<Number.MAX_SAFE_INTEGER,'STALE');const rev=current.rev+1;const next={rev,policy:p,audit:[...current.audit,{rev,actor:auth.actor,requestId:req.requestId,at:auth.at,policy:p}].slice(-20)};need(JSON.stringify(next).length<=8000,'DISPATCH_POLICY');return {envelope:next,replayed:false}}

function inspect(s){try{
 const all=rows(s);need(C.inspect(s)&&Array.isArray(all)&&all.length<=100&&JSON.stringify(all).length<=60000,'DISPATCH_INTEGRITY');const jobs=new Set(),quotes=new Map((s.aiQuoteReceipts||[]).map(x=>[x.quote.id,x.quote])),accounts=new Map((s.aiCreditAccounts||[]).map(x=>[x.account,L.replay(x.journal,x.account)]));
 for(const x of all){need(exact(x,['jobId','account','quoteId','connector','day','at','estimatedIdr'])&&id(x.jobId)&&id(x.account)&&id(x.quoteId)&&!jobs.has(x.jobId)&&connectors.includes(x.connector)&&typeof x.at==='string'&&Number.isFinite(Date.parse(x.at))&&new Date(x.at).toISOString()===x.at&&x.day===x.at.slice(0,10)&&num(x.estimatedIdr,1,1000000),'DISPATCH_INTEGRITY');jobs.add(x.jobId);
 const q=quotes.get(x.quoteId),j=accounts.get(x.account)?.jobs[x.jobId];need(q&&j&&q.account===x.account&&q.connector===x.connector&&j.quoteId===x.quoteId&&j.connector===x.connector&&['RUNNING','UNKNOWN','SUCCEEDED','RELEASED'].includes(j.status),'DISPATCH_INTEGRITY')
 }return true}catch{return false}}
// One shared estimated ceiling; this check alone does not record an admission.
function checkBudget(s,props,connector,now){
 need(inspect(s)&&Number.isSafeInteger(now)&&budgetConnectors.includes(connector),'DISPATCH_INTEGRITY');
 const p=policy(props),day=new Date(now).toISOString().slice(0,10),limit=p.providers.find(x=>x.connector===connector);need(limit,'DISPATCH_POLICY');
 const today=rows(s).filter(x=>x.day===day),used=today.reduce((n,x)=>n+x.estimatedIdr,0);
 need(today.filter(x=>x.connector===connector).length<limit.dailyCalls&&used+limit.estimatedIdrPerCall<=p.dailyEstimatedIdr,'DISPATCH_BUDGET');
 return {day,estimatedIdr:limit.estimatedIdrPerCall,remainingEstimatedIdr:p.dailyEstimatedIdr-used-limit.estimatedIdrPerCall,admissionRecorded:false,actualBillingVerified:false}
}
function prepare(s,account,jobId,props,docCfg,ctx){
 need(inspect(s),'DISPATCH_INTEGRITY');need(!rows(s).some(x=>x.jobId===jobId),'INVALID_STATE');need(rows(s).length<100,'DISPATCH_CAPACITY');
 const at=new Date(ctx.now).toISOString(),stage=clone(s),auth={trusted:true,role:'JOB_WORKER',account,jobId};
 const job=C.claim(stage,account,jobId,auth,props,docCfg,ctx),q=job.quote,limit=checkBudget(s,props,q.connector,ctx.now),day=limit.day;
 // Build using same frozen property snapshot as claim, never return to client or log.
 const request=R.buildTextRequest(props,q.connector,q.task,job.structuredInput,q.maxTokens);
 stage.aiDispatchAdmissions=[...rows(stage),{jobId,account,quoteId:q.id,connector:q.connector,day,at,estimatedIdr:limit.estimatedIdr}];
 need(inspect(stage),'DISPATCH_INTEGRITY');return {state:stage,request,task:q.task,connector:q.connector}
}
function result(s,account,jobId,status,body,ctx){
 need(inspect(s),'DISPATCH_INTEGRITY');const x=rows(s).find(x=>x.account===account&&x.jobId===jobId);need(x,'FORBIDDEN');
 const q=(s.aiQuoteReceipts||[]).find(v=>v.quote.id===x.quoteId)?.quote;need(q,'DISPATCH_INTEGRITY');
 need(typeof body==='string'&&body.length<=200000,'PROVIDER_INCOMPLETE');
 const draft=R.parseSkillResult(x.connector,q.task,status,JSON.parse(body));
 const evidence='response:'+ctx.digest(body);need(id(evidence),'DISPATCH_INTEGRITY');
 return C.finish(s,account,jobId,{trusted:true,role:'JOB_WORKER',account,jobId,verifiedReference:evidence},JSON.stringify(draft.sections),ctx)
}
function unknown(s,account,jobId,ctx){need(inspect(s)&&rows(s).some(x=>x.account===account&&x.jobId===jobId),'DISPATCH_INTEGRITY');return C.markUnknown(s,account,jobId,{trusted:true,role:'JOB_WORKER',account,jobId},ctx)}
function summary(s,props,now){need(inspect(s),'DISPATCH_INTEGRITY');const today=rows(s).filter(x=>x.day===new Date(now).toISOString().slice(0,10));let p=null;try{p=policy(props)}catch{}return {configured:!!p,live:false,dayBasis:'UTC',dailyEstimatedIdr:p?.dailyEstimatedIdr||0,admittedEstimatedIdr:today.reduce((n,x)=>n+x.estimatedIdr,0),providers:budgetConnectors.map(connector=>({connector,executionPrepared:connectors.includes(connector),admitted:today.filter(x=>x.connector===connector).length,dailyCalls:p?.providers.find(x=>x.connector===connector)?.dailyCalls||0})),actualBillingVerified:false}}
function operations(s,props,now){
 need(inspect(s),'DISPATCH_INTEGRITY');const totals={RESERVED:0,RUNNING:0,UNKNOWN:0,SUCCEEDED:0,RELEASED:0},attention=[],admitted=new Set(rows(s).map(x=>x.jobId)),quotes=new Map((s.aiQuoteReceipts||[]).map(x=>[x.quote.id,x.quote]));
 for(const row of s.aiCreditAccounts||[]){const v=L.replay(row.journal,row.account);for(const j of Object.values(v.jobs)){totals[j.status]++;const visual=(s.visualJobs||[]).find(x=>x.id===j.quoteId),expiry=visual?Date.parse(visual.expiresAt):quotes.get(j.quoteId)?.expiresAt;
 const expired=j.status==='RESERVED'&&expiry<=now&&!admitted.has(j.jobId)&&(!visual||visual.status==='PREPARED'&&visual.providerJobId===null&&visual.outputVersionId===null&&!(s.privateMediaIntents||[]).some(x=>x.assetId===j.jobId));if(expired||['RUNNING','UNKNOWN'].includes(j.status))attention.push({jobId:j.jobId,task:j.task,connector:j.connector,status:j.status,amount:j.amount,admitted:admitted.has(j.jobId),expired:!!expired})}}
 let config=null,policyError=false;try{config=envelope(props)}catch{policyError=true}
 return {budget:summary(s,props,now),budgetRevision:config?.rev??null,budgetPolicy:config?.policy??null,policyError,dispatchGateEnabled:props.getProperty('GB_AI_PROVIDER_DISPATCH_ENABLED')==='true',recoveryEnabled:props.getProperty('GB_AI_RECOVERY_ENABLED')==='true',counts:totals,attention,capacity:{admissions:rows(s).length,maxAdmissions:100,outputs:(s.aiJobOutputs||[]).length,maxOutputs:20},actualBillingVerified:false}
}
const api=Object.freeze({inspect,prepare,result,unknown,summary,operations,configure,checkBudget,KEY});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBProviderDispatch=api;
})(globalThis);
