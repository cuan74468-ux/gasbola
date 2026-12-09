'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../assets/v043b/pilot.js'),'utf8');
const selector=source.split('\n').find(line=>line.startsWith('function dashboardNextSeason(){'));
a.ok(selector,'canonical dashboard season selector must exist');
const now='2026-12-09';
const season=(id,options={})=>({id,start:'2026-12-01',end:'2026-12-31',open:false,...options});
function select(rows){return vm.runInNewContext(selector+'\ndashboardNextSeason()', {today:()=>now,scoped:key=>{a.equal(key,'seasons');return rows;}})?.id??null}
test('canonical home prioritizes active and actually open registration, then earliest date and stable ID',()=>{
 a.equal(select([season('closed',{start:'2026-11-01'}),season('open',{open:true,start:'2026-12-05'})]),'open');
 a.equal(select([season('active'),season('future',{start:'2026-12-12',open:true})]),'active');
 a.equal(select([season('early',{open:true,registrationStart:'2026-12-10',start:'2026-11-01'}),season('open',{open:true})]),'open');
 a.equal(select([season('expired',{open:true,registrationEnd:'2026-12-08',start:'2026-11-01'}),season('open',{open:true})]),'open');
 a.equal(select([season('future-closed',{start:'2026-12-12'}),season('future-open',{start:'2026-12-14',open:true})]),'future-open');
 a.equal(select([season('closed')]),'closed');
 a.equal(select([season('archived',{archivedAt:'2026-12-08'}),season('cancelled',{cancelledAt:'2026-12-08'}),season('ended',{end:'2026-12-08'})]),null);
 a.equal(select([season('z'),season('a')]),'a');
 a.equal(select([]),null);
});
