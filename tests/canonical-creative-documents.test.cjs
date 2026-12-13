const test=require('node:test'),a=require('node:assert/strict'),s=require('../assets/brand/canonical-creative-documents.js'),catalog=require('../assets/brand/creative-services.js');
const club='club',offer={category:'MERCHANDISE',title:'Jersey',price:50000};
const d={contract:'GASBOLA_COMMERCIAL_DETAILS_V1',clubId:club,baseRevision:2,revision:3,draftOnly:true,paymentEnabled:false,records:{MERCHANDISE:{baseRevision:2,offerTitle:'Jersey',offerPrice:50000,provenance:'OWNER_RECORDED_DRAFT',recordedAt:'2026-12-13T00:00:00Z',details:{specs:'Poliester',stockRecorded:8,orderMethod:'Hubungi pengurus'}}}};
test('commercial draft distinguishes price and physical stock, rejects stale source',()=>{
 const t=s.textOf(s.commercial('merchandise',club,2,offer,d,'Klub A'));a.match(t,/DRAF INTERNAL/);a.match(t,/bukan stok tersedia/);a.match(t,/bukan tarif transaksi/);a.throws(()=>s.commercial('merchandise',club,3,offer,d,'Klub A'));a.throws(()=>s.commercial('merchandise','other',2,offer,d,'Klub A'));a.throws(()=>s.commercial('merchandise',club,2,{...offer,price:100},d,'Klub A'));
});
test('server context requires exact task source and selected fixture',()=>{
 const x={contract:'GASBOLA_CANONICAL_FIXTURE_CONTEXT_V1',source:'CANONICAL_FIXTURE',task:'competition.report',clubId:club,fixtureId:'f',executionEnabled:false,reviewRequired:true,input:{home:'A',away:'B',score:'2 : 1',matchFacts:'Hasil akhir tercatat'}};
 a.match(s.textOf(s.context('match-report',club,'f',x,'Klub A')),/2 : 1/);a.throws(()=>s.context('match-report',club,'other',x,'Klub A'));a.throws(()=>s.context('match-report',club,'f',{...x,executionEnabled:true},'Klub A'));
 const finance={contract:'GASBOLA_CANONICAL_FINANCE_CONTEXT_V1',source:'CANONICAL_FINANCE_SUMMARY',task:'finance.summary',clubId:club,executionEnabled:false,reviewRequired:true,input:{period:'Semua periode',verifiedTotals:'Saldo kas klub: Rp100'}};
 a.match(s.textOf(s.context('finance-report',club,'current',finance,'Klub A')),/PRIVAT/);a.throws(()=>s.context('finance-report','other','current',finance,'Klub A'));
});
test('career and cover preserve exact source, no invented achievements',()=>{
 const m={name:'Pemain',identity:'GK',scope:'Semua klub',stats:[4,0,1,8,0,1]};a.match(s.textOf(s.career('career-highlight',m)),/Save: 8/);a.match(s.textOf(s.career('player-promotion',m)),/4 laga/);a.throws(()=>s.career('player-promotion',{...m,stats:[1]}));
 const seen=[],g={fillRect(){},measureText(t){return {width:t.length*15}},fillText(t){seen.push(t)}},canvas={getContext:()=>g};s.paintCover(canvas,s.cover({name:'Klub A',sport:'Futsal',city:'Kota',color:'invalid'}));a.equal(canvas.width,1600);a.equal(canvas.height,900);a.ok(seen.includes('Klub A'));
});
test('documents remain hidden unless explicitly gated',()=>{
 a.doesNotMatch(catalog.renderPhase('MANAGE',{owner:true}),/creativeDocumentOpen/);a.match(catalog.renderPhase('MANAGE',{owner:true,documentOutputs:['finance-report']}),/data-id="finance-report"/);a.doesNotMatch(catalog.renderPhase('MANAGE',{owner:false,documentOutputs:['finance-report']}),/data-id="finance-report"/);a.match(catalog.renderPhase('GROW',{personal:true,documentOutputs:['player-promotion']}),/data-id="player-promotion"/);
});
