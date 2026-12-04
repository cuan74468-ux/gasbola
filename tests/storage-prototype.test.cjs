'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const P=require('../pilot/domain'),S=require('../pilot/storage-prototype.cjs');
function sample(){
 const s=P.empty();s.rev=42;s.clubs=[{id:'a'},{id:'b'}];
 s.members=[{id:'m1',clubId:'a'},{id:'m2',clubId:'b'},{id:'m3',clubId:'a'}];
 s.profiles=[{uid:'u'}];s.sparring=[{hostClubId:'a',challengerClubId:'b'}];s.receipts=[{uid:'u',id:'req',digest:'hash'}];
 s.audit=[{clubId:'a',action:'match.finish'},{clubId:null,action:'profile.save'},{clubId:'b',action:'club.request'},{clubId:'unknown',action:'legacy'}];
 s.comps=[{id:'match',clubId:'a',fixtures:[{events:[{id:'goal',memberId:'m1'}]}]}];s.content={docs:[{clubId:'b',slot:'hero'}],assets:[]};return s
}
test('lossless round trip including interleaved records, historical fixtures, shared CMS and sparring',()=>{const s=sample(),raw=JSON.stringify(s),p=S.partition(s);a.equal(JSON.stringify(S.reassemble(p)),raw);a.equal(JSON.stringify(s),raw);a.deepEqual(p.shards.map(x=>x.scope),['global','club:a','club:b']);a.equal(p.shards[0].records.filter(x=>x.key==='sparring').length,1);a.equal(p.shards[0].records.filter(x=>x.key==='receipts').length,1);a.equal(p.shards[1].records.filter(x=>x.key==='members').length,2);a.ok(S.measure(p).totalChars>raw.length)});
test('reject missing duplicate and cross-club misplaced records',()=>{let p=S.partition(sample());p.shards[1].records.pop();a.throws(()=>S.reassemble(p),/MISSING_RECORD/);p=S.partition(sample());p.shards[1].records.push(p.shards[1].records[0]);a.throws(()=>S.reassemble(p),/RECORD_INDEX/);p=S.partition(sample());const n=p.shards[1].records.findIndex(x=>x.key==='members');p.shards[2].records.push(p.shards[1].records.splice(n,1)[0]);a.throws(()=>S.reassemble(p),/RECORD_SCOPE/)});
test('unknown schema or orphan club records fail closed; no implicit data deletion',()=>{let s=sample();s.futureUnknown=[];a.throws(()=>S.partition(s),/STATE_SCHEMA/);s=sample();s.members[0].clubId='absent';a.throws(()=>S.partition(s),/CLUB_REFERENCE/);s=sample();s.clubs.push({id:'a'});a.throws(()=>S.partition(s),/CLUB_IDS/)});
test('empty state and optional content absence round-trip exactly',()=>{const s=P.empty();a.equal(JSON.stringify(S.reassemble(S.partition(s))),JSON.stringify(s))});
