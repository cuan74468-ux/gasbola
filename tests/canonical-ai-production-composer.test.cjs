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
