'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../assets/v043b/pilot.js'),'utf8'),fn=src.split('\n').find(x=>x.startsWith('function fixtureEditable('));
const judge=vm.runInNewContext(fn+';fixtureEditable',{today:()=> '2026-12-09'}),c={duration:15},base={status:'SCHEDULED',date:'2026-12-09',events:[],played:[],clock:{left:900000,end:0},schedulePristine:true};
test('initialized canonical clock permits editing, but running, elapsed, historical and used fixtures are locked',()=>{
 a.equal(judge(base,c),true);a.equal(judge({...base,clock:undefined,schedulePristine:undefined},c),true);
 for(const delta of [{schedulePristine:false},{clock:{left:900000,end:1796800000000}},{clock:{left:899000,end:0}},{clock:{left:0,end:0}},{status:'FINISHED'},{date:'2026-12-08'},{events:[{}]},{played:['p']},{motm:'p'},{cleanSheets:['p']},{lastCorrection:true}])a.equal(judge({...base,...delta},c),false);
});
