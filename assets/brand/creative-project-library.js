/* Private Creative Studio library adapter. No provider, no public publishing, no localStorage. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GBCreativeProjectLibrary=api})(globalThis,function(){
'use strict';
const contract='GASBOLA_CREATIVE_PROJECT_V1',limit=524288;
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const rev=v=>Number.isSafeInteger(v)&&v>0&&v<2147483647;
const titleValid=v=>typeof v==='string'&&v.trim().length>=2&&v.length<=80;
const stable=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const same=(a,b)=>stable(a)===stable(b);
function pngBytes(src){
 if(typeof src!=='string'||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(src)||src.length>699100)throw Error('ASSET_SIZE_OR_FORMAT');
 const bytes=Uint8Array.from(atob(src.slice(22)),c=>c.charCodeAt(0));
 if(bytes.length<8||bytes.length>limit||![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))throw Error('ASSET_SIZE_OR_FORMAT');
 return bytes;
}
async function pngSource(blob){
 if(!blob||blob.type!=='image/png'||!Number.isInteger(blob.size)||blob.size<8||blob.size>limit)throw Error('INVALID_ASSET');
 const bytes=new Uint8Array(await blob.arrayBuffer());let b='';for(let i=0;i<bytes.length;i+=8192)b+=String.fromCharCode(...bytes.subarray(i,i+8192));
 const src='data:image/png;base64,'+btoa(b);pngBytes(src);return src;
}
function create({invoke,clubId=null,current=()=>true,validate,randomUUID=()=>crypto.randomUUID()}){
 if(typeof invoke!=='function'||typeof validate!=='function'||clubId!==null&&!uuid(clubId))throw Error('INVALID_SCOPE');
 let busy=false,known=null,links=new Map(),uncertain=null,blocked=false;
 const check=()=>{if(!current())throw Error('WORKSPACE_CHANGED')};
 const call=async(op,input={})=>{check();const r=await invoke({clubId,op,...input});check();return r};
 const exclusive=async fn=>{check();if(busy)throw Error('BUSY');busy=true;try{return await fn()}finally{busy=false}};
 function row(r,id){
  if(r?.contract!==contract||r.id!==id||r.clubId!==clubId||!uuid(r.id)||!rev(r.revision)||!titleValid(r.title)||r.publicationEnabled!==false||!Array.isArray(r.assets)||r.assets.length>8||new Set(r.assets.map(x=>x?.id)).size!==r.assets.length||r.assets.some(x=>!uuid(x?.id)||typeof x.retired!=='boolean'||x.path!==id+'/'+x.id+'.png'))throw Error('INVALID_PROJECT_RESPONSE');
  if(!r.document||r.document.demo!==false||!Array.isArray(r.document.layers)||r.document.layers.length>32)throw Error('INVALID_PROJECT_RESPONSE');
  for(const l of r.document.layers){if(l.type==='image'){if(!/^asset:[0-9a-f-]{36}$/.test(l.src)||!r.assets.some(a=>!a.retired&&'asset:'+a.id===l.src))throw Error('INVALID_ASSET_REFERENCE')}else if(l.src!=='')throw Error('INVALID_ASSET_REFERENCE')}
  return r;
 }
 async function get(id){if(!uuid(id))throw Error('INVALID_PROJECT');return row(await call('GET',{id}),id)}
 async function list(){return exclusive(async()=>{const r=await call('LIST');if(r?.contract!==contract||!Array.isArray(r.projects)||r.projects.length>8||new Set(r.projects.map(x=>x?.id)).size!==r.projects.length||r.projects.some(x=>!uuid(x?.id)||!rev(x.revision)||!titleValid(x.title)))throw Error('INVALID_PROJECT_LIST');return r.projects})}
 async function hydrate(id){const r=await get(id),mapping=new Map(),sources=new Map(),layers=[];for(const l of r.document.layers){if(l.type!=='image'){layers.push({...l});continue}const asset=l.src.slice(6);if(!sources.has(asset)){const src=await pngSource(await call('DOWNLOAD',{id,assetId:asset}));check();sources.set(asset,src);if(!mapping.has(src))mapping.set(src,asset)}layers.push({...l,src:sources.get(asset)})}const project=validate({...r.document,layers});const confirm=await get(id);if(!same(r,confirm))throw Error('STALE');return {row:r,mapping,view:{id,title:r.title,revision:r.revision,project,unusedAssets:r.assets.filter(a=>!r.document.layers.some(l=>l.src==='asset:'+a.id)).length}}}
 function bind(h){known=h.row;links=h.mapping;uncertain=null;blocked=false;return h.view}
 async function open(id,{prepare=null}={}){return exclusive(async()=>{
  if(prepare!==null&&typeof prepare!=='function')throw Error('INVALID_PROJECT');
  try{
   const h=await hydrate(id);
   if(prepare){await prepare(h.view.project);check();if(!same(h.row,await get(id)))throw Error('STALE')}
   return bind(h);
  }catch(e){if(known?.id===id)blocked=true;throw e}
 })}
 // A lost final SAVE response can be resolved without overwriting the local canvas.
 // Only an exact hydrated document and title match clears the uncertain marker.
 async function verifySaved(project,name){return exclusive(async()=>{
  if(!uncertain)throw Error('PROJECT_REFRESH_REQUIRED');
  if(!titleValid(name)||project?.demo!==false)throw Error('INVALID_PROJECT');
  const normalized=validate(project),h=await hydrate(uncertain);
  if(h.view.title!==name.trim()||!same(h.view.project,normalized))throw Error('PROJECT_DRAFT_DIFFERS');
  return bind(h);
 })}
 async function save(project,name,{asNew=false}={}){return exclusive(async()=>{
  if(uncertain||blocked&&!asNew)throw Error('PROJECT_REFRESH_REQUIRED');
  if(!titleValid(name)||project?.demo!==false)throw Error('INVALID_PROJECT');name=name.trim();const normalized=validate(project),unique=[...new Set(normalized.layers.filter(l=>l.type==='image').map(l=>l.src))];if(unique.length>8)throw Error('ASSET_QUOTA');
  const bytes=new Map(unique.map(src=>[src,pngBytes(src)]));let r=asNew?null:known,mapping=asNew?new Map():new Map(links);
  const id=r?.id||randomUUID();if(!uuid(id))throw Error('INVALID_PROJECT');
  // Check current revision before any writes; never silently merge another device's changes.
  if(r){const latest=await get(id);if(!same(r,latest)){blocked=true;throw Error('STALE')}const needed=unique.filter(src=>!mapping.has(src)).length;if(r.assets.length+needed>8)throw Error('ASSET_QUOTA')}
  let started=false;
  try{
   if(!r){started=true;r=row(await call('SAVE',{id,revision:0,title:name,document:{...normalized,layers:normalized.layers.filter(l=>l.type!=='image')}}),id);if(r.revision!==1)throw Error('INVALID_PROJECT_RESPONSE')}
   for(const src of unique){if(mapping.has(src))continue;const assetId=randomUUID();if(!uuid(assetId))throw Error('INVALID_ASSET');started=true;const prev=r.revision;r=row(await call('RESERVE',{id,revision:prev,assetId}),id);if(r.revision!==prev+1||!r.assets.some(a=>a.id===assetId&&!a.retired))throw Error('INVALID_ASSET_RESPONSE');await call('UPLOAD',{id,assetId,blob:new Blob([bytes.get(src)],{type:'image/png'})});mapping.set(src,assetId)}
   const document={...normalized,layers:normalized.layers.map(l=>l.type==='image'?{...l,src:'asset:'+mapping.get(l.src)}:l)};
   // The server returns the normalized JSON, then the independent GET must agree exactly.
   started=true;const prev=r.revision;r=row(await call('SAVE',{id,revision:prev,title:name,document}),id);if(r.revision!==prev+1||r.title!==name||!same(r.document,document))throw Error('PROJECT_SAVE_NOT_VERIFIED');
   const confirmed=await get(id);if(!same(r,confirmed))throw Error('PROJECT_SAVE_NOT_VERIFIED');known=confirmed;links=mapping;blocked=false;return {id,title:name,revision:confirmed.revision,unusedAssets:confirmed.assets.filter(a=>!document.layers.some(l=>l.src==='asset:'+a.id)).length};
  }catch(e){if(started){uncertain=id;const err=Error('PROJECT_REFRESH_REQUIRED');err.projectId=id;throw err}throw e}
 })}
 async function cleanup(){return exclusive(async()=>{if(uncertain||blocked||!known)throw Error('PROJECT_REFRESH_REQUIRED');const id=known.id;let r=await get(id);if(!same(r,known)){blocked=true;throw Error('STALE')}let started=false;try{for(const a of r.assets.filter(a=>!r.document.layers.some(l=>l.src==='asset:'+a.id))){if(!a.retired){started=true;r=row(await call('RETIRE',{id,revision:r.revision,assetId:a.id}),id)}started=true;await call('REMOVE',{id,assetId:a.id});r=row(await call('RELEASE',{id,revision:r.revision,assetId:a.id}),id)}const confirmed=await get(id);if(!same(r,confirmed))throw Error('PROJECT_SAVE_NOT_VERIFIED');known=confirmed;links=new Map([...links].filter(([,asset])=>confirmed.assets.some(a=>a.id===asset&&!a.retired)));return {id,revision:confirmed.revision}}catch(e){if(started){uncertain=id;throw Error('PROJECT_REFRESH_REQUIRED')}throw e}})}
 async function remove(){return exclusive(async()=>{if(uncertain||blocked||!known)throw Error('PROJECT_REFRESH_REQUIRED');const id=known.id;const r=await get(id);if(!same(r,known)){blocked=true;throw Error('STALE')}if(r.assets.length)throw Error('ASSETS_REMAIN');try{const deleted=await call('DELETE',{id,revision:r.revision});if(deleted?.contract!==contract||deleted.id!==id||deleted.deleted!==true)throw Error('PROJECT_DELETE_NOT_VERIFIED');const list=await call('LIST');if(list?.contract!==contract||!Array.isArray(list.projects)||list.projects.some(p=>p.id===id))throw Error('PROJECT_DELETE_NOT_VERIFIED');known=null;links.clear();return true}catch(e){uncertain=id;throw Error('PROJECT_REFRESH_REQUIRED')}})}
 async function jerseyReferences(){return exclusive(async()=>{
  if(!clubId||uncertain||blocked||!known||!known.title.startsWith('Jersey · Referensi '))throw Error('PROJECT_REFRESH_REQUIRED');
  const row=await get(known.id);if(!same(row,known)){blocked=true;throw Error('STALE')}
  const roles=['CLUB_CREST','SPONSOR_LOGO','DESIGN_REFERENCE'],seen=new Set(),assets=new Set(),references=[];
  for(const l of row.document.layers){const role=roles.find(k=>l.id==='jersey-'+k&&l.name==='JERSEY_REF:'+k);if(l.type!=='image'||!role||seen.has(role))throw Error('INVALID_ASSET_REFERENCE');const assetId=l.src.slice(6);if(assets.has(assetId)||!row.assets.some(a=>a.id===assetId&&!a.retired))throw Error('INVALID_ASSET_REFERENCE');seen.add(role);assets.add(assetId);references.push({role,projectId:row.id,revision:row.revision,assetId,consent:true})}
  if(!seen.has('CLUB_CREST'))throw Error('INVALID_ASSET_REFERENCE');return references.sort((a,b)=>roles.indexOf(a.role)-roles.indexOf(b.role));
 })}
 async function playerPhotoReference(){return exclusive(async()=>{
  if(clubId!==null||uncertain||blocked||!known||!known.title.startsWith('Foto pemain · Referensi '))throw Error('PROJECT_REFRESH_REQUIRED');
  const row=await get(known.id);if(!same(row,known)){blocked=true;throw Error('STALE')}
  const layers=row.document.layers;
  if(layers.length!==1||layers[0].id!=='player-photo-reference'||layers[0].name!=='PHOTO_REF:SELF'||layers[0].type!=='image')throw Error('INVALID_ASSET_REFERENCE');
  const assetId=layers[0].src.slice(6);if(!row.assets.some(a=>a.id===assetId&&!a.retired))throw Error('INVALID_ASSET_REFERENCE');
  return {projectId:row.id,revision:row.revision,assetId,selfConsent:true};
 })}
 return Object.freeze({list,open,verifySaved,save,cleanup,remove,jerseyReferences,playerPhotoReference,status:()=>({id:known?.id??null,title:known?.title??null,revision:known?.revision??null,uncertain,blocked,busy})});
}
return Object.freeze({create,pngBytes,pngSource});
});
