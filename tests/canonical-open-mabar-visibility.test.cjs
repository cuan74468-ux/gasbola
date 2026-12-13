'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('assets/v043b/pilot.js','utf8');
const cut=(x,y)=>source.slice(source.indexOf(x),source.indexOf(y,source.indexOf(x)));
const visibility=cut('function clubVisibility','function clubFormatOptions');
const mabar=cut('function matchdayOpenMabar','function matchdayCareerStatus');
test('public showcase is explicit for approved regular owner; no automatic consent',()=>{
 const c={id:'club',publicShowcase:false};
 const run=(club,guest,ring=false)=>vm.runInNewContext(visibility+'\nclubVisibility(c,guest)',{c:club,guest,feature:k=>k==='publicClubRing'&&ring});
 a.equal(run(c,false),'');a.match(run(c,true),/value="false" selected/);a.doesNotMatch(run(c,true),/value="true" selected/);
 a.match(run({...c,publicShowcase:true},true),/value="true" selected/);
 a.match(run(c,false,true),/Pilih izin publikasi/);
});
test('private club receives an actionable owner-only publication prompt; existing open registration can be managed',()=>{
 const run=(publicShowcase,role,openGuest=false,available=true)=>vm.runInNewContext(mabar+'\nmatchdayOpenMabar(d,[])',{originalMode:true,club:()=>({publicShowcase}),d:{id:'agenda',status:'OPEN',date:'2027-01-01',openGuest},feature:()=>available,can:(...roles)=>roles.includes(role),dashboardWritable:()=>true,privateSetupActive:()=>false,today:()=> '2026-12-07',E:String,btn:(label,action)=>'['+action+']'});
 a.match(run(false,'OWNER'),/\[editClub\]/);a.doesNotMatch(run(false,'OWNER'),/\[guestConfig\]/);
 a.doesNotMatch(run(false,'MATCH_ADMIN'),/\[editClub\]|\[guestConfig\]/);
 a.match(run(false,'OWNER',true),/\[guestManage\]/);
 a.match(run(true,'OWNER'),/\[guestConfig\]/);a.doesNotMatch(run(true,'OWNER',false,false),/\[guestConfig\]/);
});

const guestFlow=cut('function guestOfferAction','function spinReveal');
test('Open Mabar apply CTA matches canonical reapplication states',()=>{
 const run=(s,remaining=1,member=false)=>vm.runInNewContext(guestFlow+'\nguestOfferAction(q,g,member)',{q:{id:'agenda',remaining},g:s===null?undefined:{status:s},member,E:String,btn:(label,action)=>'['+action+']'});
 for(const s of [null,'WITHDRAWN','REJECTED'])a.equal(run(s),'[guestApply]');
 for(const s of ['PENDING','APPROVED','CANCELLED','UNKNOWN'])a.doesNotMatch(run(s),/guestApply/);
 a.match(run('CANCELLED'),/Dibatalkan/);a.match(run(null,0),/Penuh/);a.match(run(null,1,true),/Klub Anda/);
});
test('Open Mabar roster recap counts recorded states without financial inference',()=>{
 const gs=['PENDING','APPROVED','APPROVED','REJECTED','WITHDRAWN','CANCELLED'].map(status=>({status}));
 const summary=vm.runInNewContext(guestFlow+'\nguestRosterSummary(gs)',{gs});
 a.equal(summary,'Menunggu persetujuan: 1 · Disetujui: 2 · Ditolak: 1 · Ditarik: 1 · Dibatalkan: 1');
 a.match(source,/Status pendaftaran bukan bukti pembayaran atau penerimaan kas/);
});

const revenue=cut('function revenueMabarEligible','function businessWorkStatus');
test('Revenue uses real guest dispatcher, respects publication and agenda lifecycle',()=>{
 const run=(opts={})=>{const d={id:'agenda',clubId:'club',date:'2027-01-01',status:'OPEN',openGuest:true,...opts.day};return vm.runInNewContext(revenue+'\nrevenueMabarActions(d)',{d,cid:'club',originalMode:true,club:()=>({publicShowcase:opts.publicShowcase!==false}),feature:()=>opts.available!==false,can:(...roles)=>roles.includes(opts.role||'OWNER'),dashboardWritable:()=>opts.writable!==false,privateSetupActive:()=>opts.privateSetup===true,scoped:()=>opts.comps||[],today:()=> '2026-12-07',btn:(label,action)=>'['+action+']'})};
 a.equal(run(),'[guestManage][businessShareMabar]');a.equal(run({day:{openGuest:false}}),'[guestConfig]');a.equal(run({publicShowcase:false}),'[editClub][guestManage]');a.equal(run({publicShowcase:false,role:'MATCH_ADMIN'}),'[guestManage]');a.equal(run({publicShowcase:false,day:{openGuest:false},role:'MATCH_ADMIN'}),'');
 for(const opts of [{day:{clubId:'other'}},{day:{status:'CLOSED'}},{day:{archivedAt:'2026-12-01'}},{day:{date:'2026-12-01'}},{day:{externalResult:{}}},{comps:[{dayId:'agenda'}]},{role:'MEMBER'},{writable:false},{available:false},{privateSetup:true}])a.equal(run(opts),'',JSON.stringify(opts));
 a.match(source,/case 'guestManage':guestAdmin\(id\)/);a.doesNotMatch(source,/btn\([^\n]*['"]guestAdmin['"]/);
});

