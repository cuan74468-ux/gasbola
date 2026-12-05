'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {rehearsal}=require('../scripts/legacy-finance-rehearsal.cjs');
const empty=()=>({rev:1,clubs:[],members:[],cycles:[],dues:[],cash:[]});
const demo=()=>({rev:2,clubs:[{id:'club',name:"O'Club",sport:'FOOTBALL',status:'APPROVED'}],members:[{id:'player',clubId:'club',name:'Player',position:'FW',status:'APPROVED'},{id:'keeper',clubId:'club',name:'Keeper',position:'GK',status:'APPROVED'}],cycles:[{id:'cycle',clubId:'club',start:'2026-01-01',end:'2026-01-31',fee:20000,gkFree:true}],dues:[{id:'due',clubId:'club',cycleId:'cycle',memberId:'player',amount:20000,paid:true},{id:'free',clubId:'club',cycleId:'cycle',memberId:'keeper',amount:0,paid:true}],cash:[{id:'payment',clubId:'club',cycleId:'cycle',type:'IN',amount:20000,title:'Iuran',dueId:'due',memberId:'player',at:'2026-01-01T12:00:00Z'},{id:'expense',clubId:'club',cycleId:'cycle',type:'OUT',amount:5000,title:'Venue',at:'2026-01-01T13:00:00Z'}]});
test('rollback only, stable isolated IDs and exact invoice/cash totals',()=>{
 const s=demo(),x=rehearsal(s,s),y=rehearsal(s,s);assert.equal(x.sql,y.sql);
 assert.ok(x.sql.startsWith('begin;'));assert.ok(x.sql.endsWith('rollback;'));assert.ok(!/\bcommit\s*;/i.test(x.sql));
 assert.ok(x.sql.includes("gasbola:regular:due:due"));assert.ok(x.sql.includes("gasbola:demo:due:due"));
 assert.ok(x.sql.includes("O''Club"));for(const r of x.report){assert.equal(r.balanceIdr,15000);assert.equal(r.invoiceIdr,20000);assert.equal(r.freeDues,1);assert.equal(r.importAuthorized,false);}
});
test('duplicate due rejected',()=>{const s=demo();s.dues.push({...s.dues[0]});assert.throws(()=>rehearsal(empty(),s),/DUPLICATE_ID/)});
test('paid flag without matching cash rejected',()=>{const s=demo();s.cash.shift();assert.throws(()=>rehearsal(empty(),s),/PAID_FLAG_MISMATCH/)});
test('cross tenant cash rejected',()=>{const s=demo();s.cash[0].clubId='elsewhere';assert.throws(()=>rehearsal(empty(),s),/CASH_INVALID/)});
test('unsupported reversal and double payment rejected',()=>{const s=demo();s.cash[0].reversalOf='unknown';assert.throws(()=>rehearsal(empty(),s),/UNMAPPED_FINANCE_FIELD/);const d=demo();d.cash.push({...d.cash[0],id:'duplicate-payment'});assert.throws(()=>rehearsal(empty(),d),/PAYMENT_MISMATCH/)});
