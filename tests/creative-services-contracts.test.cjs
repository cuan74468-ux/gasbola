const test=require('node:test'),a=require('node:assert/strict'),s=require('../assets/brand/creative-services.js');
test('creative services contracts are distinct, immutable, scoped, non-executable',()=>{
 a.equal(s.services.length,31);a.equal(new Set(s.services.map(x=>x.id)).size,s.services.length);
 for(const item of s.services){a.ok(Object.isFrozen(item));a.ok(s.phases.includes(item.phase));a.ok(['SELF','CLUB','OWNER'].includes(item.scope));a.equal(item.stage,'CONTRACT_ONLY');a.equal(item.productionVerified,false);for(const k of ['title','output','inputs','destination'])a.ok(item[k]);}
 for(const p of s.phases){a.ok(s.list({personal:true}).some(x=>x.phase===p));a.ok(s.list({owner:true}).some(x=>x.phase===p));}
 a.ok(s.list({personal:true,owner:true}).every(x=>x.scope==='SELF'));
 a.ok(s.list().every(x=>x.scope==='CLUB'));a.ok(s.list({owner:true}).some(x=>x.scope==='OWNER'));
 const j=s.services.find(x=>x.id==='jersey');a.equal(j.engineReference,'identity.jersey');a.match(j.output,/depan dan belakang/);a.match(j.inputs,/Logo klub/);
 for(const id of ['matchday','match-result','lineup','motm','standings','club-cover','player-card'])a.equal(s.services.find(x=>x.id===id).engineReference,null);
 for(const phase of s.phases){const html=s.renderPhase(phase,{owner:true});a.match(html,/produksi belum tersedia/);a.doesNotMatch(html,/<(?:button|form|input|script)\b|data-a=/i);}
 a.throws(()=>s.renderPhase('UNKNOWN',{}),/INVALID_PHASE/);
});
