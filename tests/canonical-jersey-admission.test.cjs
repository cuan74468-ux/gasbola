'use strict';
const test=require('node:test'),a=require('node:assert/strict'),{makePng}=require('./jersey-png-fixture.cjs'),{createHash}=require('node:crypto');
const sha=x=>createHash('sha256').update(x).digest('hex'),id=n=>'19800000-0000-4000-8000-'+String(n).padStart(12,'0');
test('server decodes bounded PNG scanlines and re-encodes without metadata',async()=>{
 const {sanitizeJerseyPng}=await import('../supabase/functions/_shared/jersey-png.mjs');
 const normal=await sanitizeJerseyPng(makePng()),metadata=await sanitizeJerseyPng(makePng(33,{meta:true}));a.equal(normal.width,1);a.equal(normal.height,1);a.deepEqual(normal.bytes,metadata.bytes);a.notEqual(sha(normal.bytes),sha((await sanitizeJerseyPng(makePng(44))).bytes));a.equal(Buffer.from(metadata.bytes).includes('hidden'),false);
 const corrupt=makePng();corrupt[35]^=1;
 for(const bad of [corrupt,makePng(33,{filter:5}),makePng(33,{width:1201}),makePng(33,{raw:Buffer.alloc(6)}),Buffer.concat([makePng(),Buffer.from([1])])])await a.rejects(sanitizeJerseyPng(bad),/JERSEY_REFERENCE_DENIED/);
});
test('admission candidate binds version, exact references, brief, price, actor, request and explicit transfer consent',async()=>{
 const {prepareJerseyAdmission}=await import('../supabase/functions/_shared/jersey-admission.mjs');
 const actor=id(1),clubId=id(2),sessionId=id(3),requestId=id(4),task='identity.jersey',version='2.0.0';
 const refs=[{role:'CLUB_CREST',projectId:id(5),revision:3,assetId:id(6),digest:'a'.repeat(64),bytes:100,mime:'image/png',width:1,height:1,sanitizedDigest:'b'.repeat(64),sanitizedBytes:100}];
 const manifestDigest=sha(JSON.stringify({task,version,actor,clubId,references:refs}));
 const inspection={contract:'GASBOLA_JERSEY_REFERENCE_CHECK_V1',clubId,task,version,references:refs,manifestDigest,structuralCheckOnly:false,consentRecorded:false,providerTransferEnabled:false,executionEnabled:false,reviewRequired:true};
 const input={kitType:'HOME',sport:'FOOTBALL',colors:'Hijau',style:'MODERN',collar:'CREW',sleeve:'SHORT'};
 const authority={trusted:true,admin:true,demo:false,role:'OWNER',clubStatus:'APPROVED',memberStatus:'APPROVED',actor,clubId,sessionId};
 const policy={actor,sessionId,clubId,task,version,mode:'EDIT_IMAGE',model:'gpt-image-2-img2img',resolution:'1k',policyRevision:2,mediaRevision:3,estimatedIdr:380,creditUnits:2};
 const canonical={actor,clubId,sessionId,requestId,task,version,mode:policy.mode,model:policy.model,resolution:policy.resolution,aspect:'16:9',brief:input,manifestDigest,references:refs,policyRevision:2,mediaRevision:3,estimatedIdr:380,creditUnits:2};
 const consent={provider:'AIPORT',termsVersion:'AIPORT_REFERENCE_TRANSFER_V1',requestId,manifestDigest,inputDigest:sha(JSON.stringify(canonical)),confirmed:true};
 const args={authority,requestId,input,inspection,policy,consent},result=await prepareJerseyAdmission(args);a.equal(result.inputDigest,consent.inputDigest);a.equal(result.durableAdmission,false);a.equal(result.executionEnabled,false);
 for(const bad of [{consent:{...consent,confirmed:false}},{input:{...input,colors:'Merah'}},{requestId:id(8)},{policy:{...policy,creditUnits:3}},{policy:{...policy,mode:'TEXT_IMAGE'}},{policy:{...policy,version:'1.0.0'}},{authority:{...authority,role:'MATCH_ADMIN'}},{inspection:{...inspection,references:[{...refs[0],revision:4}]}},{inspection:{...inspection,manifestDigest:'c'.repeat(64)}}])await a.rejects(prepareJerseyAdmission({...args,...bad}));
});
