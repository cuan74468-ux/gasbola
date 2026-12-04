/* Bounded persistent AI credit journal, separate from club cash. No public grant or worker route. */
(function(root){'use strict';
const C=typeof module==='object'&&module.exports?require('./credit-journal'):root.GBCreditJournal;
const Q=typeof module==='object'&&module.exports?require('./ai-quote-store'):root.GBAIQuoteStore;
const S=typeof module==='object'&&module.exports?require('./ai-skills'):root.GBAISkills;
const D=typeof module==='object'&&module.exports?require('./document-store'):root.GBDocumentStore;
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)},copy=x=>JSON.parse(JSON.stringify(x)),id=x=>typeof x==='string'&&/^[A-Za-z0-9._:-]{1,100}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x),reqId=x=>typeof x==='string'&&/^[A-Za-z0-9-]{16,100}$/.test(x),rows=s=>s.aiCreditAccounts===undefined?[]:s.aiCreditAccounts;
const shapes={GRANT:['amount','reference'],RESERVE:['jobId','quoteId','task','clubId','connector','amount','inputDigest'],START:['jobId'],UNKNOWN:['jobId'],CAPTURE:['jobId','outputRef','evidenceRef'],RELEASE:['jobId','evidenceRef']};
function exact(o,k){return !!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x))}
const visualEngine=()=>typeof module==='object'&&module.exports?require('./visual-jobs'):root.GBVisualJobs;
const visualJob=(s,id)=>(s.visualJobs||[]).find(j=>j.id===id);
function visualQuote(j){return {id:j.id,account:j.account,clubId:j.clubId,task:j.task,connector:j.connector,amount:j.credits,inputDigest:j.inputDigest,expiresAt:Date.parse(j.expiresAt)}}
function inspect(s){try{
 const all=rows(s);need(Q.inspect(s)&&Array.isArray(all)&&all.length<=40&&JSON.stringify(all).length<=120000,'LEDGER_INTEGRITY');
 const outputs=s.aiJobOutputs===undefined?[]:s.aiJobOutputs;need(Array.isArray(outputs)&&outputs.length<=20&&JSON.stringify(outputs).length<=280100,'LEDGER_INTEGRITY');const outputMap=new Map(),captured=new Set();let pending=0,future=0;
 for(const o of outputs){need(exact(o,['id','account','jobId','clubId','task','evidenceRef','draft'])&&id(o.id)&&id(o.account)&&id(o.jobId)&&id(o.clubId)&&id(o.evidenceRef)&&!outputMap.has(o.id)&&JSON.stringify(o).length<=14000,'LEDGER_INTEGRITY');const normalized=S.validateText(o.task,JSON.stringify(o.draft?.sections));need(JSON.stringify(normalized)===JSON.stringify(o.draft),'LEDGER_INTEGRITY');outputMap.set(o.id,o)}
 const accounts=new Set(),references=new Set(),jobs=new Set(),events=new Set(),usedQuotes=new Set(),quotes=new Map((s.aiQuoteReceipts||[]).map(x=>[x.quote.id,x.quote]));let count=0;
 for(const row of all){
  need(exact(row,['account','journal'])&&id(row.account)&&!accounts.has(row.account)&&exact(row.journal,['events'])&&Array.isArray(row.journal.events)&&row.journal.events.length>=1&&row.journal.events.length<=150,'LEDGER_INTEGRITY');accounts.add(row.account);count+=row.journal.events.length;need(count<=400,'LEDGER_CAPACITY');
  for(const e of row.journal.events){
   need(exact(e,['account','id','requestId','at','type','payload'])&&Object.hasOwn(shapes,e.type)&&exact(e.payload,shapes[e.type])&&!events.has(e.id),'LEDGER_INTEGRITY');events.add(e.id);
   const p=e.payload;
   if(e.type==='GRANT'){need(!references.has(p.reference),'LEDGER_INTEGRITY');references.add(p.reference)}
   if(e.type==='RESERVE'){
    const visual=visualJob(s,p.quoteId);need(!visual||!quotes.has(p.quoteId),'LEDGER_INTEGRITY');
    const q=visual?visualQuote(visual):quotes.get(p.quoteId);need(!visual||p.jobId===visual.id,'LEDGER_INTEGRITY');need(q&&q.account===row.account&&q.clubId===p.clubId&&q.task===p.task&&q.connector===p.connector&&q.amount===p.amount&&q.inputDigest===p.inputDigest&&!jobs.has(p.jobId)&&!usedQuotes.has(p.quoteId),'LEDGER_INTEGRITY');
    jobs.add(p.jobId);usedQuotes.add(p.quoteId);
   }
  }
  const v=C.replay(row.journal,row.account);let per=0;
  for(const j of Object.values(v.jobs)){const visual=visualJob(s,j.quoteId);if(visual)need((j.status==='RESERVED'&&visual.status==='PREPARED')||(j.status==='RELEASED'&&visual.status==='CANCELLED'),'LEDGER_INTEGRITY');if(['RESERVED','RUNNING','UNKNOWN'].includes(j.status)){pending++;per+=j.status==='RESERVED'?3:j.status==='RUNNING'?2:1}if(j.status==='SUCCEEDED'){const o=outputMap.get(j.outputRef),e=row.journal.events.find(e=>e.type==='CAPTURE'&&e.payload.jobId===j.jobId);need(o&&o.account===row.account&&o.jobId===j.jobId&&o.clubId===j.clubId&&o.task===j.task&&o.evidenceRef===e?.payload.evidenceRef&&!captured.has(o.id),'LEDGER_INTEGRITY');captured.add(o.id)}}
  need(row.journal.events.length+per<=150,'LEDGER_CAPACITY');future+=per;
 }need(count+future<=400&&pending+outputs.length<=20&&captured.size===outputs.length&&JSON.stringify(all).length+future*1100<=120000,'LEDGER_CAPACITY');return true}catch{return false}}
function journal(s,account){return rows(s).find(r=>r.account===account)?.journal||C.blank()}
function balances(v){return {available:v.available,reserved:v.reserved,captured:v.captured}}
function append(s,account,event,authority,output){
 need(inspect(s),'LEDGER_INTEGRITY');const r=C.append(journal(s,account),account,event,authority);
 if(!r.replayed){const next=copy(rows(s)),i=next.findIndex(x=>x.account===account),record={account,journal:r.journal};if(i<0)next.push(record);else next[i]=record;
  const outputs=output?[...copy(s.aiJobOutputs||[]),copy(output)]:s.aiJobOutputs;
  need(inspect({...s,aiCreditAccounts:next,aiJobOutputs:outputs}),'LEDGER_INTEGRITY');s.aiCreditAccounts=next;if(output)s.aiJobOutputs=outputs}
 return {state:r.state,replayed:r.replayed}
}
// Internal trusted grant only. The future grant adapter must independently verify a globally unique reference.
function grant(s,account,event,authority){need(event?.type==='GRANT','ACTION_DENIED');const r=append(s,account,event,authority);return {balance:balances(r.state),replayed:r.replayed}}
function reserve(s,a,req,props,docCfg,ctx){
 need(exact(req,['clubId','quoteId','requestId','consent'])&&reqId(req.quoteId)&&reqId(req.requestId)&&req.consent===true&&a&&id(a.uid)&&ctx&&Number.isSafeInteger(ctx.now)&&ctx.now>=0&&typeof ctx.digest==='function'&&typeof ctx.id==='function','INVALID_INPUT');
 need(D.allowed(s,a,req.clubId,docCfg),'FORBIDDEN');need(inspect(s),'LEDGER_INTEGRITY');
 const v=C.replay(journal(s,a.uid),a.uid),prior=Object.hasOwn(v.receipts,req.requestId)?v.receipts[req.requestId]:null;
 // An already committed request is a receipt, not a fresh quote or new reservation.
 if(prior){need(prior.type==='RESERVE'&&prior.payload.clubId===req.clubId&&prior.payload.quoteId===req.quoteId,'REQUEST_CONFLICT');return {jobId:prior.payload.jobId,status:v.jobs[prior.payload.jobId].status,balance:balances(v),replayed:true,executionEnabled:false}}
 const q=Q.resolve(s,a,req.clubId,req.quoteId,props,docCfg,ctx).quote;
 need(!Object.hasOwn(v.quotes,q.id),'REQUEST_CONFLICT');need(v.available>=q.amount,'INSUFFICIENT_CREDITS');
 const p={jobId:ctx.id(),quoteId:q.id,task:q.task,clubId:q.clubId,connector:q.connector,amount:q.amount,inputDigest:q.inputDigest};
 const r=append(s,a.uid,{id:ctx.id(),requestId:req.requestId,at:new Date(ctx.now).toISOString(),type:'RESERVE',payload:p},{trusted:true,role:'USER',account:a.uid,clubId:req.clubId,quote:q,consent:true,now:ctx.now});
 return {jobId:p.jobId,status:r.state.jobs[p.jobId].status,balance:balances(r.state),replayed:r.replayed,executionEnabled:false}
}
// Cancel only before dispatch. Same lock as future START claim is mandatory.
function cancelReserved(s,a,req,docCfg,ctx){
 need(exact(req,['clubId','jobId','requestId'])&&reqId(req.jobId)&&reqId(req.requestId)&&a&&id(a.uid)&&ctx&&Number.isSafeInteger(ctx.now)&&ctx.now>=0&&typeof ctx.id==='function','INVALID_INPUT');
 need(D.allowed(s,a,req.clubId,docCfg),'FORBIDDEN');need(inspect(s),'LEDGER_INTEGRITY');
 const v=C.replay(journal(s,a.uid),a.uid),j=Object.hasOwn(v.jobs,req.jobId)?v.jobs[req.jobId]:null;
 need(j&&j.clubId===req.clubId,'FORBIDDEN');need(!visualJob(s,j.quoteId),'INVALID_STATE');
 const evidenceRef='cancel:'+req.jobId;need(id(evidenceRef),'INVALID_INPUT');
 const prior=Object.hasOwn(v.receipts,req.requestId)?v.receipts[req.requestId]:null;
 if(prior){need(prior.type==='RELEASE'&&prior.payload.jobId===req.jobId&&prior.payload.evidenceRef===evidenceRef,'REQUEST_CONFLICT');return {jobId:req.jobId,status:j.status,balance:balances(v),replayed:true,executionEnabled:false}}
 need(j.status==='RESERVED','INVALID_STATE');
 const result=append(s,a.uid,{id:ctx.id(),requestId:req.requestId,at:new Date(ctx.now).toISOString(),type:'RELEASE',payload:{jobId:req.jobId,evidenceRef}},{trusted:true,role:'JOB_WORKER',account:a.uid,jobId:req.jobId,verifiedReference:evidenceRef});
 return {jobId:req.jobId,status:result.state.jobs[req.jobId].status,balance:balances(result.state),replayed:result.replayed,executionEnabled:false}
}
// Trusted internal transition contracts. No network call or public worker route.
function workerJob(s,account,jobId,authority){
 need(authority?.trusted===true&&authority.role==='JOB_WORKER'&&authority.account===account&&authority.jobId===jobId,'FORBIDDEN');
 need(inspect(s),'LEDGER_INTEGRITY');const v=C.replay(journal(s,account),account),j=Object.hasOwn(v.jobs,jobId)?v.jobs[jobId]:null;need(j,'NOT_FOUND');need(!visualJob(s,j.quoteId),'INVALID_STATE');return j
}
function claim(s,account,jobId,authority,props,docCfg,ctx){
 const j=workerJob(s,account,jobId,authority);need(j.status==='RESERVED','INVALID_STATE');
 const p=Q.resolve(s,{uid:account},j.clubId,j.quoteId,props,docCfg,ctx);
 const event={id:ctx.id(),requestId:'start:'+jobId,at:new Date(ctx.now).toISOString(),type:'START',payload:{jobId}};
 append(s,account,event,authority);
 // Internal return only; caller must durably commit START before any external dispatch.
 return {quote:p.quote,structuredInput:p.structuredInput,status:'RUNNING',executionEnabled:false}
}
function markUnknown(s,account,jobId,authority,ctx){
 const j=workerJob(s,account,jobId,authority);need(['RUNNING','UNKNOWN'].includes(j.status),'INVALID_STATE');
 const r=append(s,account,{id:ctx.id(),requestId:'unknown:'+jobId,at:new Date(ctx.now).toISOString(),type:'UNKNOWN',payload:{jobId}},authority);
 return {status:r.state.jobs[jobId].status,replayed:r.replayed}
}
function finish(s,account,jobId,authority,raw,ctx){
 const j=workerJob(s,account,jobId,authority);need(['RUNNING','UNKNOWN','SUCCEEDED'].includes(j.status)&&id(authority.verifiedReference),'INVALID_STATE');
 const draft=S.validateText(j.task,raw),q=(s.aiQuoteReceipts||[]).find(x=>x.quote.id===j.quoteId)?.quote;
 need(q&&q.skillVersion===draft.version,'STALE');
 const output={id:'output:'+jobId,account,jobId,clubId:j.clubId,task:j.task,evidenceRef:authority.verifiedReference,draft};
 need(JSON.stringify(output).length<=14000,'LEDGER_CAPACITY');
 if(j.status==='SUCCEEDED'){const prior=(s.aiJobOutputs||[]).find(o=>o.id===j.outputRef);need(JSON.stringify(prior)===JSON.stringify(output),'REQUEST_CONFLICT');return {status:j.status,outputId:output.id,replayed:true}}
 // Both output and CAPTURE must pass validation on one staged snapshot, and be committed together.
 const r=append(s,account,{id:ctx.id(),requestId:'capture:'+jobId,at:new Date(ctx.now).toISOString(),type:'CAPTURE',payload:{jobId,outputRef:output.id,evidenceRef:output.evidenceRef}},{...authority,outputStored:true,outputRef:output.id},output);
 return {status:r.state.jobs[jobId].status,outputId:output.id,replayed:false}
}
// Expired, never-dispatched reservations only. Authorization bound to trusted platform admin.
function expireReserved(s,jobId,authority,ctx){
 need(authority?.trusted===true&&authority.admin===true&&typeof authority.actor==='string'&&/^[A-Za-z0-9_-]{20,100}$/.test(authority.actor),'FORBIDDEN');
 need(reqId(jobId)&&ctx&&Number.isSafeInteger(ctx.now)&&typeof ctx.id==='function','INVALID_INPUT');need(inspect(s),'LEDGER_INTEGRITY');
 const row=rows(s).find(r=>r.journal.events.some(e=>e.type==='RESERVE'&&e.payload.jobId===jobId));need(row,'NOT_FOUND');const account=row.account,v=C.replay(row.journal,account),j=v.jobs[jobId],requestId='expire:'+jobId,prior=v.receipts[requestId];
 need(!(s.aiDispatchAdmissions||[]).some(x=>x.jobId===jobId),'INVALID_STATE');
 const visual=visualJob(s,j.quoteId);
 if(visual){
  need(visual.id===jobId&&visual.account===account&&visual.clubId===j.clubId&&visual.providerJobId===null&&visual.outputVersionId===null&&!(s.privateMediaIntents||[]).some(x=>x.assetId===jobId),'INVALID_STATE');
  if(prior){need(prior.type==='RELEASE'&&prior.payload.jobId===jobId&&j.status==='RELEASED'&&visual.status==='CANCELLED','LEDGER_INTEGRITY');return {jobId,status:j.status,replayed:true}}
  need(j.status==='RESERVED'&&visual.status==='PREPARED'&&ctx.now>=Date.parse(visual.expiresAt),'INVALID_STATE');
  const stage=copy(s),evidenceRef='expired:'+authority.actor,at=new Date(ctx.now).toISOString(),released=C.append(journal(stage,account),account,{id:ctx.id(),requestId,at,type:'RELEASE',payload:{jobId,evidenceRef}},{trusted:true,role:'JOB_WORKER',account,jobId,verifiedReference:evidenceRef});
  stage.aiCreditAccounts.find(x=>x.account===account).journal=released.journal;
  const next=visualJob(stage,jobId);next.status='CANCELLED';next.updatedAt=at;
  need(inspect(stage)&&visualEngine().inspect(stage),'LEDGER_INTEGRITY');s.aiCreditAccounts=stage.aiCreditAccounts;s.visualJobs=stage.visualJobs;
  return {jobId,status:'RELEASED',replayed:false}
 }
 if(prior){need(prior.type==='RELEASE'&&prior.payload.jobId===jobId&&j.status==='RELEASED','LEDGER_INTEGRITY');return {jobId,status:j.status,replayed:true}}
 const quote=(s.aiQuoteReceipts||[]).find(x=>x.quote.id===j.quoteId)?.quote;
 need(j.status==='RESERVED'&&quote&&ctx.now>=quote.expiresAt,'INVALID_STATE');
 const evidenceRef='expired:'+authority.actor;const r=append(s,account,{id:ctx.id(),requestId,at:new Date(ctx.now).toISOString(),type:'RELEASE',payload:{jobId,evidenceRef}},{trusted:true,role:'JOB_WORKER',account,jobId,verifiedReference:evidenceRef});
 return {jobId,status:r.state.jobs[jobId].status,replayed:false}
}
/* Internal visual reservation only; same account journal and balance. No START or CAPTURE until the actual visual worker exists. */
function reserveVisual(s,a,req,props,cfg,ctx){
 need(exact(req,['clubId','jobId','requestId','brief','consent'])&&reqId(req.jobId)&&reqId(req.requestId)&&req.consent===true&&Number.isSafeInteger(ctx?.now)&&typeof ctx.id==='function','INVALID_INPUT');
 need(D.allowed(s,a,req.clubId,cfg),'FORBIDDEN');need(inspect(s)&&visualEngine().inspect(s),'LEDGER_INTEGRITY');const j=visualJob(s,req.jobId);need(j&&j.clubId===req.clubId&&j.account===a.uid,'FORBIDDEN');
 const v=C.replay(journal(s,a.uid),a.uid),prior=v.receipts[req.requestId];if(prior){need(prior.type==='RESERVE'&&prior.payload.jobId===j.id&&prior.payload.quoteId===j.id,'REQUEST_CONFLICT');return {jobId:j.id,status:v.jobs[j.id].status,balance:balances(v),replayed:true,executionEnabled:false}}
 need(j.status==='PREPARED'&&ctx.now<Date.parse(j.expiresAt)&&!v.quotes[j.id],'INVALID_STATE');need(req.brief?.clubId===j.clubId,'FORBIDDEN');
 const checked=visualEngine().prepare(copy(s),a,{brief:req.brief,requestId:j.requestId},props,cfg,ctx);need(checked.replayed&&checked.id===j.id&&!checked.expired,'STALE');
 const q=visualQuote(j);need(v.available>=q.amount,'INSUFFICIENT_CREDITS');
 const r=append(s,a.uid,{id:ctx.id(),requestId:req.requestId,at:new Date(ctx.now).toISOString(),type:'RESERVE',payload:{jobId:j.id,quoteId:j.id,task:q.task,clubId:q.clubId,connector:q.connector,amount:q.amount,inputDigest:q.inputDigest}},{trusted:true,role:'USER',account:a.uid,clubId:q.clubId,quote:q,consent:true,now:ctx.now});
 return {jobId:j.id,status:r.state.jobs[j.id].status,balance:balances(r.state),replayed:r.replayed,executionEnabled:false}
}
function cancelVisual(s,a,club,jobId,cfg,ctx){
 need(D.allowed(s,a,club,cfg)&&inspect(s),'FORBIDDEN');const j=visualJob(s,jobId);need(j&&j.clubId===club&&j.account===a.uid,'NOT_FOUND');
 const v=C.replay(journal(s,a.uid),a.uid),credit=v.jobs[j.id];if(!credit)return visualEngine().cancel(s,a,club,jobId,cfg,ctx);
 need(credit.quoteId===j.id,'LEDGER_INTEGRITY');if(j.status==='CANCELLED'){need(credit.status==='RELEASED','LEDGER_INTEGRITY');return {id:j.id,status:'CANCELLED',balance:balances(v),replayed:true,executionEnabled:false}}
 need(j.status==='PREPARED'&&credit.status==='RESERVED','INVALID_STATE');const stage=copy(s),evidenceRef='cancel-visual:'+j.id;
 const released=C.append(journal(stage,a.uid),a.uid,{id:ctx.id(),requestId:'cancel-visual:'+j.id,at:new Date(ctx.now).toISOString(),type:'RELEASE',payload:{jobId:j.id,evidenceRef}},{trusted:true,role:'JOB_WORKER',account:a.uid,jobId:j.id,verifiedReference:evidenceRef});
 const row=stage.aiCreditAccounts.find(x=>x.account===a.uid);row.journal=released.journal;const result=visualEngine().cancel(stage,a,club,jobId,cfg,ctx);
 need(inspect(stage),'LEDGER_INTEGRITY');s.aiCreditAccounts=stage.aiCreditAccounts;s.visualJobs=stage.visualJobs;return {...result,balance:balances(released.state)}
}
function headroom(s){need(inspect(s),'LEDGER_INTEGRITY');let n=0;for(const row of rows(s)){for(const j of Object.values(C.replay(row.journal,row.account).jobs))if(['RESERVED','RUNNING','UNKNOWN'].includes(j.status))n++}return n*18000}
// Only an authenticated approved owner may read own account balance; no other club job metadata.
function view(s,a,clubId,docCfg){need(D.allowed(s,a,clubId,docCfg),'FORBIDDEN');need(inspect(s),'LEDGER_INTEGRITY');const v=C.replay(journal(s,a.uid),a.uid);return {balance:balances(v),jobs:Object.values(v.jobs).filter(j=>j.clubId===clubId).map(j=>({jobId:j.jobId,task:j.task,amount:j.amount,status:j.status})),executionEnabled:false}}
const api=Object.freeze({inspect,grant,reserve,reserveVisual,cancelVisual,cancelReserved,view,claim,markUnknown,finish,expireReserved,headroom});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBAICreditStore=api;
})(globalThis);
