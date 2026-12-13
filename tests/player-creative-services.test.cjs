const test=require('node:test'),a=require('node:assert/strict'),s=require('../assets/brand/player-photo-preparation.js'),sport=require('../assets/brand/sporting-services.js'),catalog=require('../assets/brand/creative-services.js'),routes=require('../supabase/functions/_shared/routes.json');
test('reference preparation admits bounded photo files, normalized jpeg and dimensions only',()=>{
 a.equal(s.validFile({type:'image/jpeg',size:100}),true);a.equal(s.validFile({type:'image/svg+xml',size:100}),false);a.equal(s.validFile({type:'image/png',size:5*1024*1024+1}),false);
 a.equal(s.validData('data:image/jpeg;base64,/9j/AA=='),true);a.equal(s.validData('https://example.com/photo.jpg'),false);a.equal(s.validData('data:image/png;base64,/9j/AA=='),false);a.equal(s.validDimensions(1800,1200),true);a.equal(s.validDimensions(1801,1200),false);
 const route=routes.find(x=>x.id==='identity.photo');a.equal(route.scope,'SELF');a.equal(route.execution,'BLOCKED_PENDING_ADAPTER');a.equal(route.context,'ASSET_REQUIRED');
});
test('player announcement only uses approved members of current club, no fake event or private photo',()=>{
 const club={id:'club',name:'Klub A',color:'#123456'},m={id:'p',clubId:'club',status:'APPROVED',name:'Pemain A',position:'GK',jersey:1,photoVisible:true,uid:'private-user'};
 const rows=sport.announcement(club,[m,{...m,id:'q',clubId:'other'},{...m,id:'r',status:'PENDING'},{...m,id:'s',status:'INACTIVE'}]);a.equal(rows.length,1);const text=sport.caption(rows[0]);a.match(text,/PERKENALAN PEMAIN/);a.match(text,/Pemain A/);a.match(text,/anggota aktif/);a.doesNotMatch(JSON.stringify(rows),/private-user|photoVisible|transfer|prestasi/i);
 a.equal(sport.announcement(club,[{...m,name:''}]).length,0);
});
test('remaining services require explicit scope and route opt-in',()=>{
 a.match(catalog.renderPhase('BUILD',{personal:true,photoPreparation:true}),/data-a="playerPhotoPrepare"/);a.doesNotMatch(catalog.renderPhase('BUILD',{owner:true,photoPreparation:true}),/playerPhotoPrepare/);a.doesNotMatch(catalog.renderPhase('BUILD',{personal:true}),/playerPhotoPrepare/);
 a.match(catalog.renderPhase('BUILD',{owner:true,readyOutputs:['player-announcement']}),/data-id="player-announcement"/);a.doesNotMatch(catalog.renderPhase('BUILD',{personal:true,readyOutputs:['player-announcement']}),/data-id="player-announcement"/);
});

test('local reference conversion preserves exact prepared JPEG bytes and rejects remote URLs',async()=>{const src='data:image/jpeg;base64,/9j/AA==',b=s.referenceBlob(src);a.equal(b.type,'image/jpeg');a.deepEqual([...new Uint8Array(await b.arrayBuffer())],[255,216,255,0]);a.throws(()=>s.referenceBlob('https://example.com/photo.jpg'))});
test('availability separates actual local output, gated pilot, and blocked contracts',()=>{const find=id=>catalog.services.find(x=>x.id===id);a.equal(catalog.availability(find('player-card'),{personal:true,readyOutputs:['player-card']}).kind,'local');a.equal(catalog.availability(find('club-logo'),{owner:true,guidedOutputs:['club-logo']}).kind,'pilot');a.equal(catalog.availability(find('club-logo'),{owner:true}).kind,'unavailable');a.equal(catalog.availability(find('finance-report'),{documentOutputs:['finance-report']}),null);const html=catalog.renderPhase('BUILD',{personal:true,readyOutputs:['player-card'],photoPreparation:true});a.match(html,/Output lokal tersedia/);a.match(html,/editing AI belum tersedia/);a.ok(html.indexOf('data-service-contract="player-card"')<html.indexOf('data-service-contract="player-bio"'));});
