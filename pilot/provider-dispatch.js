/* Provider dispatch admission ledger. Server-only; no public route or automatic retry. */
(function(root){'use strict';
const C=typeof module==='object'&&module.exports?require('./ai-credit-store'):root.GBAICreditStore;
const L=typeof module==='object'&&module.exports?require('./credit-journal'):root.GBCreditJournal;
const R=typeof module==='object'&&module.exports?require('./integration-registry'):root.GBIntegrationRegistry;
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)},clone=x=>JSON.parse(JSON.stringify(x)),exact=(o,k)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x)),id=x=>typeof x==='string'&&/^[A-Za-z0-9._:-]{1,100}$/.test(x)&&!['__proto__','prototype','constructor'].includes(x),num=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const connectors=['GEMINI_TEXT','DEEPSEEK_TEXT','CLAUDE_TEXT'],rows=s=>s.aiDispatchAdmissions===undefined?[]:s.aiDispatchAdmissions,KEY='GB_AI_DISPATCH_POLICY_V1';
function policy(props){try{
 const p=JSON.parse(props.getProperty(KEY)||'null');need(exact(p,['dailyEstimatedIdr','providers'])&&num(p.dailyEstimatedIdr,1,1000000)&&Array.isArray(p.providers)&&p.providers.length>=1&&p.providers.length<=3,'DISPATCH_POLICY');
 const seen=new Set();for(const x of p.providers){need(exact(x,['connector','dailyCalls','estimatedIdrPerCall'])&&connectors.includes(x.connector)&&!seen.has(x.connector)&&num(x.dailyCalls,1,100)&&num(x.estimatedIdrPerCall,1,p.dailyEstimatedIdr),'DISPATCH_POLICY');seen.add(x.connector)}
 return p
 }catch{throw Error('DISPATCH_POLICY')}}
function inspect(s){try{
 const all=rows(s);need(C.inspect(s)&&Array.isArray(all)&&all.length<=100&&JSON.stringify(all).length<=60000,'DISPATCH_INTEGRITY');const jobs=new Set(),quotes=new Map((s.aiQuoteReceipts||[]).map(x=>[x.quote.id,x.quote])),accounts=new Map((s.aiCreditAccounts||[]).map(x=>[x.account,L.replay(x.journal,x.account)]));
 for(const x of all){need(exact(x,['jobId','account','quoteId','connector','day','at','estimatedIdr'])&&id(x.jobId)&&id(x.account)&&id(x.quoteId)&&!jobs.has(x.jobId)&&connectors.includes(x.connector)&&typeof x.at==='string'&&Number.isFinite(Date.parse(x.at))&&new Date(x.at).toISOString()===x.at&&x.day===x.at.slice(0,10)&&num(x.estimatedIdr,1,1000000),'DISPATCH_INTEGRITY');jobs.add(x.jobId);
 const q=quotes.get(x.quoteId),j=accounts.get(x.account)?.jobs[x.jobId];need(q&&j&&q.account===x.account&&q.connector===x.connector&&j.quoteId===x.quoteId&&j.connector===x.connector&&['RUNNING','UNKNOWN','SUCCEEDED','RELEASED'].includes(j.status),'DISPATCH_INTEGRITY')
 }return true}catch{return false}}
function prepare(s,account,jobId,props,docCfg,ctx){
 need(inspect(s),'DISPATCH_INTEGRITY');need(!rows(s).some(x=>x.jobId===jobId),'INVALID_STATE');need(rows(s).length<100,'DISPATCH_CAPACITY');
 const p=policy(props),at=new Date(ctx.now).toISOString(),day=at.slice(0,10),stage=clone(s),auth={trusted:true,role:'JOB_WORKER',account,jobId};
 const job=C.claim(stage,account,jobId,auth,props,docCfg,ctx),q=job.quote,limit=p.providers.find(x=>x.connector===q.connector);need(limit,'DISPATCH_POLICY');
 const today=rows(s).filter(x=>x.day===day);need(today.filter(x=>x.connector===q.connector).length<limit.dailyCalls&&today.reduce((n,x)=>n+x.estimatedIdr,0)+limit.estimatedIdrPerCall<=p.dailyEstimatedIdr,'DISPATCH_BUDGET');
 // Build using same frozen property snapshot as claim, never return to client or log.
 const request=R.buildTextRequest(props,q.connector,q.task,job.structuredInput,q.maxTokens);
 stage.aiDispatchAdmissions=[...rows(stage),{jobId,account,quoteId:q.id,connector:q.connector,day,at,estimatedIdr:limit.estimatedIdrPerCall}];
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
function summary(s,props,now){need(inspect(s),'DISPATCH_INTEGRITY');const today=rows(s).filter(x=>x.day===new Date(now).toISOString().slice(0,10));let p=null;try{p=policy(props)}catch{}return {configured:!!p,live:false,dayBasis:'UTC',dailyEstimatedIdr:p?.dailyEstimatedIdr||0,admittedEstimatedIdr:today.reduce((n,x)=>n+x.estimatedIdr,0),providers:connectors.map(connector=>({connector,admitted:today.filter(x=>x.connector===connector).length,dailyCalls:p?.providers.find(x=>x.connector===connector)?.dailyCalls||0})),actualBillingVerified:false}}
const api=Object.freeze({inspect,prepare,result,unknown,summary,KEY});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBProviderDispatch=api;
})(globalThis);
