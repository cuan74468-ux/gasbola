'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('assets/v043b/pilot.js','utf8');
const cut=(x,y)=>src.slice(src.indexOf(x),src.indexOf(y,src.indexOf(x)));
test('canonical catalog categories remain explicit drafts without legacy transaction projection',()=>{
 const code=cut('function canonicalCatalogDraftStatus','function businessWorkStatus')+cut('function revenueCatalog','function revenueOfferEditor');
 for(const category of ['MERCHANDISE','ACADEMY','VENUE']){
  for(const offer of [null,{title:'Plan'}]){
   const run=writable=>vm.runInNewContext(code+'\ncanonicalCatalogDraftStatus(category,offer,writable)',{category,offer,writable});
   a.match(run(true).detail,/katalog transaksi belum tersedia/);
   a.equal(run(true).next,offer?'Lengkapi detail program':'Siapkan penawaran');
   a.equal(run(false).next,'Lihat rencana');
  }
 }
 const state={businessTransactions:[{clubId:'c',records:{offers:[]}}]};
 const get=originalMode=>vm.runInNewContext(code+'\nrevenueCatalog()',{state,cid:'c',originalMode});
 a.equal(get(true),undefined);a.equal(get(false),state.businessTransactions[0]);
});
test('commercial stock input must be explicit and valid, including zero',()=>{
 const code=cut('function commercialDetailsPayload','async function commercialDetailsPanel');
 const run=stockRecorded=>vm.runInNewContext(code+'\ncommercialDetailsPayload(fields,p)',{fields:[['stockRecorded','Stock'],['specs','Specs']],p:{stockRecorded,specs:' spec '}});
 a.equal(run('0').stockRecorded,0);a.equal(run('12').stockRecorded,12);a.equal(run('12').specs,'spec');
 for(const v of [undefined,'',' ','-1','1.2','1e2','1000000'])a.throws(()=>run(v),/INVALID_INPUT/);
 a.match(src,/club\(\)\?\.businessDraftRevision===baseRevision/);
});

test('canonical work status distinguishes enabled commerce from private draft and legacy projection',()=>{
 const code=cut('function canonicalCatalogDraftStatus','function businessWorkStatus')+cut('function businessWorkStatus',"function dashboardOpportunities(");
 const run=flag=>vm.runInNewContext(code+'\nbusinessWorkStatus("MERCHANDISE")',{cid:'club',originalMode:true,privateSetupActive:()=>false,canonicalCommerceAvailable:()=>flag,club:()=>({businessDraft:{offers:[]}}),businessDraftWritable:()=>true});
 a.match(run(false).detail,/katalog transaksi belum tersedia/);a.match(run(true).detail,/Katalog dan pesanan internal tersedia/);
});
