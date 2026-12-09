'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../assets/v043b/pilot.js'),'utf8');
const start=source.indexOf('function clubRecordedResults(){'),end=source.indexOf('\nfunction clubRecentActivity(){',start);
a.ok(start>=0&&end>start);
const fn=source.slice(start,end);
function result(comps,days){return JSON.parse(JSON.stringify(vm.runInNewContext(fn+'\nclubRecordedResults()', {scoped:key=>({comps,days})[key],club:()=>({name:'Our club'}),score:f=>f.score})))}
test('club journey contains only recorded completed games, newest first; excludes missing teams',()=>{
 const teams=[{id:'a',label:'A'},{id:'b',label:'B'}],fixture=(date,status='FINISHED',away='b')=>({date,time:'10:00',status,home:'a',away,score:'2 : 1'});
 const rows=result([{name:'Liga',teams,fixtures:[fixture('2026-12-02'),fixture('2026-12-01'),fixture('2026-12-05','OPEN'),fixture('2026-12-06','FINISHED','unknown')]}],[{date:'2026-12-03',time:'09:00',external:{opponent:'Rival'},externalResult:{scoreFor:3,scoreAgainst:0}},{date:'2026-12-04'}]);
 a.deepEqual(rows.map(x=>[x.date,x.score]),[['2026-12-03','3 : 0'],['2026-12-02','2 : 1'],['2026-12-01','2 : 1']]);
 a.deepEqual(result([],[]),[]);
});
test('club overview reuses canonical upcoming agenda and starter uses shared creator entry',()=>{
 const body=source.slice(source.indexOf('function clubOverview(){'),source.indexOf('function memberRows(){'));
 a.ok(body.includes('upcoming=dashboardNextAgenda()'));
 a.ok(source.includes("if(!cid&&canonicalStarterWorkspace())return startCreatorPage()+card('Keanggotaan saya',membershipCards())"));
});
