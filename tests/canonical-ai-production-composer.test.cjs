'use strict';
const test=require('node:test'),a=require('node:assert/strict'),P=require('../assets/v043b/ai-production.js');
test('production composer accepts real skill catalog and rejects malformed or duplicate metadata',async()=>{
 const G=await import('../supabase/functions/_shared/ai-gateway-core.mjs');
 const catalog={skills:G.publicCatalog(),executionEnabled:false,pilotOnly:true};
 a.equal(P.validCatalog(catalog),true);
 a.equal(P.validCatalog({...catalog,skills:catalog.skills.slice(0,31)}),false);
 a.equal(P.validCatalog({...catalog,skills:[catalog.skills[0],...catalog.skills.slice(0,31)]}),false);
 a.equal(P.validCatalog({...catalog,pilotOnly:false}),false);
});
test('quote and persisted output are distinct contracts and recovery is task scoped',()=>{
 const q={quote:{inputDigest:'a'.repeat(64),policyRevision:1,providerRevision:2,estimatedIdr:50,provider:'AIPORT_TEXT',model:'test-model'},reviewRequired:true,estimatedOnly:true,actualBillingVerified:false};
 a.equal(P.validQuote(q),true);a.equal(P.validQuote({...q,actualBillingVerified:true}),false);a.equal(P.validQuote({...q,quote:{...q.quote,apiKey:'fake'}}),false);
 const id='69800000-0000-4000-8000-000000000001',task='identity.playerBio';
 const r={status:'SUCCEEDED',requestId:id,task,clubId:null,estimatedIdr:50,actualBillingVerified:false,reviewRequired:true,output:{task,reviewRequired:true,sections:{bio:'Draft'}}};
 a.equal(P.validStatus(r,id,task,null),true);
 a.equal(P.validStatus(r,id,'media.caption',null),false);
 a.equal(P.validStatus({...r,output:null},id,task,null),false);
 a.equal(P.validStatus({status:'NOT_FOUND'},id,task,null),true);
});

test('contextual apply maps only editable fields, never sponsor amount or participant data',()=>{
 a.deepEqual(P.transferable('media.caption',{caption:'Caption',headline:'Headline',cta:'CTA'}),{caption:'Caption'});
 a.deepEqual(P.transferable('identity.playerBio',{bio:'Bio',headline:'Title',age:'99'}),{bio:'Bio'});
 a.deepEqual(P.transferable('sponsor.proposal',{objectives:'Purpose',benefits:'Benefits',deliverables:'Deliverables',terms:'Terms',nextSteps:'Next',value:'999'}),{purpose:'Purpose',benefits:'Benefits',deliverables:'Deliverables',terms:'Terms\n\nNext'});
 a.equal(P.transferable('finance.summary',{total:'0'}),null);
 a.equal(P.validStatus(null,'id','task',null),false);
});

test('history is scoped, metadata only and bounded',()=>{const id='69800000-0000-4000-8000-000000000001',s='identity.playerBio',j={requestId:id,task:s,clubId:null,status:'SUCCEEDED',estimatedIdr:50,createdAt:'2026-12-07T04:00:00Z'},h={jobs:[j],actualBillingVerified:false};a.equal(P.validHistory(h,s,null),true);a.equal(P.validHistory(h,'media.caption',null),false);a.equal(P.validHistory({...h,jobs:[{...j,output:'private'}]},s,null),false);a.equal(P.validHistory({...h,jobs:[j,j]},s,null),false);});
