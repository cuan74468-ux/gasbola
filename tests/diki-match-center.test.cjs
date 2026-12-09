'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('assets/v043b/pilot.js','utf8');
test('display order follows chronological calendar rather than immutable insertion number',()=>{
 const fn=s.split('\n').find(x=>x.startsWith('function fixtureOrder(')),order=vm.runInNewContext(fn+';fixtureOrder',{chronological:(a,b)=>(a.date+a.time).localeCompare(b.date+b.time)});
 const a1={id:'1',number:1,date:'2026-12-18',time:'21:13'},a2={id:'2',number:2,date:'2026-12-18',time:'21:00'},c={fixtures:[a1,a2]};a.equal(order(c,a2),1);a.equal(order(c,a1),2);
});
test('planned match card shares official scoreboard layout without fabricating score or activity actions',()=>{
 const start=s.indexOf('function plannedFixtureCard('),end=s.indexOf('function prepareMatchFromCard(',start);
 const render=vm.runInNewContext(s.slice(start,end)+';plannedFixtureCard',{E:String,can:()=>true,dashboardWritable:()=>true,squadName:t=>t.label,btn:(label,action,id)=>'<button data-a="'+action+'" data-id="'+id+'">'+label+'</button>'});
 const html=render({id:'S1'},true,[{id:'T1',label:'Merah'},{id:'T2',label:'Biru'}],'S|S1',{home:'T1',away:'T2',date:'2026-12-18',time:'21:00'},0,true);
 a.match(html,/LAGA #1/);a.match(html,/gb-reference-score/);a.match(html,/– : –/);a.match(html,/prepareMatchFromCard/);a.match(html,/editLeague/);a.doesNotMatch(html,/eventTeam|Simulasi|0 : 0/);
});
