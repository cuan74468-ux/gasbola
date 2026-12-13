'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {create,PROJECT}=require('../assets/supabase/client.js');
const actor='19600000-0000-4000-8000-000000000001',target='19600000-0000-4000-8000-000000000002',
 session='29600000-0000-4000-8000-000000000001',requestId='69600000-0000-4000-8000-000000000001';
const origin='https://cuan74468-ux.github.io',url='http://127.0.0.1/app.html';
const balance={available:7,held:3,spent:1};
const grant={op:'customerCreditAdminGrant',target,requestId,units:10,reason:'program klub',balance,confirmed:true};
const read={op:'customerCreditAdminRead',target,requestId:null};
const receipt={contract:'GASBOLA_CUSTOMER_CREDIT_GRANT_V1',actor,target,requestId,units:10,available:17,held:3,spent:1,cashValue:false,paymentsEnabled:false};
async function harness(options={}){
 const {handler}=await import('../supabase/functions/_shared/ai-gateway-http.mjs');
 const calls=[];
 const claims={sub:actor,role:'authenticated',exp:Math.floor(Date.now()/1000)+600,session_id:session,...options.claims};
 const token='Bearer local.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.fixture';
 const env={get:key=>({SUPABASE_URL:PROJECT,SUPABASE_ANON_KEY:'local-anon',SUPABASE_SERVICE_ROLE_KEY:'local-worker',
  GASBOLA_AI_ENTITLEMENT_ADMIN_ENABLED:options.entitlementOff?undefined:'true',
  GASBOLA_AI_CUSTOMER_CREDIT_ADMIN_ENABLED:options.off?undefined:'true'})[key]};
 const h=handler(env,async(u,opt)=>{
  if(u===PROJECT+'/auth/v1/user')return Response.json({id:actor,is_anonymous:false});
  const name=u.split('/').pop(),args=JSON.parse(opt.body);
  calls.push({name,args,auth:opt.headers.Authorization});
  a.equal(u,PROJECT+'/rest/v1/rpc/'+name);
  if(name==='get_ai_gateway_control')return Response.json({contract:'GASBOLA_AI_CONTROL_V1',actor:options.other?target:actor});
  if(name==='grant_ai_customer_credit_admin'){
   if(options.denied)return Response.json({message:options.denied},{status:403});
   return Response.json({...receipt,...options.patch});
  }
  if(name==='get_ai_customer_credit_admin')return Response.json({contract:'GASBOLA_CUSTOMER_CREDIT_ADMIN_V1',
    actor,target,balance,enabled:true,cashValue:false,paymentsEnabled:false,history:[],receipt:args.p_request?receipt:null,...options.patch});
  throw Error('unexpected operation');
 });
 const request=async body=>h(new Request(origin+'/gasbola/api',{method:'POST',headers:{origin,authorization:token,'content-type':'application/json'},body:JSON.stringify(body)}));
 const config={enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:url,migrationReadOnly:true,
  workspaceReadOnly:true,originalReadOnly:true,originalWriteCandidate:true,originalAIGatewayControlCandidate:true,
  originalAIEntitlementAdminCandidate:true,originalAICustomerCreditAdminCandidate:true,...options.config};
 const api=create({url,config,storage:{getItem:()=>null,setItem(){},removeItem(){}},sdk:{createClient:()=>({
   auth:{getUser:async()=>({data:{user:{id:actor,is_anonymous:false}}})},
   rpc:async name=>{a.equal(name,'get_original_workspace_rows');return {data:{contract:'GASBOLA_ORIGINAL_ROWS_V1',userId:actor,readOnly:true,demo:!!options.demo,clubs:[],platform:!options.regular}}},
   functions:{invoke:async(name,{body})=>{a.equal(name,'ai-gateway');const r=await request(body);return r.ok?{data:await r.json()}:{error:await r.json()}}}
 })}});
 await api.readOriginalWorkspace();
 return {api,request,calls,token};
}
test('credit client blocks accounts, demo, missing switches and unconfirmed mutations before dispatch',async()=>{
 for(const options of [{regular:true},{demo:true},...['originalAIEntitlementAdminCandidate','originalAICustomerCreditAdminCandidate','originalAIGatewayControlCandidate'].map(key=>({config:{[key]:undefined}}))]){
  const h=await harness(options);
  for(const body of [read,grant])await a.rejects(h.api.aiProduction(body),/FORBIDDEN/);
  a.deepEqual(h.calls,[]);
 }
 const h=await harness();
 for(const patch of [{target:actor},{units:-1},{units:1001},{units:0.5},{balance:{...balance,extra:1}},{confirmed:false},{reason:'  '},{actor}]){
  await a.rejects(h.api.aiProduction({...grant,...patch}),/FORBIDDEN|INVALID_INPUT/);
 }
 a.deepEqual(h.calls,[]);
});
test('gateway binds the verified admin and session to one service grant, reads as caller only',async()=>{
 const h=await harness();
 a.deepEqual(await h.api.aiProduction(grant),receipt);
 a.deepEqual(h.calls,[{name:'get_ai_gateway_control',args:{},auth:h.token},{name:'grant_ai_customer_credit_admin',auth:'Bearer local-worker',
  args:{p_actor:actor,p_session:session,p_target:target,p_request:requestId,p_balance:balance,p_units:10,p_reason:grant.reason}}]);
 a.deepEqual((await h.api.aiProduction({...read,requestId})).receipt,receipt);
 a.deepEqual(h.calls.at(-1),{name:'get_ai_customer_credit_admin',auth:h.token,args:{p_target:target,p_request:requestId}});
});
test('no grant with a closed gate, forged caller, wrong control scope or invalid payload',async()=>{
 for(const opts of [{off:true},{entitlementOff:true},{other:true},{claims:{exp:1}},{claims:{sub:target}},{claims:{session_id:'x'}}]){
  const h=await harness(opts);a.equal((await h.request(grant)).ok,false);
  a.ok(h.calls.every(c=>c.name==='get_ai_gateway_control'));
 }
 const h=await harness();
 for(const patch of [{target:actor},{confirmed:false},{reason:'abc\nxyz'},{units:0},{units:1.1},{units:1001},{balance:null},{requestId:'x'},{actor},{session}]){
  a.equal((await h.request({...grant,...patch})).status,400);
 }
 a.ok(h.calls.every(c=>c.name==='get_ai_gateway_control'));
 const closed=await harness({off:true});
 const d=await closed.api.aiProduction({...read,requestId});
 a.equal(d.enabled,false);a.deepEqual(d.receipt,receipt);
});
test('credit recovery rejects mismatched receipts and never retries an uncertain grant',async()=>{
 for(const patch of [{target:actor},{actor:target},{requestId:actor},{available:18},{spent:0},{held:2},{units:12},{paymentsEnabled:true},{extra:true}]){
  const h=await harness({patch});const r=await h.request(grant);
  a.equal(r.status,503);a.equal((await r.json()).automaticRetry,false);a.equal(h.calls.length,2);
 }
 for(const code of ['AI_CREDIT_STALE','AI_CREDIT_GRANT_LIMIT','AI_EXECUTION_DISABLED']){
  const h=await harness({denied:code});
  a.deepEqual(await h.api.aiProduction(grant),{contract:'GASBOLA_CUSTOMER_CREDIT_DECLINED_V1',actor,target,requestId,code,automaticRetry:false});
 }
});
