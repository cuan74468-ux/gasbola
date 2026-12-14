'use strict';
const test=require('node:test'),a=require('node:assert/strict'),p=require('../assets/brand/player-photo-preparation.js'),recovery=require('../assets/brand/media-result-recovery.js');
const actor='19400000-0000-4000-8000-000000000001',projectId='59400000-0000-4000-8000-000000000001',assetId='69400000-0000-4000-8000-000000000001',requestId='79400000-0000-4000-8000-000000000001',task='identity.photo';
const reference={projectId,revision:3,assetId,selfConsent:true},input={style:'SPORTS_STUDIO',background:'NEUTRAL_LIGHT',lighting:'SOFT_STUDIO'};
const ref={role:'SELF_PORTRAIT',projectId,revision:3,assetId,mime:'image/png',bytes:100,sanitizedBytes:100,width:320,height:320,digest:'c'.repeat(64),sanitizedDigest:'d'.repeat(64)};
const estimate={contract:'GASBOLA_PLAYER_PHOTO_QUOTE_V1',task,version:'1.0.0',promptVersion:'PHOTO_SELF_PORTRAIT_V1',reference:ref,manifestDigest:'b'.repeat(64),executionEnabled:false,providerTransferEnabled:false,identityVerified:false,consentRecorded:false,estimatedOnly:true,actualBillingVerified:false,dispatchEnabled:false,reviewRequired:true,quote:{requestId,inputDigest:'a'.repeat(64),manifestDigest:'b'.repeat(64),promptDigest:'e'.repeat(64),mode:'EDIT_IMAGE',model:'gpt-image-2-img2img',resolution:'1k',policyRevision:3,mediaRevision:2,estimatedIdr:120,creditUnits:8}};
const e={contract:'GASBOLA_AI_USER_ENTITLEMENT_V1',actor,task,clubId:null,scopeEligible:true,executionEnabled:false,paymentsEnabled:false,cashValue:false,policyEnabled:true,entitled:true,creditEnabled:true,sufficientCredit:true,available:20,held:0,spent:0,creditUnits:8};
const catalog={pilotOnly:true,executionEnabled:false,skills:[{id:task,scope:'SELF',capability:'IMAGE',version:'1.0.0'}],playerPhotoRunReady:true,entitlement:e};
test('photo UI accepts only scoped catalog and positive reference-bound quote',()=>{
 a.equal(p.photoCatalog(catalog,actor),true);a.equal(p.photoCatalog({},actor),false);a.equal(p.photoCatalog({...catalog,entitlement:{...e,available:0}},actor),false);a.equal(p.photoCatalog({...catalog,entitlement:{...e,entitled:false},playerPhotoRunReady:false},actor),true);
 a.equal(p.validPhotoQuote(estimate,reference,requestId),true);
 for(const x of [{...estimate,quote:{...estimate.quote,creditUnits:0}},{...estimate,reference:{...ref,revision:4}},{...estimate,providerTransferEnabled:true},{...estimate,reference:{...ref,width:256}}])a.equal(p.validPhotoQuote(x,reference,requestId),false);
 a.equal(p.validPhotoQuote(estimate,{...reference,selfConsent:false},requestId),false);
});
test('photo journal persists only request identity, blocks stale input and never auto retries',async()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 let calls=[],state='NOT_FOUND';
 const invoke=async b=>{calls.push(b);if(b.op==='customerMediaHistory')return {jobs:[],actualBillingVerified:false};if(b.op==='playerPhotoRun')throw Error('ambiguous');if(b.op==='customerMediaStatus')return state==='NOT_FOUND'?{state}:{state,requestId,task,clubId:null,capability:'IMAGE',estimatedIdr:120,canImport:false,assetReady:false,reviewRequired:true,actualBillingVerified:false};throw Error('unexpected')};
 const j=p.createPhotoJournal({actor,storage,withLock:(_,fn)=>fn(),invoke,current:()=>true,recovery});
 const opts={reference,input,estimate,confirmed:()=>true,fresh:async()=>reference};
 await a.rejects(j.start({...opts,fresh:async()=>({...reference,revision:4})}));a.equal(j.read(),null);a.equal(calls.filter(b=>b.op==='playerPhotoRun').length,0);
 await a.rejects(j.start(opts));a.deepEqual(j.read(),{requestId,estimatedIdr:120});a.equal([...m.values()][0],JSON.stringify({requestId,estimatedIdr:120}));
 await a.rejects(j.start(opts));a.equal(calls.filter(b=>b.op==='playerPhotoRun').length,1);a.equal(await j.recover(),'NOT_FOUND');a.ok(j.read());
 state='IMPORTED';a.equal(await j.recover(),'IMPORTED');a.equal(j.read(),null);a.equal(calls.filter(b=>b.op==='playerPhotoRun').length,1);
});
