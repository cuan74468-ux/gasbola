'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {build}=require('../scripts/legacy-integrated-rehearsal.cjs');
test('integrated rehearsal refuses incorrect account or demo headers',()=>{assert.throws(()=>build({accountRows:[['bad']],demoRows:[['bad']]}),/HEADERS/)});
test('integrated rehearsal rejects repeated legacy account identities',()=>{const h=['user_id','google_subject','email','display_name','status','created_at','last_login_at'];const a=['u','g','','','ACTIVE','',''];assert.throws(()=>build({accountRows:[h,a,a],demoRows:[['user_id','enabled','label']]}),/ACCOUNT_REVIEW/)});
