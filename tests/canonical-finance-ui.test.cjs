'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('assets/v043b/pilot.js','utf8');
const start=source.indexOf('function financeWritable()'),end=source.indexOf('function platformPanel()',start);
assert.ok(start>=0&&end>start,'Finance rendering functions must be present');
function render(role,enabled,originalMode=true,write=true,commerceFlag=false){
 const period={id:'cycle',start:'2027-01-01',end:'2027-01-31'};
 const dues=[{id:'free',memberId:'gk',cycleId:'cycle',amount:0,paid:true},{id:'unpaid',memberId:'me',cycleId:'cycle',amount:20000,paid:false},{id:'paid',memberId:'paid-member',cycleId:'cycle',amount:20000,paid:true}];
 const players=[{id:'manual',name:'Manual',playerOnly:true},{id:'new',name:'New'},{id:'gk',name:'Keeper'},{id:'me',name:'Me'},{id:'paid-member',name:'Paid'}];
 const cash=[{id:'income',cycleId:'cycle',type:'IN',entryKind:'MANUAL_INCOME',amount:10000,title:'Donation'},{id:'exp',cycleId:'cycle',type:'OUT',amount:5000,title:'Venue'},{id:'old',cycleId:'cycle',type:'OUT',amount:2000,title:'Old'},{id:'rev',cycleId:'cycle',type:'IN',amount:2000,title:'Reversal',reversalOf:'old'}];
 const ctx={originalMode,can:(...roles)=>roles.includes(role),dashboardWritable:()=>write,feature:k=>k==='originalFinance'?enabled:k==='clubOps',scoped:k=>({cycles:[period],dues,cash,cashTotals:[]}[k]),selectedCycle:()=>period,mine:()=>({id:'me',status:'APPROVED',role}),approved:()=>players,mname:id=>id,money:n=>String(n),E:v=>String(v),btn:(label,action,id)=>'['+action+':'+id+']',row:(...p)=>p.join(' '),card:(...p)=>p.join(' '),empty:s=>s,pageList:a=>a.join(' '),tabButtons:()=>'',dueFilter:'ALL',state:{cashTotals:[],demo:false},cid:'club',club:()=>({status:'APPROVED'}),window:{GASBOLA_SUPABASE_PREVIEW:{originalCommerceCandidate:commerceFlag},GasbolaOriginalEntry:{commerce(){}}}};
 const gateStart=source.indexOf('function canonicalCommerceAvailable()'),gateEnd=source.indexOf('function canonicalCommerceLink()',gateStart);
 assert.ok(gateStart>=0&&gateEnd>gateStart);
 return vm.runInNewContext(source.slice(gateStart,gateEnd)+'\n'+source.slice(start,end)+'\nfinance();',ctx);
}
test('canonical finance UI exposes only permitted and actionable controls',()=>{
 for(const role of ['OWNER','TREASURER']){
  const html=render(role,true);
  for(const token of ['[cycle:]','[expense:cycle]','[income:cycle]','[reverseIncome:income]','[pay:unpaid]','[reverseDue:paid]','[addDue:new]','[reverseExpense:exp]'])assert.ok(html.includes(token),token);
  for(const token of ['[reverseDue:free]','[pay:free]','[addDue:manual]','[addDue:me]','[reverseExpense:old]','[reverseExpense:rev]'])assert.ok(!html.includes(token),token);
  for(const disabled of [render(role,false),render(role,true,true,false)])assert.doesNotMatch(disabled,/\[(cycle|expense|income|pay|reverseDue|addDue|reverseExpense|reverseIncome):/);
 }
 const member=render('MEMBER',true);
 assert.match(member,/Iuran saya/);assert.doesNotMatch(member,/gb-sports-cash-history/);assert.match(render('OWNER',true),/Tren keuangan per periode/);assert.match(render('TREASURER',true),/Tren keuangan per periode/);assert.doesNotMatch(member,/\[(cycle|expense|income|pay|reverseDue|addDue|reverseExpense|reverseIncome):|Daftar iuran|Riwayat kas/);
 assert.match(render('OWNER',false,false),/\[cycle:\]/);
});


test('shared cash summary preserves journal corrections and keeps unpaid amounts separate',()=>{const ctx={};const start=source.indexOf('function cashMovementSummary('),end=source.indexOf('function finance() {',start);const F=vm.runInNewContext(source.slice(start,end)+'\n({cashMovementSummary,unpaidAmountSummary})',ctx);const rows=[{cycleId:'a',type:'IN',amount:40000},{cycleId:'a',type:'OUT',amount:5000},{cycleId:'a',type:'IN',amount:5000,reversalOf:'old'},{cycleId:'b',type:'OUT',amount:10000}];const totals=[{cycleId:'a',income:45000,expense:5000},{cycleId:'b',income:0,expense:10000}];const normalize=x=>JSON.parse(JSON.stringify(x));assert.deepEqual(normalize(F.cashMovementSummary(rows,totals,true)),{income:45000,expense:15000,balance:30000});assert.deepEqual(normalize(F.cashMovementSummary([],totals,false)),{income:45000,expense:15000,balance:30000});assert.deepEqual(normalize(F.cashMovementSummary(rows,totals,true,'a')),{income:45000,expense:5000,balance:40000});assert.deepEqual(normalize(F.unpaidAmountSummary([{amount:10000,paid:false},{amount:5000,paid:true}],x=>!x.paid&&x.amount>0)),{count:1,amount:10000});assert.match(render('OWNER',true),/Tagihan iuran periode ini: 20000 · 1 tagihan/);assert.match(render('MEMBER',true),/Iuran saya belum lunas: 20000 · 1 tagihan/)});

test('finance input validation follows canonical limits and inclusive date overlap',()=>{const ctx={};const F=vm.runInNewContext(source.slice(start,source.indexOf('// Shared read-only projection.',start))+'\n({financeCyclePayload,financeCashPayload,financeReason})',ctx);const cycles=[{start:'2027-01-01',end:'2027-01-31'}];const p={start:'2027-02-01',end:'2027-02-28',fee:'10000000',gkFree:'true'};assert.equal(F.financeCyclePayload(p,cycles).fee,10000000);for(const q of [{...p,start:'2027-01-31'},{...p,end:'2027-02-30'},{...p,end:'2027-01-01'}])assert.throws(()=>F.financeCyclePayload(q,cycles),/CYCLE_INVALID_OR_OVERLAP/);assert.throws(()=>F.financeCyclePayload({...p,fee:'1.5'},cycles),/INVALID_INPUT/);assert.equal(F.financeCashPayload({title:' Kas ',amount:'100'},0,true).title,'Kas');assert.throws(()=>F.financeCashPayload({title:'Venue',amount:'101'},100,false),/INSUFFICIENT_CASH/);for(const q of [{title:' ',amount:'1'},{title:'Venue',amount:'10000001'},{title:'Venue',amount:'1.5'}])assert.throws(()=>F.financeCashPayload(q,10000000,true),/INVALID_INPUT/);assert.equal(F.financeReason('x'.repeat(160)).length,160);assert.throws(()=>F.financeReason('x'.repeat(161)),/INVALID_REASON/)});

test('independent finance report link preserves actual commerce candidate gate and manager scope',()=>{
 for(const role of ['OWNER','TREASURER']){
  assert.match(render(role,true,true,true,true),/\[businessFinanceReportOpen:\]/);
  assert.doesNotMatch(render(role,true,true,true,false),/businessFinanceReportOpen/);
  assert.doesNotMatch(render(role,true,true,false,true),/businessFinanceReportOpen/);
  assert.doesNotMatch(render(role,true,false,true,true),/businessFinanceReportOpen/);
 }
 assert.doesNotMatch(render('MEMBER',true,true,true,true),/businessFinanceReportOpen/);
});
