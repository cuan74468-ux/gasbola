'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const actor='19800000-0000-4000-8000-000000000001',sessionId='29800000-0000-4000-8000-000000000001',requestId='69800000-0000-4000-8000-000000000001';
const scope={actor,sessionId,requestId,clubId:null,task:'identity.photo',version:'1.0.0',capability:'IMAGE',inputDigest:'a'.repeat(64),mode:'EDIT_IMAGE',model:'gpt-image-2-img2img',resolution:'1k'};
test('worker ledger adapter binds actor, request, receipt, digest and RPC service role',async()=>{
 const {mediaLedger}=await import('../supabase/functions/_shared/ai-media-ledger.mjs');let calls=[],state='RESERVED';
 const rpc=async(name,args,worker)=>{a.equal(worker,true);a.equal(args.p_actor,actor);a.equal(args.p_request,requestId);calls.push(name);
 if(name==='reserve_ai_media_job'){a.equal(args.p_session,sessionId);a.equal(args.p_digest,scope.inputDigest);a.equal(args.p_credit_units,10);return {state,requestId,replayed:false}}
 if(name==='claim_ai_media_job'){state='SUBMITTING';return {...scope,admitted:true,provider:'AIPORT_MEDIA'}}
 const data=args.p_data;switch(args.p_action){case 'RECEIPT':a.equal(data.providerJobId,'job_test1234');state='PENDING';break;case 'IMPORT_CLAIM':state='IMPORTING';return {admitted:true,actor,requestId,providerJobId:'job_test1234',capability:'IMAGE',lease:data.lease};case 'IMPORT_COMMIT':state='IMPORTED';break;default:throw Error('unexpected')}
 return {state,actualBillingVerified:false}};
 const l=mediaLedger(rpc,scope),x={actor,requestId};
 await a.rejects(l.claim({...x,actor:sessionId,task:scope.task,clubId:null,inputDigest:scope.inputDigest}),/FORBIDDEN/);a.equal(calls.length,0);
 await l.reserve({policyRevision:2,mediaRevision:1,estimatedIdr:50,creditUnits:10});
 await l.claim({...x,task:scope.task,clubId:null,inputDigest:scope.inputDigest});
 await l.recordProviderJob({...x,providerJobId:'job_test1234'});
 a.equal((await l.importClaim(x)).providerJobId,'job_test1234');
 await a.rejects(l.commitImport({...x,path:'https://evil.test/a.png',digest:scope.inputDigest,mime:'image/png',bytes:20}));a.equal(state,'IMPORTING');
 const path='ai-private/'+actor+'/'+requestId+'/'+scope.inputDigest+'.png';
 a.equal((await l.commitImport({...x,path,digest:scope.inputDigest,mime:'image/png',bytes:20})).state,'IMPORTED');
 a.equal(calls.length,5);
});
test('worker ledger adapter rejects wrong committed provider receipt and unsupported response',async()=>{
 const {mediaLedger}=await import('../supabase/functions/_shared/ai-media-ledger.mjs');
 const l=mediaLedger(async()=>({admitted:true,actor:sessionId,requestId,providerJobId:'job_test1234',capability:'IMAGE'}),scope);
 await a.rejects(l.importClaim({actor,requestId}));
});
