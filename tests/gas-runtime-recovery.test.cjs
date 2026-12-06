'use strict';
// Exact GAS source evaluated with synthetic Sheets, clock and session fixtures.
// No real credentials, users, records, Apps Script deployment or Google calls.
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),P=require('../pilot/domain');
const clone=x=>JSON.parse(JSON.stringify(x)),digest=x=>crypto.createHash('sha256').update(x).digest('hex');
const rows=s=>[['chunk','json'],...Array.from({length:20},(_,i)=>[i+1,JSON.stringify(s).slice(i*30000,(i+1)*30000)])];
const AH=['user_id','google_subject','email','display_name','status','created_at','last_login_at'],SH=['session_hash','user_id','status','created_at_ms','expires_at_ms','revoked_at_ms'];
const tokens={o:'O'.repeat(43),x:'X'.repeat(43),d:'D'.repeat(43),admin:'A'.repeat(43)};
function fixture(){
 const real=P.empty(),demo=P.empty();demo.profiles.push({uid:'D',name:'Demo'});let seq=0,writes=0,fail=false;const id=()=>String(++seq).padStart(20,'0');
 const ctx={id,day:'2026-12-04',now:'2026-12-04T02:00:00Z',rand:()=>0},admin={uid:'A',name:'Admin',admin:true},owner={uid:'O',name:'Owner'},other={uid:'X',name:'Other'};
 const run=(actor,action,p={})=>P.mutate(real,actor,{action,requestId:'fixture-'+id(),...p},ctx);
 for(const actor of [owner,other]){run(actor,'club.request',{name:actor.name+' FC',city:'City',venue:'Pitch',sport:'FUTSAL'});run(admin,'club.review',{clubId:real.clubs.at(-1).id,approve:true})}
 const clubId=real.clubs[0].id,otherId=real.clubs[1].id;
 const now=Date.now(),accounts=[AH,...[['O','Owner'],['X','Other'],['D','Demo'],['A','Admin']].map(([uid,name])=>[uid,'subject-'+uid,uid.toLowerCase()+'@example.test',name,'ACTIVE','',''])],sessions=[SH,...Object.entries(tokens).map(([k,t])=>[digest(t),k==='admin'?'A':k.toUpperCase(),'ACTIVE',now,now+600000,0])];
 const data={pilot_state_v1:rows(real),pilot_demo_state_v1:rows(demo),pilot_demo_access_v1:[['user_id','enabled','label'],['D',true,'CUAN HOKI — PRIVATE DEMO']],pilot_demo_media_v1:[['key','a','b','at']],auth_accounts:accounts,auth_sessions:sessions};
 const names=Object.keys(data),sheet=name=>data[name]?{getSheetId:()=>names.indexOf(name)+1,getLastRow:()=>data[name].length,getRange:(r,c,n,w)=>({getValues:()=>Array.from({length:n},(_,i)=>Array.from({length:w},(_,j)=>data[name][r+i-1]?.[c+j-1]??''))})}:null;
 const props={GB_PILOT_ENABLED:'true',GB_ROSTER_ADD_ENABLED:'true',GB_ROSTER_CLUB_ALLOWLIST:clubId};
 const ss={getSheetByName:sheet},env={console,CacheService:{getScriptCache:()=>({})},Utilities:{formatDate:()=>ctx.day,getUuid:id,base64Decode:x=>Array.from(Buffer.from(x,'base64')),base64Encode:x=>Buffer.from(x).toString('base64')}};
 vm.createContext(env);vm.runInContext(fs.readFileSync('gas/pilot/Pilot.gs','utf8'),env);
 Object.assign(env,{gbaProps_:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>{props[k]=v}}),gbaDb_:()=>ss,gbaHash_:digest,gbaLock_:f=>f(),gbaRate_:()=>{},gbaBatch_:(_db,requests)=>{
  const pending=clone(data);
  for(const q of requests){const u=q.updateCells;a.ok(u,'only expected updateCells');const name=names[u.start.sheetId-1];a.ok(name);for(let i=0;i<u.rows.length;i++){const r=u.start.rowIndex+i;pending[name][r]??=[];for(let j=0;j<u.rows[i].values.length;j++){const v=u.rows[i].values[j].userEnteredValue;pending[name][r][u.start.columnIndex+j]=v.numberValue??v.stringValue??''}}}
  if(fail)throw Error('INJECTED_BATCH_FAILURE');
  for(const name of names)data[name]=pending[name];writes++;
 }});
 const c={db:'ISOLATED',owner:'a@example.test',secondaryAdmin:''},dispatch=(token,action='pilot.view',payload)=>env.gbpDispatch_(c,{token,action,payload,actor:{uid:'A',admin:true}});
 const read=(name='pilot_state_v1')=>clone(env.gbpRead_(sheet(name)));
 const req=(action,club,values={})=>({action,clubId:club,rev:read().rev,requestId:'request-'+id(),...values});
 return {env,data,ss,c,read,dispatch,req,clubId,otherId,props,get writes(){return writes},fail:v=>{fail=v}};
}
test('actual GAS snapshot reader/writer restores all chunks and rejects malformed header, sequence and capacity',()=>{
 const f=fixture(),s=f.read();s.clubs[0].note='X'.repeat(40000);f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),s);a.deepEqual(f.read(),s);a.ok(f.data.pilot_state_v1[2][1].length>0);
 const before=JSON.stringify(f.data);f.fail(true);const next=clone(s);next.rev++;a.throws(()=>f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),next),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),before);f.fail(false);f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),next);a.deepEqual(f.read(),next);
 f.data.pilot_state_v1[3][0]=99;a.throws(()=>f.read(),/PILOT_SCHEMA/);f.data.pilot_state_v1[3][0]=3;f.data.pilot_state_v1[0][0]='wrong';a.throws(()=>f.read(),/PILOT_NOT_READY/);f.data.pilot_state_v1[0][0]='chunk';next.clubs[0].note='X'.repeat(600001);a.throws(()=>f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),next),/PILOT_CAPACITY/);
});
test('actual GAS dispatcher ignores forged actor and denies expired, revoked, disabled and duplicate sessions',()=>{
 const f=fixture();const v=f.dispatch(tokens.o);a.equal(v.profile.uid,'O');a.equal(v.platformAccess,false);a.throws(()=>f.dispatch(tokens.o,'admin.view'),/FORBIDDEN/);a.throws(()=>f.dispatch('bad'),/SESSION_INVALID/);
 const r=f.data.auth_sessions[1],expiry=r[4];r[4]=Date.now()-1;a.throws(()=>f.dispatch(tokens.o),/SESSION_EXPIRED/);r[4]=expiry;r[2]='REVOKED';a.throws(()=>f.dispatch(tokens.o),/SESSION_EXPIRED/);r[2]='ACTIVE';f.data.auth_accounts[1][4]='DISABLED';a.throws(()=>f.dispatch(tokens.o),/FORBIDDEN/);f.data.auth_accounts[1][4]='ACTIVE';f.data.auth_sessions.push([...r]);a.throws(()=>f.dispatch(tokens.o),/SESSION_EXPIRED/);a.equal(f.writes,0);
});
test('actual GAS dispatcher routes demo separately and confines roster writes to authenticated allowlisted club',()=>{
 const f=fixture(),before=JSON.stringify(f.data),demoBefore=JSON.stringify(f.read('pilot_demo_state_v1')),o=f.dispatch(tokens.o),x=f.dispatch(tokens.x),d=f.dispatch(tokens.d);
 a.equal(o.features.persistentClubRosterCreate,true);a.equal(x.features.persistentClubRosterCreate,false);a.equal(d.demo,true);a.equal(d.clubs.length,0);a.throws(()=>f.dispatch(tokens.d,'admin.view'),/FORBIDDEN/);
 const add=f.req('roster.add',f.clubId,{name:'Adi'});a.throws(()=>f.dispatch(tokens.x,'pilot.mutate',add),/FORBIDDEN/);a.throws(()=>f.dispatch(tokens.o,'pilot.mutate',f.req('roster.add',f.otherId,{name:'Other player'})),/ACTION_DENIED/);a.equal(JSON.stringify(f.data),before);
 f.dispatch(tokens.o,'pilot.mutate',add);a.equal(f.writes,1);a.equal(f.read().members.filter(m=>m.playerOnly).length,1);a.equal(f.dispatch(tokens.x).members.some(m=>m.playerOnly),false);a.equal(JSON.stringify(f.read('pilot_demo_state_v1')),demoBefore);f.dispatch(tokens.o,'pilot.mutate',add);a.equal(f.writes,1);
});

test('actual GAS configuration and documents: session auth, default deny, persistence, stale and failure recovery',()=>{
 const f=fixture(),before=JSON.stringify(f.data);const config={rev:0,requestId:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',entry:{task:'sponsor.proposal',connector:'GEMINI_TEXT',credits:7,maxTokens:512}};
 a.throws(()=>f.env.gbIntegrationConfigure_(f.c,{token:tokens.o,payload:config}),/FORBIDDEN/);
 const view=f.env.gbIntegrationConfigure_(f.c,{token:tokens.admin,payload:config});a.equal(view.policyRev,1);a.equal(view.executionEnabled,false);a.equal(f.env.gbIntegrationConfigure_(f.c,{token:tokens.admin,payload:config}).policyRev,1);a.equal(JSON.stringify(f.data),before);
 const list=token=>f.env.gbDocumentDispatch_(f.c,{action:'document.list',token,payload:{clubId:f.clubId}});
 a.throws(()=>list(tokens.o),/FORBIDDEN/);f.props.GB_DOCUMENT_ENABLED='true';f.props.GB_DOCUMENT_CLUB_ALLOWLIST=f.clubId;
 a.throws(()=>list(tokens.x),/FORBIDDEN/);a.throws(()=>list(tokens.d),/FORBIDDEN/);a.throws(()=>list(tokens.admin),/FORBIDDEN/);a.equal(list(tokens.o).documents.length,0);
 const q={clubId:f.clubId,id:'document-00000000001',requestId:'request-00000000001',expectedRev:0,data:{title:'Proposal klub',value:50000}};
 const save=p=>f.env.gbDocumentDispatch_(f.c,{action:'document.save',token:tokens.o,payload:p});
 f.fail(true);a.throws(()=>save(q),/INJECTED_BATCH_FAILURE/);a.equal(list(tokens.o).documents.length,0);f.fail(false);a.equal(save(q).rev,1);a.equal(f.writes,1);a.equal(save(q).replayed,true);a.equal(f.writes,1);
 a.equal(list(tokens.o).documents[0].versions[0].data.title,'Proposal klub');a.equal(JSON.stringify(f.dispatch(tokens.x)).includes('Proposal klub'),false);a.equal(JSON.stringify(f.dispatch(tokens.admin,'admin.view')).includes('Proposal klub'),false);
 a.throws(()=>save({...q,requestId:'request-00000000002',data:{title:'Overwrite',value:0}}),/STALE/);
 const q2={...q,expectedRev:1,requestId:'request-00000000003',data:{title:'Revisi proposal',value:75000}};a.equal(save(q2).rev,2);a.equal(list(tokens.o).documents[0].versions.length,2);a.equal(list(tokens.o).documents[0].versions[0].data.title,'Proposal klub');a.equal(f.writes,2);
 a.equal(f.read().cash.length,0);a.equal(f.read().dues.length,0);
});

test('actual GAS quote route: no foreign access, atomic failure/retry, no projection leak or charge',()=>{
 const f=fixture(),q={clubId:f.clubId,documentId:'document-00000000001',documentRev:1,requestId:'quote-request-0000001'},quote=(token,p=q)=>f.env.gbAIQuoteDispatch_(f.c,{action:'ai.quote',token,payload:p,actor:{uid:'A',admin:true}});
 a.throws(()=>quote(tokens.o),/ACTION_DENIED/);
 Object.assign(f.props,{GB_DOCUMENT_ENABLED:'true',GB_DOCUMENT_CLUB_ALLOWLIST:f.clubId,GB_AI_QUOTE_ENABLED:'true',GB_INT_GEMINI_TEXT_KEY:'synthetic-key',GB_INT_GEMINI_TEXT_MODEL:'test-model'});
 f.env.gbIntegrationConfigure_(f.c,{token:tokens.admin,payload:{rev:0,requestId:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',entry:{task:'sponsor.proposal',connector:'GEMINI_TEXT',credits:7,maxTokens:512}}});
 f.env.gbDocumentDispatch_(f.c,{action:'document.save',token:tokens.o,payload:{clubId:f.clubId,id:q.documentId,requestId:'document-request-0001',expectedRev:0,data:{title:'Proposal',partner:'Mitra uji',purpose:'Latihan',benefits:'Logo',deliverables:'Laporan',duration:'3 bulan',value:50000,contact:'private@example.test'}}});
 const before=JSON.stringify(f.data),writes=f.writes;
 for(const t of [tokens.x,tokens.d,tokens.admin])a.throws(()=>quote(t),/FORBIDDEN/);
 a.throws(()=>quote(tokens.o,{...q,amount:1}),/INVALID_INPUT/);
 f.fail(true);a.throws(()=>quote(tokens.o),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),before);
 f.fail(false);const result=quote(tokens.o);a.equal(result.executionEnabled,false);a.equal(result.quote.amount,7);a.equal(f.writes,writes+1);a.equal(f.read().aiQuoteReceipts.length,1);a.equal(quote(tokens.o).quote.id,result.quote.id);a.equal(f.writes,writes+1);
 for(const v of [f.dispatch(tokens.o),f.dispatch(tokens.x),f.dispatch(tokens.admin,'admin.view'),f.dispatch(tokens.d)]){a.equal(Object.hasOwn(v,'aiQuoteReceipts'),false);a.equal(JSON.stringify(v).includes(result.quote.inputDigest),false)}
 a.ok(!JSON.stringify(f.read().aiQuoteReceipts).includes('private@example.test'));a.ok(!JSON.stringify(f.read().aiQuoteReceipts).includes('synthetic-key'));a.equal(f.read().cash.length,0);a.equal(f.read().dues.length,0);
 f.props.GB_AI_QUOTE_ENABLED='false';a.throws(()=>quote(tokens.o),/ACTION_DENIED/);a.equal(f.writes,writes+1);
});

test('internal AI credit adapter uses persistent reservation, strict consent, scope and failed-batch recovery',()=>{
 const f=fixture(),q={clubId:f.clubId,documentId:'document-00000000001',documentRev:1,requestId:'quote-request-0000001'};
 const reserve=(token,p)=>f.env.gbAICreditReserve_(f.c,{token,payload:p,actor:{uid:'A',admin:true}});
 a.throws(()=>reserve(tokens.o,{}),/ACTION_DENIED/);
 Object.assign(f.props,{GB_DOCUMENT_ENABLED:'true',GB_DOCUMENT_CLUB_ALLOWLIST:f.clubId,GB_AI_QUOTE_ENABLED:'true',GB_AI_CREDIT_PILOT_ENABLED:'true',GB_INT_GEMINI_TEXT_KEY:'synthetic-key',GB_INT_GEMINI_TEXT_MODEL:'test-model'});
 f.env.gbIntegrationConfigure_(f.c,{token:tokens.admin,payload:{rev:0,requestId:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',entry:{task:'sponsor.proposal',connector:'GEMINI_TEXT',credits:7,maxTokens:512}}});
 f.env.gbDocumentDispatch_(f.c,{action:'document.save',token:tokens.o,payload:{clubId:f.clubId,id:q.documentId,requestId:'document-request-0001',expectedRev:0,data:{title:'Proposal',partner:'Mitra uji',purpose:'Latihan',benefits:'Logo',deliverables:'Laporan',duration:'3 bulan',value:50000}}});
 const quote=f.env.gbAIQuoteDispatch_(f.c,{token:tokens.o,payload:q}).quote,p={clubId:f.clubId,quoteId:quote.id,requestId:'credit-request-00001',consent:true};
 a.throws(()=>reserve(tokens.o,p),/INSUFFICIENT_CREDITS/);
 for(const token of [tokens.x,tokens.d,tokens.admin])a.throws(()=>reserve(token,p),/FORBIDDEN/);
 a.throws(()=>reserve(tokens.o,{...p,consent:false}),/INVALID_INPUT/);a.throws(()=>reserve(tokens.o,{...p,amount:1}),/INVALID_INPUT/);
 // Synthetic funding fixture only. No live grant entrypoint exists.
 const s=f.read(),grant={id:'grant-event-01',requestId:'grant-request-01',at:'2026-12-04T02:00:00Z',type:'GRANT',payload:{amount:10,reference:'synthetic-funding-01'}},auth={trusted:true,account:'O',role:'CREDIT_ADMIN',verifiedReference:'synthetic-funding-01'};
 const C=f.env.GBAICreditStore;
 a.equal(C.grant(s,'O',grant,auth).balance.available,10);a.equal(C.grant(s,'O',grant,auth).replayed,true);
 a.throws(()=>C.grant(s,'X',{...grant,id:'grant-event-02'},{...auth,account:'X'}),/LEDGER_INTEGRITY/);
 a.throws(()=>C.grant(s,'O',{...grant,id:'grant-event-03',payload:{...grant.payload,amount:99}},auth),/REQUEST_CONFLICT/);
 f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),s);
 const before=JSON.stringify(f.data),writes=f.writes;f.fail(true);a.throws(()=>reserve(tokens.o,p),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),before);
 f.fail(false);const v=reserve(tokens.o,p);a.equal(v.status,'RESERVED');a.equal(v.balance.available,3);a.equal(v.balance.reserved,7);a.equal(v.executionEnabled,false);a.equal(f.writes,writes+1);
 const retry=reserve(tokens.o,p);a.equal(retry.jobId,v.jobId);a.equal(retry.replayed,true);a.equal(f.writes,writes+1);
 a.throws(()=>reserve(tokens.o,{...p,requestId:'credit-request-00002'}),/REQUEST_CONFLICT/);
 const persisted=f.read();a.equal(C.inspect(persisted),true);a.equal(C.view(persisted,{uid:'O'},f.clubId,{enabled:true,clubs:[f.clubId]}).balance.reserved,7);
 const bad=clone(persisted);bad.aiCreditAccounts[0].journal.events[1].payload.amount=1;a.equal(C.inspect(bad),false);
 for(const view of [f.dispatch(tokens.o),f.dispatch(tokens.x),f.dispatch(tokens.admin,'admin.view'),f.dispatch(tokens.d)]){a.equal(Object.hasOwn(view,'aiCreditAccounts'),false);a.equal(JSON.stringify(view).includes('synthetic-funding-01'),false)}
 a.equal(persisted.cash.length,0);a.equal(persisted.dues.length,0);
 const cancelReq={clubId:f.clubId,jobId:v.jobId,requestId:'cancel-request-00001'},cancel=(token,p=cancelReq)=>f.env.gbAICreditCancel_(f.c,{token,payload:p});
 for(const t of [tokens.x,tokens.d,tokens.admin])a.throws(()=>cancel(t),/FORBIDDEN/);
 const beforeCancel=JSON.stringify(f.data),cancelWrites=f.writes;f.fail(true);a.throws(()=>cancel(tokens.o),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),beforeCancel);
 f.fail(false);const cancelled=cancel(tokens.o);a.equal(cancelled.status,'RELEASED');a.equal(cancelled.balance.available,10);a.equal(cancelled.balance.reserved,0);a.equal(cancelled.balance.captured,0);a.equal(f.writes,cancelWrites+1);
 a.equal(cancel(tokens.o).replayed,true);a.equal(f.writes,cancelWrites+1);a.throws(()=>cancel(tokens.o,{...cancelReq,requestId:'cancel-request-00002'}),/INVALID_STATE/);
 a.equal(reserve(tokens.o,p).status,'RELEASED');a.throws(()=>reserve(tokens.o,{...p,requestId:'credit-request-00003'}),/REQUEST_CONFLICT/);
 const q2=f.env.gbAIQuoteDispatch_(f.c,{token:tokens.o,payload:{...q,requestId:'quote-request-0000002'}}).quote;
 const p2={...p,quoteId:q2.id,requestId:'credit-request-00004'},v2=reserve(tokens.o,p2),worker=(command,evidence,raw)=>f.env.gbAIWorkerTransition_(f.c,'O',v2.jobId,command,evidence,raw);
 a.throws(()=>worker('CLAIM'),/ACTION_DENIED/);f.props.GB_AI_WORKER_TEST_ENABLED='true';
 const beforeClaim=JSON.stringify(f.data);f.fail(true);a.throws(()=>worker('CLAIM'),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),beforeClaim);f.fail(false);
 a.equal(worker('CLAIM').status,'RUNNING');a.throws(()=>worker('CLAIM'),/INVALID_STATE/);a.throws(()=>cancel(tokens.o,{...cancelReq,jobId:v2.jobId,requestId:'cancel-request-00003'}),/INVALID_STATE/);
 a.equal(worker('UNKNOWN').status,'UNKNOWN');a.equal(worker('UNKNOWN').replayed,true);a.throws(()=>worker('CLAIM'),/INVALID_STATE/);
 const raw=JSON.stringify({summary:'PRIVATE_AI_OUTPUT_SENTINEL_4fda1d',objectives:'Tujuan',benefits:'Manfaat',deliverables:'Output',terms:'Syarat',nextSteps:'Tindak lanjut'}),evidence='synthetic:result-01';
 a.throws(()=>worker('FINISH','unverified',raw),/FORBIDDEN/);a.throws(()=>worker('FINISH',evidence,'{}'),/SKILL_OUTPUT_INVALID/);
 const beforeFinish=JSON.stringify(f.data);f.fail(true);a.throws(()=>worker('FINISH',evidence,raw),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),beforeFinish);f.fail(false);
 const done=worker('FINISH',evidence,raw);a.equal(done.status,'SUCCEEDED');a.equal(worker('FINISH',evidence,raw).replayed,true);
 const final=f.read();a.equal(final.aiJobOutputs.length,1);a.equal(final.aiJobOutputs[0].draft.sections.summary,'PRIVATE_AI_OUTPUT_SENTINEL_4fda1d');a.equal(C.inspect(final),true);const balance=C.view(final,{uid:'O'},f.clubId,{enabled:true,clubs:[f.clubId]}).balance;a.equal(balance.available,3);a.equal(balance.reserved,0);a.equal(balance.captured,7);
 f.props.GB_PRIVATE_LIBRARY_ENABLED='true';const library=(token,action,payload)=>f.env.gbPrivateLibraryDispatch_(f.c,{token,action,payload});
 const inventory=library(tokens.o,'library.list',{clubId:f.clubId});a.equal(inventory.assets.filter(x=>x.kind==='AI_DRAFT').length,1);a.equal(inventory.assets.filter(x=>x.kind==='DOCUMENT').length,1);
 const draft=library(tokens.o,'library.get',{clubId:f.clubId,kind:'AI_DRAFT',assetId:done.outputId,versionId:'1'});a.equal(draft.draft.sections.summary,'PRIVATE_AI_OUTPUT_SENTINEL_4fda1d');a.ok(!Object.hasOwn(draft,'evidenceRef'));a.throws(()=>library(tokens.x,'library.get',{clubId:f.clubId,kind:'AI_DRAFT',assetId:done.outputId,versionId:'1'}),/FORBIDDEN/);
 const missing=clone(final);delete missing.aiJobOutputs;a.equal(C.inspect(missing),false);a.equal(JSON.stringify(f.dispatch(tokens.x)).includes('PRIVATE_AI_OUTPUT_SENTINEL_4fda1d'),false);a.equal(JSON.stringify(f.dispatch(tokens.admin,'admin.view')).includes('PRIVATE_AI_OUTPUT_SENTINEL_4fda1d'),false);
 f.props.GB_AI_CREDIT_PILOT_ENABLED='false';a.throws(()=>reserve(tokens.o,p),/ACTION_DENIED/);
});
test('exact GAS contains credit storage contract, reservation is not a public route',()=>{
 const src=fs.readFileSync('gas/pilot/Pilot.gs','utf8');a.ok(src.includes(fs.readFileSync('pilot/ai-credit-store.js','utf8').trim()));a.ok(!src.includes("case 'ai.reserve':"));a.ok(!src.includes("case 'ai.grant':"));a.ok(!src.includes("case 'ai.cancel':"));
});

test('private library image versions: authenticated scope, strict bytes, atomic retry and immutable history',()=>{
 const f=fixture(),dispatch=(token,action,payload)=>f.env.gbPrivateLibraryDispatch_(f.c,{token,action,payload,actor:{uid:'A',admin:true}});
 const list=token=>dispatch(token,'library.list',{clubId:f.clubId});
 a.throws(()=>list(tokens.o),/ACTION_DENIED/);Object.assign(f.props,{GB_DOCUMENT_ENABLED:'true',GB_DOCUMENT_CLUB_ALLOWLIST:f.clubId,GB_PRIVATE_LIBRARY_ENABLED:'true'});
 // Bounded synthetic JPEG header/scan fixture, same structural validator as existing media.
 const jpeg=Buffer.from([255,216,255,192,0,11,8,1,0,1,0,1,1,17,0,255,218,0,4,0,0,42,255,217]).toString('base64');
 const q={clubId:f.clubId,assetId:'asset-000000000001',expectedVersion:null,requestId:'asset-request-000001',label:'Logo klub',jpeg};
 for(const token of [tokens.x,tokens.d,tokens.admin])a.throws(()=>dispatch(token,'library.saveImage',q),/FORBIDDEN/);
 a.throws(()=>dispatch(tokens.o,'library.saveImage',{...q,jpeg:Buffer.alloc(24).toString('base64')}),/MEDIA_FORMAT/);
 const before=JSON.stringify(f.data);f.fail(true);a.throws(()=>dispatch(tokens.o,'library.saveImage',q),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),before);f.fail(false);
 const v=dispatch(tokens.o,'library.saveImage',q);a.equal(dispatch(tokens.o,'library.saveImage',q).replayed,true);a.equal(f.writes,1);
 const get=(token,versionId)=>dispatch(token,'library.get',{clubId:f.clubId,kind:'IMAGE',assetId:q.assetId,versionId});
 a.equal(get(tokens.o,v.versionId).jpeg,jpeg);a.throws(()=>get(tokens.x,v.versionId),/FORBIDDEN/);a.ok(!JSON.stringify(list(tokens.o)).includes(jpeg));
 const jpeg2=Buffer.from([255,216,255,192,0,11,8,1,0,1,0,1,1,17,0,255,218,0,4,0,0,43,255,217]).toString('base64');
 const v2=dispatch(tokens.o,'library.saveImage',{...q,jpeg:jpeg2,expectedVersion:v.versionId,requestId:'asset-request-000002'});
 a.equal(get(tokens.o,v.versionId).jpeg,jpeg);a.equal(get(tokens.o,v2.versionId).jpeg,jpeg2);a.equal(list(tokens.o).assets[0].versions.length,2);
 a.throws(()=>dispatch(tokens.o,'library.saveImage',{...q,requestId:'asset-request-000003'}),/STALE/);a.throws(()=>dispatch(tokens.o,'library.saveImage',{...q,jpeg:jpeg2}),/REQUEST_CONFLICT/);
 for(const view of [f.dispatch(tokens.o),f.dispatch(tokens.x),f.dispatch(tokens.admin,'admin.view'),f.dispatch(tokens.d)])a.ok(!JSON.stringify(view).includes(jpeg));
 const bad=f.read();bad.privateImages[0].versions[0].jpeg=jpeg2; a.throws(()=>f.env.GBPrivateLibrary.get(bad,{uid:'O'},{clubId:f.clubId,kind:'IMAGE',assetId:q.assetId,versionId:v.versionId},{enabled:true,clubs:[f.clubId]},{decode:x=>Array.from(Buffer.from(x,'base64')),encode:x=>Buffer.from(x).toString('base64'),digest}),/ASSET_INTEGRITY/);
 a.equal(f.read().cash.length,0);a.equal(f.read().dues.length,0);
});
test('exact GAS embeds private library contract',()=>{a.ok(fs.readFileSync('gas/pilot/Pilot.gs','utf8').includes(fs.readFileSync('pilot/private-library.js','utf8').trim()))});

test('dormant provider transport: durable admission before fetch, budget rejection and uncertain response',()=>{
 const f=fixture(),q={clubId:f.clubId,documentId:'document-00000000001',documentRev:1,requestId:'quote-request-0000001'};
 const run=job=>f.env.gbAIProviderRun_(f.c,'O',job);a.throws(()=>run('missing'),/ACTION_DENIED/);
 Object.assign(f.props,{GB_DOCUMENT_ENABLED:'true',GB_DOCUMENT_CLUB_ALLOWLIST:f.clubId,GB_AI_QUOTE_ENABLED:'true',GB_AI_CREDIT_PILOT_ENABLED:'true',GB_INT_GEMINI_TEXT_KEY:'synthetic-key',GB_INT_GEMINI_TEXT_MODEL:'test-model',GB_AI_PROVIDER_DISPATCH_ENABLED:'true',GB_AI_DISPATCH_POLICY_V1:JSON.stringify({dailyEstimatedIdr:20,providers:[{connector:'GEMINI_TEXT',dailyCalls:2,estimatedIdrPerCall:10}]})});
 f.env.gbIntegrationConfigure_(f.c,{token:tokens.admin,payload:{rev:0,requestId:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',entry:{task:'sponsor.proposal',connector:'GEMINI_TEXT',credits:7,maxTokens:512}}});
 f.env.gbDocumentDispatch_(f.c,{action:'document.save',token:tokens.o,payload:{clubId:f.clubId,id:q.documentId,requestId:'document-request-0001',expectedRev:0,data:{title:'Proposal',partner:'Mitra uji',purpose:'Latihan',benefits:'Logo',deliverables:'Laporan',duration:'3 bulan',value:50000}}});
 const s=f.read();f.env.GBAICreditStore.grant(s,'O',{id:'grant-event-01',requestId:'grant-request-01',at:'2026-12-04T02:00:00Z',type:'GRANT',payload:{amount:30,reference:'synthetic-funding-01'}},{trusted:true,account:'O',role:'CREDIT_ADMIN',verifiedReference:'synthetic-funding-01'});f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),s);
 const reserve=n=>{const quote=f.env.gbAIQuoteDispatch_(f.c,{token:tokens.o,payload:{...q,requestId:'quote-request-000000'+n}}).quote;return f.env.gbAICreditReserve_(f.c,{token:tokens.o,payload:{clubId:f.clubId,quoteId:quote.id,requestId:'credit-request-0000'+n,consent:true}}).jobId};
 const j1=reserve(1),j2=reserve(2),j3=reserve(3);let calls=0;
 const raw=JSON.stringify({summary:'PRIVATE_PROVIDER_TEST',objectives:'Tujuan',benefits:'Manfaat',deliverables:'Output',terms:'Syarat',nextSteps:'Tindak lanjut'});
 f.env.UrlFetchApp={fetch:(url,options)=>{calls++;a.equal(f.read().aiDispatchAdmissions.length,calls);a.equal(new URL(url).hostname,'generativelanguage.googleapis.com');a.equal(options.followRedirects,false);if(calls===2)throw Error('synthetic timeout');return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:raw}]}}]})}}};
 f.fail(true);a.throws(()=>run(j1),/INJECTED_BATCH_FAILURE/);a.equal(calls,0);f.fail(false);
 a.equal(run(j1).status,'SUCCEEDED');a.equal(calls,1);a.throws(()=>run(j1),/INVALID_STATE/);a.equal(calls,1);
 a.equal(run(j2).status,'UNKNOWN');a.equal(calls,2);a.throws(()=>run(j2),/INVALID_STATE/);
 a.throws(()=>run(j3),/DISPATCH_BUDGET/);a.equal(calls,2);
 const final=f.read(),C=f.env.GBAICreditStore,view=C.view(final,{uid:'O'},f.clubId,{enabled:true,clubs:[f.clubId]});a.equal(view.jobs.find(x=>x.jobId===j3).status,'RESERVED');a.equal(view.balance.captured,7);a.equal(view.balance.reserved,14);
 a.equal(final.aiJobOutputs[0].draft.sections.summary,'PRIVATE_PROVIDER_TEST');a.ok(!JSON.stringify(final.aiDispatchAdmissions).includes('synthetic-key'));a.ok(!JSON.stringify(f.dispatch(tokens.x)).includes('PRIVATE_PROVIDER_TEST'));
 const summary=f.env.GBProviderDispatch.summary(final,{getProperty:k=>f.props[k]??null},Date.now());a.equal(summary.admittedEstimatedIdr,20);a.equal(summary.actualBillingVerified,false);
});
test('exact GAS embeds dormant transport contract, no public dispatch route',()=>{const src=fs.readFileSync('gas/pilot/Pilot.gs','utf8');a.ok(src.includes(fs.readFileSync('pilot/provider-dispatch.js','utf8').trim()));a.ok(!src.includes("case 'ai.dispatch':"))});

test('visual wrappers bind owner scope, current club name, immutable asset versions and capability parameters',()=>{
 const f=fixture(),run=(token,payload)=>f.env.gbVisualPlanDispatch_(f.c,{token,payload,actor:{uid:'A',admin:true}}),q={clubId:f.clubId,task:'identity.logo',input:{name:'Owner FC',colors:'Merah hitam',concept:'Siluet bola'},references:[],options:{aspect:'1:1'}};
 a.throws(()=>run(tokens.o,q),/ACTION_DENIED/);Object.assign(f.props,{GB_DOCUMENT_ENABLED:'true',GB_DOCUMENT_CLUB_ALLOWLIST:f.clubId,GB_VISUAL_PLAN_ENABLED:'true',GB_PRIVATE_LIBRARY_ENABLED:'true',GB_INT_GEMINI_IMAGE_MODEL:'gemini-nano-banana-2.1',GB_INT_GEMINI_IMAGE_KEY:'synthetic-image-key',GB_INT_GEMINI_OMNI_VIDEO_MODEL:'gemini-omni-1.2-flash',GB_INT_GEMINI_OMNI_VIDEO_KEY:'synthetic-video-key'});
 for(const t of [tokens.x,tokens.d,tokens.admin])a.throws(()=>run(t,q),/FORBIDDEN/);
 a.throws(()=>run(tokens.o,{...q,input:{...q.input,name:'Other FC'}}),/STALE/);a.throws(()=>run(tokens.o,{...q,system:'override'}),/INVALID_INPUT/);
 const v=run(tokens.o,q);a.equal(v.executionEnabled,false);a.equal(v.editorOverlayFields[0],'clubName');a.ok(!Object.hasOwn(v,'plan'));a.ok(!JSON.stringify(v).includes('synthetic-image-key'));
 const props={getProperty:k=>f.props[k]??null},cfg={enabled:true,clubs:[f.clubId]},ctx={digest,decode:x=>Array.from(Buffer.from(x,'base64')),encode:x=>Buffer.from(x).toString('base64')},W=f.env.GBVisualWrapper;
 const image=W.buildRequest(f.read(),{uid:'O'},q,props,cfg,ctx),body=JSON.parse(image.request.options.payload);a.equal(image.connector,'GEMINI_IMAGE');a.equal(body.response_format.aspect_ratio,'1:1');a.equal(image.request.options.followRedirects,false);a.equal(image.executionEnabled,false);
 const video={...q,task:'media.video',input:{concept:'Promosi',style:'Sinematik',scene:'Lapangan'},options:{aspect:'9:16',duration:6}};
 const vv=W.buildRequest(f.read(),{uid:'O'},video,props,cfg,ctx),vb=JSON.parse(vv.request.options.payload);a.equal(vv.connector,'GEMINI_OMNI_VIDEO');a.equal(vb.response_format.duration,'6s');a.equal(vb.response_format.delivery,'uri');a.throws(()=>run(tokens.o,{...video,options:{aspect:'1:1',duration:6}}),/SKILL_INPUT_INVALID/);
 const photo={...q,task:'identity.photo',input:{style:'Studio',background:'Netral'}};a.equal(run(tokens.o,photo).blockers[0],'REFERENCE_PERMISSION_REQUIRED');a.throws(()=>W.buildRequest(f.read(),{uid:'O'},photo,props,cfg,ctx),/REFERENCE_PERMISSION_REQUIRED/);
 const jpeg=Buffer.from([255,216,255,192,0,11,8,1,0,1,0,1,1,17,0,255,218,0,4,0,0,42,255,217]).toString('base64'),assetId='asset-000000000001';
 const saved=f.env.gbPrivateLibraryDispatch_(f.c,{action:'library.saveImage',token:tokens.o,payload:{clubId:f.clubId,assetId,expectedVersion:null,requestId:'asset-request-000001',label:'Foto referensi',jpeg}});
 const ref={assetId,versionId:saved.versionId},p={...photo,references:[ref]},plan=run(tokens.o,p);a.equal(plan.references.length,1);a.equal(plan.referencePermissionVerified,false);a.ok(!JSON.stringify(plan).includes(jpeg));a.throws(()=>W.buildRequest(f.read(),{uid:'O'},p,props,cfg,ctx),/REFERENCE_PERMISSION_REQUIRED/);a.throws(()=>run(tokens.o,{...p,references:[{...ref,consent:true}]}),/INVALID_INPUT/);
 a.throws(()=>run(tokens.o,{...p,references:[{...ref,versionId:'missing-00000000001'}]}),/NOT_FOUND/);
 a.equal(f.writes,1);a.equal(f.read().cash.length,0);
});
test('exact GAS embeds visual wrapper; no visual execution route',()=>{const src=fs.readFileSync('gas/pilot/Pilot.gs','utf8');a.ok(src.includes(fs.readFileSync('pilot/visual-wrapper.js','utf8').trim()));a.ok(!src.includes("case 'visual.execute':"))});

test('admin can choose compatible visual provider per skill; descriptor stays server-only and no automatic fallback',()=>{
 const f=fixture();Object.assign(f.props,{GB_DOCUMENT_ENABLED:'true',GB_DOCUMENT_CLUB_ALLOWLIST:f.clubId,GB_INT_FLUX_IMAGE_MODEL:'flux-2-pro',GB_INT_FLUX_IMAGE_KEY:'synthetic-flux',GB_INT_SEEDREAM_IMAGE_MODEL:'dola-seedream-5-5-261028',GB_INT_SEEDREAM_IMAGE_KEY:'synthetic-seedream'});
 const configure=(token,rev,connector,task='identity.logo',maxTokens=0)=>f.env.gbIntegrationConfigure_(f.c,{token,payload:{rev,requestId:String(rev+1).padStart(8,'0')+'-aaaa-4aaa-aaaa-aaaaaaaaaaaa',entry:{task,connector,credits:9,maxTokens}}});
 a.throws(()=>configure(tokens.o,0,'FLUX_IMAGE'),/FORBIDDEN/);a.throws(()=>configure(tokens.admin,0,'DEEPSEEK_TEXT'),/CONNECTOR_NOT_READY/);a.throws(()=>configure(tokens.admin,0,'FLUX_IMAGE','identity.logo',512),/CONNECTOR_NOT_READY/);
 const v=configure(tokens.admin,0,'FLUX_IMAGE');a.equal(v.tasks.find(t=>t.id==='identity.logo').policy.connector,'FLUX_IMAGE');a.ok(!JSON.stringify(v).includes('synthetic-flux'));
 const W=f.env.GBVisualWrapper,q={clubId:f.clubId,task:'identity.logo',input:{name:'Owner FC',colors:'Merah hitam',concept:'Siluet bola'},references:[],options:{aspect:'4:5'}},props={getProperty:k=>f.props[k]??null},cfg={enabled:true,clubs:[f.clubId]},ctx={digest};
 const flux=W.buildRequest(f.read(),{uid:'O'},q,props,cfg,ctx);a.equal(flux.protocol,'ASYNC_POLL');a.equal(flux.request.url,'https://api.bfl.ai/v1/flux-2-pro');a.equal(JSON.parse(flux.request.options.payload).height,1280);a.equal(flux.executionEnabled,false);
 configure(tokens.admin,1,'SEEDREAM_IMAGE');const seed=W.buildRequest(f.read(),{uid:'O'},q,props,cfg,ctx);a.equal(seed.protocol,'SYNC_IMAGE_URL');a.equal(seed.request.url,'https://ark.ap-southeast.bytepluses.com/api/v3/images/generations');a.equal(JSON.parse(seed.request.options.payload).size,'2048x2560');a.equal(seed.policyRev,2);
 delete f.props.GB_INT_SEEDREAM_IMAGE_KEY;a.throws(()=>W.buildRequest(f.read(),{uid:'O'},q,props,cfg,ctx),/CONNECTOR_NOT_READY/);
 configure(tokens.admin,2,'DEEPSEEK_TEXT','sponsor.proposal',512);a.equal(f.env.GBIntegrationRegistry.adminView(props).tasks.find(t=>t.id==='sponsor.proposal').policy.connector,'DEEPSEEK_TEXT');a.equal(f.writes,0);
});

test('Super Admin budget draft is versioned, capability bounded, secret-free and never activates provider',()=>{
 const f=fixture(),run=(token,payload)=>f.env.gbIntegrationOperations_(f.c,{action:'integration.budget',token,payload,actor:{uid:'A',admin:true}}),p={rev:0,requestId:'12345678-aaaa-4aaa-aaaa-aaaaaaaaaaaa',policy:{dailyEstimatedIdr:100,providers:[{connector:'DEEPSEEK_TEXT',dailyCalls:2,estimatedIdrPerCall:25}]}};
 f.props.GB_INT_DEEPSEEK_TEXT_KEY='private-admin-test-key';
 for(const t of [tokens.o,tokens.x,tokens.d])a.throws(()=>run(t,p),/FORBIDDEN/);
 a.throws(()=>run(tokens.admin,{...p,policy:{...p.policy,providers:[{connector:'UNKNOWN_PROVIDER',dailyCalls:2,estimatedIdrPerCall:25}]}}),/DISPATCH_POLICY/);
 const v=run(tokens.admin,p);a.equal(v.operations.budgetRevision,1);a.equal(v.operations.budget.dailyEstimatedIdr,100);a.equal(v.operations.dispatchGateEnabled,false);a.ok(!JSON.stringify(v).includes('private-admin-test-key'));a.equal(run(tokens.admin,p).operations.budgetRevision,1);
 a.throws(()=>run(tokens.admin,{...p,policy:{...p.policy,dailyEstimatedIdr:200}}),/REQUEST_CONFLICT/);
 a.throws(()=>run(tokens.admin,{...p,requestId:'87654321-aaaa-4aaa-aaaa-aaaaaaaaaaaa'}),/STALE/);
 f.props.GB_AI_PROVIDER_DISPATCH_ENABLED='true';a.throws(()=>run(tokens.admin,{...p,rev:1,requestId:'87654321-aaaa-4aaa-aaaa-aaaaaaaaaaaa'}),/ACTION_DENIED/);
 a.equal(f.dispatch(tokens.admin,'admin.view').integrationAdmin.operations.budgetRevision,1);a.equal(Object.hasOwn(f.dispatch(tokens.o),'integrationAdmin'),false);a.equal(f.writes,0);
});
test('expired never-dispatched reservation recovery is admin scoped, atomic, idempotent and not provider refund',()=>{
 const f=fixture(),q={clubId:f.clubId,documentId:'document-00000000001',documentRev:1,requestId:'quote-request-0000001'};
 Object.assign(f.props,{GB_DOCUMENT_ENABLED:'true',GB_DOCUMENT_CLUB_ALLOWLIST:f.clubId,GB_AI_QUOTE_ENABLED:'true',GB_AI_CREDIT_PILOT_ENABLED:'true',GB_INT_DEEPSEEK_TEXT_KEY:'synthetic-key',GB_INT_DEEPSEEK_TEXT_MODEL:'test-model'});
 f.env.gbIntegrationConfigure_(f.c,{token:tokens.admin,payload:{rev:0,requestId:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',entry:{task:'sponsor.proposal',connector:'DEEPSEEK_TEXT',credits:7,maxTokens:512}}});
 f.env.gbDocumentDispatch_(f.c,{action:'document.save',token:tokens.o,payload:{clubId:f.clubId,id:q.documentId,requestId:'document-request-0001',expectedRev:0,data:{title:'Proposal',partner:'Mitra uji',purpose:'Latihan',benefits:'Logo',deliverables:'Laporan',duration:'3 bulan',value:50000}}});
 const s=f.read(),C=f.env.GBAICreditStore;C.grant(s,'O',{id:'grant-event-01',requestId:'grant-request-01',at:'2026-12-04T02:00:00Z',type:'GRANT',payload:{amount:10,reference:'synthetic-funding-01'}},{trusted:true,account:'O',role:'CREDIT_ADMIN',verifiedReference:'synthetic-funding-01'});f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),s);
 const quote=f.env.gbAIQuoteDispatch_(f.c,{token:tokens.o,payload:q}).quote,job=f.env.gbAICreditReserve_(f.c,{token:tokens.o,payload:{clubId:f.clubId,quoteId:quote.id,requestId:'credit-request-00001',consent:true}}).jobId;
 const run=token=>f.env.gbIntegrationOperations_(f.c,{action:'integration.expire',token,payload:{jobId:job}});
 a.throws(()=>run(tokens.admin),/ACTION_DENIED/);f.props.GB_AI_RECOVERY_ENABLED='true';a.throws(()=>run(tokens.o),/FORBIDDEN/);a.throws(()=>run(tokens.admin),/INVALID_STATE/);
 // Synthetic clock-independent fixture: shift receipt issuance and expiry together.
 const expired=f.read();expired.aiQuoteReceipts[0].issuedAt-=600000;expired.aiQuoteReceipts[0].quote.expiresAt-=600000;f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),expired);
 const ops=f.dispatch(tokens.admin,'admin.view').integrationAdmin.operations;a.equal(ops.attention[0].expired,true);a.ok(!Object.hasOwn(ops.attention[0],'account'));a.ok(!JSON.stringify(ops).includes(quote.inputDigest));
 const before=JSON.stringify(f.data),writes=f.writes;f.fail(true);a.throws(()=>run(tokens.admin),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),before);f.fail(false);
 a.equal(run(tokens.admin).operations.counts.RELEASED,1);a.equal(f.writes,writes+1);a.equal(run(tokens.admin).operations.counts.RELEASED,1);a.equal(f.writes,writes+1);
 a.equal(C.view(f.read(),{uid:'O'},f.clubId,{enabled:true,clubs:[f.clubId]}).balance.available,10);a.equal(f.read().cash.length,0);
});

test('new preparation availability is owner scoped and old studio cannot bypass new gateway',()=>{
 const f=fixture();Object.assign(f.props,{GB_DOCUMENT_ENABLED:'true',GB_DOCUMENT_CLUB_ALLOWLIST:f.clubId,GB_PRIVATE_LIBRARY_ENABLED:'true',GB_AI_QUOTE_ENABLED:'true',GB_VISUAL_PLAN_ENABLED:'true',GB_STUDIO_ENABLED:'true',GB_STUDIO_PROVIDER:'DEEPSEEK',GB_STUDIO_DEEPSEEK_MODEL:'test-model',GB_STUDIO_DEEPSEEK_KEY:'private-legacy-key',GB_STUDIO_DAILY_LIMIT:'5',GB_STUDIO_CLUBS:f.clubId});
 const o=f.dispatch(tokens.o),x=f.dispatch(tokens.x);a.equal(o.aiPreparation.libraryClubIds[0],f.clubId);a.equal(o.aiPreparation.quoteClubIds[0],f.clubId);a.equal(o.aiPreparation.executionEnabled,false);a.equal(x.aiPreparation.libraryClubIds.length,0);a.equal(Object.hasOwn(f.dispatch(tokens.d),'aiPreparation'),false);a.equal(Object.hasOwn(f.dispatch(tokens.admin,'admin.view'),'aiPreparation'),false);a.ok(o.studioAi);
 f.props.GB_AI_PROVIDER_DISPATCH_ENABLED='true';f.props.GB_AI_CREDIT_PILOT_ENABLED='true';
 a.equal(f.dispatch(tokens.o).studioAi,null);a.equal(f.dispatch(tokens.admin,'admin.view').studioAdmin.blockedByNewGateway,true);
 a.throws(()=>f.env.gbStudioDraft_(f.c,{token:tokens.o,payload:{clubId:f.clubId,consent:true,brief:'Catatan latihan',requestId:'12345678-aaaa-4aaa-aaaa-aaaaaaaaaaaa'}}),/STUDIO_UNAVAILABLE/);
 a.throws(()=>f.env.gbAIProviderRun_(f.c,'O','any-job'),/ACTION_DENIED/);
 a.equal(f.writes,0);a.ok(!JSON.stringify(f.dispatch(tokens.o)).includes('private-legacy-key'));
});

test('visual skill manifest is server-derived and limited to allowlisted owners',()=>{const f=fixture();Object.assign(f.props,{GB_DOCUMENT_ENABLED:'true',GB_DOCUMENT_CLUB_ALLOWLIST:f.clubId,GB_VISUAL_PLAN_ENABLED:'true'});const o=f.dispatch(tokens.o).aiPreparation; a.equal(o.visualSkills.length,7);a.equal(o.visualSkills.filter(t=>t.capability==='VIDEO').length,1);a.ok(o.visualSkills.every(t=>!Object.hasOwn(t,'instruction')&&!Object.hasOwn(t,'system')));a.equal(f.dispatch(tokens.x).aiPreparation.visualSkills.length,0);f.props.GB_VISUAL_PLAN_ENABLED='false';a.equal(f.dispatch(tokens.o).aiPreparation.visualSkills.length,0)});

test('private image archive and recovery are version-checked, scoped, atomic and deny new visual references',()=>{
 const f=fixture();Object.assign(f.props,{GB_DOCUMENT_ENABLED:'true',GB_DOCUMENT_CLUB_ALLOWLIST:f.clubId,GB_PRIVATE_LIBRARY_ENABLED:'true',GB_VISUAL_PLAN_ENABLED:'true'});
 const call=(token,action,payload)=>f.env.gbPrivateLibraryDispatch_(f.c,{token,action,payload});
 const jpeg=Buffer.from([255,216,255,192,0,11,8,1,0,1,0,1,1,17,0,255,218,0,4,0,0,42,255,217]).toString('base64'),assetId='asset-000000000001';
 const base={clubId:f.clubId,assetId,expectedVersion:null,requestId:'asset-request-000001',label:'Foto referensi',jpeg};
 const saved=call(tokens.o,'library.saveImage',base),q={clubId:f.clubId,assetId,expectedVersion:saved.versionId,expectedEvent:null,requestId:'archive-request-0001',status:'ARCHIVED'};
 for(const t of [tokens.x,tokens.d,tokens.admin])a.throws(()=>call(t,'library.status',q),/FORBIDDEN/);
 const before=JSON.stringify(f.data);f.fail(true);a.throws(()=>call(tokens.o,'library.status',q),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),before);f.fail(false);
 const result=call(tokens.o,'library.status',q),writes=f.writes;a.equal(result.status,'ARCHIVED');a.equal(call(tokens.o,'library.status',q).replayed,true);a.equal(f.writes,writes);
 const list=()=>call(tokens.o,'library.list',{clubId:f.clubId}).assets.find(x=>x.id===assetId);
 a.equal(list().status,'ARCHIVED');a.equal(call(tokens.o,'library.get',{clubId:f.clubId,kind:'IMAGE',assetId,versionId:saved.versionId}).jpeg,jpeg);
 a.throws(()=>call(tokens.o,'library.saveImage',{...base,expectedVersion:saved.versionId,requestId:'asset-request-000002'}),/INVALID_STATE/);
 const brief={clubId:f.clubId,task:'identity.photo',input:{style:'Studio',background:'Netral'},references:[{assetId,versionId:saved.versionId}],options:{aspect:'1:1'}};
 a.throws(()=>f.env.gbVisualPlanDispatch_(f.c,{token:tokens.o,payload:brief}),/INVALID_STATE/);
 a.throws(()=>call(tokens.o,'library.status',{...q,status:'ACTIVE',requestId:'restore-request-0001'}),/STALE/);
 const restore=call(tokens.o,'library.status',{...q,status:'ACTIVE',expectedEvent:result.eventId,requestId:'restore-request-0001'});a.equal(restore.status,'ACTIVE');a.equal(list().status,'ACTIVE');a.equal(list().versions.length,1);
 a.equal(f.env.gbVisualPlanDispatch_(f.c,{token:tokens.o,payload:brief}).blockers[0],'REFERENCE_PERMISSION_REQUIRED');a.equal(f.read().privateImageLifecycle.length,2);
 const bad=f.read();bad.privateImageLifecycle[1].expectedEvent=null;a.equal(f.env.GBPrivateLibrary.inspect(bad),false);a.ok(!JSON.stringify(f.dispatch(tokens.x)).includes(assetId));a.equal(f.read().cash.length,0);
});

test('external private media metadata admission, verified bytes, durable recovery and isolation in actual GAS snapshot',()=>{
 const f=fixture(),M=f.env.GBPrivateMediaStore,cfg={enabled:true,clubs:[f.clubId,f.otherId]},bytes=[255,216,...Array(22).fill(1),255,217],sha256Bytes=b=>crypto.createHash('sha256').update(Buffer.from(b)).digest('hex'),ctx={provider:'DRIVE_PRIVATE',now:Date.now(),id:()=>crypto.randomUUID(),sha256Bytes};
 const q={clubId:f.clubId,assetId:'media-asset-00000001',expectedVersion:null,requestId:'media-request-000001',label:'Gambar asli',mime:'image/jpeg',bytes:bytes.length,digest:sha256Bytes(bytes)},actor={uid:'O'},s=f.read();
 a.throws(()=>M.begin(s,{uid:'X'},q,cfg,ctx),/FORBIDDEN/);a.throws(()=>M.begin(s,actor,{...q,storageRef:'client-supplied'},cfg,ctx),/INVALID_INPUT/);
 const v=M.begin(s,actor,q,cfg,ctx);a.equal(v.status,'PENDING');a.ok(!Object.hasOwn(v,'objectKey'));a.equal(M.begin(s,actor,q,cfg,ctx).replayed,true);a.throws(()=>M.begin(s,actor,{...q,bytes:q.bytes+1},cfg,ctx),/REQUEST_CONFLICT/);
 const before=JSON.stringify(f.data);f.fail(true);a.throws(()=>f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),s),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),before);f.fail(false);f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),s);
 const state=f.read(),auth={trusted:true,role:'MEDIA_WORKER',versionId:v.id,clubId:f.clubId,provider:'DRIVE_PRIVATE'},storageRef='private_file-00000001',adapter={provider:'DRIVE_PRIVATE',readPrivate:({objectKey})=>({objectKey,storageRef,mime:q.mime,bytes:[...bytes],privacyVerified:true})};
 a.throws(()=>M.verify(state,v.id,{...auth,clubId:f.otherId},adapter,ctx),/FORBIDDEN/);a.throws(()=>M.verify(state,v.id,auth,{...adapter,readPrivate:args=>({...adapter.readPrivate(args),privacyVerified:false})},ctx),/STORAGE_UNVERIFIED/);
 a.throws(()=>M.verify(state,v.id,auth,{...adapter,readPrivate:args=>({...adapter.readPrivate(args),bytes:[255,216,...Array(22).fill(2),255,217]})},ctx),/STORAGE_UNVERIFIED/);
 a.throws(()=>M.verify(state,v.id,auth,{...adapter,readPrivate:args=>({...adapter.readPrivate(args),storageRef:'https://example.test/public'})},ctx),/STORAGE_UNVERIFIED/);
 a.equal(M.markUnknown(state,v.id,auth).status,'UNKNOWN');a.throws(()=>M.begin(state,actor,{...q,requestId:'media-request-000002',expectedVersion:v.id},cfg,ctx),/INVALID_STATE/);f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),state);
 const recovery=f.read();a.equal(M.verify(recovery,v.id,auth,adapter,ctx).status,'READY');f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),recovery);
 const final=f.read();a.equal(M.verify(final,v.id,auth,adapter,ctx).replayed,true);a.deepEqual(Array.from(M.read(final,actor,f.clubId,v.id,cfg,adapter,ctx).bytes),bytes);a.throws(()=>M.read(final,{uid:'X'},f.clubId,v.id,cfg,adapter,ctx),/FORBIDDEN/);
 a.throws(()=>M.read(final,actor,f.clubId,v.id,cfg,{...adapter,readPrivate:args=>({...adapter.readPrivate(args),privacyVerified:false})},ctx),/STORAGE_UNVERIFIED/);
 a.equal(M.list(final,{uid:'X'},f.otherId,cfg).length,0);a.ok(!JSON.stringify(M.list(final,actor,f.clubId,cfg)).includes(storageRef));a.ok(!JSON.stringify(f.dispatch(tokens.admin,'admin.view').integrationAdmin).includes(storageRef));a.equal(f.dispatch(tokens.admin,'admin.view').integrationAdmin.mediaStorage.ready,1);
 a.ok(!JSON.stringify(final.privateMediaIntents).includes(JSON.stringify(bytes)));a.equal(f.read().cash.length,0);a.equal(f.read().dues.length,0);
 const bad=clone(final);bad.privateMediaIntents[0].status='PENDING';a.throws(()=>f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),bad),/MEDIA_STORAGE_INTEGRITY/);
});
test('exact GAS embeds external private media contract, no public media admission or read route',()=>{const src=fs.readFileSync('gas/pilot/Pilot.gs','utf8');a.ok(src.includes(fs.readFileSync('pilot/private-media-store.js','utf8').trim()));a.ok(!src.includes("case 'storage.begin':")&&!src.includes("case 'storage.read':"))});

test('private Drive adapter rejects shared or moved objects and checks ancestor ACL and exact recovery',()=>{
 const A=require('../pilot/drive-private-adapter'),root='root-00000000000001',folder='folder-000000000001',ownerId='owner-0000000000001',file='file-00000000000001',key='gb-media-v1-version-0000000001',bytes=[255,216,...Array(22).fill(1),255,217];
 const base={trashed:false,ownedByMe:true,owners:[{permissionId:ownerId}]},data={[root]:{...base,id:root,mimeType:'application/vnd.google-apps.folder'},[folder]:{...base,id:folder,mimeType:'application/vnd.google-apps.folder',parents:[root]}},permissions={},find=()=>({files:Object.values(data).filter(f=>f.appProperties?.gbMediaKey===key).map(f=>({id:f.id}))});let creates=0;
 const g={rootId:()=>root,get:id=>clone(data[id]),permissions:id=>({permissions:permissions[id]||[{id:ownerId,type:'user',role:'owner'}]}),find,read:()=>[...bytes],create:meta=>{creates++;data[file]={...base,...meta,id:file,size:String(bytes.length)}}};
 const adapter=A.create(g,{folderId:folder,ownerPermissionId:ownerId}),q={objectKey:key,storageRef:null,mime:'image/jpeg',expectedBytes:bytes.length};a.equal(adapter.checkFolder(),true);
 permissions[root]=[{id:ownerId,type:'user',role:'owner'},{id:'anyone',type:'anyone',role:'reader'}];a.throws(()=>adapter.createOnce(q,bytes),/STORAGE_UNVERIFIED/);a.equal(creates,0);delete permissions[root];
 const result=adapter.createOnce(q,bytes);a.equal(result.storageRef,file);a.deepEqual(result.bytes,bytes);a.equal(creates,1);a.throws(()=>adapter.createOnce(q,bytes),/STORAGE_ALREADY_EXISTS/);a.equal(creates,1);
 a.equal(adapter.readPrivate({...q,storageRef:file}).privacyVerified,true);permissions[file]=[{id:ownerId,type:'user',role:'owner'},{id:'shared',type:'group',role:'reader'}];a.throws(()=>adapter.readPrivate(q),/STORAGE_UNVERIFIED/);delete permissions[file];
 data[file].parents=[root];a.throws(()=>adapter.readPrivate(q),/STORAGE_UNVERIFIED/);data[file].parents=[folder];data[file].driveId='shared';a.throws(()=>adapter.readPrivate(q),/STORAGE_UNVERIFIED/);delete data[file].driveId;
 const ambiguous=A.create({...g,find:()=>({files:[{id:file},{id:root}]})},{folderId:folder,ownerPermissionId:ownerId});a.throws(()=>ambiguous.readPrivate(q),/STORAGE_UNVERIFIED/);
 const paged=A.create({...g,permissions:id=>({...g.permissions(id),nextPageToken:'more'})},{folderId:folder,ownerPermissionId:ownerId});a.throws(()=>paged.checkFolder(),/STORAGE_UNVERIFIED/);
 const f=fixture();a.throws(()=>f.env.gbPrivateDriveAdapter_({getProperty:()=>null}),/ACTION_DENIED/);a.ok(fs.readFileSync('gas/pilot/Pilot.gs','utf8').includes(fs.readFileSync('pilot/drive-private-adapter.js','utf8').trim()));
});

test('internal Drive upload persists UNKNOWN before external write and recovers without duplicate creation',()=>{
 const f=fixture(),root='root-00000000000001',folder='folder-000000000001',ownerId='owner-0000000000001',file='file-00000000000001',bytes=[255,216,...Array(22).fill(1),255,217],digestBytes=b=>crypto.createHash('sha256').update(Buffer.from(b)).digest('hex');
 Object.assign(f.props,{GB_DOCUMENT_ENABLED:'true',GB_DOCUMENT_CLUB_ALLOWLIST:f.clubId,GB_PRIVATE_MEDIA_DRIVE_ENABLED:'true',GB_PRIVATE_MEDIA_FOLDER_ID:folder,GB_PRIVATE_MEDIA_OWNER_PERMISSION_ID:ownerId});
 const common={trashed:false,ownedByMe:true,owners:[{permissionId:ownerId}]},data={[root]:{...common,id:root,mimeType:'application/vnd.google-apps.folder'},[folder]:{...common,id:folder,mimeType:'application/vnd.google-apps.folder',parents:[root]}};let creates=0;
 f.env.Utilities.computeDigest=(_,b)=>Array.from(crypto.createHash('sha256').update(Buffer.from(b)).digest());f.env.Utilities.DigestAlgorithm={SHA_256:'SHA_256'};f.env.Utilities.newBlob=b=>b;
 f.env.Drive={Files:{get:id=>clone(data[id==='root'?root:id]),list:()=>({files:Object.values(data).filter(x=>x.appProperties?.gbMediaKey).map(x=>({id:x.id}))}),create:(meta,blob)=>{creates++;a.equal(f.read().privateMediaIntents[0].status,'UNKNOWN');data[file]={...common,...meta,id:file,size:String(blob.length)};throw Error('synthetic response lost after file creation')}},Permissions:{list:()=>({permissions:[{id:ownerId,type:'user',role:'owner'}]})}};
 f.env.DriveApp={getFileById:()=>({getBlob:()=>({getBytes:()=>[...bytes]})})};
 const q={clubId:f.clubId,assetId:'media-asset-00000001',expectedVersion:null,requestId:'media-request-000001',label:'Gambar asli',mime:'image/jpeg',bytes:bytes.length,digest:digestBytes(bytes)},p={token:tokens.o,payload:q},run=()=>f.env.gbPrivateMediaUpload_(f.c,p,bytes);
 a.throws(()=>f.env.gbPrivateMediaUpload_(f.c,{...p,token:tokens.x},bytes),/FORBIDDEN/);a.throws(()=>f.env.gbPrivateMediaUpload_(f.c,p,[...bytes,1]),/INVALID_INPUT/);
 f.fail(true);a.throws(run,/INJECTED_BATCH_FAILURE/);a.equal(creates,0);f.fail(false);
 const first=run();a.equal(first.status,'UNKNOWN');a.equal(creates,1);a.equal(run().replayed,true);a.equal(creates,1);
 a.throws(()=>f.env.gbPrivateMediaRecover_(f.c,{...p,token:tokens.x},first.id),/FORBIDDEN/);f.fail(true);a.throws(()=>f.env.gbPrivateMediaRecover_(f.c,p,first.id),/INJECTED_BATCH_FAILURE/);a.equal(f.read().privateMediaIntents[0].status,'UNKNOWN');f.fail(false);
 a.equal(f.env.gbPrivateMediaRecover_(f.c,p,first.id).status,'READY');a.equal(f.env.gbPrivateMediaRecover_(f.c,p,first.id).replayed,true);a.equal(creates,1);a.equal(run().status,'READY');a.equal(f.read().cash.length,0);
});

test('reference rights declaration and independent admin review never authorize external transfer',()=>{
 const f=fixture();Object.assign(f.props,{GB_DOCUMENT_ENABLED:'true',GB_DOCUMENT_CLUB_ALLOWLIST:f.clubId,GB_PRIVATE_LIBRARY_ENABLED:'true',GB_VISUAL_PLAN_ENABLED:'true',GB_INT_GEMINI_IMAGE_MODEL:'gemini-3.1-flash-image'});
 f.env.gbIntegrationConfigure_(f.c,{token:tokens.admin,payload:{rev:0,requestId:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',entry:{task:'identity.photo',connector:'GEMINI_IMAGE',credits:9,maxTokens:0}}});
 const jpeg=Buffer.from([255,216,255,192,0,11,8,1,0,1,0,1,1,17,0,255,218,0,4,0,0,42,255,217]).toString('base64'),assetId='asset-000000000001';
 const saved=f.env.gbPrivateLibraryDispatch_(f.c,{action:'library.saveImage',token:tokens.o,payload:{clubId:f.clubId,assetId,expectedVersion:null,requestId:'asset-request-000001',label:'Foto privat',jpeg}});
 const call=(token,action,payload)=>f.env.gbReferenceRightsDispatch_(f.c,{token,action,payload}),q={clubId:f.clubId,assetId,versionId:saved.versionId,task:'identity.photo',requestId:'rights-request-000001',rightsBasis:'SUBJECT_PERMISSION',attestation:true};
 a.throws(()=>call(tokens.o,'reference.request',q),/ACTION_DENIED/);f.props.GB_REFERENCE_RIGHTS_ENABLED='true';
 for(const t of [tokens.x,tokens.d,tokens.admin])a.throws(()=>call(t,'reference.request',q),/FORBIDDEN/);
 a.throws(()=>call(tokens.o,'reference.request',{...q,attestation:false}),/INVALID_INPUT/);
 const before=JSON.stringify(f.data);f.fail(true);a.throws(()=>call(tokens.o,'reference.request',q),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),before);f.fail(false);
 const rec=call(tokens.o,'reference.request',q);a.equal(rec.status,'REQUESTED');a.equal(rec.externalTransferEnabled,false);a.equal(call(tokens.o,'reference.request',q).replayed,true);
 const review={clubId:f.clubId,id:rec.id,requestId:'review-request-000001',decision:'REVIEWED',evidenceDigest:digest('synthetic-review-proof')};a.throws(()=>call(tokens.o,'reference.review',review),/FORBIDDEN/);
 const result=call(tokens.admin,'reference.review',review);a.equal(result.status,'REVIEWED');a.equal(result.externalTransferEnabled,false);a.equal(call(tokens.admin,'reference.review',review).replayed,true);
 const brief={clubId:f.clubId,task:'identity.photo',input:{style:'Studio',background:'Netral'},references:[{assetId,versionId:saved.versionId}],options:{aspect:'1:1'}};a.equal(f.env.gbVisualPlanDispatch_(f.c,{token:tokens.o,payload:brief}).blockers[0],'REFERENCE_PERMISSION_REQUIRED');
 const listing=call(tokens.o,'reference.list',{clubId:f.clubId});a.equal(listing.records.length,1);a.ok(!JSON.stringify(listing).includes(review.evidenceDigest));a.ok(!JSON.stringify(f.dispatch(tokens.admin,'admin.view').integrationAdmin).includes(review.evidenceDigest));
 const revoke={clubId:f.clubId,id:rec.id,requestId:'revoke-request-000001'};a.equal(call(tokens.o,'reference.revoke',revoke).status,'REVOKED');a.equal(call(tokens.o,'reference.revoke',revoke).replayed,true);
 a.throws(()=>call(tokens.x,'reference.list',{clubId:f.clubId}),/FORBIDDEN/);a.equal(f.read().cash.length,0);
});

test('visual job preparation binds configured policy and private output, no execution or credit mutation',()=>{
 const f=fixture(),J=f.env.GBVisualJobs,cfg={enabled:true,clubs:[f.clubId]},props={getProperty:k=>f.props[k]??null},ctx={now:Date.now(),id:()=>crypto.randomUUID(),digest};
 Object.assign(f.props,{GB_DOCUMENT_ENABLED:'true',GB_DOCUMENT_CLUB_ALLOWLIST:f.clubId,GB_INT_FLUX_IMAGE_MODEL:'flux-2-pro',GB_INT_FLUX_IMAGE_KEY:'synthetic-key'});
 f.env.gbIntegrationConfigure_(f.c,{token:tokens.admin,payload:{rev:0,requestId:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',entry:{task:'identity.logo',connector:'FLUX_IMAGE',credits:9,maxTokens:0}}});
 const s=f.read(),q={requestId:'visual-request-00001',brief:{clubId:f.clubId,task:'identity.logo',input:{name:'Owner FC',colors:'Merah hitam',concept:'Siluet bola'},references:[],options:{aspect:'1:1'}}},actor={uid:'O'};
 a.throws(()=>J.prepare(s,{uid:'X'},q,props,cfg,ctx),/FORBIDDEN/);const v=J.prepare(s,actor,q,props,cfg,ctx);a.equal(v.status,'PREPARED');a.equal(v.estimatedCredits,9);a.equal(v.executionEnabled,false);a.ok(!JSON.stringify(s.visualJobs).includes('synthetic-key'));a.ok(!JSON.stringify(s.visualJobs).includes('Siluet bola'));a.equal(J.prepare(s,actor,q,props,cfg,ctx).replayed,true);
 a.throws(()=>J.prepare(s,actor,{...q,brief:{...q.brief,input:{...q.brief.input,concept:'Berubah'}}},props,cfg,ctx),/REQUEST_CONFLICT/);
 f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),s);const state=f.read();a.equal(J.list(state,actor,f.clubId,cfg).length,1);a.equal(J.cancel(state,actor,f.clubId,v.id,cfg,ctx).status,'CANCELLED');a.equal(J.cancel(state,actor,f.clubId,v.id,cfg,ctx).replayed,true);a.equal(J.simulate,undefined);a.equal(f.read().cash.length,0);a.equal(f.read().aiCreditAccounts,undefined);
 const P=require('../pilot/visual-jobs'),sim=f.read(),auth={trusted:true,synthetic:true,role:'VISUAL_TEST_WORKER',jobId:v.id,account:'O',clubId:f.clubId};a.throws(()=>P.simulate(sim,v.id,'SUBMIT',null,{...auth,synthetic:false},ctx),/FORBIDDEN/);a.equal(P.simulate(sim,v.id,'SUBMIT',null,auth,ctx).status,'SUBMISSION_UNKNOWN');a.throws(()=>P.simulate(sim,v.id,'SUBMIT',null,auth,ctx),/INVALID_STATE/);a.equal(P.simulate(sim,v.id,'ACCEPT',{providerJobId:'synthetic-id'},auth,ctx).status,'ACCEPTED');a.throws(()=>P.simulate(sim,v.id,'OUTPUT',{outputVersionId:'missing-output-00001'},auth,ctx),/VISUAL_JOB_INTEGRITY/);
 a.equal(P.inspect(sim),true);a.equal(f.env.GBVisualJobs.inspect(sim),true);a.equal(f.dispatch(tokens.admin,'admin.view').integrationAdmin.visualJobs.counts.PREPARED,1);
});

test('visual preview routes are gated, owner-scoped, atomic, repeatable and free of dispatch',()=>{
 const f=fixture();Object.assign(f.props,{GB_DOCUMENT_ENABLED:'true',GB_DOCUMENT_CLUB_ALLOWLIST:f.clubId,GB_VISUAL_PLAN_ENABLED:'true',GB_INT_FLUX_IMAGE_MODEL:'flux-2-pro',GB_INT_FLUX_IMAGE_KEY:'synthetic-key'});
 f.env.gbIntegrationConfigure_(f.c,{token:tokens.admin,payload:{rev:0,requestId:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',entry:{task:'identity.logo',connector:'FLUX_IMAGE',credits:9,maxTokens:0}}});
 const call=(token,action,payload)=>f.env.gbVisualJobsDispatch_(f.c,{token,action,payload}),q={requestId:'visual-request-00001',brief:{clubId:f.clubId,task:'identity.logo',input:{name:'Owner FC',colors:'Merah hitam',concept:'Siluet bola'},references:[],options:{aspect:'1:1'}}};
 a.throws(()=>call(tokens.o,'visual.prepare',q),/ACTION_DENIED/);f.props.GB_VISUAL_JOBS_ENABLED='true';a.equal(f.dispatch(tokens.o).aiPreparation.visualJobClubIds[0],f.clubId);
 for(const t of [tokens.x,tokens.d,tokens.admin])a.throws(()=>call(t,'visual.prepare',q),/FORBIDDEN/);
 const before=JSON.stringify(f.data);f.fail(true);a.throws(()=>call(tokens.o,'visual.prepare',q),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),before);f.fail(false);
 const v=call(tokens.o,'visual.prepare',q);a.equal(v.estimatedCredits,9);a.equal(v.executionEnabled,false);a.equal(call(tokens.o,'visual.prepare',q).replayed,true);a.equal(f.writes,1);
 a.equal(call(tokens.o,'visual.jobs',{clubId:f.clubId}).jobs.length,1);a.throws(()=>call(tokens.x,'visual.jobs',{clubId:f.clubId}),/FORBIDDEN/);
 a.equal(call(tokens.o,'visual.cancel',{clubId:f.clubId,jobId:v.id}).status,'CANCELLED');a.equal(call(tokens.o,'visual.cancel',{clubId:f.clubId,jobId:v.id}).replayed,true);a.equal(f.writes,2);a.equal(f.read().aiCreditAccounts,undefined);a.equal(f.read().cash.length,0);a.equal(f.read().dues.length,0);a.ok(!JSON.stringify(f.dispatch(tokens.admin,'admin.view').integrationAdmin).includes('synthetic-key'));
});

test('visual reservation uses existing account credit balance, revalidates quote and cancels atomically without dispatch',()=>{
 const f=fixture();Object.assign(f.props,{GB_DOCUMENT_ENABLED:'true',GB_DOCUMENT_CLUB_ALLOWLIST:f.clubId,GB_VISUAL_PLAN_ENABLED:'true',GB_VISUAL_JOBS_ENABLED:'true',GB_AI_CREDIT_PILOT_ENABLED:'true',GB_INT_FLUX_IMAGE_MODEL:'flux-2-pro',GB_INT_FLUX_IMAGE_KEY:'synthetic-key'});
 f.env.gbIntegrationConfigure_(f.c,{token:tokens.admin,payload:{rev:0,requestId:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',entry:{task:'identity.logo',connector:'FLUX_IMAGE',credits:9,maxTokens:0}}});
 const brief={clubId:f.clubId,task:'identity.logo',input:{name:'Owner FC',colors:'Merah hitam',concept:'Siluet bola'},references:[],options:{aspect:'1:1'}},v=f.env.gbVisualJobsDispatch_(f.c,{token:tokens.o,action:'visual.prepare',payload:{brief,requestId:'visual-request-00001'}}),q={clubId:f.clubId,jobId:v.id,requestId:'reserve-visual-00001',brief,consent:true},reserve=(token=tokens.o,payload=q)=>f.env.gbVisualCreditReserve_(f.c,{token,payload});
 a.throws(()=>reserve(),/ACTION_DENIED/);f.props.GB_VISUAL_CREDIT_PILOT_ENABLED='true';a.throws(()=>reserve(tokens.x),/FORBIDDEN/);a.throws(()=>reserve(),/INSUFFICIENT_CREDITS/);
 const C=f.env.GBAICreditStore,s=f.read(),reference='synthetic-visual-grant-01';C.grant(s,'O',{id:'grant-visual-00001',requestId:'grant-request-visual-01',at:new Date().toISOString(),type:'GRANT',payload:{amount:20,reference}},{trusted:true,role:'CREDIT_ADMIN',account:'O',verifiedReference:reference});f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),s);
 a.throws(()=>reserve(tokens.o,{...q,brief:{...brief,input:{...brief.input,concept:'Berubah'}}}),/REQUEST_CONFLICT/);
 const before=JSON.stringify(f.data),writes=f.writes;f.fail(true);a.throws(()=>reserve(),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),before);f.fail(false);
 const hold=reserve();a.equal(hold.balance.available,11);a.equal(hold.balance.reserved,9);a.equal(reserve().replayed,true);a.equal(f.writes,writes+1);a.equal(f.read().aiCreditAccounts.length,1);
 const state=f.read(),ctx={now:Date.now(),id:()=>crypto.randomUUID(),digest},auth={trusted:true,role:'JOB_WORKER',account:'O',jobId:v.id};a.throws(()=>C.claim(state,'O',v.id,auth,{getProperty:k=>f.props[k]??null},{enabled:true,clubs:[f.clubId]},ctx),/INVALID_STATE/);
 a.throws(()=>C.cancelReserved(state,{uid:'O'},{clubId:f.clubId,jobId:v.id,requestId:'cancel-text-00000001'},{enabled:true,clubs:[f.clubId]},ctx),/INVALID_STATE/);
 const cancel=()=>f.env.gbVisualJobsDispatch_(f.c,{token:tokens.o,action:'visual.cancel',payload:{clubId:f.clubId,jobId:v.id}});const after=JSON.stringify(f.data);f.fail(true);a.throws(cancel,/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),after);f.fail(false);
 const result=cancel();a.equal(result.status,'CANCELLED');a.equal(result.balance.available,20);a.equal(result.balance.reserved,0);a.equal(cancel().replayed,true);a.equal(reserve().status,'RELEASED');a.equal(f.read().cash.length,0);a.equal(f.read().dues.length,0);a.equal(f.read().aiDispatchAdmissions,undefined);
});

test('shared budget draft accepts text and visual providers without enabling visual dispatch',()=>{
 const f=fixture(),p={rev:0,requestId:'12345678-aaaa-4aaa-aaaa-aaaaaaaaaaaa',policy:{dailyEstimatedIdr:1000,providers:[{connector:'DEEPSEEK_TEXT',dailyCalls:2,estimatedIdrPerCall:25},{connector:'FLUX_IMAGE',dailyCalls:1,estimatedIdrPerCall:500}]}};
 const v=f.env.gbIntegrationOperations_(f.c,{action:'integration.budget',token:tokens.admin,payload:p});a.equal(v.operations.budgetPolicy.providers.length,2);a.equal(v.operations.budget.dailyEstimatedIdr,1000);a.equal(v.operations.budget.providers.find(x=>x.connector==='FLUX_IMAGE').executionPrepared,false);a.equal(v.operations.dispatchGateEnabled,false);a.equal(v.visualJobs.executionEnabled,false);a.equal(f.writes,0);
});
test('admin releases only expired never-dispatched visual reservation even when club allowlist revoked',()=>{
 const f=fixture();Object.assign(f.props,{GB_DOCUMENT_ENABLED:'true',GB_DOCUMENT_CLUB_ALLOWLIST:f.clubId,GB_VISUAL_PLAN_ENABLED:'true',GB_VISUAL_JOBS_ENABLED:'true',GB_AI_CREDIT_PILOT_ENABLED:'true',GB_VISUAL_CREDIT_PILOT_ENABLED:'true',GB_INT_FLUX_IMAGE_MODEL:'flux-2-pro',GB_INT_FLUX_IMAGE_KEY:'synthetic-key'});
 f.env.gbIntegrationConfigure_(f.c,{token:tokens.admin,payload:{rev:0,requestId:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',entry:{task:'identity.logo',connector:'FLUX_IMAGE',credits:9,maxTokens:0}}});
 const brief={clubId:f.clubId,task:'identity.logo',input:{name:'Owner FC',colors:'Merah hitam',concept:'Siluet bola'},references:[],options:{aspect:'1:1'}},v=f.env.gbVisualJobsDispatch_(f.c,{token:tokens.o,action:'visual.prepare',payload:{brief,requestId:'visual-request-00001'}});
 const s=f.read(),C=f.env.GBAICreditStore,reference='synthetic-visual-grant-01';C.grant(s,'O',{id:'grant-visual-00001',requestId:'grant-request-visual-01',at:new Date().toISOString(),type:'GRANT',payload:{amount:20,reference}},{trusted:true,role:'CREDIT_ADMIN',account:'O',verifiedReference:reference});f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),s);
 f.env.gbVisualCreditReserve_(f.c,{token:tokens.o,payload:{clubId:f.clubId,jobId:v.id,requestId:'reserve-visual-00001',brief,consent:true}});
 const call=(token=tokens.admin)=>f.env.gbIntegrationOperations_(f.c,{action:'integration.expire',token,payload:{jobId:v.id}});
 a.throws(()=>call(),/ACTION_DENIED/);f.props.GB_AI_RECOVERY_ENABLED='true';a.throws(()=>call(tokens.o),/FORBIDDEN/);a.throws(()=>call(),/INVALID_STATE/);
 const expired=f.read(),j=expired.visualJobs[0];const expiredAt=Date.now()-600000;j.createdAt=new Date(expiredAt).toISOString();j.expiresAt=new Date(expiredAt+300000).toISOString();j.updatedAt=j.createdAt;f.env.gbpWrite_(f.c,f.ss.getSheetByName('pilot_state_v1'),expired);
 f.props.GB_DOCUMENT_CLUB_ALLOWLIST='';a.equal(f.dispatch(tokens.admin,'admin.view').integrationAdmin.operations.attention.find(x=>x.jobId===v.id).expired,true);
 const before=JSON.stringify(f.data),writes=f.writes;f.fail(true);a.throws(()=>call(),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),before);f.fail(false);
 a.equal(call().operations.counts.RELEASED,1);a.equal(f.writes,writes+1);a.equal(call().operations.counts.RELEASED,1);a.equal(f.writes,writes+1);
 const final=f.read();a.equal(final.visualJobs[0].status,'CANCELLED');a.equal(C.view(final,{uid:'O'},f.clubId,{enabled:true,clubs:[f.clubId]}).balance.available,20);a.equal(final.cash.length,0);
});

test('FLUX response adapter denies arbitrary endpoints and never exposes signed output URLs or treats provider errors as refunds',()=>{
 const f=fixture(),F=f.env.GBFluxResponse,job='flux-job-123',url='https://api.bfl.ai/v1/get_result?id='+job,body=JSON.stringify({id:job,polling_url:url,cost:0.04});
 const receipt=F.accepted(200,body);a.equal(receipt.providerJobId,job);a.equal(receipt.actualBillingVerified,false);
 for(const bad of ['http://api.bfl.ai/v1/get_result?id='+job,'https://api.bfl.ai.evil.test/v1/get_result?id='+job,'https://api.bfl.ai@evil.test/v1/get_result?id='+job,url+'&redirect=evil','https://api.bfl.ai/v1/get_result?id=other','https://127.0.0.1/v1/get_result?id='+job])a.throws(()=>F.accepted(200,JSON.stringify({id:job,polling_url:bad})),/PROVIDER_ENDPOINT_DENIED/);
 const req=F.pollRequest(receipt,'synthetic-flux-key');a.equal(req.url,url);a.equal(req.options.followRedirects,false);a.equal(req.options.method,'get');a.throws(()=>F.pollRequest({...receipt,pollingUrl:'https://evil.test/a'},'synthetic-flux-key'),/PROVIDER_ENDPOINT_DENIED/);
 a.equal(F.result(receipt,200,JSON.stringify({id:job,status:'Pending'})).status,'PENDING');a.throws(()=>F.result(receipt,200,JSON.stringify({id:'other',status:'Ready'})),/PROVIDER_RESPONSE_MISMATCH/);
 const ready=F.result(receipt,200,JSON.stringify({id:job,status:'Ready',result:{sample:'https://delivery.example.test/a.jpg?sig=private-signature'}}));a.equal(ready.status,'OUTPUT_AVAILABLE');a.equal(ready.downloadEnabled,false);a.ok(!JSON.stringify(ready).includes('private-signature'));
 a.equal(F.result(receipt,200,JSON.stringify({status:'Failed'})).reconciliationRequired,true);a.throws(()=>F.result(receipt,500,'{}'),/PROVIDER_INCOMPLETE/);a.throws(()=>F.result(receipt,200,JSON.stringify({status:'Unknown'})),/PROVIDER_INCOMPLETE/);
 a.ok(fs.readFileSync('gas/pilot/Pilot.gs','utf8').includes(fs.readFileSync('pilot/flux-response.js','utf8').trim()));
});
test('shared budget preflight denies missing and over-ceiling visual provider estimates and records no admission',()=>{
 const f=fixture(),P=f.env.GBProviderDispatch,s=f.read(),props={getProperty:k=>f.props[k]??null};a.throws(()=>P.checkBudget(s,props,'FLUX_IMAGE',Date.now()),/DISPATCH_POLICY/);
 f.props.GB_AI_DISPATCH_POLICY_V1=JSON.stringify({dailyEstimatedIdr:100,providers:[{connector:'DEEPSEEK_TEXT',dailyCalls:2,estimatedIdrPerCall:20},{connector:'FLUX_IMAGE',dailyCalls:1,estimatedIdrPerCall:100}]});
 const v=P.checkBudget(s,props,'FLUX_IMAGE',Date.now());a.equal(v.estimatedIdr,100);a.equal(v.remainingEstimatedIdr,0);a.equal(v.admissionRecorded,false);a.equal(s.aiDispatchAdmissions,undefined);a.throws(()=>P.checkBudget(s,props,'SEEDREAM_IMAGE',Date.now()),/DISPATCH_POLICY/);a.equal(f.writes,0);
});

test('FLUX media output validates job binding, response digest, JPEG structure and expected dimensions',()=>{
 const f=fixture(),O=f.env.GBVisualOutput,F=f.env.GBFluxResponse,providerJobId='flux-job-123',receipt=F.accepted(200,JSON.stringify({id:providerJobId,polling_url:'https://api.bfl.ai/v1/get_result?id='+providerJobId})),response={status:200,body:JSON.stringify({id:providerJobId,status:'Ready',result:{sample:'https://delivery.example.test/output.jpg?sig=private'}})},ctx={digest,sha256Bytes:b=>crypto.createHash('sha256').update(Buffer.from(b)).digest('hex')};
 const job={id:'visual-job-000000001',clubId:f.clubId,account:'O',connector:'FLUX_IMAGE',model:'flux-2-pro',capability:'IMAGE',status:'ACCEPTED',providerJobId,aspect:'1:1'};
 // Synthetic structural JPEG fixture, not a decodable production image.
 const bytes=[255,216,255,192,0,11,8,4,0,4,0,1,1,17,0,255,218,0,8,1,1,0,0,63,0,1,2,3,4,5,6,7,8,255,217],delivery={trusted:true,providerJobId,responseDigest:digest(response.body),status:200,mime:'image/jpeg',bytes};
 const out=O.verify(job,receipt,response,delivery,ctx);a.equal(out.width,1024);a.equal(out.height,1024);a.equal(out.digest,ctx.sha256Bytes(bytes));a.equal(out.bytes,bytes.length);a.equal(out.executionEnabled,false);a.ok(!JSON.stringify(out).includes('private'));a.ok(!Array.isArray(out.bytes));
 a.throws(()=>O.verify({...job,aspect:'16:9'},receipt,response,delivery,ctx),/OUTPUT_DIMENSIONS/);a.throws(()=>O.verify(job,receipt,response,{...delivery,trusted:false},ctx),/OUTPUT_UNVERIFIED/);a.throws(()=>O.verify(job,receipt,response,{...delivery,responseDigest:digest('wrong')},ctx),/OUTPUT_UNVERIFIED/);a.throws(()=>O.verify(job,receipt,response,{...delivery,mime:'text/html'},ctx),/OUTPUT_UNVERIFIED/);
 for(const bad of [[...bytes,0],bytes.slice(0,-2),[255,216,...Array(40).fill(0),255,217]])a.throws(()=>O.jpeg(bad),/OUTPUT_INVALID/);
 a.equal(f.writes,0);a.ok(fs.readFileSync('gas/pilot/Pilot.gs','utf8').includes(fs.readFileSync('pilot/visual-output.js','utf8').trim()));
});

test('official fixture removal is scoped, audited, atomic and preserves other fixtures and played history',()=>{
 const f=fixture(),call=(action,p={})=>f.dispatch(tokens.o,'pilot.mutate',f.req(action,f.clubId,p));
 call('roster.add',{name:'Pemain Dua'});const m=f.read().members.filter(x=>x.clubId===f.clubId);
 call('season.create',{name:'Liga Bebas',start:'2026-12-04',end:'2026-12-18',cap:8});const seasonId=f.read().seasons[0].id;
 for(const x of m)call('season.add',{seasonId,memberId:x.id,reason:'Peserta uji'});
 call('competition.create',{seasonId,name:'Liga Bebas',venue:'Pitch',kind:'LEAGUE',n:2,count:2,duration:15,days:[{date:'2026-12-18',time:'19:00'}]});const z=f.read().comps[0],first=z.fixtures[0],second=z.fixtures[1];
 const q=f.req('competition.removeFixture',f.clubId,{compId:z.id,fixtureId:second.id,reason:'Atur jadwal'});
 a.throws(()=>f.dispatch(tokens.x,'pilot.mutate',q),/FORBIDDEN/);const before=JSON.stringify(f.data),writes=f.writes;f.fail(true);a.throws(()=>f.dispatch(tokens.o,'pilot.mutate',q),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),before);f.fail(false);
 f.dispatch(tokens.o,'pilot.mutate',q);a.equal(f.writes,writes+1);a.deepEqual(f.read().comps[0].fixtures,[first]);a.equal(f.read().audit.at(-1).removedFixture.id,second.id);f.dispatch(tokens.o,'pilot.mutate',q);a.equal(f.writes,writes+1);
 a.throws(()=>call('competition.removeFixture',{compId:z.id,fixtureId:first.id,reason:'Hapus terakhir'}),/SCHEDULE_LOCKED/);
 call('competition.addFixture',{compId:z.id,home:first.home,away:first.away,date:'2026-12-18',time:'20:00'});const current=f.read().comps[0],player=current.teams.find(t=>t.id===first.home).players[0];
 call('match.event',{compId:z.id,fixtureId:first.id,event:{kind:'GOAL',memberId:player.id,assistId:'',minute:null,note:''}});
 a.throws(()=>call('competition.removeFixture',{compId:z.id,fixtureId:first.id,reason:'Ada skor'}),/SCHEDULE_LOCKED/);a.equal(f.read().comps[0].fixtures[0].events.length,1);
});

test('official void records removed event in audit, rejects stale revision and preserves other activity',()=>{
 const f=fixture(),call=(action,p={})=>f.dispatch(tokens.o,'pilot.mutate',f.req(action,f.clubId,p));
 call('roster.add',{name:'Pemain Dua'});const m=f.read().members.filter(x=>x.clubId===f.clubId);
 call('season.create',{name:'Liga Bebas',start:'2026-12-04',end:'2026-12-18',cap:8});const seasonId=f.read().seasons[0].id;
 for(const x of m)call('season.add',{seasonId,memberId:x.id,reason:'Peserta uji'});
 call('competition.create',{seasonId,name:'Liga Bebas',venue:'Pitch',kind:'LEAGUE',n:2,count:2,duration:15,days:[{date:'2026-12-18',time:'19:00'}]});const z=f.read().comps[0],first=z.fixtures[0],player=z.teams.find(t=>t.id===first.home).players[0];
 for(const kind of ['GOAL','OWN_GOAL'])call('match.event',{compId:z.id,fixtureId:first.id,event:{kind,memberId:player.id,assistId:'',minute:null,note:''}});
 const before=f.read(),events=before.comps[0].fixtures[0].events,q=f.req('match.void',f.clubId,{compId:z.id,fixtureId:first.id,eventId:events[0].id});
 a.throws(()=>f.dispatch(tokens.x,'pilot.mutate',q),/FORBIDDEN/);a.throws(()=>f.dispatch(tokens.o,'pilot.mutate',{...q,rev:q.rev-1}),/STALE/);
 const saved=JSON.stringify(f.data);f.fail(true);a.throws(()=>f.dispatch(tokens.o,'pilot.mutate',q),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),saved);f.fail(false);
 f.dispatch(tokens.o,'pilot.mutate',q);const next=f.read();a.deepEqual(next.comps[0].fixtures[0].events,[events[1]]);a.deepEqual(next.audit.at(-1).previousEvent,events[0]);a.equal(next.audit.at(-1).fixtureId,first.id);
 const writes=f.writes;f.dispatch(tokens.o,'pilot.mutate',q);a.equal(f.writes,writes);a.deepEqual(next.comps[0].fixtures[1],before.comps[0].fixtures[1]);
 call('match.void',{compId:z.id,fixtureId:first.id,eventId:events[1].id});
 const empty=f.read().comps[0].fixtures[0];a.equal(empty.events.length,0);a.ok(empty.lastCorrection);
 a.throws(()=>call('competition.removeFixture',{compId:z.id,fixtureId:first.id,reason:'Hapus histori'}),/SCHEDULE_LOCKED/);
});

test('member retirement preserves completed match attendance and season history, releases open future participation only',()=>{
 const f=fixture(),o=(action,p)=>f.dispatch(tokens.o,'pilot.mutate',f.req(action,f.clubId,p)),x=(action,p)=>f.dispatch(tokens.x,'pilot.mutate',f.req(action,f.clubId,p));
 x('club.join',{});const mid=f.read().members.find(m=>m.clubId===f.clubId&&m.uid==='X').id;o('member.review',{memberId:mid,approve:true});
 const owner=f.read().members.find(m=>m.clubId===f.clubId&&m.uid==='O').id;
 o('day.create',{date:'2026-12-04',time:'19:00',venue:'Pitch',capacity:8});const todayId=f.read().days[0].id;
 for(const memberId of [owner,mid])o('day.adminRsvp',{dayId:todayId,memberId,status:'PRESENT',reason:'Hadir'});
 o('competition.create',{dayId:todayId,name:'Mabar',venue:'Pitch',kind:'SINGLE',n:2,count:1,duration:15,days:[{date:'2026-12-04',time:'19:00'}]});const comp=f.read().comps[0],match=comp.fixtures[0];
 a.throws(()=>o('member.status',{memberId:mid,active:false,reason:'Pindah'}),/MEMBER_IN_MATCH/);
 o('match.finish',{compId:comp.id,fixtureId:match.id,played:[owner,mid],motm:mid});
 o('day.create',{date:'2026-12-18',time:'19:00',venue:'Pitch',capacity:8});const future=f.read().days.at(-1).id;
 o('day.adminRsvp',{dayId:future,memberId:mid,status:'PRESENT',reason:'Hadir'});
 o('day.close',{dayId:future});a.throws(()=>o('member.status',{memberId:mid,active:false,reason:'Pindah'}),/RSVP_LOCKED/);o('day.reopen',{dayId:future});
 o('season.create',{name:'Season mendatang',start:'2026-12-18',end:'2026-12-31',cap:8});const season=f.read().seasons[0].id;o('season.add',{seasonId:season,memberId:mid,reason:'Peserta'});
 const before=f.read(),q=f.req('member.status',f.clubId,{memberId:mid,active:false,reason:'Pindah klub'});a.throws(()=>f.dispatch(tokens.x,'pilot.mutate',q),/FORBIDDEN/);
 const raw=JSON.stringify(f.data);f.fail(true);a.throws(()=>f.dispatch(tokens.o,'pilot.mutate',q),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),raw);f.fail(false);
 f.dispatch(tokens.o,'pilot.mutate',q);const after=f.read();a.equal(after.members.find(m=>m.id===mid).status,'INACTIVE');a.deepEqual(after.comps,before.comps);a.deepEqual(after.attendance.find(a=>a.dayId===todayId&&a.memberId===mid),before.attendance.find(a=>a.dayId===todayId&&a.memberId===mid));a.equal(after.attendance.find(a=>a.dayId===future&&a.memberId===mid).status,'ABSENT');a.ok(!after.seasons[0].entries.some(e=>e.memberId===mid));a.equal(after.audit.at(-1).memberId,mid);a.equal(after.audit.at(-1).reason,'Pindah klub');a.deepEqual(after.cash,before.cash);a.deepEqual(after.dues,before.dues);a.ok(!f.dispatch(tokens.x).clubs.some(c=>c.id===f.clubId));
 const writes=f.writes;f.dispatch(tokens.o,'pilot.mutate',q);a.equal(f.writes,writes);o('member.status',{memberId:mid,active:true,reason:'Kembali'});a.deepEqual(f.read().comps,before.comps);
});

test('archive completed season without cancellation, preserve standings and require restoration before corrections',()=>{
 const f=fixture(),call=(action,p)=>f.dispatch(tokens.o,'pilot.mutate',f.req(action,f.clubId,p));
 call('roster.add',{name:'Pemain Dua'});const members=f.read().members.filter(m=>m.clubId===f.clubId);
 call('season.create',{name:'Liga selesai',start:'2026-12-04',end:'2026-12-18',cap:8});const seasonId=f.read().seasons[0].id;for(const m of members)call('season.add',{seasonId,memberId:m.id,reason:'Peserta'});
 call('competition.create',{seasonId,name:'Liga selesai',venue:'Pitch',kind:'LEAGUE',n:2,count:1,duration:15,days:[{date:'2026-12-18',time:'19:00'}]});const z=f.read().comps[0],match=z.fixtures[0],p={seasonId,reason:'Selesai musim'};
 a.throws(()=>call('season.archive',p),/SCHEDULE_LOCKED/);
 const ids=z.teams.flatMap(t=>t.players.map(m=>m.id));call('match.event',{compId:z.id,fixtureId:match.id,event:{kind:'GOAL',memberId:ids[0],minute:1}});call('match.finish',{compId:z.id,fixtureId:match.id,played:ids,motm:ids[0]});
 const before=f.read(),req=f.req('season.archive',f.clubId,p);a.throws(()=>f.dispatch(tokens.x,'pilot.mutate',req),/FORBIDDEN/);const raw=JSON.stringify(f.data);f.fail(true);a.throws(()=>f.dispatch(tokens.o,'pilot.mutate',req),/INJECTED_BATCH_FAILURE/);a.equal(JSON.stringify(f.data),raw);f.fail(false);
 f.dispatch(tokens.o,'pilot.mutate',req);const saved=f.read(),q=saved.seasons[0];a.ok(q.archivedAt);a.equal(q.cancelledAt,undefined);a.equal(q.open,false);a.deepEqual(saved.comps,before.comps);a.deepEqual(q.entries,before.seasons[0].entries);a.equal(saved.audit.at(-1).archiveKind,'COMPLETED');const writes=f.writes;f.dispatch(tokens.o,'pilot.mutate',req);a.equal(f.writes,writes);
 a.throws(()=>call('match.reopen',{compId:z.id,fixtureId:match.id,reason:'Koreksi'}),/SCHEDULE_LOCKED/);a.throws(()=>call('competition.addFixture',{compId:z.id,home:match.home,away:match.away,date:'2026-12-18',time:'20:00'}),/SCHEDULE_LOCKED/);a.throws(()=>call('match.sessionMotm',{compId:z.id,date:match.date,memberId:ids[0]}),/SCHEDULE_LOCKED/);
 call('season.unarchive',{seasonId,reason:'Koreksi hasil'});a.equal(f.read().seasons[0].archivedAt,undefined);a.deepEqual(f.read().comps,before.comps);call('match.reopen',{compId:z.id,fixtureId:match.id,reason:'Koreksi'});a.equal(f.read().comps[0].fixtures[0].status,'SCHEDULED');
});
