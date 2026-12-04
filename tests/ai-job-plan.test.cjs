'use strict';
const test=require('node:test'),a=require('node:assert/strict'),crypto=require('node:crypto'),J=require('../pilot/ai-job-plan'),D=require('../pilot/document-store'),R=require('../pilot/integration-registry'),fs=require('node:fs'),vm=require('node:vm');
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
function scenario(A){
 const s={clubs:[{id:'C',name:'Klub faktual',city:'City',sport:'FUTSAL',status:'APPROVED'},{id:'X',status:'APPROVED'}],members:[{uid:'O',clubId:'C',role:'OWNER',status:'APPROVED'},{uid:'X',clubId:'X',role:'OWNER',status:'APPROVED'}]},actor={uid:'O'},cfg={enabled:true,clubs:['C','X']},now='2026-12-04T00:00:00Z',docId='document-000000001',q={clubId:'C',documentId:docId,documentRev:1},data={title:'Proposal',partner:'Mitra uji',purpose:'Latihan',benefits:'Logo',deliverables:'Laporan',duration:'3 bulan',value:250000,contact:'private@example.test'};
 D.apply(s,actor,{id:docId,clubId:'C',expectedRev:0,requestId:'request-000000001',data},cfg,{now});
 const values={GB_INT_GEMINI_TEXT_KEY:'synthetic-key',GB_INT_GEMINI_TEXT_MODEL:'test-model'},props={getProperty:k=>values[k]??null},authority={trusted:true,admin:true,actor:'a'.repeat(40),at:now},entry={task:'sponsor.proposal',connector:'GEMINI_TEXT',credits:7,maxTokens:1024},ctx={now:1000,quoteId:'quote-00000000001',digest};
 a.throws(()=>A.prepareSponsor(s,actor,q,props,cfg,ctx),/CONNECTOR_NOT_READY/);
 values[R.POLICY_KEY]=JSON.stringify(R.preparePolicy(props,{rev:0,requestId:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',entry},authority).policy);
 const p=A.prepareSponsor(s,actor,q,props,cfg,ctx);a.equal(p.executionEnabled,false);a.equal(p.quote.amount,7);a.equal(p.quote.documentRev,1);a.equal(p.quote.skillVersion,'1.0.0');a.equal(p.structuredInput.value,'Rp 250000');a.ok(p.structuredInput.clubProfile.includes('Klub faktual'));a.ok(!JSON.stringify(p).includes('private@example.test'));a.ok(!JSON.stringify(p).includes('synthetic-key'));a.equal(A.verifySponsor(p,s,actor,q,props,cfg,{...ctx,now:1100}).partner,'Mitra uji');
 a.throws(()=>A.prepareSponsor(s,{uid:'X'},q,props,cfg,ctx),/FORBIDDEN/);a.throws(()=>A.prepareSponsor(s,actor,{...q,model:'override'},props,cfg,ctx),/INVALID_INPUT/);a.throws(()=>A.verifySponsor(p,s,actor,q,props,cfg,{...ctx,now:301000}),/QUOTE_REQUIRED/);
 values[R.POLICY_KEY]=JSON.stringify(R.preparePolicy(props,{rev:1,requestId:'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',entry:{...entry,credits:8}},authority).policy);
 a.throws(()=>A.verifySponsor(p,s,actor,q,props,cfg,ctx),/STALE/);const p2=A.prepareSponsor(s,actor,q,props,cfg,ctx);
 D.apply(s,actor,{id:docId,clubId:'C',expectedRev:1,requestId:'request-000000002',data:{...data,value:500000}},cfg,{now});
 a.throws(()=>A.verifySponsor(p2,s,actor,q,props,cfg,ctx),/STALE/);
}
test('trusted sponsor preparation binds saved revision, policy, model, price, skill version and privacy',()=>scenario(J));
test('exact GAS uses same job preparation contract',()=>{const src=fs.readFileSync('gas/pilot/Pilot.gs','utf8'),env={};a.ok(src.includes(fs.readFileSync('pilot/ai-job-plan.js','utf8').trim()));vm.runInNewContext(src,env);scenario(env.GBAIJobPlan)});
