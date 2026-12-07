'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('assets/v043b/pilot.js','utf8');
const start=source.indexOf('function financeWritable()'),end=source.indexOf('function platformPanel()',start);
assert.ok(start>=0&&end>start,'Finance rendering functions must be present');
function render(role,enabled,originalMode=true,write=true){
 const period={id:'cycle',start:'2027-01-01',end:'2027-01-31'};
 const dues=[{id:'free',memberId:'gk',cycleId:'cycle',amount:0,paid:true},{id:'unpaid',memberId:'me',cycleId:'cycle',amount:20000,paid:false},{id:'paid',memberId:'paid-member',cycleId:'cycle',amount:20000,paid:true}];
 const players=[{id:'manual',name:'Manual',playerOnly:true},{id:'new',name:'New'},{id:'gk',name:'Keeper'},{id:'me',name:'Me'},{id:'paid-member',name:'Paid'}];
 const cash=[{id:'exp',cycleId:'cycle',type:'OUT',amount:5000,title:'Venue'},{id:'old',cycleId:'cycle',type:'OUT',amount:2000,title:'Old'},{id:'rev',cycleId:'cycle',type:'IN',amount:2000,title:'Reversal',reversalOf:'old'}];
 const ctx={originalMode,can:(...roles)=>roles.includes(role),dashboardWritable:()=>write,feature:k=>k==='originalFinance'?enabled:k==='clubOps',scoped:k=>({cycles:[period],dues,cash,cashTotals:[]}[k]),selectedCycle:()=>period,mine:()=>({id:'me'}),approved:()=>players,mname:id=>id,money:n=>String(n),E:v=>String(v),btn:(label,action,id)=>'['+action+':'+id+']',row:(...p)=>p.join(' '),card:(...p)=>p.join(' '),empty:s=>s,pageList:a=>a.join(' '),tabButtons:()=>'',dueFilter:'ALL',state:{cashTotals:[]}};
 return vm.runInNewContext(source.slice(start,end)+'\nfinance();',ctx);
}
test('canonical finance UI exposes only permitted and actionable controls',()=>{
 for(const role of ['OWNER','TREASURER']){
  const html=render(role,true);
  for(const token of ['[cycle:]','[expense:cycle]','[pay:unpaid]','[reverseDue:paid]','[addDue:new]','[reverseExpense:exp]'])assert.ok(html.includes(token),token);
  for(const token of ['[reverseDue:free]','[pay:free]','[addDue:manual]','[addDue:me]','[reverseExpense:old]','[reverseExpense:rev]'])assert.ok(!html.includes(token),token);
  for(const disabled of [render(role,false),render(role,true,true,false)])assert.doesNotMatch(disabled,/\[(cycle|expense|pay|reverseDue|addDue|reverseExpense):/);
 }
 const member=render('MEMBER',true);
 assert.match(member,/Iuran saya/);assert.doesNotMatch(member,/\[(cycle|expense|pay|reverseDue|addDue|reverseExpense):|Daftar iuran|Riwayat kas/);
 assert.match(render('OWNER',false,false),/\[cycle:\]/);
});
