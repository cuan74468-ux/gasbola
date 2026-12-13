'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const actor='19800000-0000-4000-8000-000000000001',sessionId='29800000-0000-4000-8000-000000000001',requestId='69800000-0000-4000-8000-000000000001',clubId='39800000-0000-4000-8000-000000000001',project='https://vtguqdxzexxztocspakr.supabase.co';
const raw={task:'identity.logo',clubId,input:{name:'Klub',colors:'Hijau',concept:'Minimal'},options:{aspect:'4:5'}};
test('media quote and confirmed run share one gateway, durable claim and no repeat submission',async()=>{
 const {mediaOperation}=await import('../supabase/functions/_shared/ai-media-http.mjs');
 let state='NOT_FOUND',paid=0,rev=1,digest,deny=false,off=false;
 const env={get:k=>({SUPABASE_URL:project,SUPABASE_SERVICE_ROLE_KEY:'FAKE_WORKER_KEY',GASBOLA_AI_PRIMARY_KEY:'aip_live_TEST_NOT_A_KEY',GASBOLA_AI_PRIMARY_PROVIDER:'AIPORT',GASBOLA_AI_EXECUTION_ENABLED:'true',GASBOLA_AI_MEDIA_ENABLED:off?'false':'true'})[k]};
 const rpc=async(name,args,worker)=>{
  if(name==='quote_ai_media_job'){a.equal(worker,undefined);if(deny)throw Error('FORBIDDEN');return {contract:'GASBOLA_MEDIA_QUOTE_V1',actor,sessionId,task:raw.task,clubId,role:'OWNER',policyRevision:1,mediaRevision:rev,estimatedIdr:100,creditUnits:7,model:'gpt-image-2',mode:'TEXT_IMAGE',resolution:'1k'}}
  if(name==='get_ai_media_job'){a.equal(worker,undefined);return state==='NOT_FOUND'?{state}:{state,requestId,task:raw.task,clubId,capability:'IMAGE',estimatedIdr:100,canImport:state==='PENDING',assetReady:false,reviewRequired:true,actualBillingVerified:false}}
  a.equal(worker,true);a.equal(args.p_actor,actor);a.equal(args.p_request,requestId);
  if(name==='reserve_ai_media_job'){a.equal(args.p_credit_units,7);digest=args.p_digest;const replayed=state!=='NOT_FOUND';if(!replayed)state='RESERVED';return {state,requestId,replayed}}
  if(name==='claim_ai_media_job'){a.equal(args.p_digest,digest);state='SUBMITTING';return {admitted:true,actor,requestId,clubId,task:raw.task,version:'1.0.0',inputDigest:digest,provider:'AIPORT_MEDIA',model:'gpt-image-2',mode:'TEXT_IMAGE',resolution:'1k'}}
  if(name==='transition_ai_media_job'){a.equal(args.p_action,'RECEIPT');state='PENDING';return {state,actualBillingVerified:false}}
  throw Error('unexpected RPC');
 };
 const fetcher=async(url,opts)=>{a.equal(url,project+'/storage/v1/bucket/gasbola-ai-private');a.equal(opts.method,'GET');return Response.json({id:'gasbola-ai-private',public:false,file_size_limit:8388608,allowed_mime_types:['image/png','image/jpeg','image/webp','video/mp4']})};
 const transport=async(url,opts)=>{a.equal(url,'https://aiport.id/v1/image/generate');a.equal(JSON.parse(opts.body).aspect_ratio,'4:5');paid++;return {status:202,body:JSON.stringify({job_id:'job_test1234',status:'pending'})}};
 const op=body=>mediaOperation({body,user:{id:actor},rpc,env,fetcher,transport});
 const q=await op({op:'mediaQuote',...raw});a.equal(q.quote.estimatedIdr,100);a.equal(q.quote.creditUnits,7);a.equal(paid,0);
 const run={op:'mediaRun',...raw,requestId,quote:q.quote,confirmed:true};
 await a.rejects(op({...run,confirmed:false}),/AI_CONFIRMATION_REQUIRED/);rev=2;await a.rejects(op(run),/AI_QUOTE_CHANGED/);rev=1;a.equal(paid,0);
 a.equal((await op(run)).state,'PENDING');a.equal((await op(run)).state,'PENDING');a.equal(paid,1);
 off=true;a.equal((await op({op:'mediaStatus',requestId})).state,'PENDING');await a.rejects(op({op:'mediaQuote',...raw}),/AI_EXECUTION_DISABLED/);
 off=false;deny=true;await a.rejects(op({op:'mediaQuote',...raw}),/FORBIDDEN/);a.equal(paid,1);
 await a.rejects(op({op:'mediaQuote',...raw,task:'identity.photo'}),/CONTEXT_OR_CONNECTOR_NOT_READY/);
});

test('media signed download has an independent default-off gate before RPC or storage calls',async()=>{
 const {mediaOperation}=await import('../supabase/functions/_shared/ai-media-http.mjs');
 let calls=0;const deny=async()=>{calls++;throw Error('unexpected network')};
 for(const value of [undefined,'false','TRUE'])await a.rejects(mediaOperation({body:{op:'mediaDownload',requestId},user:{id:actor},env:{get:k=>k==='GASBOLA_AI_MEDIA_DOWNLOAD_ENABLED'?value:undefined},rpc:deny,fetcher:deny,transport:deny}),/AI_EXECUTION_DISABLED/);
 a.equal(calls,0);
});

test('dedicated media dispatch is independently default-off and strictly fixed to the approved pilot formats',async()=>{
 const {mediaOperation}=await import('../supabase/functions/_shared/ai-media-http.mjs');
 let calls=0;const deny=async()=>{calls++;throw Error('unexpected network')};
 const env=enabled=>({get:k=>k==='GASBOLA_AI_GUIDED_MEDIA_RUN_ENABLED'?enabled:undefined});
 const body={op:'guidedMediaRun',...raw,requestId,quote:{},confirmed:true};
 const run=(b,enabled)=>mediaOperation({body:b,user:{id:actor},env:env(enabled),rpc:deny,fetcher:deny,transport:deny});
 await a.rejects(run(body,undefined),/AI_EXECUTION_DISABLED/);
 await a.rejects(run(body,'true'),/INVALID_INPUT/); // 4:5 is not the dedicated logo format
 await a.rejects(run({...body,task:'identity.jersey'},'true'),/CONTEXT_OR_CONNECTOR_NOT_READY/);
 await a.rejects(run({...body,options:{aspect:'1:1'}},'true'),/AI_EXECUTION_DISABLED/); // original gates still required
 a.equal(calls,0);
});
