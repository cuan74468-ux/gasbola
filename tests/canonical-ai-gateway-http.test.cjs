'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const origin='https://cuan74468-ux.github.io',project='https://vtguqdxzexxztocspakr.supabase.co',actor='19800000-0000-4000-8000-000000000001',requestId='69800000-0000-4000-8000-000000000001';
const raw={task:'identity.playerBio',clubId:null,input:{displayName:'Pemain',position:'FW',style:'Playmaker'}};
const env={get:k=>({SUPABASE_URL:project,SUPABASE_ANON_KEY:'FAKE_PUBLISHABLE',SUPABASE_SERVICE_ROLE_KEY:'FAKE_SERVER_ROLE',GASBOLA_AI_PRIMARY_KEY:'FAKE_TEST_KEY_ONLY',GASBOLA_AI_PRIMARY_PROVIDER:'GEMINI',GASBOLA_AI_EXECUTION_ENABLED:'true'})[k]};
function req(body,auth='Bearer mock.valid.token',site=origin){return new Request(origin+'/gasbola/api',{method:'POST',headers:{origin:site,authorization:auth,'content-type':'application/json'},body:JSON.stringify(body)})}
const response=(x,status=200)=>new Response(JSON.stringify(x),{status});
test('HTTP gateway exact quote confirmation, authenticated worker boundary and no duplicate dispatch',async()=>{
 const {handler}=await import('../supabase/functions/_shared/ai-gateway-http.mjs');
 let jobs=new Map(),paid=0,rev=1,authCalls=0,denyRead=false,hideOutput=false;
 const mock=async(url,opt)=>{
  if(url===project+'/auth/v1/user'){authCalls++;a.equal(opt.headers.Authorization,'Bearer mock.valid.token');return response({id:actor,is_anonymous:false})}
  if(url.startsWith(project+'/rest/v1/rpc/')){
   const name=url.split('/').pop(),p=JSON.parse(opt.body),worker=['claim_ai_gateway_job','settle_ai_gateway_job'].includes(name);
   a.equal(opt.headers.Authorization,worker?'Bearer FAKE_SERVER_ROLE':'Bearer mock.valid.token');
   if(name==='quote_ai_gateway_job')return response({contract:'GASBOLA_AI_QUOTE_V1',actor,task:p.p_task,clubId:p.p_club,role:null,provider:'GEMINI_TEXT',model:'gemini-test',maxTokens:512,policyRevision:rev,providerRevision:1,estimatedIdr:50,creditUnits:0});
   if(name==='reserve_ai_gateway_job'){a.equal(p.p_policy_revision,rev);a.equal(p.p_credit_units,0);if(!jobs.has(p.p_request))jobs.set(p.p_request,{status:'RESERVED',digest:p.p_digest});return response({requestId:p.p_request,status:jobs.get(p.p_request).status,estimatedIdr:50})}
   if(name==='claim_ai_gateway_job'){const j=jobs.get(p.p_request);if(j.status!=='RESERVED')return response({admitted:false,status:j.status});a.equal(p.p_actor,actor);a.equal(p.p_digest,j.digest);j.status='RUNNING';return response({admitted:true,actor,requestId:p.p_request,task:raw.task,version:'1.0.0',clubId:null,inputDigest:j.digest,provider:'GEMINI_TEXT',model:'gemini-test',maxTokens:512})}
   if(name==='settle_ai_gateway_job'){const j=jobs.get(p.p_request);j.status=p.p_status;j.output=p.p_output;return response({status:j.status})}
   if(name==='get_ai_gateway_job'){if(denyRead)return response({message:'FORBIDDEN'},403);const j=jobs.get(p.p_request);return response(j?{status:j.status,requestId:p.p_request,task:raw.task,clubId:null,estimatedIdr:50,output:hideOutput?null:j.output??null,reviewRequired:true}:{status:'NOT_FOUND'})}
   throw Error('unknown rpc');
  }
  a.equal(new URL(url).hostname,'generativelanguage.googleapis.com');paid++;
  a.equal(opt.headers['x-goog-api-key'],'FAKE_TEST_KEY_ONLY');a.equal(opt.redirect,'error');a.doesNotMatch(opt.body,/FAKE_TEST_KEY_ONLY|FAKE_SERVER_ROLE/);
  return response({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({headline:'Pemain',bio:'Draf profil pemain'})}]}}]});
 };
 const h=handler(env,mock),quote=(await (await h(req({op:'quote',...raw}))).json()).quote;
 a.equal(quote.estimatedIdr,50);a.equal(paid,0);
 const run={op:'run',...raw,quote,requestId,confirmed:true};
 a.equal((await (await h(req({...run,op:'guidedRun'}))).json()).error,'AI_EXECUTION_DISABLED');a.equal(paid,0);
 const guarded=handler({get:k=>k==='GASBOLA_AI_GUIDED_TEXT_RUN_ENABLED'?'true':env.get(k)},mock);
 a.equal((await (await guarded(req({...run,op:'guidedRun',task:'finance.summary'}))).json()).error,'CONTEXT_OR_CONNECTOR_NOT_READY');a.equal(paid,0);
 a.equal((await (await h(req({...run,confirmed:false}))).json()).error,'AI_CONFIRMATION_REQUIRED');
 rev=2;a.equal((await (await h(req(run))).json()).error,'AI_QUOTE_CHANGED');a.equal(paid,0);rev=1;
 const result=await (await guarded(req({...run,op:'guidedRun'}))).json();a.equal(result.status,'SUCCEEDED');a.equal(result.output.sections.bio,'Draf profil pemain');a.equal(paid,1);
 a.equal((await (await h(req(run))).json()).status,'SUCCEEDED');a.equal(paid,1);
 a.equal((await (await h(req({op:'status',requestId}))).json()).status,'SUCCEEDED');a.equal(paid,1);
 a.equal((await h(req({op:'catalog'},'Bearer FAKE_SERVER_ROLE'))).status,401);a.equal((await h(req({op:'catalog'},undefined,'https://evil.example'))).status,403);
 a.equal((await (await h(req({op:'quote',...raw,provider:'evil'}))).json()).error,'INVALID_INPUT');a.equal(paid,1);a.ok(authCalls>=5);
 // Revocation after worker settlement must not expose generated text.
 const second={...run,requestId:'69800000-0000-4000-8000-000000000002'};
 denyRead=true;const denied=await h(req(second));a.equal(denied.status,403);a.deepEqual(await denied.json(),{error:'FORBIDDEN',automaticRetry:false});a.equal(paid,2);
 denyRead=false;hideOutput=true;const incomplete=await h(req({op:'status',requestId:second.requestId}));a.equal(incomplete.status,503);a.equal((await incomplete.json()).error,'AI_REQUEST_UNCERTAIN');
 hideOutput=false;const recovered=await (await h(req({op:'status',requestId:second.requestId}))).json();a.equal(recovered.status,'SUCCEEDED');a.equal(recovered.output.sections.bio,'Draf profil pemain');a.equal(recovered.actualBillingVerified,false);a.equal(paid,2);
});
test('global kill switch blocks before any provider call',async()=>{
 const {handler}=await import('../supabase/functions/_shared/ai-gateway-http.mjs');
 let calls=0;const h=handler({get:k=>k==='GASBOLA_AI_EXECUTION_ENABLED'?'false':env.get(k)},async(url)=>{calls++;a.equal(url,project+'/auth/v1/user');return response({id:actor,is_anonymous:false})});
 a.equal((await (await h(req({op:'quote',...raw}))).json()).error,'AI_EXECUTION_DISABLED');a.equal(calls,1);
});

test('AIport catalog preflight is admin scoped, fixed-host, and never submits generation',async()=>{
 const {handler}=await import('../supabase/functions/_shared/ai-gateway-http.mjs');
 const aiEnv={get:k=>({GASBOLA_AI_PRIMARY_PROVIDER:'AIPORT',GASBOLA_AI_PRIMARY_KEY:'aip_live_TEST_NOT_A_KEY',GASBOLA_AI_EXECUTION_ENABLED:'true'})[k]??env.get(k)};
 let admin=true,available=true,catalogCalls=0,otherCalls=0;
 const mock=async(url,opt)=>{
  if(url===project+'/auth/v1/user')return response({id:actor,is_anonymous:false});
  if(url===project+'/rest/v1/rpc/get_ai_gateway_control')return admin?response({contract:'GASBOLA_AI_CONTROL_V1',actor}):response({message:'FORBIDDEN'},403);
  if(url===project+'/rest/v1/rpc/quote_ai_gateway_job')return response({contract:'GASBOLA_AI_QUOTE_V1',actor,task:raw.task,clubId:null,role:null,provider:'AIPORT_TEXT',model:'deepseek-v4-flash',maxTokens:256,policyRevision:1,providerRevision:1,estimatedIdr:50,creditUnits:0});
  if(url==='https://aiport.id/v1/models'){catalogCalls++;a.equal(opt.method,'GET');a.equal(opt.headers.Authorization,'Bearer aip_live_TEST_NOT_A_KEY');a.equal(opt.redirect,'error');return response({object:'list',data:[{object:'model',id:available?'deepseek-v4-flash':'other-model'}]});}
  otherCalls++;throw Error('Unexpected paid or reserve call');
 };
 const h=handler(aiEnv,mock);admin=false;a.equal((await h(req({op:'providerCheck'}))).status,403);a.equal(catalogCalls,0);
 admin=true;const checked=await (await h(req({op:'providerCheck'}))).json();a.deepEqual(checked,{provider:'AIPORT_TEXT',catalogVerified:true,models:['deepseek-v4-flash'],actualBillingVerified:false,paidExecutionTested:false});
 const q=await (await h(req({op:'quote',...raw}))).json();a.equal(q.quote.model,'deepseek-v4-flash');available=false;
 a.equal((await (await h(req({op:'run',...raw,quote:q.quote,requestId,confirmed:true}))).json()).error,'AI_MODEL_UNAVAILABLE');a.equal(catalogCalls,3);a.equal(otherCalls,0);
});


test('AIport catalog setup works with execution off and fails closed on bad credentials or revoked admin',async()=>{
 const {handler}=await import('../supabase/functions/_shared/ai-gateway-http.mjs');
 let key='aip_live_TEST_NOT_A_KEY',admin=true,revoke=false,catalogCalls=0,unexpected=0;
 const setupEnv={get:k=>k==='GASBOLA_AI_PRIMARY_KEY'?key:k==='GASBOLA_AI_PRIMARY_PROVIDER'?'AIPORT':k==='GASBOLA_AI_EXECUTION_ENABLED'||k==='GASBOLA_AI_MEDIA_ENABLED'?'false':env.get(k)};
 const mock=async(url,opt)=>{
  if(url===project+'/auth/v1/user')return response({id:actor,is_anonymous:false});
  if(url===project+'/rest/v1/rpc/get_ai_gateway_control')return admin?response({contract:'GASBOLA_AI_CONTROL_V1',actor}):response({message:'FORBIDDEN'},403);
  if(url==='https://aiport.id/v1/models'){catalogCalls++;a.equal(opt.method,'GET');a.equal(opt.redirect,'error');if(revoke)admin=false;return response({object:'list',data:[{object:'model',id:'gemini-3.1-flash-lite'}]});}
  unexpected++;throw Error('Unexpected external or mutation call');
 };
 const h=handler(setupEnv,mock);
 const ok=await h(req({op:'providerCheck'}));a.equal(ok.status,200);a.equal((await ok.json()).paidExecutionTested,false);a.equal(catalogCalls,1);
 a.equal((await (await h(req({op:'quote',...raw}))).json()).error,'AI_EXECUTION_DISABLED');
 key='';a.deepEqual(await (await h(req({op:'providerCheck'}))).json(),{error:'AI_CREDENTIAL_NOT_READY',automaticRetry:false});a.equal(catalogCalls,1);
 key='aip_live_TEST_NOT_A_KEY';revoke=true;const denied=await h(req({op:'providerCheck'}));a.equal(denied.status,403);a.deepEqual(await denied.json(),{error:'FORBIDDEN',automaticRetry:false});a.equal(catalogCalls,2);a.equal(unexpected,0);
});


test('canonical fixture, bulletin and narrative use narrow caller reads and finalized scores, never dispatch',async()=>{
 const {handler}=await import('../supabase/functions/_shared/ai-gateway-http.mjs');
 const club='39800000-0000-4000-8000-000000000001',competition='39800000-0000-4000-8000-000000000002',fixture='39800000-0000-4000-8000-000000000003',home='39800000-0000-4000-8000-000000000004',away='39800000-0000-4000-8000-000000000005';
 let admin=true,role='OWNER',kind='REGULAR',unexpected=0,events=[],stale=false,reads=0,revoked=false,memberReads=0;
 const f={id:fixture,club_id:club,competition_id:competition,home_team_id:home,away_team_id:away,starts_at:'2026-12-09T12:00:00Z',status:'SCHEDULED',clock_remaining_ms:900000,clock_end_at:null,home_score:null,away_score:null,finalized_at:null,revision:1};
 const c={id:competition,club_id:club,name:'Liga',venue:'Pitch',duration_minutes:15,revision:1};
 const mock=async(url,opt)=>{
  a.equal(opt.headers.Authorization,'Bearer mock.valid.token');
  if(url===project+'/auth/v1/user')return response({id:actor,is_anonymous:false});
  if(url===project+'/rest/v1/rpc/get_ai_gateway_control')return admin?response({contract:'GASBOLA_AI_CONTROL_V1',actor}):response({message:'FORBIDDEN'},403);
  const u=new URL(url),q=u.searchParams;
  if(u.origin===project&&u.pathname.startsWith('/rest/v1/')){
   a.equal(opt.method,'GET');a.doesNotMatch(q.get('select')||'',/\*|display_name|note|invite/);
   const table=u.pathname.split('/').pop();
   if(table==='clubs')return response(q.get('id')==='eq.'+club?[{id:club,status:'APPROVED',workspace_kind:kind}]:[]);
   if(table==='club_memberships'){memberReads++;a.equal(q.get('club_id'),'eq.'+club);a.equal(q.get('user_id'),'eq.'+actor);return response([{club_id:club,user_id:actor,status:'APPROVED',role:revoked&&memberReads%2===0?'MEMBER':role}])}
   a.equal(q.get('club_id'),'eq.'+club);
   if(table==='match_fixtures'){reads++;return response(q.get('id')==='eq.'+fixture?[{...f,revision:stale&&reads%2===0?2:f.revision}]:[])}
   if(table==='club_competitions'){a.equal(q.get('id'),'eq.'+competition);return response([c])}
   if(table==='competition_teams'){a.equal(q.get('competition_id'),'eq.'+competition);const id=q.get('id').slice(3);return response([{id,club_id:club,competition_id:competition,label:id===home?'Red':'Blue'}])}
   if(table==='match_events'){a.equal(q.get('fixture_id'),'eq.'+fixture);a.equal(q.get('voided_at'),'is.null');a.equal(q.get('select'),'id');a.equal(q.get('limit'),'1');return response(events)}
  }
  unexpected++;throw Error('Unexpected transport');
 };
 const h=handler({get:k=>k==='GASBOLA_AI_EXECUTION_ENABLED'?'false':env.get(k)},mock),read=b=>h(req(b));
 const body={op:'contextPreview',task:'competition.preview',clubId:club,fixtureId:fixture};
 const first=await read(body);a.equal(first.status,200);const out=await first.json();a.equal(out.executionEnabled,false);a.equal(out.input.date,'2026-12-09');a.equal(out.input.time,'19:00');a.equal(out.input.home,'Red');a.doesNotMatch(JSON.stringify(out),/0 : 0/);
 a.equal((await read({...body,task:'competition.report'})).status,400);
 events=[{id:fixture}];a.equal((await read(body)).status,400);events=[];f.clock_remaining_ms=800000;a.equal((await read(body)).status,400);
 f.status='FINISHED';f.home_score=1;f.away_score=2;a.equal((await read({...body,task:'competition.report'})).status,400);
 f.finalized_at='2026-12-09T13:00:00Z';
 for(const task of ['competition.report','media.bulletin','report.narrative']){const res=await read({...body,task});a.equal(res.status,200);const report=await res.json();a.equal(report.executionEnabled,false);a.match(JSON.stringify(report.input),/1 : 2/);a.match(JSON.stringify(report.input),/satu pertandingan/)}
 a.equal((await read(body)).status,400);a.equal((await read({...body,clubId:away})).status,403);a.equal((await read({...body,input:{score:'99'}})).status,400);
 role='MEMBER';a.equal((await read({...body,task:'competition.report'})).status,403);role='MATCH_ADMIN';kind='DEMO';a.equal((await read({...body,task:'competition.report'})).status,403);kind='REGULAR';
 stale=true;reads=0;a.equal((await read({...body,task:'competition.report'})).status,400);stale=false;
 revoked=true;memberReads=0;a.equal((await read({...body,task:'competition.report'})).status,403);revoked=false;
 admin=false;a.equal((await read({...body,task:'competition.report'})).status,403);a.equal(unexpected,0);
});

test('finance and Open Mabar context preview uses only scoped reads with no execution',async()=>{
 const {handler}=await import('../supabase/functions/_shared/ai-gateway-http.mjs');
 const club='39800000-0000-4000-8000-000000000001',agendaId='39800000-0000-4000-8000-000000000002';
 let admin=true,unexpected=0,role='OWNER',financeScope='CLUB',revoked=false,reads=0;
 const summary={scope:'CLUB',cycleId:null,dueCount:2,invoiceIdr:50000,paidIdr:20000,unpaidIdr:30000,freeCount:0,cash:{inIdr:25000,outIdr:5000,netIdr:20000},clubBalanceIdr:20000,ownRecentDues:null,secret:'PRIVATE'};
 const agenda={id:agendaId,club_id:club,starts_at:new Date(Date.now()+86400000).toISOString(),venue:'Pitch',status:'OPEN',archived_at:null,guest_open:true,guest_capacity:8,guest_cost_label:'Rp25.000',guest_caption:'PRIVATE NOTE'};
 const mock=async(url,opt)=>{
  a.equal(opt.headers.Authorization,'Bearer mock.valid.token');
  if(url===project+'/auth/v1/user')return response({id:actor,is_anonymous:false});
  if(url===project+'/rest/v1/rpc/get_ai_gateway_control')return admin?response({contract:'GASBOLA_AI_CONTROL_V1',actor}):response({message:'FORBIDDEN'},403);
  if(url===project+'/rest/v1/rpc/get_club_finance_summary'){a.deepEqual(JSON.parse(opt.body),{p_club:club,p_cycle:null});return response({...summary,scope:financeScope})}
  const u=new URL(url);if(u.origin===project&&u.pathname.startsWith('/rest/v1/')){a.equal(opt.method,'GET');a.equal(u.searchParams.get('limit'),'2');if(u.pathname.endsWith('/clubs')){a.equal(u.searchParams.get('id'),'eq.'+club);return response([{id:club,status:'APPROVED',workspace_kind:'REGULAR'}])}if(u.pathname.endsWith('/club_memberships')){reads++;a.equal(u.searchParams.get('user_id'),'eq.'+actor);a.equal(u.searchParams.get('club_id'),'eq.'+club);return response([{club_id:club,user_id:actor,status:'APPROVED',role:revoked&&reads%2===0?'MEMBER':role}])}if(u.pathname.endsWith('/club_agendas')){a.equal(u.searchParams.get('id'),'eq.'+agendaId);a.equal(u.searchParams.get('club_id'),'eq.'+club);return response([agenda])}}
  unexpected++;throw Error('Unexpected transport');
 };
 const h=handler({get:k=>k==='GASBOLA_AI_EXECUTION_ENABLED'?'false':env.get(k)},mock),read=b=>h(req(b));
 const fin={op:'contextPreview',task:'finance.summary',clubId:club},mabar={op:'contextPreview',task:'agenda.mabar',clubId:club,agendaId};
 const f=await read(fin);a.equal(f.status,200);const data=await f.json();a.equal(data.executionEnabled,false);a.match(data.input.verifiedTotals,/Saldo kas klub: Rp20000/);a.match(data.input.verifiedTotals,/Iuran belum lunas: Rp30000/);a.doesNotMatch(JSON.stringify(data),/PRIVATE/);
 financeScope='SELF';a.equal((await read(fin)).status,403);financeScope='CLUB';summary.cash.netIdr=999;a.equal((await read(fin)).status,400);summary.cash.netIdr=20000;
 const m=await read(mabar);a.equal(m.status,200);const out=await m.json();a.equal(out.executionEnabled,false);a.match(out.input.capacity,/bukan slot tersisa/);a.doesNotMatch(JSON.stringify(out),/PRIVATE NOTE/);a.equal((await read({...mabar,fee:'0'})).status,400);
 agenda.guest_open=false;a.equal((await read(mabar)).status,400);agenda.guest_open=true;agenda.status='CLOSED';a.equal((await read(mabar)).status,400);agenda.status='OPEN';
 role='MEMBER';a.equal((await read(mabar)).status,403);role='MATCH_ADMIN';reads=0;revoked=true;a.equal((await read(mabar)).status,403);revoked=false;
 admin=false;a.equal((await read(fin)).status,403);a.equal((await read(mabar)).status,403);a.equal(unexpected,0);
});

test('context readiness is admin-only and discloses read-only adapter capability, not execution',async()=>{
 const {handler}=await import('../supabase/functions/_shared/ai-gateway-http.mjs');let admin=true,unexpected=0;
 const mock=async(url,opt)=>{a.equal(opt.headers.Authorization,'Bearer mock.valid.token');if(url===project+'/auth/v1/user')return response({id:actor,is_anonymous:false});if(url===project+'/rest/v1/rpc/get_ai_gateway_control')return admin?response({contract:'GASBOLA_AI_CONTROL_V1',actor}):response({message:'FORBIDDEN'},403);unexpected++;throw Error('Unexpected transport')};
 const h=handler(env,mock),read=()=>h(req({op:'contextReadiness'})),res=await read();a.equal(res.status,200);const d=await res.json();a.equal(d.previewTasks.length,6);a.equal(d.executionEnabled,false);a.equal(d.reviewRequired,true);a.equal(d.actor,actor);admin=false;a.equal((await read()).status,403);a.equal(unexpected,0);
});

test('Jersey reference inspection reuses caller-owned private assets and rechecks live authorization, never dispatches AI',async()=>{
 const {handler}=await import('../supabase/functions/_shared/ai-gateway-http.mjs');
 const clubId='19800000-0000-4000-8000-000000000002',projectId='19800000-0000-4000-8000-000000000003',assetId='19800000-0000-4000-8000-000000000004',secondId='19800000-0000-4000-8000-000000000005';
 const {makePng}=require('./jersey-png-fixture.cjs');
 const crest={role:'CLUB_CREST',projectId,revision:3,assetId,consent:true},sponsor={...crest,role:'SPONSOR_LOGO',assetId:secondId};
 const body={op:'jerseyReferenceCheck',clubId,references:[sponsor,crest]};
 let on=false,reads=0,gets=0,admins=0,stale=false,revoked=false,retired=false,invalid=false,changed=false;
 const e={get:k=>k==='GASBOLA_AI_JERSEY_REFERENCE_CHECK_ENABLED'?String(on):env.get(k)};
 const mock=async(url,opt)=>{
  a.equal(opt.headers.Authorization,'Bearer mock.valid.token');
  if(url===project+'/auth/v1/user')return response({id:actor,is_anonymous:false});
  if(url===project+'/rest/v1/rpc/get_ai_gateway_control'){admins++;return response({contract:'GASBOLA_AI_CONTROL_V1',actor})}
  if(url===project+'/rest/v1/rpc/creative_project_command'){
   gets++;const p=JSON.parse(opt.body);a.deepEqual(p,{p_club:clubId,p_project:projectId,p_op:'GET',p_revision:null,p_title:null,p_doc:null,p_asset:null});
   if(revoked&&reads)return response({message:'FORBIDDEN'},403);
   return response({contract:'GASBOLA_CREATIVE_PROJECT_V1',id:projectId,clubId,revision:stale&&reads?4:3,publicationEnabled:false,assets:[assetId,secondId].map(id=>({id,retired,path:projectId+'/'+id+'.png'})),document:{demo:false,layers:[assetId,secondId].map((id,i)=>({type:'image',id:'jersey-'+['CLUB_CREST','SPONSOR_LOGO'][i],name:'JERSEY_REF:'+['CLUB_CREST','SPONSOR_LOGO'][i],src:'asset:'+id}))}});
  }
  a.ok([assetId,secondId].some(id=>url===project+'/storage/v1/object/authenticated/gasbola-creative/'+projectId+'/'+id+'.png'));a.equal(opt.method,'GET');a.equal(opt.redirect,'error');reads++;
  const b=invalid?Buffer.alloc(50):makePng(url.includes(secondId)?77:changed?55:33);return new Response(b,{headers:{'content-type':'image/png'}});
 };
 const h=handler(e,mock),run=async b=>{const res=await h(req(b));return {status:res.status,data:await res.json()}};
 a.equal((await run(body)).data.error,'AI_EXECUTION_DISABLED');a.equal(reads,0);a.equal(gets,0);on=true;
 for(const references of [[sponsor],[crest,{...sponsor,assetId}],[crest,{...sponsor,consent:false}],[{...crest,url:'https://evil.test'}],[crest,{...sponsor,revision:4}]]){
  a.ok((await run({...body,references})).status>=400);a.equal(reads,0);
 }
 const first=await run(body);a.equal(first.status,200);a.equal(first.data.references[0].role,'CLUB_CREST');a.equal(first.data.references[1].role,'SPONSOR_LOGO');a.equal(first.data.executionEnabled,false);a.equal(first.data.providerTransferEnabled,false);a.equal(first.data.consentRecorded,false);a.equal(first.data.structuralCheckOnly,false);a.match(first.data.references[0].sanitizedDigest,/^[a-f0-9]{64}$/);a.match(first.data.manifestDigest,/^[a-f0-9]{64}$/);a.equal(reads,2);a.equal(gets,2);a.equal(admins,2);a.doesNotMatch(JSON.stringify(first.data),/https:|Bearer|iVBOR/);
 const ordered=await run({...body,references:[crest,sponsor]});a.equal(first.data.manifestDigest,ordered.data.manifestDigest);
 changed=true;const altered=await run(body);a.notEqual(first.data.manifestDigest,altered.data.manifestDigest);changed=false;
 reads=0;stale=true;a.equal((await run(body)).data.error,'JERSEY_REFERENCE_STALE');a.equal(reads,2);stale=false;
 reads=0;revoked=true;a.equal((await run(body)).status,403);a.equal(reads,2);revoked=false;
 reads=0;retired=true;a.equal((await run(body)).data.error,'JERSEY_REFERENCE_DENIED');a.equal(reads,0);retired=false;
 invalid=true;a.equal((await run(body)).data.error,'JERSEY_REFERENCE_DENIED');
});

test('Jersey quote and explicit reservation pilot re-inspect bytes and policy, never dispatch to provider',async()=>{
 const {handler}=await import('../supabase/functions/_shared/ai-gateway-http.mjs'),{makePng}=require('./jersey-png-fixture.cjs'),{createHash}=require('node:crypto');
 const clubId='19800000-0000-4000-8000-000000000002',projectId='19800000-0000-4000-8000-000000000003',assetId='19800000-0000-4000-8000-000000000004',sessionId='19800000-0000-4000-8000-000000000005';
 const references=[{role:'CLUB_CREST',projectId,revision:3,assetId,consent:true}],input={kitType:'HOME',sport:'FOOTBALL',colors:'Hijau',style:'MODERN',collar:'CREW',sleeve:'SHORT'},body={op:'jerseyQuote',clubId,requestId,input,references};
 let enabled=false,pilot=false,price=380,revision=3,pixel=33,worker=0,read=0,unexpected=0,saved=null,role='OWNER',policyReads=0,changeDuring=false;
 const e={get:k=>k==='GASBOLA_AI_JERSEY_QUOTE_ENABLED'?String(enabled):k==='GASBOLA_AI_JERSEY_RESERVE_PILOT_ENABLED'?String(pilot):['GASBOLA_AI_JERSEY_REFERENCE_CHECK_ENABLED','GASBOLA_AI_MEDIA_ENABLED'].includes(k)?'true':env.get(k)};
 const mock=async(url,opt)=>{
  if(url===project+'/auth/v1/user')return response({id:actor,is_anonymous:false});
  const p=opt.body?JSON.parse(opt.body):null;
  if(url===project+'/rest/v1/rpc/reserve_ai_jersey_job'){worker++;a.equal(opt.headers.Authorization,'Bearer FAKE_SERVER_ROLE');a.equal(p.p_actor,actor);a.equal(p.p_session,sessionId);a.equal(p.p_club,clubId);a.equal(p.p_request,requestId);const canonical=JSON.parse(p.p_canonical);a.equal(canonical.brief.colors,'Hijau');a.equal(p.p_consent.inputDigest,createHash('sha256').update(p.p_canonical).digest('hex'));const replayed=!!saved;if(saved)a.deepEqual(p,saved);saved=p;return response({requestId,state:'RESERVED',replayed,consentRecorded:true,providerTransferEnabled:false})}
  a.equal(opt.headers.Authorization,'Bearer mock.valid.token');
  if(url===project+'/rest/v1/rpc/quote_ai_media_job'){policyReads++;a.deepEqual(p,{p_task:'identity.jersey',p_club:clubId});return response({contract:'GASBOLA_MEDIA_QUOTE_V1',actor,sessionId,task:'identity.jersey',clubId,role,policyRevision:2,mediaRevision:3,estimatedIdr:price+(changeDuring&&policyReads%2===0?1:0),creditUnits:4,model:'gpt-image-2-img2img',mode:'EDIT_IMAGE',resolution:'1k',version:'2.0.0'})}
  if(url===project+'/rest/v1/rpc/get_ai_gateway_control')return response({contract:'GASBOLA_AI_CONTROL_V1',actor});
  if(url===project+'/rest/v1/rpc/creative_project_command')return response({contract:'GASBOLA_CREATIVE_PROJECT_V1',id:projectId,clubId,revision,publicationEnabled:false,assets:[{id:assetId,retired:false,path:projectId+'/'+assetId+'.png'}],document:{demo:false,layers:[{type:'image',id:'jersey-CLUB_CREST',name:'JERSEY_REF:CLUB_CREST',src:'asset:'+assetId}]}});
  if(url===project+'/storage/v1/object/authenticated/gasbola-creative/'+projectId+'/'+assetId+'.png'){read++;return new Response(makePng(pixel),{headers:{'content-type':'image/png'}})}
  unexpected++;throw Error('Unexpected transport');
 };
 const h=handler(e,mock),run=async b=>{const res=await h(req(b));return {status:res.status,data:await res.json()}};
 a.equal((await run(body)).data.error,'AI_EXECUTION_DISABLED');a.equal(read,0);enabled=true;
 const first=await run(body);a.equal(first.status,200);a.equal(first.data.executionEnabled,false);a.equal(first.data.quote.creditUnits,4);a.equal(worker,0);a.doesNotMatch(JSON.stringify(first.data),/FAKE_|Bearer|https:/);
 const reserve={...body,op:'jerseyReservePilot',quote:first.data.quote,confirmed:true,transferConsent:true};
 a.equal((await run(reserve)).data.error,'AI_EXECUTION_DISABLED');pilot=true;
 a.equal((await run({...reserve,transferConsent:false})).data.error,'AI_CONFIRMATION_REQUIRED');
 price=381;a.equal((await run(reserve)).data.error,'AI_QUOTE_CHANGED');price=380;
 pixel=44;a.equal((await run(reserve)).data.error,'AI_QUOTE_CHANGED');pixel=33;
 revision=4;a.equal((await run(reserve)).data.error,'JERSEY_REFERENCE_STALE');revision=3;
 role='MATCH_ADMIN';a.equal((await run(reserve)).status,403);role='OWNER';
 changeDuring=true;policyReads=0;a.equal((await run(body)).data.error,'AI_QUOTE_CHANGED');changeDuring=false;
 a.equal(worker,0);a.equal((await run({...reserve,input:{...input,colors:'Merah'}})).data.error,'AI_QUOTE_CHANGED');
 const accepted=await run(reserve);a.equal(accepted.status,200);a.equal(accepted.data.state,'RESERVED');a.equal(accepted.data.canCancel,true);a.equal(accepted.data.providerTransferEnabled,false);a.equal((await run(reserve)).data.replayed,true);a.equal(worker,2);a.equal(unexpected,0);
});
