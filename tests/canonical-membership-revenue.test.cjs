'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('assets/v043b/pilot.js','utf8');
const section=source.slice(source.indexOf('function membershipDueSummary'),source.indexOf('const businessOutputs='));
test('membership separates paid, unpaid and free dues without deriving cash balance',()=>{
 const dues=[{amount:10000,paid:true},{amount:20000,paid:false},{amount:0,paid:true},{amount:0,paid:false},{amount:30000,paid:false}];
 const run=ds=>JSON.parse(vm.runInNewContext(section+'\nJSON.stringify(membershipDueSummary(dues))',{dues:ds}));
 assert.deepEqual(run(dues),{paid:1,paidAmount:10000,unpaid:2,unpaidAmount:50000,free:2});
 assert.deepEqual(run([]),{paid:0,paidAmount:0,unpaid:0,unpaidAmount:0,free:0});
 assert.match(source,/Nilai tagihan bukan saldo kas/);
});
test('membership period creation requires canonical finance write capability',()=>{
 const run=(role,writable,priv=false)=>vm.runInNewContext(section+'\nbusinessOperations("MEMBERSHIP")',{privateSetupActive:()=>priv,can:(...roles)=>roles.includes(role),financeWritable:()=>writable,btn:(label,action)=>'['+action+']',empty:s=>s});
 for(const role of ['OWNER','TREASURER']){
  assert.equal(run(role,true),'[cycle][businessFinance]');
  assert.doesNotMatch(run(role,false),/\[cycle\]/);
  assert.match(run(role,false),/\[businessFinance\]/);
  assert.equal(run(role,false,true),'[creatorRoute]');
 }
 for(const role of ['MATCH_ADMIN','MEMBER'])assert.equal(run(role,true),'');
});
