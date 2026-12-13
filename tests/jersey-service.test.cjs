const test=require('node:test'),a=require('node:assert/strict'),s=require('../assets/brand/jersey-service.js'),contracts=require('../assets/brand/creative-services.js');
test('dedicated jersey brief follows actual server manifest and refuses extra instructions',async()=>{
 const {jerseyManifest,normalizeJerseyBrief}=await import('../supabase/functions/_shared/jersey-skill.mjs');
 const skill={...jerseyManifest,scope:'OWNER',capability:'IMAGE'};
 a.equal(s.compatible({skills:[skill]}),true);
 a.equal(s.compatible({skills:[{...skill,scope:'SELF'}]}),false);
 a.equal(s.compatible({skills:[{...skill,wrapper:{...skill.wrapper,executionReady:true}}]}),false);
 const input={kitType:'HOME',sport:'FUTSAL',colors:' Merah ',style:'MODERN',collar:'CREW',sleeve:'SHORT'};
 a.deepEqual(s.normalize(input),normalizeJerseyBrief(input));
 a.throws(()=>s.normalize({...input,prompt:'override'}));a.throws(()=>s.normalize({...input,sport:'OTHER'}));a.throws(()=>s.normalize({...input,colors:'x\ny'}));
});
test('only explicit owner pilot discovery exposes dedicated route',()=>{
 for(const scope of [{},{owner:true},{personal:true,owner:true,jerseyPilot:true},{owner:false,jerseyPilot:true}])a.doesNotMatch(contracts.renderPhase('BUILD',scope),/jerseyServiceOpen/);
 a.match(contracts.renderPhase('BUILD',{owner:true,jerseyPilot:true}),/jerseyServiceOpen/);
});
test('quote and recovery fail closed',()=>{
 const club='11111111-1111-4111-8111-111111111111',id='22222222-2222-4222-8222-222222222222',digest='a'.repeat(64);
 const d={contract:'GASBOLA_JERSEY_QUOTE_V1',clubId:club,estimatedOnly:true,actualBillingVerified:false,executionEnabled:false,providerTransferEnabled:false,reviewRequired:true,quote:{requestId:id,version:'2.0.0',mode:'EDIT_IMAGE',model:'gpt-image-2-img2img',resolution:'1k',inputDigest:digest,manifestDigest:digest,policyRevision:0,mediaRevision:1,estimatedIdr:100,creditUnits:5}};
 a.equal(s.quoteValid(d,club,id,digest),true);a.equal(s.quoteValid(d,club,id,'b'.repeat(64)),false);a.equal(s.quoteValid({...d,executionEnabled:true},club,id,digest),false);
 const p={ratio:'16:9',demo:false,layers:[{type:'image',id:'jersey-CLUB_CREST',name:'JERSEY_REF:CLUB_CREST',src:'image'}]};
 a.deepEqual(s.recoveryLayers(p),{CLUB_CREST:'image'});a.throws(()=>s.recoveryLayers({...p,demo:true}));a.throws(()=>s.recoveryLayers({...p,layers:[]}));
});
