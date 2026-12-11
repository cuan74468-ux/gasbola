/* Candidate, default-off. Server validates pixels and strips image metadata before DB write. */
const ORIGIN='https://cuan74468-ux.github.io',PROJECT='https://vtguqdxzexxztocspakr.supabase.co',MAX=100000,MAX_DIM=640;
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)};
const headers={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin','Content-Type':'application/json'};
const reply=(d,status=200)=>new Response(JSON.stringify(d),{status,headers});
const base64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)};
async function bounded(stream,max){need(stream);const reader=stream.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let n=0,s='';try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;need(n<=max,'PAYLOAD_LIMIT');s+=decoder.decode(value,{stream:true})}return s+decoder.decode()}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}}
function canonicalBytes(s){
 need(typeof s==='string'&&s.length>=28&&s.length<=133336&&/^[A-Za-z0-9+/]+={0,2}$/.test(s),'INVALID_MEDIA');
 let b;try{b=Uint8Array.from(atob(s),x=>x.charCodeAt(0))}catch{throw Error('INVALID_MEDIA')}
 need(b.length>=20&&b.length<=MAX&&base64(b)===s&&b[0]===255&&b[1]===216&&b[b.length-2]===255&&b[b.length-1]===217,'INVALID_MEDIA');return b;
}
export function sanitizeGalleryJpeg(value,codec){
 const bytes=canonicalBytes(value);
 try{
  const decoded=codec.decode(bytes,{useTArray:true,formatAsRGBA:true,tolerantDecoding:false,maxResolutionInMP:.4096,maxMemoryUsageInMB:24});
  const {width,height,data}=decoded;
  need(Number.isSafeInteger(width)&&Number.isSafeInteger(height)&&width>0&&height>0&&width<=MAX_DIM&&height<=MAX_DIM&&data instanceof Uint8Array&&data.length===width*height*4,'INVALID_MEDIA');
  // Pass ONLY fresh pixels and dimensions, not EXIF, comments, profiles or original bytes.
  for(const quality of [75,60,45,30,20]){
   const result=codec.encode({data,width,height},quality),out=new Uint8Array(result.data);
   if(out.length<=MAX){const clean=base64(out);canonicalBytes(clean);return clean}
  }
 }catch{throw Error('INVALID_MEDIA')}
 throw Error('INVALID_MEDIA');
}
const verifiedClaims=(token,user)=>{try{const part=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');const d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(part),x=>x.charCodeAt(0))));need(d.sub===user.id&&uuid(d.session_id)&&d.role==='authenticated'&&d.is_anonymous!==true&&Number.isSafeInteger(d.exp)&&d.exp>Date.now()/1000,'AUTH_REQUIRED');return d}catch{throw Error('AUTH_REQUIRED')}};
export function handler(env,codec,fetcher=fetch){
 const call=async(url,options,max)=>{const r=await fetcher(url,{...options,redirect:'error',signal:AbortSignal.timeout(15000)});return {status:r.status,data:JSON.parse(await bounded(r.body,max))}};
 return async req=>{try{
  if(req.headers.get('origin')!==ORIGIN)return reply({error:'ORIGIN_DENIED'},403);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST')return reply({error:'METHOD_NOT_ALLOWED'},405);
  need(env.get('GASBOLA_GALLERY_UPLOAD_ENABLED')==='true','GALLERY_DISABLED');
  need(env.get('SUPABASE_URL')===PROJECT,'CONFIG_REQUIRED');
  const auth=req.headers.get('authorization')||'',pub=env.get('SUPABASE_ANON_KEY'),svc=env.get('SUPABASE_SERVICE_ROLE_KEY');
  need(/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(auth)&&auth.length<=8192,'AUTH_REQUIRED');need(pub&&svc,'CONFIG_REQUIRED');
  need((req.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()==='application/json');
  const body=JSON.parse(await bounded(req.body,136000));
  need(exact(body,['clubId','id','caption','jpeg'])&&uuid(body.clubId)&&uuid(body.id)&&typeof body.caption==='string'&&body.caption.length<=160);
  const userHeaders={apikey:pub,Authorization:auth};
  const who=await call(PROJECT+'/auth/v1/user',{method:'GET',headers:userHeaders},24000);
  need(who.status===200&&uuid(who.data?.id)&&who.data.is_anonymous===false,'AUTH_REQUIRED');
  const user=who.data,claims=verifiedClaims(auth.slice(7),user);
  const params=new URLSearchParams({select:'club_id,user_id,role,status',club_id:'eq.'+body.clubId,user_id:'eq.'+user.id,limit:'2'});
  const members=await call(PROJECT+'/rest/v1/club_memberships?'+params,{method:'GET',headers:userHeaders},8000);
  const m=members.data?.[0];need(members.status===200&&Array.isArray(members.data)&&members.data.length===1&&m.club_id===body.clubId&&m.user_id===user.id&&m.role==='OWNER'&&m.status==='APPROVED','FORBIDDEN');
  const jpeg=sanitizeGalleryJpeg(body.jpeg,codec);
  // Fixed worker RPC only. It independently checks the live session and canonical club membership.
  const saved=await call(PROJECT+'/rest/v1/rpc/store_validated_club_gallery',{method:'POST',headers:{apikey:svc,Authorization:'Bearer '+svc,'Content-Type':'application/json'},body:JSON.stringify({p_actor:user.id,p_session:claims.session_id,p_club:body.clubId,p_id:body.id,p_caption:body.caption,p_jpeg:jpeg})},1700000);
  const d=saved.data;need(saved.status===200&&d?.contract==='GASBOLA_CLUB_GALLERY_V1'&&d.clubId===body.clubId&&d.owner===true&&Array.isArray(d.rows)&&d.rows.length<=12&&d.rows.some(x=>x.id===body.id&&x.caption===body.caption&&x.jpeg===jpeg),'UPLOAD_UNCONFIRMED');
  return reply(d);
 }catch(e){const code=['GALLERY_DISABLED','CONFIG_REQUIRED','AUTH_REQUIRED','INVALID_INPUT','INVALID_MEDIA','PAYLOAD_LIMIT','FORBIDDEN','UPLOAD_UNCONFIRMED'].includes(e?.message)?e.message:'UPLOAD_UNCONFIRMED';return reply({error:code},code==='AUTH_REQUIRED'?401:['FORBIDDEN','GALLERY_DISABLED'].includes(code)?403:['INVALID_INPUT','INVALID_MEDIA','PAYLOAD_LIMIT'].includes(code)?400:503)}}
}
