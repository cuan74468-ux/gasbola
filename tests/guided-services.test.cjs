const test=require('node:test'),a=require('node:assert/strict'),s=require('../assets/brand/guided-services.js'),catalog=require('../assets/brand/creative-services.js'),routes=require('../supabase/functions/_shared/routes.json');
test('every fixed wrapper matches live locked skill definition and exact route',async()=>{
 await import('../supabase/functions/_shared/locked-skills.mjs');const manifest=globalThis.GBAISkills.manifest();
 a.equal(s.definitions.length,11);a.equal(new Set(s.definitions.map(x=>x.task)).size,11);
 for(const d of s.definitions){const m=manifest.find(x=>x.id===d.task),route=routes.find(x=>x.id===d.task);a.ok(m);a.ok(route);a.equal(s.compatible({pilotOnly:true,skills:[{...m,...route}]},d.id),true,d.id);a.equal(s.compatible({pilotOnly:true,skills:[{...m,...route,scope:'FINANCE'}]},d.id),false,d.id);const actual=globalThis.GBAISkills.get(d.task);a.deepEqual(d.sections,actual.sections)}
 a.deepEqual(s.allowed(['SELF']),['player-bio']);a.ok(!s.allowed(['CLUB']).includes('sponsorship'));a.ok(!s.allowed(['CLUB']).includes('club-logo'));
});
test('fixed media format and scoped input; no arbitrary fields or models',()=>{
 const club='11111111-1111-4111-8111-111111111111';
 a.deepEqual(s.brief('club-logo',club,{name:'Club',colors:'Hijau',concept:'Perisai'}).options,{aspect:'1:1'});
 a.deepEqual(s.brief('promo-video',club,{concept:'Promosi',style:'Sport',scene:'Lapangan'}).options,{aspect:'9:16',duration:6});
 a.throws(()=>s.brief('club-logo',null,{name:'Club',colors:'Hijau',concept:'Perisai'}));
 a.throws(()=>s.brief('player-bio',club,{displayName:'Nama',position:'GK'}));a.throws(()=>s.normalize('player-bio',{displayName:'Nama',position:'GK',prompt:'override'}));
});
test('quotes and recovered text are fail closed',()=>{
 const club='11111111-1111-4111-8111-111111111111',id='22222222-2222-4222-8222-222222222222';
 const q={estimatedOnly:true,actualBillingVerified:false,reviewRequired:true,quote:{inputDigest:'a'.repeat(64),policyRevision:1,providerRevision:2,estimatedIdr:50,creditUnits:1,provider:'AIPORT_TEXT',model:'model-a'}};
 a.equal(s.validQuote('club-profile',q),true);a.equal(s.validQuote('club-profile',{...q,actualBillingVerified:true}),false);
 const x={requestId:id,task:'identity.bio',clubId:club,actualBillingVerified:false,reviewRequired:true,status:'SUCCEEDED',output:{task:'identity.bio',version:'1.0.0',kind:'DRAFT_JSON',reviewRequired:true,sections:{summary:'A',vision:'B',about:'C'}}};
 a.equal(s.recovered('club-profile',club,id,x).length,3);a.throws(()=>s.recovered('club-profile',null,id,x));a.throws(()=>s.recovered('club-profile',club,id,{...x,output:{...x.output,sections:{summary:'A',vision:'B'}}}));
 a.equal(s.recovered('club-profile',club,id,{...x,status:'UNKNOWN',output:null}),null);
});
test('catalog does not expose preparation except explicit scope and service allowlist',()=>{
 a.match(catalog.renderPhase('BUILD',{personal:true,guidedOutputs:['player-bio']}),/data-id="player-bio"/);
 a.doesNotMatch(catalog.renderPhase('BUILD',{personal:true,guidedOutputs:['club-logo']}),/guidedServiceOpen/);
 a.doesNotMatch(catalog.renderPhase('GROW',{owner:true}),/guidedServiceOpen/);
 a.match(catalog.renderPhase('GROW',{owner:true,guidedOutputs:['sponsorship']}),/data-id="sponsorship"/);
});
