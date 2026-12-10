'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {collect} = require('../assets/v034/bulletin.js');

const fx = (date,status,props={})=>({date,time:'19:00',status,home:'red',away:'white',events:[],played:['p1'],...props});
function data() {
  return {
    clubs:['a','b','c'].map(id=>({id,name:'Klub '+id,status:id==='c'?'SUSPENDED':'APPROVED'})),
    myMemberships:[{clubId:'a',id:'p1',status:'APPROVED'},{clubId:'b',id:'p2',status:'PENDING'},{clubId:'c',id:'p3',status:'APPROVED'}],
    attendance:[{memberId:'p1',dayId:'yes',status:'PRESENT'},{memberId:'p1',dayId:'no',status:'ABSENT'}],
    comps:['a','b','c'].map(clubId=>({clubId,name:'Liga '+clubId,teams:[{id:'red',label:'Merah',players:[{id:'p1'}]},{id:'white',label:'Putih',players:[]}],
      fixtures:[fx('2026-11-29','FINISHED'),fx('2026-11-30','FINISHED',{motm:'p1',events:[{kind:'SAVE',memberId:'p1'},{kind:'GOAL',memberId:'p1'},{kind:'GOAL',memberId:'other',assistId:'p1'},{kind:'OWN_GOAL',memberId:'p1'}]}),
        fx('2026-12-01','FINISHED',{played:['other']}),fx('2026-12-02','SCHEDULED',{time:'08:00'}),fx('2026-12-04','SCHEDULED'),fx('2026-12-05','SCHEDULED',{home:'other',away:'none'}),fx('2026-12-10','CANCELLED')]})),
    days:['yes','no','cancel'].map(id=>({id,clubId:'a',date:'2026-12-03',time:'10:00',venue:id,status:id==='cancel'?'CANCELLED':'OPEN'}))
  };
}
const options={today:'2026-12-02',nowTime:'12:00',clubId:'a',personal:true};
test('Buletin pemain menghitung laga yang dimainkan, kuota keanggotaan aktif dan batas Senin WIB',()=>{
  const archive=collect(data(),{...options,clubId:''},()=> '2 : 1');
  assert.deepEqual(archive.weeks,['2026-11-30','2026-11-23']);
  const edition=archive.edition(archive.current);
  assert.deepEqual(edition.stats,[1,1,1,1,1,1]);
  assert.equal(edition.results.length,1);
  assert.equal(edition.next.name,'yes');
  assert.equal(edition.schedule.length,3);
  assert.ok(edition.results.every(x=>x.detail.includes('Klub a')));
  assert.equal(archive.edition('2026-11-23').results[0].date,'2026-11-29');
});
test('Buletin klub mencakup semua laga klub aktif dan menjelaskan edisi kosong',()=>{
  const edition=collect(data(),{...options,personal:false},()=> '2 : 1').edition('2026-11-30');
  assert.equal(edition.results.length,2);
  assert.equal(edition.results[0].date,'2026-12-01');
  assert.equal(edition.schedule.length,5);
  assert.ok(edition.schedule.every(x=>x.name!=='cancel'));
  for(const clubId of ['b','c','absent']){
    const a=collect(data(),{...options,clubId,personal:false},()=> '');
    assert.deepEqual(a.weeks,[a.current]);assert.deepEqual(a.edition(a.current).results,[]);
  }
});

test('Buletin aktif: hasil internal dan eksternal, pemain aktual, scope dan aturan karier',()=>{
  const {collect:activeCollect}=require('../assets/v042b/bulletin.js');
  const s=data(),c=s.comps[0];
  c.fixtures[1].careerCounting={goals:false,assists:false};
  const external={id:'external',clubId:'a',date:'2026-12-02',time:'19:00',venue:'Lapangan luar',status:'CLOSED',external:{opponent:'Klub lawan'},externalResult:{scoreFor:3,scoreAgainst:1,players:[{id:'p1',goals:2,assists:1,saves:3,ownGoals:0}],motm:'p1',careerCounting:{goals:true,assists:false}}};
  s.days.push(external,{...external,id:'not-played',externalResult:{...external.externalResult,players:[{id:'other',goals:1,assists:0,saves:0,ownGoals:0}]}},{...external,id:'pending-club',clubId:'b'},{...external,id:'suspended-club',clubId:'c'},{...external,id:'cancelled-external',status:'CANCELLED'});
  s.attendance.push({dayId:'not-played',memberId:'p1',status:'PRESENT'});
  const edition=activeCollect(s,options,()=> '2 : 1').edition('2026-11-30');
  assert.equal(edition.results.length,2);assert.deepEqual(edition.stats,[2,2,0,4,1,2]);
  assert.equal(edition.results[0].score,'3 : 1');assert.equal(edition.results[0].name,'Klub a – Klub lawan');
  assert.ok(edition.schedule.every(e=>e.name!=='Lapangan luar'));
  const clubIssue=activeCollect(s,{...options,personal:false},()=> '2 : 1').edition('2026-11-30');
  assert.equal(clubIssue.results.length,4);assert.ok(clubIssue.schedule.every(e=>e.name!=='Lapangan luar'));
  for(const clubId of ['b','c'])assert.equal(activeCollect(s,{...options,clubId,personal:false},()=> '').edition('2026-11-30').results.length,0);
  external.externalResult.scoreFor=1;external.externalResult.players[0].goals=0;
  const corrected=activeCollect(s,options,()=> '2 : 1').edition('2026-11-30');assert.equal(corrected.results.length,2);assert.equal(corrected.results[0].score,'1 : 1');assert.equal(corrected.stats[1],0);
  delete external.externalResult;const reopened=activeCollect(s,options,()=> '2 : 1').edition('2026-11-30');assert.equal(reopened.results.length,1);
});
