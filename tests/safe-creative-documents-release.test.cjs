'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('assets/v043b/pilot.js','utf8'),s=source.slice(source.indexOf('function creativeDocumentIds(personal)'),source.indexOf('function sportingServiceIds(personal)'));
test('document release is scoped to personal and current club records, no gateway or writes',()=>{
 const env={originalMode:true,state:{profile:{uid:'actor'},demo:false},leaving:false,dashboardWritable:()=>true,window:{GBCreativeDocuments:require('../assets/brand/canonical-creative-documents.js'),GasbolaOriginalEntry:{commercialDetails(){}}},personalCreativeAllowed:()=>true,feature:()=>true,dashboardActiveClub:()=>true,clubCreativeAllowed:()=>true,can:()=>true,routeAllowed:()=>true,businessDraftWritable:()=>true,club:()=>({businessDraftRevision:2}),currentBusinessDraft:()=>({offers:[{category:'MERCHANDISE'}]}),E:String,btn:(label,action,id)=>'<button data-a="'+action+'" data-id="'+id+'">'+label+'</button>'};
 const run=(e,expr)=>vm.runInNewContext(s+'\n'+expr,e);
 a.deepEqual(JSON.parse(run(env,'JSON.stringify(creativeDocumentIds(false))')),['club-cover','merchandise']);
 a.deepEqual(JSON.parse(run(env,'JSON.stringify(creativeDocumentIds(true))')),['career-highlight','player-promotion']);
 a.doesNotMatch(s,/\.aiProduction\(|mediaWrite\(|customerMediaRun|playerPhotoRun|op:'SAVE'/);
 const demo=run({...env,state:{...env.state,demo:true}},'creativeDocumentOutputs(false)');
 a.equal((demo.match(/ disabled/g)||[]).length,6);a.doesNotMatch(demo,/data-a=/);
 a.match(run(env,'creativeDocumentOutputs(false)'),/data-id="club-cover"/);
 a.doesNotMatch(run({...env,can:()=>false},'creativeDocumentOutputs(false)'),/data-id="merchandise"/);
});
