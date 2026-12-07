'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),S=require('../pilot/ai-skills.js');
const actor='19800000-0000-4000-8000-000000000001',requestId='69800000-0000-4000-8000-000000000001',scope={trusted:true,actor,admin:true,demo:false,profileExists:true};
const raw={task:'identity.playerBio',clubId:null,input:{displayName:'Pemain',position:'FW',style:'Playmaker'}};
test('one skill source, exact 32 task routes and no enabled media connector',async()=>{
 const G=await import('../supabase/functions/_shared/ai-gateway-core.mjs');
 for(const [a1,b] of [['pilot/ai-skills.js','supabase/functions/_shared/locked-skills.mjs'],['pilot/integration-registry.js','supabase/functions/_shared/provider-registry.mjs']])a.equal(fs.readFileSync(a1,'utf8'),fs.readFileSync(b,'utf8'));
 a.deepEqual(G.catalog.map(x=>x.id),S.manifest().map(x=>x.id));a.equal(G.catalog.length,32);
 a.ok(G.catalog.filter(x=>x.capability!=='TEXT').every(x=>x.execution==='BLOCKED_PENDING_ADAPTER'));
 a.throws(()=>G.prepare({...raw,provider:'evil'},scope),/AI_GATEWAY_INVALID/);
 a.throws(()=>G.prepare(raw,{...scope,demo:true}),/FORBIDDEN/);
 a.throws(()=>G.prepare(raw,{...scope,admin:false}),/FORBIDDEN/);
 a.throws(()=>G.prepare({...raw,task:'identity.photo',input:{style:'studio',background:'white'}},scope),/CONTEXT_OR_CONNECTOR_NOT_READY/);
});
test('one primary credential, locked prompt, trusted claim and no duplicate dispatch',async()=>{
 const G=await import('../supabase/functions/_shared/ai-gateway-core.mjs'),p=G.prepare(raw,scope),hash=await G.digest(p);
 const claim={admitted:true,actor,requestId,task:p.task,version:p.version,clubId:null,inputDigest:hash,provider:'GEMINI_TEXT',model:'gemini-test',maxTokens:512};
 const env={get:k=>({GASBOLA_AI_EXECUTION_ENABLED:'true',GASBOLA_AI_PRIMARY_PROVIDER:'GEMINI',GASBOLA_AI_PRIMARY_KEY:'FAKE_TEST_KEY_ONLY'})[k]};
 const d=G.buildRequest(p,claim,env);a.equal(new URL(d.url).hostname,'generativelanguage.googleapis.com');a.equal(d.init.headers['x-goog-api-key'],'FAKE_TEST_KEY_ONLY');a.match(JSON.parse(d.init.body).systemInstruction.parts[0].text,/LOCKED SKILL identity.playerBio/);a.doesNotMatch(d.init.body,/FAKE_TEST_KEY_ONLY/);
 a.throws(()=>G.buildRequest(p,{...claim,admitted:false},env),/AI_ADMISSION_REQUIRED/);a.throws(()=>G.buildRequest(p,claim,{get:k=>k==='GASBOLA_AI_PRIMARY_PROVIDER'?'CLAUDE':env.get(k)}),/AI_EXECUTION_DISABLED/);
 let calls=0,claimed=false,settled;
 const ledger={claim:async()=>claimed?{admitted:false,status:'UNKNOWN'}:(claimed=true,claim),settle:async x=>{settled=x}};
 const transport=async()=>{calls++;throw Error('offline')};
 a.equal((await G.executeText({prepared:p,requestId,confirmed:true,ledger,env,transport})).status,'UNKNOWN');a.equal(settled.status,'UNKNOWN');a.equal((await G.executeText({prepared:p,requestId,confirmed:true,ledger,env,transport})).replayed,true);a.equal(calls,1);
});

test('AIport adapter uses fixed endpoint, locked JSON output, one scoped key and no implicit retry',async()=>{
 const G=await import('../supabase/functions/_shared/ai-gateway-core.mjs'),p=G.prepare(raw,scope),hash=await G.digest(p);
 const claim={admitted:true,actor,requestId,task:p.task,version:p.version,clubId:null,inputDigest:hash,provider:'AIPORT_TEXT',model:'deepseek-v4-flash',maxTokens:256};
 const env={get:k=>({GASBOLA_AI_EXECUTION_ENABLED:'true',GASBOLA_AI_PRIMARY_PROVIDER:'AIPORT',GASBOLA_AI_PRIMARY_KEY:'aip_live_TEST_NOT_A_KEY'})[k]};
 const d=G.buildRequest(p,claim,env),b=JSON.parse(d.init.body);
 a.equal(d.url,'https://aiport.id/v1/chat/completions');a.equal(d.init.headers.Authorization,'Bearer aip_live_TEST_NOT_A_KEY');a.equal(d.init.redirect,'error');a.equal(b.model,'deepseek-v4-flash');a.equal(b.max_tokens,256);a.equal(b.stream,false);a.match(b.messages[0].content,/LOCKED SKILL identity.playerBio/);a.doesNotMatch(d.init.body,/aip_live_TEST_NOT_A_KEY/);
 a.throws(()=>G.buildRequest(p,{...claim,model:'aip_live_TEST_NOT_A_KEY'},env),/AI_POLICY_INVALID/);
 a.throws(()=>G.buildRequest(p,claim,{get:k=>k==='GASBOLA_AI_PRIMARY_KEY'?'wrong-key':env.get(k)}),/AI_CREDENTIAL_NOT_READY/);
 const output={model:claim.model,choices:[{finish_reason:'stop',message:{role:'assistant',content:JSON.stringify({headline:'Pemain',bio:'Draf profil'})}}]};
 a.equal(G.validateResult(claim,200,JSON.stringify(output)).sections.bio,'Draf profil');
 for(const invalid of [{...output,model:'other'}, {...output,choices:[{...output.choices[0],finish_reason:'length'}]}, {...output,choices:[{...output.choices[0],message:{role:'assistant',content:'not JSON'}}]}])a.throws(()=>G.validateResult(claim,200,JSON.stringify(invalid)));
 let paid=0,claimed=false,settled;const ledger={claim:async()=>claimed?{admitted:false,status:'UNKNOWN'}:(claimed=true,claim),settle:async x=>{settled=x}};const transport=async()=>{paid++;return {status:429,body:'{}'}};
 a.equal((await G.executeText({prepared:p,requestId,confirmed:true,ledger,env,transport})).status,'UNKNOWN');a.equal(settled.status,'UNKNOWN');await G.executeText({prepared:p,requestId,confirmed:true,ledger,env,transport});a.equal(paid,1);
});

test('AIport usage evidence is sanitized and never represents actual billing',async()=>{
 const G=await import('../supabase/functions/_shared/ai-gateway-core.mjs');
 const data={id:'chatcmpl_test123',usage:{prompt_tokens:120,completion_tokens:40,total_tokens:160,prompt_tokens_details:{cached_tokens:10},completion_tokens_details:{reasoning_tokens:5},apiKey:'aip_live_TEST_NOT_A_KEY'}};
 const e=G.aiportUsageEvidence(data);a.equal(e.usageReported,true);a.equal(e.providerRequestId,'chatcmpl_test123');a.equal(e.cachedTokens,10);a.equal(e.actualBillingVerified,false);a.doesNotMatch(JSON.stringify(e),/aip_live_/);
 for(const invalid of [{...data,usage:{prompt_tokens:120,completion_tokens:40,total_tokens:99}},{...data,usage:{prompt_tokens:-1,completion_tokens:2,total_tokens:1}},{}])a.equal(G.aiportUsageEvidence(invalid).usageReported,false);
 a.equal(G.aiportUsageEvidence({...data,id:'aip_live_TEST_NOT_A_KEY'}).providerRequestId,null);
});
