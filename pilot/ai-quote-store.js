/* Bounded persistent quote receipts; no provider call or balance mutation. */
(function(root){'use strict';
const A=typeof module==='object'&&module.exports?require('./ai-job-plan'):root.GBAIJobPlan;
const D=typeof module==='object'&&module.exports?require('./document-store'):root.GBDocumentStore;
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)},copy=x=>JSON.parse(JSON.stringify(x)),id=x=>typeof x==='string'&&/^[A-Za-z0-9-]{16,100}$/.test(x),label=x=>typeof x==='string'&&x.length>0&&x.length<=200,rows=s=>s.aiQuoteReceipts===undefined?[]:s.aiQuoteReceipts;
const keys=['id','account','clubId','documentId','documentRev','task','skillVersion','connector','model','policyRev','maxTokens','amount','inputDigest','expiresAt'];
function exact(o,k){return !!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x))}
function inspect(s){try{
 const all=rows(s);need(Array.isArray(all)&&all.length<=100&&JSON.stringify(all).length<=100000,'QUOTE_INTEGRITY');
 const ids=new Set(),requests=new Set(),counts=new Map();
 for(const x of all){need(exact(x,['requestId','quote','issuedAt'])&&id(x.requestId)&&Number.isSafeInteger(x.issuedAt)&&x.issuedAt>=0&&exact(x.quote,keys),'QUOTE_INTEGRITY');
 const q=x.quote,r=q.account+'|'+x.requestId;
 need(id(q.id)&&!ids.has(q.id)&&!requests.has(r)&&label(q.account)&&label(q.clubId)&&s.clubs.some(c=>c.id===q.clubId)&&id(q.documentId)&&Number.isSafeInteger(q.documentRev)&&q.documentRev>0&&q.task==='sponsor.proposal'&&label(q.skillVersion)&&label(q.connector)&&label(q.model)&&Number.isSafeInteger(q.policyRev)&&q.policyRev>=0&&Number.isSafeInteger(q.maxTokens)&&q.maxTokens>0&&Number.isSafeInteger(q.amount)&&q.amount>0&&q.amount<=1000000&&/^(?:[a-f0-9]{64}|[A-Za-z0-9_-]{43})$/.test(q.inputDigest)&&q.expiresAt===x.issuedAt+300000,'QUOTE_INTEGRITY');
 ids.add(q.id);requests.add(r);counts.set(q.account,(counts.get(q.account)||0)+1);need(counts.get(q.account)<=12,'QUOTE_INTEGRITY');
 }return true}catch{return false}}
function issue(s,a,req,props,docCfg,ctx){
 need(exact(req,['requestId','clubId','documentId','documentRev'])&&id(req.requestId)&&a&&label(a.uid)&&ctx&&Number.isSafeInteger(ctx.now)&&ctx.now>=0&&typeof ctx.digest==='function','INVALID_INPUT');
 need(D.allowed(s,a,req.clubId,docCfg),'FORBIDDEN');need(inspect(s),'QUOTE_INTEGRITY');
 const all=rows(s),source={clubId:req.clubId,documentId:req.documentId,documentRev:req.documentRev},prior=all.find(x=>x.quote.account===a.uid&&x.requestId===req.requestId);
 if(prior){const q=prior.quote;need(q.clubId===req.clubId&&q.documentId===req.documentId&&q.documentRev===req.documentRev,'REQUEST_CONFLICT');need(ctx.now<q.expiresAt,'QUOTE_EXPIRED');A.verifySponsor({quote:q,executionEnabled:false},s,a,source,props,docCfg,ctx);return {quote:copy(q),replayed:true,executionEnabled:false}}
 need(all.length<100&&all.filter(x=>x.quote.account===a.uid).length<12&&all.filter(x=>x.quote.account===a.uid&&x.quote.expiresAt>ctx.now).length<4,'QUOTE_CAPACITY');
 const plan=A.prepareSponsor(s,a,source,props,docCfg,ctx),next=[...copy(all),{requestId:req.requestId,quote:plan.quote,issuedAt:ctx.now}];
 need(inspect({...s,aiQuoteReceipts:next}),'QUOTE_INTEGRITY');s.aiQuoteReceipts=next;
 return {quote:copy(plan.quote),replayed:false,executionEnabled:false}
}
function resolve(s,a,clubId,quoteId,props,docCfg,ctx){
 need(D.allowed(s,a,clubId,docCfg),'FORBIDDEN');need(inspect(s),'QUOTE_INTEGRITY');
 const x=rows(s).find(v=>v.quote.id===quoteId&&v.quote.account===a.uid&&v.quote.clubId===clubId);need(x,'QUOTE_REQUIRED');need(ctx.now<x.quote.expiresAt,'QUOTE_EXPIRED');
 const q=x.quote;return {quote:copy(q),structuredInput:A.verifySponsor({quote:q,executionEnabled:false},s,a,{clubId,documentId:q.documentId,documentRev:q.documentRev},props,docCfg,ctx),executionEnabled:false}
}
const api=Object.freeze({inspect,issue,resolve});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBAIQuoteStore=api;
})(globalThis);
