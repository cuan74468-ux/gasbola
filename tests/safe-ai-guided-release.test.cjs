'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const cfg=()=>{const window={};vm.runInNewContext(read('assets/supabase/preview-config.js'),{window});return window.GASBOLA_SUPABASE_PREVIEW};
test('05B.3 keeps customer gates off and preserves prior administration and editor',()=>{
 const c=cfg();
 for(const k of ['originalAIEntitlementAdminCandidate','originalAICustomerCreditAdminCandidate','originalAICustomerTextCandidate','originalAICustomerMediaCandidate','originalAIPlayerPhotoCandidate'])a.equal(c[k],false,k);
 const p=read('assets/v043b/pilot.js'),g=p.slice(p.indexOf('function guidedServiceIds('),p.indexOf('// End safe 05B.3 wrapper boundary.'));
 a.match(g,/originalAICustomerTextCandidate===true&&feature\('aiCustomerText'\)/);a.match(g,/originalAICustomerMediaCandidate===true&&feature\('aiCustomerMedia'\)/);
 a.match(g,/if\(!current\(\)\)throw Error\('WORKSPACE_CHANGED'\)/);a.match(g,/customer:true/);a.doesNotMatch(g,/jerseyRunPilot|playerPhotoRun/);a.match(g,/assetTarget:id==='club-logo'\?creativeAssetTarget\('identity.logo',scope,current\):null/);
 a.match(p,/function aiEntitlementAdminPanel\(/);a.match(p,/function creativeDesignStudio\(/);a.match(p,/case 'playerPhotoPrepare':professionalPhotoOpen\(\);break;case 'localPlayerPhotoOpen':localPlayerPhotoOpen\(\);break;/);
 const html=read('app.html');for(const f of ['creative-services','guided-services','media-result-recovery','customer-credit'])a.ok(html.indexOf('assets/brand/'+f+'.js')>=0&&html.indexOf('assets/brand/'+f+'.js')<html.indexOf('assets/v043b/pilot.js'));
 const s=require('../assets/brand/creative-services.js');for(const phase of s.phases){const page=s.renderPhase(phase,{owner:true});a.doesNotMatch(page,/data-a="guidedServiceOpen"|data-a="jerseyServiceOpen"/)}
});
test('customer transport rejects off flags before gateway and rejects unscoped requests',async()=>{
 const source=read('assets/supabase/client.js'),start=source.indexOf(' async function aiProduction(body)'),end=source.indexOf(' async function aiProviderCheck()',start);
 a.ok(start>=0&&end>start);
 const actor='11111111-1111-4111-8111-111111111111',clubId='22222222-2222-4222-8222-222222222222';
 const scope={demo:false,userId:actor,rows:{platform:false,clubs:[{id:clubId,demo:false,status:'APPROVED',member_status:'APPROVED',role:'MATCH_ADMIN'}]}};
 const config={...cfg(),originalWriteCandidate:true};let calls=0;
 const context=vm.createContext({identityOnly:true,config,originalScope:scope,uuid:x=>typeof x==='string'&&/^[0-9a-f-]{36}$/.test(x),guarded:async fn=>fn({id:actor}),client:{functions:{invoke:async()=>{calls++;return {data:{ok:true}}}}}});
 vm.runInContext(source.slice(start,end)+'\nthis.call=aiProduction;',context);
 for(const op of ['customerCatalog','customerRun','customerMediaRun','customerMediaStatus'])await a.rejects(()=>context.call({op,task:'identity.playerBio',clubId:null}),/FORBIDDEN/);
 a.equal(calls,0);config.originalAICustomerTextCandidate=true;
 await a.rejects(()=>context.call({op:'customerCatalog',task:'sponsor.proposal',clubId}),/FORBIDDEN/);
 await a.rejects(()=>context.call({op:'customerRun',task:'identity.playerBio',clubId:null,input:{},requestId:actor,quote:{creditUnits:0},confirmed:true}),/INVALID_INPUT/);
 a.equal(calls,0);
 await context.call({op:'customerCatalog',task:'identity.playerBio',clubId:null});a.equal(calls,1);
 config.originalAICustomerMediaCandidate=true;
 await a.rejects(()=>context.call({op:'customerCatalog',task:'identity.logo',clubId}),/FORBIDDEN/);
 await context.call({op:'customerCatalog',task:'media.video',clubId});a.equal(calls,2);
 await a.rejects(()=>context.call({op:'playerPhotoRun'}),/FORBIDDEN/);a.equal(calls,2);
});
