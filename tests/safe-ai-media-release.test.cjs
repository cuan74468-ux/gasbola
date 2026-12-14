'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const config=()=>{const window={};vm.runInNewContext(read('assets/supabase/preview-config.js'),{window});return window.GASBOLA_SUPABASE_PREVIEW};
test('photo and jersey routes remain separately default-off, with local preparation retained',()=>{
 const c=config();for(const k of ['originalAIEntitlementAdminCandidate','originalAICustomerCreditAdminCandidate','originalAICustomerTextCandidate','originalAICustomerMediaCandidate','originalAIPlayerPhotoCandidate','originalAIJerseyPilotCandidate'])a.equal(c[k],false,k);
 const p=read('assets/v043b/pilot.js'),b=p.slice(p.indexOf('// Safe 05B.4'),p.indexOf('// End safe 05B.4'));
 a.match(b,/originalAIJerseyPilotCandidate===true/);a.match(b,/originalAIPlayerPhotoCandidate===true&&feature\('aiPlayerPhoto'\)/);
 a.match(b,/if\(!professionalPhotoAllowed\(\)\)return localPlayerPhotoOpen\(\)/);a.match(b,/state\.profile\.uid===actor/);
 a.match(b,/can\('OWNER'\)/);a.match(b,/bridge\.mediaWrite\(\{kind:'PROFILE',revision,jpeg\}\)/);a.match(b,/bridge\.jersey\(scope,slot,'create',file\)/);
 const html=read('app.html');for(const name of ['creative-asset-apply','jersey-service','player-photo-preparation','customer-credit','guided-services'])a.ok(html.indexOf('assets/brand/'+name+'.js')>=0&&html.indexOf('assets/brand/'+name+'.js')<html.indexOf('assets/v043b/pilot.js'));
});
test('AI transport denies photo and jersey before network while flags are off',async()=>{
 const s=read('assets/supabase/client.js'),start=s.indexOf(' async function aiProduction(body)'),end=s.indexOf(' async function aiProviderCheck()',start);a.ok(start>=0&&end>start);
 const id='11111111-1111-4111-8111-111111111111',clubId='22222222-2222-4222-8222-222222222222';
 const scope={demo:false,userId:id,rows:{platform:true,clubs:[{id:clubId,demo:false,status:'APPROVED',member_status:'APPROVED',role:'OWNER'}]}};
 const cfg={...config(),originalWriteCandidate:true,originalAIGatewayControlCandidate:true};let calls=0;
 const ctx=vm.createContext({identityOnly:true,config:cfg,originalScope:scope,uuid:x=>typeof x==='string'&&/^[0-9a-f-]{36}$/.test(x),guarded:async fn=>fn({id}),client:{functions:{invoke:async()=>{calls++;return {data:{ok:true}}}}}});
 vm.runInContext(s.slice(start,end)+'\nthis.call=aiProduction;',ctx);
 for(const op of ['playerPhotoReferenceCheck','playerPhotoQuote','playerPhotoRun','jerseyReferenceCheck','jerseyQuote','jerseyRunPilot'])await a.rejects(()=>ctx.call({op}),/FORBIDDEN/);
 await a.rejects(()=>ctx.call({op:'customerCatalog',task:'identity.photo',clubId:null}),/FORBIDDEN/);a.equal(calls,0);
 cfg.originalAIPlayerPhotoCandidate=true;await a.rejects(()=>ctx.call({op:'playerPhotoRun'}),/INVALID_INPUT/);a.equal(calls,0);
 cfg.originalAIJerseyPilotCandidate=true;await a.rejects(()=>ctx.call({op:'jerseyRunPilot'}),/INVALID_INPUT/);a.equal(calls,0);
});
