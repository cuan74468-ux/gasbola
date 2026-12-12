'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('assets/v043b/pilot.js','utf8');
const section=source.slice(source.indexOf('function businessCompetitionMatches'),source.indexOf('function businessLiveOutput'));
const row=(id,format,seasonId=null,statuses=[])=>({id,clubId:'club',name:id,format,seasonId,fixtures:statuses.map(status=>({status}))});
const match=(c,category)=>vm.runInNewContext(section+'\nbusinessCompetitionMatches(c,category,"club")',{c,category});
test('Revenue category classification follows actual season relation and explicit competition format',()=>{
 for(const f of ['TROFEO','FOURFEO','TOURNAMENT']){a.equal(match(row(f,f),'TOURNAMENT'),true);a.equal(match(row(f,f),'SEASON'),false);}
 a.equal(match(row('league','LEAGUE_TABLE'),'SEASON'),true);
 a.equal(match(row('linked',null,'season'),'SEASON'),true);
 a.equal(match(row('linked','TOURNAMENT','season'),'TOURNAMENT'),true);
 a.equal(match(row('linked','TOURNAMENT','season'),'SEASON'),true);
 for(const f of ['FRIENDLY',null,'UNKNOWN']){a.equal(match(row('standalone',f),'SEASON'),false);a.equal(match(row('standalone',f),'TOURNAMENT'),false);}
 a.equal(match({...row('other','TOURNAMENT'),clubId:'other'},'TOURNAMENT'),false);
 a.equal(match({...row('invalid','TOURNAMENT'),fixtures:null},'TOURNAMENT'),false);
 a.equal(match(row('league','LEAGUE_TABLE'),'MABAR'),false);
});
test('Revenue competition output includes planned activities but only shares recorded results',()=>{
 const comps=[row('future','TOURNAMENT',null,['SCHEDULED']),row('partial','TOURNAMENT',null,['FINISHED','SCHEDULED']),row('complete','TOURNAMENT',null,['FINISHED']),row('unrelated','FRIENDLY',null,['FINISHED'])];
 const html=vm.runInNewContext(section+'\nbusinessCompetitionOutput("TOURNAMENT")',{cid:'club',scoped:k=>k==='comps'?comps:[],businessOperations:()=>'',can:()=>true,routeAllowed:()=>true,btn:(label,action,id)=>'['+label+':'+action+':'+id+']',card:(label,body)=>label+' '+body,pageList:x=>x.join(' '),row:(title,detail,actions)=>title+' '+detail+' '+actions,empty:s=>s,formatLabels:{TOURNAMENT:'Turnamen'}});
 a.match(html,/future Turnamen · 0\/1 laga selesai · Belum ada hasil resmi/);
 a.doesNotMatch(html,/businessShareResult:future|unrelated/);
 a.match(html,/Bagikan rekap sementara:businessShareResult:partial/);
 a.match(html,/Bagikan hasil:businessShareResult:complete/);
 a.match(html,/bukan transaksi terpisah/);
 a.match(source,/case 'businessShareResult':if\(!routeAllowed\('business'\)\|\|privateSetupActive\(\)/);
});
