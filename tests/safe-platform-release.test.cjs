'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const get=p=>fs.readFileSync(p,'utf8');
test('staged lifecycle and commerce frontend remain independently default off',()=>{
 const config=get('assets/supabase/preview-config.js'),client=get('assets/supabase/client.js'),entry=get('assets/supabase/original-entry.js'),ui=get('assets/brand/platform-control.js'),pilot=get('assets/v043b/pilot.js');
 for(const k of ['originalPlatformClubLifecycleCandidate','originalSuspendedHistoryCandidate','originalCommerceCandidate'])a.match(config,new RegExp('"'+k+'"\\s*:\\s*false'));
 a.match(client,/\['clubPreflight','transitionClub'\]\.includes\(input.op\)&&config.originalPlatformClubLifecycleCandidate!==true/);
 a.match(client,/if\(input.op==='commerceCleanup'&&\(config.originalPlatformClubLifecycleCandidate!==true\|\|config.originalCommerceCandidate!==true\)\)throw Error\('FORBIDDEN'\)/);
 a.match(client,/config.originalSuspendedHistoryCandidate!==true\|\|!scope\|\|scope.demo\|\|input\?\.section==='commerce'&&config.originalCommerceCandidate!==true/);
 a.match(entry,/async function suspendedHistory\(input\).*originalSuspendedHistoryCandidate!==true/);
 a.match(ui,/const clubLifecycle=\(\)=>connected&&window.GASBOLA_SUPABASE_PREVIEW\?\.originalPlatformClubLifecycleCandidate===true/);
 a.match(ui,/if\(!current\(\)\|\|busy\|\|!cleanup.isConnected\|\|!clubLifecycle\(\)\|\|window.GASBOLA_SUPABASE_PREVIEW\?\.originalCommerceCandidate!==true\)return/);
 a.match(ui,/invoke\(\{op:'commerceCleanup'/);
 a.match(pilot,/function suspendedHistoryAvailable\(\).*originalSuspendedHistoryCandidate===true/);
});

test('actual platform transport rejects cleanup unless both independent flags allow it',async()=>{
 const source=get('assets/supabase/client.js'),start=source.indexOf(' async function platformControl(input)'),end=source.indexOf(' async function integrationControl(',start);
 a.ok(start>=0&&end>start);
 for(const lifecycle of [false,true])for(const commerce of [false,true]){
  let calls=0;
  const ctx={identityOnly:true,config:{originalWriteCandidate:true,originalPlatformConsoleCandidate:true,originalPlatformClubLifecycleCandidate:lifecycle,originalCommerceCandidate:commerce},originalScope:{demo:false,rows:{platform:true}},guarded:async()=>{calls++;throw Error('TRANSPORT_REACHED')}};
  const call=vm.runInNewContext(source.slice(start,end)+'\nplatformControl',ctx);
  await a.rejects(()=>call({op:'commerceCleanup'}),lifecycle&&commerce?/TRANSPORT_REACHED/:/FORBIDDEN/);
  a.equal(calls,lifecycle&&commerce?1:0);
 }
});
