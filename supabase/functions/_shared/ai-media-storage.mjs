/* Server-only private media storage adapter; no bucket creation or public URLs. */
import {mediaType} from './aiport-media.mjs';
const PROJECT='https://vtguqdxzexxztocspakr.supabase.co',BUCKET='gasbola-ai-private',MAX=8388608;
const need=(v,c='MEDIA_STORAGE_UNVERIFIED')=>{if(!v)throw Error(c)};
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
const MIME=['image/png','image/jpeg','image/webp','video/mp4'];
async function readBounded(res,max){
 need(res.body);const size=res.headers.get('content-length');if(size!==null)need(/^[0-9]+$/.test(size)&&Number(size)<=max);
 const reader=res.body.getReader(),chunks=[];let n=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;need(n<=max);chunks.push(value)}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 const bytes=new Uint8Array(n);let i=0;for(const c of chunks){bytes.set(c,i);i+=c.byteLength}return bytes;
}
export function privateMediaStore(env,fetcher,{actor,requestId,capability}){
 need(env.get('SUPABASE_URL')===PROJECT&&uuid(actor)&&uuid(requestId)&&['IMAGE','VIDEO'].includes(capability));
 const svc=env.get('SUPABASE_SERVICE_ROLE_KEY');need(typeof svc==='string'&&svc.length>8&&svc.length<=8192&&!/[\r\n]/.test(svc));
 const auth={apikey:svc,Authorization:'Bearer '+svc};
 const request=(suffix,init={})=>fetcher(PROJECT+'/storage/v1/'+suffix,{...init,headers:{...auth,...init.headers},redirect:'error',signal:AbortSignal.timeout(25000)});
 async function ensureBucket(){
  const r=await request('bucket/'+BUCKET,{method:'GET'});need(r.status===200);
  const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await readBounded(r,4096)));
  need(b.id===BUCKET&&b.public===false&&Number.isSafeInteger(b.file_size_limit)&&b.file_size_limit===MAX&&Array.isArray(b.allowed_mime_types)&&b.allowed_mime_types.length===MIME.length&&new Set(b.allowed_mime_types).size===MIME.length&&MIME.every(m=>b.allowed_mime_types.includes(m)),'MEDIA_BUCKET_NOT_READY');
 }
 return Object.freeze({
  checkReady:ensureBucket,
  async signDownload({path,digest,mime,bytes}){
   const ext=({'image/png':'png','image/jpeg':'jpg','image/webp':'webp','video/mp4':'mp4'})[mime];
   need(sha(digest)&&ext&&(capability==='VIDEO'?ext==='mp4':ext!=='mp4')&&Number.isSafeInteger(bytes)&&bytes>=12&&bytes<=MAX&&path==='ai-private/'+actor+'/'+requestId+'/'+digest+'.'+ext);
   await ensureBucket();
   const r=await request('object/sign/'+BUCKET+'/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expiresIn:60})});need(r.status===200);
   const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await readBounded(r,4096)));
   need(typeof data.signedURL==='string'&&data.signedURL.length<=4096);
   // Storage REST response is relative to /storage/v1. Reject alternate origin/path.
   const relative='/object/sign/'+BUCKET+'/'+path;
   const u=new URL(PROJECT+'/storage/v1'+data.signedURL);
   need(data.signedURL.startsWith(relative+'?')&&u.origin===PROJECT&&u.pathname==='/storage/v1'+relative&&u.searchParams.size===1&&typeof u.searchParams.get('token')==='string'&&/^[A-Za-z0-9_.-]+$/.test(u.searchParams.get('token'))&&!u.hash);
   u.searchParams.set('download','gasbola-'+requestId+'.'+ext);
   return {url:u.href,expiresIn:60,mime};
  },
  async putImmutable({path,bytes,mime,digest}){
   need(sha(digest)&&bytes instanceof Uint8Array&&bytes.length>=12&&bytes.length<=MAX);
   const ext=mediaType(bytes,mime,capability);
   need(path==='ai-private/'+actor+'/'+requestId+'/'+digest+'.'+ext&&await hash(bytes)===digest);
   await ensureBucket();
   const object=BUCKET+'/'+path;
   // Never overwrite. If an earlier attempt already uploaded the identical object,
   // readback verifies it instead of performing a second upload.
   let read=await request('object/authenticated/'+object,{method:'GET',headers:{'Cache-Control':'no-cache'}});
   if(read.status===404){
    const write=await request('object/'+object,{method:'POST',headers:{'Content-Type':mime,'Cache-Control':'no-store','x-upsert':'false'},body:bytes});
    if(write.body)await write.body.cancel().catch(()=>{});
    // Any conflict or ambiguous HTTP response is accepted only with exact readback.
    read=await request('object/authenticated/'+object,{method:'GET',headers:{'Cache-Control':'no-cache'}});
   }
   need(read.status===200);
   const actualMime=(read.headers.get('content-type')||'').split(';')[0].trim().toLowerCase(),actual=await readBounded(read,MAX);
   need(actualMime===mime&&actual.byteLength===bytes.byteLength&&await hash(actual)===digest);
   return {verified:true,path,digest,mime,bytes:actual.byteLength};
  }
 });
}
