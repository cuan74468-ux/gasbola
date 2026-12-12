'use strict';
const test=require('node:test'),a=require('node:assert/strict'),P=require('../pilot/sponsor-proposal');
const c={clubId:'C',clubName:'Club FC',city:'City',sport:'Futsal',demo:false},v={title:'Proposal jersey',partner:'Mitra A',purpose:'Program latihan',benefits:'Logo poster',deliverables:'Laporan bulanan',duration:'3 bulan',terms:'Review bersama',contact:'',value:250000};
test('portable draft roundtrip, complete document and immutable club context',()=>{const raw=P.serialize(c,v);a.deepEqual(P.parse(raw,c),v);const d=P.document(c,v);a.equal(d.club,'Club FC');a.match(d.sections.find(x=>x[0]==='Nilai penawaran')[1],/250.000/);a.match(d.sections.at(-1)[1],/bukan kontrak/i);a.ok(!JSON.stringify(d).includes('"clubId"'));a.throws(()=>P.parse(raw,{...c,clubId:'D'}),/FORBIDDEN/);a.throws(()=>P.parse(raw,{...c,demo:true}),/FORBIDDEN/);a.match(P.document({...c,demo:true},v).mark,/DEMO/)});
test('incomplete draft is editable but cannot be exported as a completed proposal',()=>{a.equal(P.parse(P.serialize(c,{value:0}),c).title,'');a.throws(()=>P.document(c,{...v,benefits:''}),/INVALID_INPUT/);for(const value of [-1,1.5,100000001,NaN])a.throws(()=>P.serialize(c,{...v,value}),/INVALID_INPUT/);a.throws(()=>P.parse('x'.repeat(33000),c),/INVALID_INPUT/);a.throws(()=>P.serialize(c,{...v,title:'bad\u0000input'}),/INVALID_INPUT/)});
test('import strips untrusted extra fields and renders user text as data',()=>{const raw=JSON.stringify({schema:'gasbola.sponsor-proposal.v1',clubId:'C',demo:false,data:{...v,title:'<script>alert(1)</script>',clubName:'Fake club',paid:true}});const restored=P.parse(raw,c);a.equal(restored.clubName,undefined);a.equal(restored.paid,undefined);a.equal(P.document(c,restored).title,'<script>alert(1)</script>');a.equal(P.document(c,restored).club,'Club FC')});

test('proposal deliverables are planned and not evidence of verified fulfillment',()=>{
 const d=P.document(c,v);
 a.equal(d.sections.find(x=>x[0]==='Rencana aktivitas & bukti yang akan disiapkan')[1],v.deliverables);
 a.match(d.sections.at(-1)[1],/bukan kontrak.*invoice.*bukti pembayaran/i);
});
test('sponsor import guard rejects concurrent saves, stale revision, document change and superseded import',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const src=fs.readFileSync('assets/v043b/pilot.js','utf8');
 const guard=src.slice(src.indexOf('function sponsorImportAllowed'),src.indexOf('function sponsorProposal'));
 const target={id:'old',rev:2,epoch:1,busy:false,pending:false};
 const run=current=>vm.runInNewContext(guard+'\nsponsorImportAllowed(target,current)',{target,current});
 a.equal(run({...target}),true);
 for(const change of [{busy:true},{pending:true},{id:'other'},{rev:3},{epoch:2}])a.equal(run({...target,...change}),false);
 a.match(src,/if\(cloud\)\{documentId=crypto\.randomUUID\(\);documentRev=0;resetImportedDocument\(\)\}/);
 a.match(src,/resetImportedDocument=\(\)=>\{pick\.value='';revisions\(\);versionLabel\(\)/);
});
