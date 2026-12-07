'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const actor='19800000-0000-4000-8000-000000000001',club='19800000-0000-4000-8000-000000000002',requestId='69800000-0000-4000-8000-000000000001';
const authority={actor,trusted:true,admin:true,demo:false,clubId:club,clubStatus:'APPROVED',memberStatus:'APPROVED',role:'OWNER',profileExists:true};
const env={get:k=>({GASBOLA_AI_PRIMARY_PROVIDER:'AIPORT',GASBOLA_AI_PRIMARY_KEY:'aip_live_TEST_NOT_A_KEY',GASBOLA_AI_EXECUTION_ENABLED:'true',GASBOLA_AI_MEDIA_ENABLED:'true'})[k]};
const raw={task:'identity.logo',clubId:club,input:{name:'Klub',colors:'Hijau',concept:'Minimal'},options:{aspect:'4:5'}};
const claim=async(G,p,over={})=>({admitted:true,actor:p.actor,clubId:p.clubId,task:p.task,version:p.version,requestId,inputDigest:await G.mediaDigest(p),mode:p.mode,provider:'AIPORT_MEDIA',model:'gpt-image-2',resolution:'1k',...over});
test('media uses fixed endpoints, policy-selected model and conservative aspect',async()=>{
 const G=await import('../supabase/functions/_shared/aiport-media.mjs'),p=G.prepareMedia(raw,authority),c=await claim(G,p),req=G.mediaRequest(p,c,env),b=JSON.parse(req.init.body);
 a.equal(req.url,'https://aiport.id/v1/image/generate');a.equal(b.aspect_ratio,'3:4');a.equal(b.resolution,'1k');a.match(b.prompt,/LOCKED SKILL identity.logo/);a.doesNotMatch(req.init.body,/aip_live_/);
 a.throws(()=>G.mediaRequest(p,{...c,model:'other'},env));a.throws(()=>G.mediaRequest(p,c,{get:k=>k==='GASBOLA_AI_MEDIA_ENABLED'?'false':env.get(k)}));
 a.throws(()=>G.prepareMedia(raw,{...authority,role:'MATCH_ADMIN'}));a.throws(()=>G.prepareMedia({...raw,apiKey:'x'},authority));
 const v=G.prepareMedia({task:'media.video',clubId:club,input:{concept:'Promosi',style:'Cinematic',scene:'Lapangan'},options:{aspect:'16:9',duration:6}},authority);
 const vr=G.mediaRequest(v,await claim(G,v,{model:'seedance-2.0-fast',resolution:'720p'}),env);a.equal(vr.url,'https://aiport.id/v1/video/generate');a.equal(JSON.parse(vr.init.body).duration,6);a.equal(JSON.parse(vr.init.body).generate_audio,false);
});
test('editing needs authorized immutable references and allowlisted provider upload URL',async()=>{
 const G=await import('../supabase/functions/_shared/aiport-media.mjs'),r={task:'identity.photo',clubId:null,input:{style:'Profesional',background:'Netral'},options:{aspect:'1:1'}};
 const ref={actor,clubId:null,verified:true,consent:true,ownerVerified:true,assetId:actor,versionId:club,digest:'a'.repeat(64),providerUploadUrl:'https://uploads.aiport.id/uploads/ref.jpg'};
 a.throws(()=>G.prepareMedia(r,authority));a.throws(()=>G.prepareMedia(r,authority,[{...ref,consent:false}]));a.throws(()=>G.prepareMedia(r,authority,[{...ref,providerUploadUrl:'https://example.org/ref.jpg'}]));
 const p=G.prepareMedia(r,authority,[ref]),req=G.mediaRequest(p,await claim(G,p,{model:'gpt-image-2-img2img'}),env);a.equal(req.url,'https://aiport.id/v1/image/img2img');a.deepEqual(JSON.parse(req.init.body).images,[ref.providerUploadUrl]);
});
test('asynchronous result receipt and poll are fenced, no arbitrary output URLs',async()=>{
 const G=await import('../supabase/functions/_shared/aiport-media.mjs'),job='job_01HX1234';
 a.equal(G.acceptedJob(202,JSON.stringify({job_id:job,status:'pending'})),job);
 a.equal(G.pollRequest(job,env).url,'https://aiport.id/v1/jobs/'+job);a.throws(()=>G.pollRequest('../models',env));
 const poll=(status,result_url,job_id=job)=>G.pollResult(job,200,JSON.stringify({job_id,status,result_url}));
 a.equal(poll('processing').state,'PROCESSING');a.equal(poll('failed').state,'PROVIDER_FAILED');a.equal(poll('done','https://uploads.aiport.id/results/a.png').state,'READY_TO_IMPORT');a.throws(()=>poll('done','https://evil.test/a.png'));a.throws(()=>poll('done','https://uploads.aiport.id.evil.test/results/a.png'));a.throws(()=>poll('done','https://uploads.aiport.id/results/a.png','job_OTHER'));
 const p=G.prepareMedia(raw,authority),c=await claim(G,p);let calls=0,claimed=false,receipt=null;
 const ledger={claim:async()=>claimed?{admitted:false,state:'PENDING'}:(claimed=true,c),recordProviderJob:async x=>{receipt=x},uncertain:async()=>{throw Error('unexpected')}};
 const transport=async()=>{calls++;return {status:202,body:JSON.stringify({job_id:job,status:'pending'})}};
 a.equal((await G.submitMedia({prepared:p,requestId,confirmed:true,ledger,env,transport})).state,'PENDING');a.equal(receipt.providerJobId,job);await G.submitMedia({prepared:p,requestId,confirmed:true,ledger,env,transport});a.equal(calls,1);
 claimed=false;ledger.recordProviderJob=async()=>{throw Error('db unavailable')};await a.rejects(G.submitMedia({prepared:p,requestId,confirmed:true,ledger,env,transport}));await G.submitMedia({prepared:p,requestId,confirmed:true,ledger,env,transport});a.equal(calls,2);
});
