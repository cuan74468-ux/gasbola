'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
test('staged backend has explicit customer/admin defaults off and canonical cache parity',()=>{
 const window={};vm.runInNewContext(read('assets/supabase/preview-config.js'),{window});const c=window.GASBOLA_SUPABASE_PREVIEW;
 for(const k of ['originalAIEntitlementAdminCandidate','originalAICustomerCreditAdminCandidate','originalAICustomerTextCandidate','originalAICustomerMediaCandidate','originalAIPlayerPhotoCandidate','originalAIJerseyPilotCandidate','originalPlatformClubLifecycleCandidate','originalSuspendedHistoryCandidate'])a.equal(c[k],false,k);
 for(const p of ['app.html','auth.html','index.html','supabase-preview.html'])a.match(read(p),/preview-config\.js\?v=commerce-release6/);
 const cl=read('assets/supabase/client.js');a.match(cl,/originalAIEntitlementAdminCandidate!==true/);a.match(cl,/originalAICustomerCreditAdminCandidate!==true/);
 const block=cl.slice(cl.indexOf(' async function aiProduction(body)'),cl.indexOf(' async function aiProviderCheck()'));
 a.match(block,/originalAICustomerTextCandidate!==true/);a.match(block,/originalAICustomerMediaCandidate!==true/);a.match(block,/originalAIPlayerPhotoCandidate!==true/);a.match(block,/originalAIJerseyPilotCandidate!==true/);
});
