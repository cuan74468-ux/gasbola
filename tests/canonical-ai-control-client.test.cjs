'use strict';
const test=require('node:test'),a=require('node:assert/strict'),{create,PROJECT}=require('../assets/supabase/client.js'),routes=require('../supabase/functions/_shared/routes.json');
const user='19800000-0000-4000-8000-000000000001',request='69800000-0000-4000-8000-000000000001',url='http://127.0.0.1/app.html';
const cfg={enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:url,migrationReadOnly:true,workspaceReadOnly:true,originalReadOnly:true,originalWriteCandidate:true,originalAIGatewayControlCandidate:true};
const data=()=>({contract:'GASBOLA_AI_CONTROL_V1',actor:user,actualBillingVerified:false,policy:{enabled:false,provider:null,dailyBudgetIdr:0,maxEstimatedIdr:0,userDailyCalls:0,maxTokens:512,revision:0},routes:routes.map(x=>({task:x.id,capability:x.capability,state:x.execution,provider:null,model:null,estimatedIdr:null,maxTokens:null}))});
const input={request,revision:0,change:{kind:'GLOBAL',provider:'AIPORT_TEXT',dailyBudgetIdr:100,maxEstimatedIdr:50,userDailyCalls:2,maxTokens:512}};
function harness(options={}){
 const calls=[];let response=data(),actor=user,save={revision:1,executionEnabled:false},preset={contract:'GASBOLA_AI_DEFAULT_SETUP_V2',revision:38,changes:39,executionEnabled:false},catalog={provider:'AIPORT_TEXT',catalogVerified:true,models:['deepseek-v4-flash'],actualBillingVerified:false,paidExecutionTested:false};
 const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:actor,is_anonymous:false}}})},functions:{invoke:async(n,args)=>{calls.push([n,args]);return {data:catalog}}},rpc:async(n,args)=>{calls.push([n,args]);if(n==='get_original_workspace_rows')return {data:{contract:'GASBOLA_ORIGINAL_ROWS_V1',userId:user,readOnly:true,demo:options.demo===true,clubs:options.clubs||[],platform:options.admin!==false}};if(n==='get_ai_gateway_control')return {data:response};if(n==='save_ai_gateway_control')return {data:save};if(n==='save_ai_default_setup')return {data:preset};throw Error('Unexpected '+n)}}}},config:{...cfg,...options.config},url,storage:{getItem:()=>null,setItem(){},removeItem(){}}});
 return {api,calls,setResponse:v=>response=v,setActor:v=>actor=v,setSave:v=>save=v,setPreset:v=>preset=v,setCatalog:v=>catalog=v};
}
test('AI administration strictly gated and exact draft save',async()=>{
 for(const o of [{demo:true},{admin:false},{config:{originalAIGatewayControlCandidate:false}},{config:{originalWriteCandidate:false}}]){
  const h=harness(o);await h.api.readOriginalWorkspace();await a.rejects(h.api.aiGatewayControl(),/FORBIDDEN/);await a.rejects(h.api.aiGatewayControl(input),/FORBIDDEN/);a.equal(h.calls.length,1);
 }
 const h=harness();await h.api.readOriginalWorkspace();a.deepEqual(await h.api.aiGatewayControl(),data());
 a.deepEqual(await h.api.aiGatewayControl(input),{revision:1,executionEnabled:false});a.deepEqual(h.calls.at(-1),['save_ai_gateway_control',{p_request:request,p_revision:0,p_change:input.change}]);
 const before=h.calls.length;
 for(const change of [{kind:'ENABLE'},...['GEMINI_TEXT','DEEPSEEK_TEXT','CLAUDE_TEXT','TOKENOBRAL'].map(provider=>({...input.change,provider})),{...input.change,apiKey:'secret'},{...input.change,maxEstimatedIdr:101},{kind:'TASK',task:'identity.photo',model:'fake',estimatedIdr:1,maxTokens:64},{kind:'TASK',task:'identity.playerBio',model:'sk-secret',estimatedIdr:1,maxTokens:64},{kind:'TASK',task:'identity.playerBio',model:'aip_live_TEST_NOT_A_KEY',estimatedIdr:1,maxTokens:64}])await a.rejects(h.api.aiGatewayControl({...input,change}),/INVALID_INPUT/);
 a.equal(h.calls.length,before);
 h.setSave({revision:1,executionEnabled:true});await a.rejects(h.api.aiGatewayControl(input),/INVALID_RESPONSE/);
});
test('AI control rejects forged actor, capability, duplicated routes and secrets',async()=>{
 const h=harness();await h.api.readOriginalWorkspace();
 for(const modify of [d=>{d.actor=request},d=>{d.routes[1]=d.routes[0]},d=>{d.routes[0].apiKey='fake'},d=>{d.routes[0].capability='VIDEO'},d=>{d.policy.dailyBudgetIdr=-1},d=>{d.actualBillingVerified=true}]){
  const d=data();modify(d);h.setResponse(d);await a.rejects(h.api.aiGatewayControl(),/INVALID_WORKSPACE_RESPONSE/);
 }
 h.setActor(request);await a.rejects(h.api.aiGatewayControl(input),/WORKSPACE_CHANGED|SESSION_CHANGED/);
});

test('AIport account catalog check requires live admin scope and rejects secret-shaped model IDs',async()=>{
 for(const o of [{demo:true},{admin:false},{config:{originalAIGatewayControlCandidate:false}}]){const h=harness(o);await h.api.readOriginalWorkspace();await a.rejects(h.api.aiProviderCheck(),/FORBIDDEN/);a.equal(h.calls.length,1)}
 const h=harness();await h.api.readOriginalWorkspace();const d=await h.api.aiProviderCheck();a.deepEqual(d.models,['deepseek-v4-flash']);a.deepEqual(h.calls.at(-1),['ai-gateway',{body:{op:'providerCheck'}}]);
 for(const z of [{...d,apiKey:'fake'},{...d,models:['aip_live_TEST_NOT_A_KEY']},{...d,models:['same','same']},{...d,paidExecutionTested:true}]){h.setCatalog(z);await a.rejects(h.api.aiProviderCheck(),/INVALID_WORKSPACE_RESPONSE/)}
 h.setActor(request);await a.rejects(h.api.aiProviderCheck(),/WORKSPACE_CHANGED|SESSION_CHANGED/);
});

test('AIport V2 preset is opt-in, admin-only and validates the exact receipt',async()=>{
 const config={originalAIDefaultSetupCandidate:true};
 for(const o of [{},{config:{...config,originalWriteCandidate:false}},{config:{...config,originalAIGatewayControlCandidate:false}},{config,demo:true},{config,admin:false}]){const h=harness(o);await h.api.readOriginalWorkspace();await a.rejects(h.api.aiDefaultSetup(request),/FORBIDDEN/);a.equal(h.calls.length,1)}
 const h=harness({config});await h.api.readOriginalWorkspace();
 const expected={contract:'GASBOLA_AI_DEFAULT_SETUP_V2',revision:38,changes:39,executionEnabled:false};
 a.deepEqual(await h.api.aiDefaultSetup(request),expected);a.deepEqual(h.calls.at(-1),['save_ai_default_setup',{p_request:request}]);
 for(const bad of [{...expected,contract:'GASBOLA_AI_DEFAULT_SETUP_V1'},{...expected,revision:40},{...expected,changes:41},{...expected,executionEnabled:true}]){h.setPreset(bad);await a.rejects(h.api.aiDefaultSetup(request),/INVALID_RESPONSE/)}
 const before=h.calls.length;await a.rejects(h.api.aiDefaultSetup('invalid'),/FORBIDDEN/);a.equal(h.calls.length,before);
 h.setActor(request);await a.rejects(h.api.aiDefaultSetup(request),/WORKSPACE_CHANGED|SESSION_CHANGED/);
});

test('read-only canonical preview validates exact task, membership, response and readiness',async()=>{
 const club='39800000-0000-4000-8000-000000000001',fixture='39800000-0000-4000-8000-000000000002',clubs=[{id:club,demo:false,status:'APPROVED',member_status:'APPROVED',role:'OWNER'}],h=harness({clubs});
 await h.api.readOriginalWorkspace();
 const readiness={contract:'GASBOLA_CANONICAL_CONTEXT_READINESS_V1',actor:user,previewTasks:['competition.report'],executionEnabled:false,reviewRequired:true};
 h.setCatalog(readiness);a.deepEqual(await h.api.aiProduction({op:'contextReadiness'}),readiness);
 const body={op:'contextPreview',task:'competition.report',clubId:club,fixtureId:fixture},d={contract:'GASBOLA_CANONICAL_FIXTURE_CONTEXT_V1',task:body.task,clubId:club,fixtureId:fixture,source:'CANONICAL_FIXTURE',input:{home:'A',away:'B',score:'1 : 0',matchFacts:'Final'},executionEnabled:false,reviewRequired:true};
 h.setCatalog(d);a.deepEqual(await h.api.aiProduction(body),d);
 const before=h.calls.length;for(const b of [{...body,input:{}},{...body,task:'sponsor.deliveryReport'},{...body,clubId:fixture},{...body,fixtureId:'bad'}])await a.rejects(h.api.aiProduction(b),/INVALID_INPUT|FORBIDDEN/);
 a.equal(h.calls.length,before);
 for(const bad of [{...d,executionEnabled:true},{...d,clubId:fixture},{...d,input:{...d.input,private:'x'}},{...d,source:'CANONICAL_WORKSPACE'}]){h.setCatalog(bad);await a.rejects(h.api.aiProduction(body),/INVALID_WORKSPACE_RESPONSE/)}
 for(const options of [{admin:false,clubs},{demo:true,clubs},{clubs:[]}]){const x=harness(options);await x.api.readOriginalWorkspace();await a.rejects(x.api.aiProduction(body),/FORBIDDEN/)}
});
