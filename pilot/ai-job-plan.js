/* Server-only job preparation contract. No balance mutation, network call or public route. */
(function(root){'use strict';
const R=typeof module==='object'&&module.exports?require('./integration-registry'):root.GBIntegrationRegistry;
const S=typeof module==='object'&&module.exports?require('./ai-skills'):root.GBAISkills;
const D=typeof module==='object'&&module.exports?require('./document-store'):root.GBDocumentStore;
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)},id=x=>typeof x==='string'&&/^[A-Za-z0-9-]{16,100}$/.test(x);
function source(state,actor,clubId,docId,revision,docCfg){
 need(id(docId)&&Number.isSafeInteger(revision)&&revision>0,'INVALID_INPUT');
 const docs=D.list(state,actor,clubId,docCfg),record=docs.find(x=>x.id===docId);
 need(record&&record.rev===revision,'STALE');
 const c=state.clubs.find(x=>x.id===clubId),v=record.versions.find(x=>x.rev===revision)?.data;
 need(c&&v,'DOCUMENT_INTEGRITY');
 // Context comes from server records, never a client-provided club profile, price or prompt.
 return {clubId,documentId:docId,documentRev:revision,input:{clubProfile:[c.name,c.city,c.sport].filter(Boolean).join(' / '),partner:v.partner,purpose:v.purpose,benefits:v.benefits,deliverables:v.deliverables,duration:v.duration,value:'Rp '+String(v.value),...(v.terms?{terms:v.terms}:{})}};
}
function prepareSponsor(state,actor,request,props,docCfg,ctx){
 need(actor&&typeof actor.uid==='string'&&actor.uid.length>0&&request&&Object.keys(request).length===3&&typeof request.clubId==='string'&&ctx&&typeof ctx.digest==='function'&&id(ctx.quoteId)&&Number.isSafeInteger(ctx.now),'INVALID_INPUT');
 const src=source(state,actor,request.clubId,request.documentId,request.documentRev,docCfg),locked=S.compile('sponsor.proposal',src.input),registry=R.adminView(props),task=registry.tasks.find(x=>x.id===locked.id),policy=task?.policy,connector=registry.services.find(x=>x.id===policy?.connector);
 need(policy&&connector?.configReady===true&&connector.capability===locked.capability,'CONNECTOR_NOT_READY');
 const binding={account:actor.uid,clubId:src.clubId,documentId:src.documentId,documentRev:src.documentRev,task:locked.id,skillVersion:locked.version,connector:connector.id,model:connector.model,policyRev:registry.policyRev,maxTokens:policy.maxTokens,amount:policy.credits,canonical:locked.canonical};
 const inputDigest=ctx.digest(JSON.stringify(binding));need(typeof inputDigest==='string'&&/^(?:[a-f0-9]{64}|[A-Za-z0-9_-]{43})$/.test(inputDigest),'INVALID_INPUT');
 const quote={id:ctx.quoteId,account:binding.account,clubId:binding.clubId,documentId:binding.documentId,documentRev:binding.documentRev,task:binding.task,skillVersion:binding.skillVersion,connector:binding.connector,model:binding.model,policyRev:binding.policyRev,maxTokens:binding.maxTokens,amount:binding.amount,inputDigest,expiresAt:ctx.now+300000};
 return {quote,structuredInput:locked.data,executionEnabled:false};
}
function verifySponsor(stored,state,actor,request,props,docCfg,ctx){
 need(stored&&stored.executionEnabled===false&&stored.quote&&actor?.uid===stored.quote.account&&Number.isSafeInteger(ctx.now)&&ctx.now<stored.quote.expiresAt,'QUOTE_REQUIRED');
 const current=prepareSponsor(state,actor,request,props,docCfg,{...ctx,quoteId:stored.quote.id});
 need(current.quote.inputDigest===stored.quote.inputDigest&&current.quote.task===stored.quote.task&&current.quote.amount===stored.quote.amount,'STALE');
 // Only trusted persistent quote storage may call this. A client-supplied quote is not proof.
 return current.structuredInput;
}
const api=Object.freeze({prepareSponsor,verifySponsor});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBAIJobPlan=api;
})(globalThis);
