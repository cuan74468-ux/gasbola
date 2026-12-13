'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const origin='https://cuan74468-ux.github.io',project='https://vtguqdxzexxztocspakr.supabase.co',actor='19800000-0000-4000-8000-000000000001',session='29800000-0000-4000-8000-000000000001',requestId='69800000-0000-4000-8000-000000000001';
const raw={task:'identity.playerBio',clubId:null,input:{displayName:'Pemain',position:'FW'}};
const token=(extra={})=>'Bearer mock.'+Buffer.from(JSON.stringify({sub:actor,session_id:session,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600,...extra})).toString('base64url')+'.test';
const req=(body,auth=token())=>new Request(origin+'/gasbola/api',{method:'POST',headers:{origin,authorization:auth,'content-type':'application/json'},body:JSON.stringify(body)});
const response=(x,status=200)=>new Response(JSON.stringify(x),{status});
function setup(enabled=true){
 let paid=0,calls=[],jobs=new Map(),restricted=false;
 const env={get:k=>({SUPABASE_URL:project,SUPABASE_ANON_KEY:'TEST_ANON',SUPABASE_SERVICE_ROLE_KEY:'TEST_SERVICE',GASBOLA_AI_PRIMARY_KEY:'FAKE_TEST_KEY_ONLY',GASBOLA_AI_PRIMARY_PROVIDER:'GEMINI',GASBOLA_AI_EXECUTION_ENABLED:'true',GASBOLA_AI_CUSTOMER_TEXT_ENABLED:enabled?'true':'false'})[k]};
 const fetcher=async(url,opt)=>{
  if(url===project+'/auth/v1/user'){calls.push('auth');return response({id:actor,is_anonymous:false})}
  if(url.startsWith(project+'/rest/v1/rpc/')){
   const name=url.split('/').pop(),p=JSON.parse(opt.body);calls.push(name);
   a.equal(opt.headers.Authorization,'Bearer TEST_SERVICE');a.equal(p.p_actor,actor);
   if(name.startsWith('customer_ai_text_'))a.equal(p.p_session,session);
   if(name==='customer_ai_text_quote')return response({contract:'GASBOLA_AI_QUOTE_V1',actor,task:p.p_task,clubId:p.p_club,role:null,provider:'GEMINI_TEXT',model:'gemini-test',maxTokens:512,policyRevision:1,providerRevision:1,estimatedIdr:50,creditUnits:10});
   if(name==='customer_ai_text_reserve'){a.equal(p.p_credit_units,10);if(!jobs.has(p.p_request))jobs.set(p.p_request,{status:'RESERVED',digest:p.p_digest});return response({status:jobs.get(p.p_request).status,requestId:p.p_request,estimatedIdr:50})}
   if(name==='claim_ai_gateway_job'){const j=jobs.get(p.p_request);a.equal(j.digest,p.p_digest);if(j.status!=='RESERVED')return response({admitted:false,status:j.status});j.status='RUNNING';return response({admitted:true,actor,requestId:p.p_request,task:raw.task,version:'1.0.0',clubId:null,inputDigest:j.digest,provider:'GEMINI_TEXT',model:'gemini-test',maxTokens:512})}
   if(name==='settle_ai_gateway_job'){const j=jobs.get(p.p_request);j.status=p.p_status;j.output=p.p_output;return response({status:j.status})}
   if(name==='customer_ai_text_status'){const j=jobs.get(p.p_request);return response(j?{status:j.status,requestId:p.p_request,task:raw.task,clubId:null,estimatedIdr:50,output:restricted?null:j.output??null,reviewRequired:true,actualBillingVerified:false}:{status:'NOT_FOUND'})}
   if(name==='customer_ai_text_cancel'){const j=jobs.get(p.p_request);if(j.status==='RESERVED')j.status='CANCELLED';return response({requestId:p.p_request,modality:'TEXT',state:j.status,cancelled:j.status==='CANCELLED',actualBillingVerified:false})}
   if(name==='customer_ai_text_history')return response({jobs:[],actualBillingVerified:false});
   throw Error('unexpected RPC '+name);
  }
  a.equal(new URL(url).hostname,'generativelanguage.googleapis.com');paid++;return response({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({headline:'Pemain',bio:'Draf profil'})}]}}]});
 };
 return {env,fetcher,calls,jobs,paid:()=>paid,restrict:()=>{restricted=true}};
}
test('customer gateway derives session after Auth, uses service RPC, positive credit and one dispatch',async()=>{
 const {handler}=await import('../supabase/functions/_shared/ai-gateway-http.mjs');const S=setup(),h=handler(S.env,S.fetcher);
 const q=await (await h(req({op:'customerQuote',...raw}))).json();a.equal(q.quote.creditUnits,10);a.equal(S.paid(),0);
 const run={op:'customerRun',...raw,quote:q.quote,requestId,confirmed:true};a.equal((await (await h(req({...run,actor}))).json()).error,'INVALID_INPUT');
 a.equal((await (await h(req({...run,confirmed:false}))).json()).error,'AI_CONFIRMATION_REQUIRED');a.equal(S.paid(),0);
 a.equal((await (await h(req(run))).json()).status,'SUCCEEDED');a.equal(S.paid(),1);a.equal((await (await h(req(run))).json()).status,'SUCCEEDED');a.equal(S.paid(),1);
 S.restrict();const x=await (await h(req({op:'customerStatus',requestId}))).json();a.equal(x.output,null);a.equal(x.outputRestricted,true);
 a.ok(!S.calls.includes('get_ai_gateway_control'));a.ok(!S.calls.includes('reserve_ai_gateway_job'));
});
test('default-off and invalid session reject before privileged RPC; recovery survives closure',async()=>{
 const {handler}=await import('../supabase/functions/_shared/ai-gateway-http.mjs');const S=setup(false),h=handler(S.env,S.fetcher);
 a.equal((await (await h(req({op:'customerQuote',...raw}))).json()).error,'AI_EXECUTION_DISABLED');a.deepEqual(S.calls,['auth']);
 for(const extra of [{sub:session},{role:'service_role'},{session_id:'bad'},{exp:1}])a.equal((await h(req({op:'customerStatus',requestId},token(extra)))).status,401);
 a.equal(S.calls.filter(c=>c!=='auth').length,0);
 S.jobs.set(requestId,{status:'RESERVED'});a.equal((await (await h(req({op:'customerCancel',requestId}))).json()).cancelled,true);
 a.equal((await (await h(req({op:'customerStatus',requestId}))).json()).status,'CANCELLED');a.equal(S.paid(),0);
});
test('customer compiler authority is limited to the dedicated user-brief allowlist',async()=>{const {prepare}=await import('../supabase/functions/_shared/ai-gateway-core.mjs');const authority={trusted:true,actor,admin:false,customer:true,demo:false,profileExists:true};a.equal(prepare(raw,authority).task,raw.task);a.throws(()=>prepare(raw,{...authority,customer:false}),/FORBIDDEN/);a.throws(()=>prepare({...raw,task:'finance.summary'},authority),/FORBIDDEN/)});
