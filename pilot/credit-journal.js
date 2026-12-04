/* Pure credit/job journal. Persistence and trusted actor adapter are mandatory before use. */
(function(root){'use strict';
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)},copy=x=>JSON.parse(JSON.stringify(x)),id=x=>typeof x==='string'&&/^[A-Za-z0-9._:-]{1,100}$/.test(x)&&!['__proto__','prototype','constructor'].includes(x),int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const MAX=1000000,EVENTS=10000;
function blank(){return {events:[]}}
function initial(){return {available:0,reserved:0,captured:0,jobs:{},credits:0,receipts:{},references:{},quotes:{}}}
function replay(journal,account){
 need(id(account)&&journal&&Array.isArray(journal.events)&&journal.events.length<=EVENTS,'LEDGER_INTEGRITY');const s=initial();
 const seen=new Set();for(const e of journal.events){
  need(e&&e.account===account&&id(e.id)&&id(e.requestId)&&!seen.has(e.id)&&!Object.hasOwn(s.receipts,e.requestId)&&typeof e.at==='string'&&e.at.length<=40,'LEDGER_INTEGRITY');seen.add(e.id);
  need(id(e.type)&&e.payload&&typeof e.payload==='object'&&!Array.isArray(e.payload),'LEDGER_INTEGRITY');const p=e.payload;
  if(e.type==='GRANT'){need(int(p.amount,1,MAX)&&id(p.reference)&&!Object.hasOwn(s.references,p.reference),'LEDGER_INTEGRITY');s.references[p.reference]=true;s.available+=p.amount;s.credits+=p.amount}
  else if(e.type==='RESERVE'){
   need(id(p.jobId)&&!Object.hasOwn(s.jobs,p.jobId)&&id(p.quoteId)&&!Object.hasOwn(s.quotes,p.quoteId)&&id(p.task)&&id(p.clubId)&&id(p.connector)&&int(p.amount,1,MAX)&&s.available>=p.amount&&id(p.inputDigest),'LEDGER_INTEGRITY');
   s.quotes[p.quoteId]=true;s.available-=p.amount;s.reserved+=p.amount;s.jobs[p.jobId]={...p,status:'RESERVED'}
  }else{
   need(id(p.jobId)&&Object.hasOwn(s.jobs,p.jobId),'LEDGER_INTEGRITY');const j=s.jobs[p.jobId];
   if(e.type==='START'){need(j.status==='RESERVED','LEDGER_INTEGRITY');j.status='RUNNING'}
   else if(e.type==='UNKNOWN'){need(j.status==='RUNNING','LEDGER_INTEGRITY');j.status='UNKNOWN'}
   else if(e.type==='CAPTURE'){need(['RUNNING','UNKNOWN'].includes(j.status)&&id(p.outputRef)&&id(p.evidenceRef),'LEDGER_INTEGRITY');s.reserved-=j.amount;s.captured+=j.amount;j.status='SUCCEEDED';j.outputRef=p.outputRef}
   else if(e.type==='RELEASE'){need(['RESERVED','RUNNING','UNKNOWN'].includes(j.status)&&id(p.evidenceRef),'LEDGER_INTEGRITY');s.reserved-=j.amount;s.available+=j.amount;j.status='RELEASED'}
   else throw Error('LEDGER_INTEGRITY')
  }
  need(int(s.available,0,MAX)&&int(s.reserved,0,MAX)&&Number.isSafeInteger(s.captured)&&s.credits===s.available+s.reserved+s.captured,'LEDGER_INTEGRITY');s.receipts[e.requestId]=e;
 }return s
}
function append(journal,account,event,authority){
 // Caller must authenticate and bind authority; never derive from client payload.
 need(authority&&authority.trusted===true&&authority.account===account,'FORBIDDEN');const s=replay(journal,account);need(event&&id(event.requestId)&&id(event.id),'INVALID_INPUT');
 const previous=Object.hasOwn(s.receipts,event.requestId)?s.receipts[event.requestId]:null;
 const keys={GRANT:['amount','reference'],RESERVE:['jobId','quoteId','task','clubId','connector','amount','inputDigest'],START:['jobId'],UNKNOWN:['jobId'],CAPTURE:['jobId','outputRef','evidenceRef'],RELEASE:['jobId','evidenceRef']};need(keys[event.type]&&event.payload&&Object.keys(event.payload).length===keys[event.type].length&&keys[event.type].every(k=>Object.hasOwn(event.payload,k)),'INVALID_INPUT');const e={account,id:event.id,requestId:event.requestId,at:event.at,type:event.type,payload:Object.fromEntries(keys[event.type].map(k=>[k,event.payload[k]]))};
 if(previous)need(previous.type===e.type&&JSON.stringify(previous.payload)===JSON.stringify(e.payload),'REQUEST_CONFLICT');
 if(e.type==='GRANT')need(authority.role==='CREDIT_ADMIN'&&authority.verifiedReference===e.payload.reference,'FORBIDDEN');
 else if(e.type==='RESERVE')need(authority.role==='USER'&&authority.clubId===e.payload.clubId&&authority.quote&&authority.quote.account===account&&authority.quote.clubId===e.payload.clubId&&authority.quote.id===e.payload.quoteId&&authority.quote.amount===e.payload.amount&&authority.quote.task===e.payload.task&&authority.quote.connector===e.payload.connector&&authority.quote.inputDigest===e.payload.inputDigest&&authority.consent===true&&Number.isFinite(authority.now)&&(previous||authority.now<authority.quote.expiresAt),'QUOTE_REQUIRED');
 else if(['START','UNKNOWN','CAPTURE','RELEASE'].includes(e.type))need(authority.role==='JOB_WORKER'&&authority.jobId===e.payload.jobId&&(['START','UNKNOWN'].includes(e.type)||authority.verifiedReference===e.payload.evidenceRef)&& (e.type!=='CAPTURE'||authority.outputStored===true&&authority.outputRef===e.payload.outputRef),'FORBIDDEN');
 else throw Error('ACTION_DENIED');
 if(previous)return {journal:copy(journal),state:s,replayed:true};need(journal.events.length<EVENTS,'LEDGER_CAPACITY');const next={events:[...copy(journal.events),e]};return {journal:next,state:replay(next,account),replayed:false}
}
const api=Object.freeze({blank,replay,append});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBCreditJournal=api;
})(globalThis);
