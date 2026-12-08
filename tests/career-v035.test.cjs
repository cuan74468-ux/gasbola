'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../assets/v035/career.js');
const state={clubs:[{id:'A',status:'APPROVED',name:'A'},{id:'B',status:'APPROVED',name:'B'},{id:'C',status:'SUSPENDED'}],myMemberships:[{clubId:'A',id:'a',status:'APPROVED'},{clubId:'C',id:'c',status:'APPROVED'}],members:[{clubId:'A',id:'a',status:'APPROVED',position:'FW'},{clubId:'A',id:'b',status:'APPROVED',position:'GK'},{clubId:'B',id:'x',status:'APPROVED',position:'DF'}],comps:[]};
function comp(clubId,id){return {clubId,name:'Liga',teams:[{id:'h',label:'H',players:[{id}]},{id:'v',label:'V',players:[]}],fixtures:[{status:'FINISHED',date:'2026-12-01',home:'h',away:'v',played:[id],motm:id,events:[{kind:'GOAL',memberId:id,teamId:'h'}]},{status:'SCHEDULED',played:[id],events:[{kind:'GOAL',memberId:id,teamId:'h'}]},{status:'FINISHED',played:[],events:[{kind:'GOAL',memberId:id,teamId:'h'}]}]}}
state.comps=[comp('A','a'),comp('B','x'),comp('C','c')];
test('actual participation, approved club scope and form',()=>{const p=C.performance(state);assert.deepEqual(p.totals,[1,1,0,0,0,1]);assert.equal(p.matches[0].form,'M');assert.equal(p.matches.length,1);assert.deepEqual(C.performance(state,'B','x').totals,[0,0,0,0,0,0]);assert.deepEqual(C.performance(state,'C').totals,[0,0,0,0,0,0]);});
test('squad scope and member dossier',()=>{assert.equal(C.clubSummary(state,'B'),null);assert.deepEqual(C.clubSummary(state,'A').counts,{GK:1,DF:0,MF:0,FW:1});assert.deepEqual(C.performance(state,'A','b').totals,[0,0,0,0,0,0]);});
test('missing data is not invented',()=>{assert.deepEqual(C.performance({}).totals,[0,0,0,0,0,0]);assert.equal(C.clubSummary({},'A'),null);});

test('attributes measure event frequency, not goal totals or fictional ability',()=>{const a=C.attributes({matches:[{stats:[1,3,0,0,0,0],form:'M'},{stats:[1,0,2,1,0,1],form:''},{stats:[1,0,0,0,0,0],form:'S'}]});assert.deepEqual(a.map(x=>x.value),[33,33,33,33,50,67]);assert.equal(a[4].total,2);assert.equal(a[0].count,1);assert.deepEqual(C.attributes({matches:[]}).map(x=>x.value),[null,null,null,null,null,null]);});

const Current=require('../assets/v042b/career.js');
test('current career milestones are chronological, scoped, and never invent dates',()=>{
 const scoped={...state,myMemberships:[...state.myMemberships,{clubId:'B',id:'x',status:'APPROVED'}],comps:[comp('A','a'),comp('B','x'),comp('C','c')]};
 scoped.comps[0].fixtures[0].date='2026-12-03';
 scoped.comps[1].fixtures[0].date='2026-12-01';
 const all=Current.performance(scoped);
 assert.equal(all.matches.length,2);
 assert.deepEqual(Current.milestones(all).map(([label,m])=>[label,m.club]),[['Debut tercatat','B'],['Gol pertama tercatat','B'],['MOTM pertama tercatat','B']]);
 assert.ok(Current.milestones(Current.performance(scoped,'A')).every(x=>x[1].club==='A'));
 assert.deepEqual(Current.milestones(Current.performance(scoped,'C')),[]);
 const rows=[{date:'2026-12-03',stats:[1,0,0,0,0,1]},{date:'',stats:[1,2,0,0,0,0]},{date:'2026-12-02',stats:[1,0,1,0,0,0]},{date:'2026-12-01',stats:[1,0,0,0,0,0]},{date:'2026-12-04',stats:[1,1,0,0,0,0]}];
 assert.deepEqual(Current.milestones({matches:rows}).map(x=>x[0]),['Debut tercatat','Assist pertama tercatat','MOTM pertama tercatat','Gol pertama tercatat']);
 assert.equal(rows[0].date,'2026-12-03');
});
