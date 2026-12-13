'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const get=p=>fs.readFileSync(p,'utf8');
test('staged lifecycle frontend is default off and Commerce cannot dispatch',()=>{
 const config=get('assets/supabase/preview-config.js'),client=get('assets/supabase/client.js'),entry=get('assets/supabase/original-entry.js'),ui=get('assets/brand/platform-control.js'),pilot=get('assets/v043b/pilot.js');
 for(const k of ['originalPlatformClubLifecycleCandidate','originalSuspendedHistoryCandidate'])a.match(config,new RegExp('"'+k+'"\\s*:\\s*false'));
 a.match(client,/\['clubPreflight','transitionClub'\]\.includes\(input.op\)&&config.originalPlatformClubLifecycleCandidate!==true/);
 a.match(client,/if\(input.op==='commerceCleanup'\)throw Error\('FORBIDDEN'\)/);
 a.match(client,/config.originalSuspendedHistoryCandidate!==true\|\|!scope\|\|scope.demo\|\|input\?\.section==='commerce'/);
 a.match(entry,/async function suspendedHistory\(input\).*originalSuspendedHistoryCandidate!==true/);
 a.match(ui,/const clubLifecycle=\(\)=>connected&&window.GASBOLA_SUPABASE_PREVIEW\?\.originalPlatformClubLifecycleCandidate===true/);
 a.doesNotMatch(ui,/invoke\(\{op:'commerceCleanup'/);
 a.match(pilot,/function suspendedHistoryAvailable\(\).*originalSuspendedHistoryCandidate===true/);
});
