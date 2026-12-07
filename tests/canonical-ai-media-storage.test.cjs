'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const actor='19800000-0000-4000-8000-000000000001',requestId='69800000-0000-4000-8000-000000000001',project='https://vtguqdxzexxztocspakr.supabase.co',bucket='gasbola-ai-private';
const env={get:k=>({SUPABASE_URL:project,SUPABASE_SERVICE_ROLE_KEY:'FAKE_WORKER_KEY'})[k]};
const bytes=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,0]);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',x)),b=>b.toString(16).padStart(2,'0')).join('');
test('private store verifies bucket and exact immutable readback; never overwrites',async()=>{
 const {privateMediaStore}=await import('../supabase/functions/_shared/ai-media-storage.mjs');
 const digest=await hash(bytes),path='ai-private/'+actor+'/'+requestId+'/'+digest+'.png',args={path,bytes,mime:'image/png',digest};
 let saved=null,writes=0,publicBucket=false,corrupt=false;
 const fetcher=async(url,opt)=>{
  a.equal(opt.redirect,'error');a.equal(opt.headers.Authorization,'Bearer FAKE_WORKER_KEY');a.ok(url.startsWith(project+'/storage/v1/'));
  if(url===project+'/storage/v1/bucket/'+bucket)return Response.json({id:bucket,public:publicBucket,file_size_limit:8388608,allowed_mime_types:['image/png','image/jpeg','image/webp','video/mp4']});
  if(opt.method==='POST'){a.equal(url,project+'/storage/v1/object/'+bucket+'/'+path);a.equal(opt.headers['x-upsert'],'false');writes++;saved=Uint8Array.from(opt.body);return Response.json({Key:'ignored'})}
  a.equal(url,project+'/storage/v1/object/authenticated/'+bucket+'/'+path);
  return saved?new Response(corrupt?new Uint8Array(saved.length):saved,{status:200,headers:{'Content-Type':'image/png'}}):new Response(null,{status:404});
 };
 const s=privateMediaStore(env,fetcher,{actor,requestId,capability:'IMAGE'});
 a.deepEqual(await s.putImmutable(args),{verified:true,path,digest,mime:'image/png',bytes:bytes.length});
 await s.putImmutable(args);a.equal(writes,1);
 corrupt=true;await a.rejects(s.putImmutable(args));a.equal(writes,1);
 publicBucket=true;await a.rejects(s.putImmutable(args),/MEDIA_BUCKET_NOT_READY/);
 await a.rejects(s.putImmutable({...args,path:'../other'}));a.equal(writes,1);
});
