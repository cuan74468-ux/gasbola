'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const actor='19400000-0000-4000-8000-000000000001',sessionId='29400000-0000-4000-8000-000000000001',requestId='79400000-0000-4000-8000-000000000001';
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const enc=new TextEncoder();
test('photo provider only transfers exact sanitized bytes after a single durable claim',async()=>{
 const {submitPlayerPhoto}=await import('../supabase/functions/_shared/player-photo-provider.mjs'),{playerPhotoLockedPrompt}=await import('../supabase/functions/_shared/player-photo-skill.mjs');
 const bytes=Uint8Array.of(1,2,3,4),brief={style:'SPORTS_STUDIO',background:'NEUTRAL_LIGHT',lighting:'SOFT_STUDIO'};
 const c={actor,sessionId,requestId,task:'identity.photo',version:'1.0.0',promptVersion:'PHOTO_SELF_PORTRAIT_V1',aspect:'1:1',brief,promptDigest:await sha(enc.encode(playerPhotoLockedPrompt(brief))),manifestDigest:'b'.repeat(64),reference:{role:'SELF_PORTRAIT',sanitizedBytes:bytes.length,sanitizedDigest:await sha(bytes)},mode:'EDIT_IMAGE',model:'gpt-image-2-img2img',resolution:'1k'};
 const inputDigest=await sha(enc.encode(JSON.stringify(c))),consent={confirmed:true},env={get:k=>k==='GASBOLA_AI_PRIMARY_KEY'?'aip_live_TEST_NOT_A_KEY':k==='GASBOLA_AI_PRIMARY_PROVIDER'?'AIPORT':'true'};
 let claimed=false,calls=[],requests=[],unknown=false;
 const rpc=async(name,args,worker)=>{a.equal(worker,true);a.equal(args.p_actor,actor);a.equal(args.p_request,requestId);calls.push(name);if(name==='customer_ai_photo_claim'){a.equal(args.p_canonical,JSON.stringify(c));if(claimed)return {admitted:false,state:'PENDING'};claimed=true;return {admitted:true,actor,clubId:null,sessionId,requestId,task:c.task,version:c.version,inputDigest,manifestDigest:c.manifestDigest,mode:c.mode,provider:'AIPORT_MEDIA',model:c.model,resolution:c.resolution}}a.equal(name,'customer_ai_media_transition');if(args.p_action==='UNKNOWN'){unknown=true;return {state:'UNKNOWN',actualBillingVerified:false}}a.equal(args.p_action,'RECEIPT');a.equal(args.p_data.providerJobId,'job_photo_test1');return {state:'PENDING',actualBillingVerified:false}};
 const transport=async(url,opt)=>{a.equal(claimed,true);requests.push(url);a.equal(opt.method,'POST');if(url.endsWith('/upload')){a.deepEqual(new Uint8Array(await opt.body.get('file').arrayBuffer()),bytes);return {status:200,body:JSON.stringify({type:'image',url:'https://uploads.aiport.id/uploads/photo.png'})}}a.equal(url,'https://aiport.id/v1/image/img2img');const b=JSON.parse(opt.body);a.equal(b.aspect_ratio,'1:1');a.equal(b.prompt,playerPhotoLockedPrompt(brief));a.deepEqual(b.images,['https://uploads.aiport.id/uploads/photo.png']);return {status:202,body:JSON.stringify({job_id:'job_photo_test1',status:'pending'})}};
 const opts={canonical:c,inputDigest,consent,bytes,env,rpc,transport};
 await a.rejects(submitPlayerPhoto({...opts,bytes:Uint8Array.of(1,2,3,9)}));a.equal(calls.length,0);
 a.equal((await submitPlayerPhoto(opts)).state,'PENDING');a.equal(requests.length,2);
 a.equal((await submitPlayerPhoto(opts)).replayed,true);a.equal(requests.length,2);
 claimed=false;const result=await submitPlayerPhoto({...opts,transport:async()=>{throw Error('ambiguous transfer')}});a.equal(result.state,'UNKNOWN');a.equal(unknown,true);
});
