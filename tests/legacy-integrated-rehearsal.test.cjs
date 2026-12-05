'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {build}=require('../scripts/legacy-integrated-rehearsal.cjs');
test('integrated rehearsal refuses incorrect account or demo headers',()=>{assert.throws(()=>build({accountRows:[['bad']],demoRows:[['bad']]}),/HEADERS/)});
test('integrated rehearsal rejects repeated legacy account identities',()=>{const h=['user_id','google_subject','email','display_name','status','created_at','last_login_at'];const a=['u','g','','','ACTIVE','',''];assert.throws(()=>build({accountRows:[h,a,a],demoRows:[['user_id','enabled','label']]}),/ACCOUNT_REVIEW/)});

test('strict identity gate cannot be bypassed by missing verified Google accounts',()=>{const h=['user_id','google_subject','email','display_name','status','created_at','last_login_at'];const empty={rev:0,profiles:[],clubs:[],members:[],requests:[],seasons:[],days:[],attendance:[],comps:[],cycles:[],dues:[],cash:[],audit:[],receipts:[],sparring:[],guests:[]};const chunks=[['chunk','json'],[1,JSON.stringify(empty)],...Array.from({length:19},(_,i)=>[i+2,''])];assert.throws(()=>build({accountRows:[h,['u','g','','','ACTIVE','','']],demoRows:[['user_id','enabled','label']],regularChunks:chunks,demoChunks:chunks,identities:[]},{requireCompleteIdentity:true}),/IDENTITY_GATE_INCOMPLETE/)});
