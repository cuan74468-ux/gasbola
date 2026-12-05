'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {preflight}=require('../tools/migration-preflight.cjs');
function empty(){return {rev:0,profiles:[],clubs:[],members:[],requests:[],seasons:[],days:[],attendance:[],comps:[],cycles:[],dues:[],cash:[],audit:[],receipts:[],sparring:[],guests:[]}}
test('valid empty synthetic state yields inventory, not import approval',()=>{
 const r=preflight(JSON.stringify(empty()));
 assert.equal(r.ok,true);assert.equal(r.importReady,false);assert.equal(r.collections.clubs.count,0);assert.match(r.sourceSha256,/^[0-9a-f]{64}$/);
});
test('invalid JSON, missing core field and unmapped extension fail closed',()=>{
 assert.equal(preflight('not json').ok,false);
 const a=empty();delete a.members;assert.equal(preflight(JSON.stringify(a)).ok,false);
 assert.equal(preflight(JSON.stringify({...empty(),newPrivateField:[]})).reason,'UNMAPPED_TOP_LEVEL_FIELDS');
});
test('report does not emit record values; extension integrity is not asserted',()=>{
 const r=preflight(JSON.stringify({...empty(),documentRecords:[{title:'private synthetic marker'}]}));
 assert.equal(r.ok,true);assert.equal(r.importReady,false);assert.equal(r.collections.documentRecords.count,1);
 assert.equal(JSON.stringify(r).includes('private synthetic marker'),false);
});
test('duplicate IDs fail core integrity',()=>{
 const a=empty();a.clubs=[{id:'same'},{id:'same'}];assert.equal(preflight(JSON.stringify(a)).ok,false);
});
