const test=require('node:test'),a=require('node:assert/strict'),s=require('../assets/brand/media-result-recovery.js');
const club='11111111-1111-4111-8111-111111111111',requestId='22222222-2222-4222-8222-222222222222',task='identity.jersey';
const j={requestId,task,clubId:club,state:'IMPORTED',estimatedIdr:100,createdAt:'2026-12-13T00:00:00Z'};
const x={requestId,task,clubId:club,state:'IMPORTED',estimatedIdr:100,capability:'IMAGE',canImport:false,assetReady:true,reviewRequired:true,actualBillingVerified:false};
test('media history is exact and fenced by task and club',()=>{const h={jobs:[j],actualBillingVerified:false};a.equal(s.validHistory(h,task,club,'IMAGE'),true);a.equal(s.validHistory(h,'identity.logo',club,'IMAGE'),false);a.equal(s.validHistory(h,task,club,'VIDEO'),false);a.equal(s.validHistory({...h,jobs:[j,j]},task,club,'IMAGE'),false);a.equal(s.validHistory({...h,actualBillingVerified:true},task,club,'IMAGE'),false)});
test('media status cannot cross capability, request, or workspace',()=>{a.equal(s.validStatus(x,task,club,'IMAGE',requestId),true);a.equal(s.validStatus({...x,clubId:'other'},task,club,'IMAGE',requestId),false);a.equal(s.validStatus({...x,assetReady:false},task,club,'IMAGE',requestId),false);a.equal(s.validStatus({...x,canImport:true},task,club,'IMAGE',requestId),false);a.equal(s.validStatus({state:'NOT_FOUND'},task,club,'IMAGE',requestId),true)});
test('recovery never offers generation or reserve, only existing import and download',()=>{a.deepEqual(s.nextActions(x),['mediaStatus','mediaDownload']);a.deepEqual(s.nextActions({...x,state:'PROCESSING',assetReady:false,canImport:true}),['mediaStatus','mediaImport']);for(const state of ['UNKNOWN','SUBMITTING','RESERVED','PROVIDER_FAILED','CANCELLED','NOT_FOUND'])a.deepEqual(s.nextActions({...x,state,assetReady:false,canImport:false}),['mediaStatus'])});

test('customer recovery with revoked access cannot download or import an already imported asset',()=>{
 const revoked={...x,assetReady:false};a.equal(s.validStatus(revoked,task,club,'IMAGE',requestId,true),true);a.deepEqual(s.nextActions(revoked),['mediaStatus']);a.equal(s.validStatus(revoked,task,club,'IMAGE',requestId,false),false);
});
