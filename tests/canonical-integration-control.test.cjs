'use strict';
const test=require('node:test'),a=require('node:assert/strict'),{create,PROJECT}=require('../assets/supabase/client.js');
const user='19400000-0000-4000-8000-000000000001',request='69400000-0000-4000-8000-000000000001',url='http://127.0.0.1/app.html';
const cfg={enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:url,migrationReadOnly:true,workspaceReadOnly:true,originalReadOnly:true,originalWriteCandidate:true,originalIntegrationControlCandidate:true};
const catalog=[["GEMINI_TEXT","TEXT","Google Gemini"],["DEEPSEEK_TEXT","TEXT","DeepSeek"],["CLAUDE_TEXT","TEXT","Anthropic Claude"],["GEMINI_IMAGE","IMAGE","Google Gemini Image"],["FLUX_IMAGE","IMAGE","Black Forest Labs FLUX"],["SEEDREAM_IMAGE","IMAGE","BytePlus Seedream"],["SEEDANCE_VIDEO","VIDEO","BytePlus Seedance"],["VEO_VIDEO","VIDEO","Google Veo"],["DANA_MERCHANT","PAYMENT","DANA Bisnis"],["QRIS_PROVIDER","PAYMENT","QRIS provider"],["WHATSAPP","NOTIFICATION","WhatsApp Business"],["ASSET_STORAGE","STORAGE","Supabase Storage"],["PUBLISHING","PUBLISHING","Publishing provider"]];
const data=()=>({contract:'GASBOLA_INTEGRATION_CONTROL_V1',userId:user,paymentEnabled:false,executionEnabled:false,providers:catalog.map(([id,capability,label])=>({id,capability,label,modelId:'',dailyCalls:0,dailyBudgetIdr:0,revision:0,updatedAt:'2026-12-07T00:00:00Z',credentialStatus:'NOT_VERIFIED',executionEnabled:false}))});
const input={provider:'GEMINI_TEXT',revision:0,request,model:'gemini-test',calls:5,budget:10000};
function harness(options={}){
 const calls=[];let response=data(),actor=user,save={id:'GEMINI_TEXT',revision:1,executionEnabled:false};
 const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:actor,is_anonymous:false}}})},rpc:async(n,args)=>{calls.push([n,args]);if(n==='get_original_workspace_rows')return {data:{contract:'GASBOLA_ORIGINAL_ROWS_V1',userId:user,readOnly:true,demo:options.demo===true,clubs:[],platform:options.admin!==false}};if(n==='get_integration_control')return {data:response};if(n==='save_integration_policy')return {data:save};throw Error('Unexpected '+n)}}}},config:{...cfg,...options.config},url,storage:{getItem:()=>null,setItem(){},removeItem(){}}});
 return {api,calls,setResponse:v=>response=v,setActor:v=>actor=v,setSave:v=>save=v};
}
test('integration control disabled, demo, non-admin and read-only never call admin RPC',async()=>{
 for(const options of [{config:{originalIntegrationControlCandidate:false}},{demo:true},{admin:false},{config:{originalWriteCandidate:false}}]){
  const h=harness(options);await h.api.readOriginalWorkspace();await a.rejects(h.api.integrationControl(),/FORBIDDEN/);await a.rejects(h.api.integrationControl(input),/FORBIDDEN/);a.equal(h.calls.length,1);
 }
});
test('valid admin read/save uses exact RPC fields and keeps all providers off',async()=>{
 const h=harness();await h.api.readOriginalWorkspace();a.deepEqual(await h.api.integrationControl(),data());
 a.deepEqual(await h.api.integrationControl(input),{id:'GEMINI_TEXT',revision:1,executionEnabled:false});
 a.deepEqual(h.calls.at(-1),['save_integration_policy',{p_provider:input.provider,p_revision:0,p_request:request,p_model:input.model,p_calls:5,p_budget:10000}]);
});
test('malformed provider state and secret-looking fields fail closed',async()=>{
 const h=harness();await h.api.readOriginalWorkspace();
 for(const modify of [d=>{d.providers[1]=d.providers[0]},d=>{d.providers[0].apiKey='fake'},d=>{d.providers[0].modelId='sk-fake'},d=>{d.providers[0].dailyCalls=1},d=>{d.providers[0].executionEnabled=true},d=>{d.providers[0].label='Forged'},d=>{d.userId=request},d=>{d.paymentEnabled=true}]){
  const d=data();modify(d);h.setResponse(d);await a.rejects(h.api.integrationControl(),/INVALID_WORKSPACE_RESPONSE/);
 }
 const before=h.calls.length;
 for(const v of [{...input,provider:'UNKNOWN'},{...input,provider:'WHATSAPP'},{...input,model:'sk-test'},{...input,budget:0},{...input,calls:101},{...input,budget:1000001},{...input,apiKey:'fake'}])await a.rejects(h.api.integrationControl(v),/INVALID_INPUT/);
 a.equal(h.calls.length,before);
 h.setSave({id:input.provider,revision:1,executionEnabled:true});await a.rejects(h.api.integrationControl(input),/INVALID_RESPONSE/);
});
test('changed identity never sends policy updates',async()=>{const h=harness();await h.api.readOriginalWorkspace();h.setActor(request);await a.rejects(h.api.integrationControl(input),/WORKSPACE_CHANGED|SESSION_CHANGED/);a.equal(h.calls.length,1)});
