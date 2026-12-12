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
 const q={quote:{inputDigest:'a'.repeat(64),policyRevision:1,providerRevision:2,estimatedIdr:50,creditUnits:0,provider:'AIPORT_TEXT',model:'test-model'},reviewRequired:true,estimatedOnly:true,actualBillingVerified:false};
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

test('media UI validates quote, own status and short-lived scoped download',()=>{
 const id='69800000-0000-4000-8000-000000000001',actor='19800000-0000-4000-8000-000000000001',club='39800000-0000-4000-8000-000000000001',task='identity.logo',digest='a'.repeat(64);
 const q={quote:{estimatedIdr:50,creditUnits:7,inputDigest:digest,mediaRevision:1,policyRevision:2,model:'gpt-image-2',mode:'TEXT_IMAGE',resolution:'1k'},estimatedOnly:true,reviewRequired:true,actualBillingVerified:false};
 a.equal(P.validMediaQuote(q),true);a.equal(P.validMediaQuote({...q,quote:{...q.quote,creditUnits:-1}}),false);a.equal(P.validMediaQuote({...q,quote:{...q.quote,model:'other'}}),false);
 const r={state:'IMPORTED',requestId:id,task,clubId:club,capability:'IMAGE',estimatedIdr:50,canImport:false,assetReady:true,reviewRequired:true,actualBillingVerified:false};
 a.equal(P.validMediaStatus(r,id,task,club),true);a.equal(P.validMediaStatus(r,id,task,null),false);
 const d={requestId:id,expiresIn:60,reviewRequired:true,url:'https://vtguqdxzexxztocspakr.supabase.co/storage/v1/object/sign/gasbola-ai-private/ai-private/'+actor+'/'+id+'/'+digest+'.png?token=fake.test&download=gasbola-'+id+'.png'};
 a.equal(P.validDownload(d,id),true);a.equal(P.validDownload({...d,url:d.url.replace('supabase.co','example.org')},id),false);a.equal(P.validDownload({...d,expiresIn:600},id),false);
});

test('media history is private, scoped and metadata-only',()=>{
 const id='69800000-0000-4000-8000-000000000001',task='identity.logo',club='39800000-0000-4000-8000-000000000001',j={requestId:id,task,clubId:club,state:'IMPORTED',estimatedIdr:50,createdAt:'2026-12-07T06:00:00Z'};
 const h={jobs:[j],actualBillingVerified:false};a.equal(P.validMediaHistory(h,task,club),true);a.equal(P.validMediaHistory(h,task,null),false);a.equal(P.validMediaHistory({...h,jobs:[{...j,providerJobId:'job_secret'}]},task,club),false);a.equal(P.validMediaHistory({...h,jobs:[j,j]},task,club),false);
});

test('cancelled text and media results are terminal scoped receipts',()=>{const id='69800000-0000-4000-8000-000000000001',task='identity.playerBio',base={requestId:id,task,clubId:null,estimatedIdr:50,reviewRequired:true,actualBillingVerified:false};a.equal(P.validStatus({...base,status:'CANCELLED',output:null},id,task,null),true);a.equal(P.validMediaStatus({...base,state:'CANCELLED',capability:'IMAGE',canImport:false,assetReady:false},id,task,null),true);});

test('private handoff rejects external URLs, wrong hash and oversize',async()=>{
 if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:require('node:crypto').webcrypto});
 const id='69800000-0000-4000-8000-000000000001',actor='19800000-0000-4000-8000-000000000001',bytes=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,0]),digest=require('node:crypto').createHash('sha256').update(bytes).digest('hex'),d={requestId:id,expiresIn:60,reviewRequired:true,url:'https://vtguqdxzexxztocspakr.supabase.co/storage/v1/object/sign/gasbola-ai-private/ai-private/'+actor+'/'+id+'/'+digest+'.png?token=fake.test&download=gasbola-'+id+'.png'};
 let calls=0;const f=async(_url,options)=>{calls++;a.equal(options.redirect,'error');a.equal(options.credentials,'omit');return new Response(bytes,{headers:{'content-type':'image/png','content-length':String(bytes.length)}})};
 const file=await P.verifiedAsset(d,id,'IMAGE',f);a.equal(file.type,'image/png');a.equal(file.size,bytes.length);
 await a.rejects(P.verifiedAsset({...d,url:d.url.replace('supabase.co','example.org')},id,'IMAGE',f));a.equal(calls,1);
 await a.rejects(P.verifiedAsset({...d,url:d.url.replace(digest,'f'.repeat(64))},id,'IMAGE',f));await a.rejects(P.verifiedAsset(d,id,'VIDEO',f));
 await a.rejects(P.verifiedAsset(d,id,'IMAGE',async()=>new Response(bytes,{headers:{'content-type':'image/png','content-length':'8388609'}})));
});


test('guided creative templates select existing locked skills without exposing prompts or widening personal scope',async()=>{const G=await import('../supabase/functions/_shared/ai-gateway-core.mjs');const catalog=G.publicCatalog();for(const [kind,task] of Object.entries({player:'identity.playerBio',club:'identity.brandGuide',cover:'identity.brandGuide',jersey:'identity.jersey',matchday:'media.poster',lineup:'media.poster',motm:'media.poster',recruit:'recruitment.poster',sponsor:'sponsor.proposal',blank:'media.caption'})){const plan=P.guidedCreativePlan(kind,{club:'Klub A',player:'Raka',accent:'#123456'},'16:9');a.equal(plan.task,task);a.equal(plan.aspect,'16:9');a.deepEqual(Object.keys(plan).sort(),['aspect','initial','task']);const skill=catalog.find(s=>s.id===task);a.ok(skill);a.ok(Object.keys(plan.initial).every(k=>skill.fields.some(f=>f.key===k)));a.equal(P.guidedCreativePlan(kind,{club:'Private'},'1:1',true)?.task,kind==='player'?'identity.playerBio':undefined)}a.equal(P.guidedCreativePlan('imported'),null);a.equal(P.guidedCreativePlan('jersey',{accent:'<bad>'}).initial.colors,'');});


test('recruitment AI draft only transfers caption, never membership decisions or private invitation data',()=>{a.deepEqual(P.transferable('recruitment.caption',{caption:'Draf',headline:'Judul',cta:'CTA',status:'APPROVED',inviteCode:'secret'}),{caption:'Draf'});a.equal(P.transferable('recruitment.caption',{status:'APPROVED'}),null)});

test('professional service catalog covers every canonical skill exactly once, filters scopes and never implies verified production',async()=>{const G=await import('../supabase/functions/_shared/ai-gateway-core.mjs');const c={skills:G.publicCatalog(),executionEnabled:false,pilotOnly:true,mediaPilotTasks:[]};const all=P.serviceCatalog(c);a.equal(all.length,32);a.equal(new Set(all.map(x=>x.task)).size,32);a.deepEqual([...all.map(x=>x.task)].sort(),c.skills.map(x=>x.id).sort());a.ok(all.every(x=>x.productionVerified===false&&x.title&&x.outcome&&x.entry&&x.limit));a.equal(all.find(x=>x.task==='media.poster').stage,'ADAPTER_REQUIRED');a.match(all.find(x=>x.task==='media.poster').title,/dasar/);a.equal(all.find(x=>x.task==='identity.jersey').stage,'ADAPTER_REQUIRED');a.deepEqual(P.serviceCatalog(c,['SELF']).map(x=>x.task).sort(),['identity.photo','identity.playerBio']);a.ok(P.serviceCatalog(c,['SELF','CLUB']).every(x=>['SELF','CLUB'].includes(x.scope)));a.ok(P.serviceGaps.some(x=>x.title==='Match Result Poster'));a.ok(P.serviceGaps.every(x=>x.limit&&x.entry));const broken={...c,skills:c.skills.map((x,i)=>i===0?{...x,id:'unknown.task'}:x)};a.throws(()=>P.serviceCatalog(broken));});
