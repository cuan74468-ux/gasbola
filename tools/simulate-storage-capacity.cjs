/* Offline synthetic workload, no network or real user data.
 * Usage: node tools/simulate-storage-capacity.cjs 100
 * The 100-club case is intentionally a memory-heavy sizing test, NOT CI or a runtime load test.
 */
'use strict';
const P=require('../pilot/domain'),F=require('../v4/competition'),I=require('../pilot/integrity'),S=require('../pilot/storage-prototype.cjs');
function generate(index){
 let n=0;const tag=index.toString(16).padStart(4,'0'),id=()=>tag+(++n).toString(16).padStart(8,'0')+'-1234-4abc-8def-123456789abc',owner={uid:'OWNER-'+tag,name:'Owner '+tag},admin={uid:'ADMIN',admin:true,name:'Admin'},s=P.empty();
 const ctx={day:'2026-12-04',now:'2026-12-04T01:00:00Z',id,rand:()=>0},run=(action,p={},actor=owner)=>P.mutate(s,actor,{action,requestId:id(),...p},ctx);
 run('club.request',{name:'Club '+tag,city:'City',venue:'Pitch',sport:'FUTSAL'});const c=s.clubs[0].id;run('club.review',{clubId:c,approve:true},admin);
 for(let i=0;i<24;i++)run('roster.add',{clubId:c,name:'Player '+String(i+1).padStart(2,'0'),position:i<4?'GK':'FW'});
 for(let k=0;k<20;k++){
  const date=new Date(Date.UTC(2026,11,4+k*2)).toISOString().slice(0,10);ctx.day=date;ctx.now=date+'T12:00:00Z';
  run('day.create',{clubId:c,date,time:'19:00',venue:'Pitch',capacity:30});const d=s.days.at(-1);
  for(const player of s.members)run('day.adminRsvp',{clubId:c,dayId:d.id,memberId:player.id,status:'PRESENT',reason:'Hadir'});
  run('competition.create',{clubId:c,dayId:d.id,name:'Matchday '+k,venue:'Pitch',kind:'SINGLE',n:4,count:6,duration:15,format:'FOURFEO',legs:1,days:[{date,time:'19:00'}]});
  const z=s.comps.at(-1);for(const f of z.fixtures){const ps=F.participants(z,f);for(let k=0;k<3;k++)run('match.event',{clubId:c,compId:z.id,fixtureId:f.id,event:{kind:'GOAL',memberId:ps[k].id,minute:k+1}});run('match.finish',{clubId:c,compId:z.id,fixtureId:f.id,played:ps.map(x=>x.id),motm:null})}
 }
 s.rev=s.audit.length;s.receipts=s.audit.slice(-300).map(x=>({uid:x.uid,id:x.requestId,digest:'x'.repeat(43)}));
 if(!I.inspect(s).ok)throw Error('INVALID_SYNTHETIC_STATE');return s
}
const max=Number(process.argv[2]||20);if(!Number.isInteger(max)||max<1||max>100)throw Error('Expected club count 1–100');
const aggregate=P.empty();
for(let i=1;i<=max;i++){
 const s=generate(i);aggregate.rev+=s.rev;for(const k of Object.keys(aggregate).filter(k=>k!=='rev'&&k!=='receipts'))aggregate[k].push(...s[k]);aggregate.receipts=aggregate.receipts.concat(s.receipts).slice(-300);
 // This aggregates isolated clubs offline; current production admission caps are not bypassed.
 if([1,3,10,20,100,max].includes(i)){const b=S.partition(aggregate),size=S.measure(b),raw=JSON.stringify(aggregate),out=S.reassemble(b);console.log(JSON.stringify({clubs:i,globalSnapshotChars:raw.length,overLimit:raw.length>600000,globalShardChars:size.shards[0].chars,largestClubShardChars:Math.max(...size.shards.slice(1).map(x=>x.chars)),partitionTotalChars:size.totalChars,exact:JSON.stringify(out)===raw}));}
}
