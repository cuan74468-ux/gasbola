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
