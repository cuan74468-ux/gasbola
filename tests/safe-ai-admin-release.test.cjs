'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
test('customer admin entry is dormant by default and checks the live gates before each action',()=>{
 const window={};vm.runInNewContext(read('assets/supabase/preview-config.js'),{window});
 const cfg=window.GASBOLA_SUPABASE_PREVIEW;a.equal(cfg.originalAIEntitlementAdminCandidate,false);a.equal(cfg.originalAICustomerCreditAdminCandidate,false);
 const p=read('assets/v043b/pilot.js'),s=p.slice(p.indexOf('function aiEntitlementAdminPanel(){'),p.indexOf('function aiCreditEdit('));
 a.match(s,/if\(!aiControlAllowed\(\)\|\|window\.GASBOLA_SUPABASE_PREVIEW\?\.originalAIEntitlementAdminCandidate!==true\)/);
 a.match(s,/!leaving&&window\.GASBOLA_SUPABASE_PREVIEW\?\.originalAIEntitlementAdminCandidate===true/);
 a.match(s,/\['customerCreditAdminRead','customerCreditAdminGrant'\]\.includes\(body.op\)&&window\.GASBOLA_SUPABASE_PREVIEW\?\.originalAICustomerCreditAdminCandidate!==true/);
 a.doesNotMatch(s,/customerMediaRun|playerPhotoRun|customerRun/);
 const html=read('app.html');a.ok(html.indexOf('assets/brand/customer-credit.js')>=0&&html.indexOf('assets/brand/customer-credit.js')<html.indexOf('assets/v043b/pilot.js'));
});
