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
