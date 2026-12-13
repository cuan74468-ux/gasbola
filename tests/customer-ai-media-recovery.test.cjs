'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const actor='19700000-0000-4000-8000-000000000001',session='29700000-0000-4000-8000-000000000001',clubId='39700000-0000-4000-8000-000000000001',requestId='69700000-0000-4000-8000-000000000002',project='https://vtguqdxzexxztocspakr.supabase.co',bucket='gasbola-ai-private';
const identity={p_actor:actor,p_session:session},user={id:actor};
const raw={task:'identity.logo',clubId,input:{name:'Klub',colors:'Hijau',concept:'Minimal'},options:{aspect:'1:1'}};
const quote={contract:'GASBOLA_CUSTOMER_MEDIA_QUOTE_V1',actor,sessionId:session,task:raw.task,clubId,role:'OWNER',policyRevision:1,mediaRevision:2,estimatedIdr:100,creditUnits:7,model:'gpt-image-2',mode:'TEXT_IMAGE',resolution:'1k',dispatchEnabled:false,actualBillingVerified:false};
const flags=['GASBOLA_AI_CUSTOMER_MEDIA_RUN_ENABLED','GASBOLA_AI_CUSTOMER_MEDIA_QUOTE_ENABLED','GASBOLA_AI_EXECUTION_ENABLED','GASBOLA_AI_MEDIA_ENABLED','GASBOLA_AI_CUSTOMER_MEDIA_IMPORT_ENABLED','GASBOLA_AI_MEDIA_IMPORT_ENABLED','GASBOLA_AI_CUSTOMER_MEDIA_DOWNLOAD_ENABLED','GASBOLA_AI_MEDIA_DOWNLOAD_ENABLED'];
const envOf=(disabled=[])=>({get:k=>disabled.includes(k)?undefined:flags.includes(k)?'true':({SUPABASE_URL:project,SUPABASE_SERVICE_ROLE_KEY:'FAKE_WORKER_KEY',GASBOLA_AI_PRIMARY_PROVIDER:'AIPORT',GASBOLA_AI_PRIMARY_KEY:'aip_live_TEST_NOT_A_KEY'})[k]});
const bytes=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,0]);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',x)),b=>b.toString(16).padStart(2,'0')).join('');
test('customer gateway sends exactly one admitted production request and recovers an existing receipt after revocation',async()=>{
 const {customerMediaQuote,customerMediaOperation}=await import('../supabase/functions/_shared/ai-media-http.mjs');
 const digest=await hash(bytes),path='ai-private/'+actor+'/'+requestId+'/'+digest+'.png';
 let state='NOT_FOUND',paid=0,writes=0,signed=0,lease=null,stored=null,inputDigest=null,revoked=false,denyAfterSign=false;
 const env=envOf();
 const asset={actor,requestId,task:raw.task,clubId,capability:'IMAGE',path,digest,mime:'image/png',bytes:bytes.length};
 const status=()=>state==='NOT_FOUND'?{state}:{state,requestId,task:raw.task,clubId,capability:'IMAGE',estimatedIdr:100,canImport:state==='PENDING',assetReady:state==='IMPORTED'&&!revoked,reviewRequired:true,actualBillingVerified:false};
 const rpc=async(name,args,worker)=>{
  a.equal(worker,true);a.equal(args.p_actor,actor);a.ok(name.startsWith('customer_ai_media_'));
  if(name==='customer_ai_media_quote'){a.equal(args.p_session,session);a.equal(args.p_task,raw.task);a.equal(args.p_club,clubId);if(revoked)throw Error('FORBIDDEN');return quote}
  a.equal(args.p_request,requestId);
  if(name==='customer_ai_media_status'){a.equal(args.p_session,session);return status()}
  if(name==='customer_ai_media_reserve'){a.equal(args.p_session,session);a.equal(args.p_credit_units,7);inputDigest=args.p_digest;const replayed=state!=='NOT_FOUND';if(!replayed)state='RESERVED';return {state,requestId,replayed}}
  if(name==='customer_ai_media_claim'){a.equal(args.p_session,session);a.equal(args.p_digest,inputDigest);a.equal(state,'RESERVED');state='SUBMITTING';return {admitted:true,actor,requestId,clubId,task:raw.task,version:'1.0.0',inputDigest,mode:'TEXT_IMAGE',provider:'AIPORT_MEDIA',model:'gpt-image-2',resolution:'1k'}}
  if(name==='customer_ai_media_context'){a.equal(args.p_session,session);return {actor,requestId,sessionId:session,clubId,task:raw.task,version:'1.0.0',capability:'IMAGE',inputDigest,mode:'TEXT_IMAGE',model:'gpt-image-2',resolution:'1k'}}
  if(name==='customer_ai_media_asset'){a.equal(args.p_session,session);if(revoked)throw Error('FORBIDDEN');return asset}
  if(name==='customer_ai_media_transition'){
   if(args.p_action==='RECEIPT'){a.equal(args.p_data.providerJobId,'job_customer_test1');state='PENDING'}
   else if(args.p_action==='IMPORT_CLAIM'){a.equal(args.p_data.sessionId,session);lease=args.p_data.lease;state='IMPORTING';return {admitted:true,actor,requestId,providerJobId:'job_customer_test1',capability:'IMAGE',lease}}
   else if(args.p_action==='IMPORT_COMMIT'){a.deepEqual(args.p_data,{path,digest,mime:'image/png',bytes:bytes.length,lease});state='IMPORTED'}
   else throw Error('unexpected transition');
   return {state,actualBillingVerified:false};
  }
  throw Error('unexpected RPC '+name);
 };
 const fetcher=async(url,opt)=>{
  if(url==='https://aiport.id/v1/jobs/job_customer_test1'){a.equal(opt.method,'GET');return Response.json({job_id:'job_customer_test1',status:'done',result_url:'https://uploads.aiport.id/results/test.png'})}
  if(url==='https://uploads.aiport.id/results/test.png'){a.equal(opt.method,'GET');a.equal(opt.headers.Authorization,undefined);return new Response(bytes,{headers:{'Content-Type':'image/png'}})}
  if(url===project+'/storage/v1/bucket/'+bucket)return Response.json({id:bucket,public:false,file_size_limit:8388608,allowed_mime_types:['image/png','image/jpeg','image/webp','video/mp4']});
  if(url===project+'/storage/v1/object/authenticated/'+bucket+'/'+path)return stored?new Response(stored,{headers:{'Content-Type':'image/png'}}):new Response(null,{status:404});
  if(url===project+'/storage/v1/object/'+bucket+'/'+path){a.equal(opt.method,'POST');a.equal(opt.headers['x-upsert'],'false');writes++;stored=Uint8Array.from(opt.body);return Response.json({Key:'ignored'})}
  if(url===project+'/storage/v1/object/sign/'+bucket+'/'+path){signed++;a.equal(JSON.parse(opt.body).expiresIn,60);if(denyAfterSign)revoked=true;return Response.json({signedURL:'/object/sign/'+bucket+'/'+path+'?token=fixture.token'})}
  throw Error('unexpected fetch '+url);
 };
 const transport=async(url,opt)=>{a.equal(url,'https://aiport.id/v1/image/generate');a.equal(opt.method,'POST');paid++;return {status:202,body:JSON.stringify({job_id:'job_customer_test1',status:'pending'})}};
 const op=(body,e=env)=>customerMediaOperation({body,user,identity,rpc,env:e,fetcher,transport});
 const q=await customerMediaQuote({body:{op:'customerMediaQuote',...raw},user,identity,rpc,env});a.equal(q.dispatchEnabled,false);
 const run={op:'customerMediaRun',...raw,requestId,quote:q.quote,confirmed:true};
 await a.rejects(op(run,envOf(['GASBOLA_AI_CUSTOMER_MEDIA_DOWNLOAD_ENABLED'])),/AI_EXECUTION_DISABLED/);
 await a.rejects(op({...run,confirmed:false}),/AI_CONFIRMATION_REQUIRED/);
 await a.rejects(op({...run,quote:{...q.quote,creditUnits:1}}),/AI_QUOTE_CHANGED/);a.equal(paid,0);
 a.equal((await op(run)).state,'PENDING');a.equal((await op(run)).state,'PENDING');a.equal(paid,1);
 revoked=true;
 const recovered=await op({op:'customerMediaImport',requestId},envOf(['GASBOLA_AI_EXECUTION_ENABLED','GASBOLA_AI_CUSTOMER_MEDIA_RUN_ENABLED']));
 a.equal(recovered.state,'IMPORTED');a.equal(recovered.assetReady,false);a.equal(writes,1);a.equal(paid,1);
 await a.rejects(op({op:'customerMediaDownload',requestId}),/FORBIDDEN/);a.equal(signed,0);
 revoked=false;const d=await op({op:'customerMediaDownload',requestId});a.equal(d.expiresIn,60);a.equal(d.requestId,requestId);a.equal(signed,1);
 denyAfterSign=true;await a.rejects(op({op:'customerMediaDownload',requestId}),/FORBIDDEN/);a.equal(signed,2);
});
test('customer recovery gates deny before RPC; status cannot disclose provider receipt',async()=>{
 const {customerMediaOperation}=await import('../supabase/functions/_shared/ai-media-http.mjs');
 let calls=0;const rpc=async()=>{calls++;return {state:'NOT_FOUND',providerJobId:'job_should_not_leak'}};
 const op=(body,env)=>customerMediaOperation({body,user,identity,rpc,env,fetcher:async()=>{throw Error('unexpected fetch')},transport:async()=>{throw Error('unexpected dispatch')}});
 await a.rejects(op({op:'customerMediaImport',requestId},envOf(['GASBOLA_AI_CUSTOMER_MEDIA_IMPORT_ENABLED'])),/AI_EXECUTION_DISABLED/);
 await a.rejects(op({op:'customerMediaDownload',requestId},envOf(['GASBOLA_AI_CUSTOMER_MEDIA_DOWNLOAD_ENABLED'])),/AI_EXECUTION_DISABLED/);a.equal(calls,0);
 await a.rejects(op({op:'customerMediaStatus',requestId},envOf()),/AI_STATUS_UNCERTAIN/);
});
