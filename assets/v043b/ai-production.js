/* Shared GASBOLA AI production composer. No keys, prompts, arbitrary endpoints or automatic paid retry. */
(function(root){'use strict';
const need=(v)=>{if(!v)throw Error('INVALID_RESPONSE')};
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const plain=x=>!!(x&&typeof x==='object'&&!Array.isArray(x));
const validCatalog=x=>plain(x)&&Array.isArray(x.skills)&&x.skills.length===32&&x.pilotOnly===true&&new Set(x.skills.map(s=>s.id)).size===32&&x.skills.every(s=>plain(s)&&typeof s.id==='string'&&/^[a-zA-Z.]{3,80}$/.test(s.id)&&typeof s.label==='string'&&s.label.length<=120&&['TEXT','IMAGE','VIDEO'].includes(s.capability)&&['SELF','CLUB','OWNER','FINANCE'].includes(s.scope)&&['TEXT_PILOT_CANDIDATE','BLOCKED_PENDING_ADAPTER'].includes(s.execution)&&Array.isArray(s.fields)&&s.fields.length<=20&&s.fields.every(f=>plain(f)&&typeof f.key==='string'&&/^[a-zA-Z][a-zA-Z0-9]{0,59}$/.test(f.key)&&Number.isInteger(f.max)&&f.max>=1&&f.max<=6000&&typeof f.required==='boolean'));
const validQuote=x=>plain(x)&&x.estimatedOnly===true&&x.actualBillingVerified===false&&x.reviewRequired===true&&plain(x.quote)&&Object.keys(x.quote).sort().join(',')==='creditUnits,estimatedIdr,inputDigest,model,policyRevision,provider,providerRevision'&&Number.isSafeInteger(x.quote.creditUnits)&&x.quote.creditUnits>=0&&x.quote.creditUnits<=100000&&/^[a-f0-9]{64}$/.test(x.quote.inputDigest)&&Number.isSafeInteger(x.quote.estimatedIdr)&&x.quote.estimatedIdr>0&&Number.isSafeInteger(x.quote.policyRevision)&&Number.isSafeInteger(x.quote.providerRevision)&&typeof x.quote.provider==='string'&&typeof x.quote.model==='string';
const validStatus=(x,id,skill,club)=>plain(x)&&((x.status==='NOT_FOUND'&&Object.keys(x).length===1)||(x.requestId===id&&x.task===skill&&x.clubId===club&&x.actualBillingVerified===false&&x.reviewRequired===true&&['RESERVED','RUNNING','UNKNOWN','SUCCEEDED','CANCELLED'].includes(x.status)&&(x.status==='SUCCEEDED'?plain(x.output)&&x.output.task===skill&&x.output.reviewRequired===true&&plain(x.output.sections)&&Object.keys(x.output.sections).length<=20&&Object.values(x.output.sections).every(v=>typeof v==='string'&&v.length<=12000):x.output===null)));
const validHistory=(h,s,c)=>plain(h)&&h.actualBillingVerified===false&&Array.isArray(h.jobs)&&h.jobs.length<=20&&new Set(h.jobs.map(j=>j?.requestId)).size===h.jobs.length&&h.jobs.every(j=>plain(j)&&Object.keys(j).sort().join(',')==='clubId,createdAt,estimatedIdr,requestId,status,task'&&uuid(j.requestId)&&j.task===s&&j.clubId===c&&['RESERVED','RUNNING','SUCCEEDED','UNKNOWN','CANCELLED'].includes(j.status)&&Number.isSafeInteger(j.estimatedIdr)&&j.estimatedIdr>0&&typeof j.createdAt==='string'&&Number.isFinite(Date.parse(j.createdAt)));
const mediaTasks=['identity.logo','identity.jersey','recruitment.poster','media.poster','media.video'];
const mediaStates=['RESERVED','SUBMITTING','UNKNOWN','PENDING','PROCESSING','IMPORTING','PROVIDER_FAILED','IMPORTED','CANCELLED'];
const mediaAllowed=(catalog,s)=>Array.isArray(catalog.mediaPilotTasks)&&catalog.mediaPilotTasks.length<=5&&catalog.mediaPilotTasks.every(x=>mediaTasks.includes(x))&&catalog.mediaPilotTasks.includes(s.id)&&mediaTasks.includes(s.id)&&s.capability!=='TEXT';
const validMediaQuote=x=>plain(x)&&x.estimatedOnly===true&&x.actualBillingVerified===false&&x.reviewRequired===true&&plain(x.quote)&&Object.keys(x.quote).sort().join(',')==='creditUnits,estimatedIdr,inputDigest,mediaRevision,mode,model,policyRevision,resolution'&&Number.isSafeInteger(x.quote.creditUnits)&&x.quote.creditUnits>=0&&x.quote.creditUnits<=100000&&/^[a-f0-9]{64}$/.test(x.quote.inputDigest)&&Number.isSafeInteger(x.quote.estimatedIdr)&&x.quote.estimatedIdr>0&&Number.isSafeInteger(x.quote.policyRevision)&&x.quote.policyRevision>=0&&Number.isSafeInteger(x.quote.mediaRevision)&&x.quote.mediaRevision>=0&&((x.quote.mode==='TEXT_IMAGE'&&x.quote.model==='gpt-image-2'&&x.quote.resolution==='1k')||(x.quote.mode==='TEXT_VIDEO'&&x.quote.model==='seedance-2.0-fast'&&x.quote.resolution==='720p'));
const validMediaStatus=(x,id,skill,club)=>plain(x)&&((x.state==='NOT_FOUND'&&Object.keys(x).length===1)||(x.requestId===id&&x.task===skill&&x.clubId===club&&x.actualBillingVerified===false&&x.reviewRequired===true&&mediaStates.includes(x.state)&&['IMAGE','VIDEO'].includes(x.capability)&&Number.isSafeInteger(x.estimatedIdr)&&x.estimatedIdr>0&&typeof x.canImport==='boolean'&&x.assetReady===(x.state==='IMPORTED')&&(!x.canImport||['PENDING','PROCESSING','IMPORTING'].includes(x.state))));
const validMediaHistory=(h,s,c)=>plain(h)&&h.actualBillingVerified===false&&Array.isArray(h.jobs)&&h.jobs.length<=20&&new Set(h.jobs.map(j=>j?.requestId)).size===h.jobs.length&&h.jobs.every(j=>plain(j)&&Object.keys(j).sort().join(',')==='clubId,createdAt,estimatedIdr,requestId,state,task'&&uuid(j.requestId)&&j.task===s&&j.clubId===c&&mediaStates.includes(j.state)&&Number.isSafeInteger(j.estimatedIdr)&&j.estimatedIdr>0&&typeof j.createdAt==='string'&&Number.isFinite(Date.parse(j.createdAt)));
function validDownload(x,id){
 if(!plain(x)||x.requestId!==id||x.expiresIn!==60||x.reviewRequired!==true||typeof x.url!=='string'||x.url.length>4096)return false;
 try{const u=new URL(x.url);return u.origin==='https://vtguqdxzexxztocspakr.supabase.co'&&!u.username&&!u.password&&!u.hash&&/^\/storage\/v1\/object\/sign\/gasbola-ai-private\/ai-private\/[a-f0-9-]{36}\/[a-f0-9-]{36}\/[a-f0-9]{64}\.(png|jpg|webp|mp4)$/.test(u.pathname)&&u.pathname.split('/').at(-2)===id&&u.searchParams.size===2&&/^[A-Za-z0-9_.-]+$/.test(u.searchParams.get('token')||'')&&u.searchParams.get('download')==='gasbola-'+id+'.'+u.pathname.split('.').at(-1)}catch{return false}
}
function transferable(task,sections){
 if(!plain(sections))return null;
 if(task==='media.caption'||task==='recruitment.caption')return typeof sections.caption==='string'?{caption:sections.caption}:null;
 if(task==='identity.playerBio')return typeof sections.bio==='string'?{bio:sections.bio}:null;
 if(task==='sponsor.proposal'&&['objectives','benefits','deliverables','terms','nextSteps'].every(k=>typeof sections[k]==='string'))return {purpose:sections.objectives,benefits:sections.benefits,deliverables:sections.deliverables,terms:[sections.terms,sections.nextSteps].filter(Boolean).join('\n\n')};
 return null;
}
async function verifiedAsset(d,id,capability,fetcher=fetch){
 need(validDownload(d,id));const name=new URL(d.url).pathname.split('/').at(-1),ext=name.split('.').at(-1),mime=({png:'image/png',jpg:'image/jpeg',webp:'image/webp',mp4:'video/mp4'})[ext];
 need(capability==='IMAGE'&&mime.startsWith('image/')||capability==='VIDEO'&&mime==='video/mp4');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000),limit=8*1024*1024;
 try{
  const r=await fetcher(d.url,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
  need(r.ok&&r.headers.get('content-type')?.split(';')[0].trim().toLowerCase()===mime&&r.body);
  const declared=r.headers.get('content-length');if(declared!==null)need(/^\d+$/.test(declared)&&Number(declared)>0&&Number(declared)<=limit);
  const reader=r.body.getReader(),parts=[];let total=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();throw Error('ASSET_TOO_LARGE')}parts.push(value)}}finally{reader.releaseLock()}
  need(total>0&&(declared===null||total===Number(declared)));const bytes=new Uint8Array(total);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.byteLength}
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');need(name===digest+'.'+ext);
  const h=String.fromCharCode(...bytes.slice(0,12));need(ext==='png'?h.startsWith('\x89PNG\r\n\x1a\n'):ext==='jpg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:ext==='webp'?h.startsWith('RIFF')&&h.slice(8,12)==='WEBP':h.slice(4,8)==='ftyp');
  return new File([bytes],'gasbola-'+id+'.'+ext,{type:mime});
 }finally{clearTimeout(timer)}
}
// Guided editor task routing is UX only. The gateway alone resolves locked skills and authorization.
async function jerseyPortraits(file){
 need(file instanceof Blob&&['image/png','image/jpeg','image/webp'].includes(file.type)&&file.size>0&&file.size<=8*1024*1024);
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  const w=image.naturalWidth,h=image.naturalHeight;need(w>=640&&h>=360&&w*h<=20000000&&Math.abs(w/h-16/9)<=0.06);
  const mid=Math.floor(w/2),out={};
  for(const [name,x,sw] of [['front',0,mid],['back',mid,w-mid]]){
   const canvas=document.createElement('canvas');canvas.width=800;canvas.height=1000;
   const ctx=canvas.getContext('2d');need(ctx);ctx.fillStyle='#f6f6f4';ctx.fillRect(0,0,800,1000);
   const scale=Math.min(760/sw,950/h,1),dw=Math.max(1,Math.round(sw*scale)),dh=Math.max(1,Math.round(h*scale));
   ctx.drawImage(image,x,0,sw,h,Math.round((800-dw)/2),Math.round((1000-dh)/2),dw,dh);
   let blob=null;for(const q of [.94,.86,.76,.64]){const b=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',q));if(b?.type==='image/webp'&&b.size>=20&&b.size<=1572864){blob=b;break}}
   need(blob);out[name]=new File([blob],'gasbola-jersey-'+name+'.webp',{type:'image/webp'});
  }
  return Object.freeze(out);
 }finally{URL.revokeObjectURL(url)}
}
// Local review only. Keep browser processing, customer media and private receipts separate.
function inspectSilentMP4(bytes){
 const fail=()=>{throw Error('Gunakan MP4 720 × 1280, 6 detik, satu jalur video tanpa audio.')};
 if(!(bytes instanceof Uint8Array)||bytes.length>8388608||bytes.length<64)fail();
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),u=i=>view.getUint32(i);
 const type=i=>String.fromCharCode(...bytes.subarray(i,i+4));
 function boxes(start,end){
  const list=[];
  while(start<end){
   if(end-start<8||list.length>=1024)fail();
   const size=u(start);if(size<8||size>end-start)fail();
   list.push({tag:type(start+4),p:start+8,end:start+size});start+=size;
  }
  return list;
 }
 function one(list,name,min=0){
  const selected=list.filter(b=>b.tag===name);
  if(selected.length!==1||selected[0].end-selected[0].p<min)fail();
  return selected[0];
 }
 const children=(list,name)=>{const b=one(list,name);return boxes(b.p,b.end)};
 const top=boxes(0,bytes.length);
 if(top[0].tag!=='ftyp'||top.some(b=>b.tag==='moof'))fail();
 one(top,'mdat',1);
 const movie=children(top,'moov'),track=children(movie,'trak'),media=children(track,'mdia');
 if(movie.some(b=>b.tag==='mvex')||type(one(media,'hdlr',12).p+8)!=='vide')fail();
 const tk=one(track,'tkhd',84);
 if(bytes[tk.p]>1||u(tk.end-8)!==720*65536||u(tk.end-4)!==1280*65536)fail();
 function duration(list,name){
  const {p,end}=one(list,name,20),v=bytes[p],i=p+(v===1?20:12);
  if(v>1||i+(v===1?12:8)>end||!u(i))fail();
  const d=(v===1?Number(view.getBigUint64(i+4)):u(i+4))/u(i);
  if(!Number.isFinite(d)||Math.abs(d-6)>.05)fail();
  return d;
 }
 const seconds=duration(movie,'mvhd');duration(media,'mdhd');
 const table=children(children(media,'minf'),'stbl'),desc=one(table,'stsd',16);
 if(u(desc.p+4)!==1)fail();
 const entries=boxes(desc.p+8,desc.end),v=entries[0];
 if(entries.length!==1||!['avc1','avc3','vp09','av01','hvc1','hev1'].includes(v.tag)||v.end-v.p<78||
  view.getUint16(v.p+24)!==720||view.getUint16(v.p+26)!==1280)fail();
 const count=u(one(table,'stsz',12).p+8);if(count<2||count>1440)fail();
 return {width:720,height:1280,seconds,audio:false,codec:v.tag,frames:count};
}
async function decodedClip(file){
 if(!(file instanceof Blob)||file.type!=='video/mp4'||file.size>8388608)throw Error('Pilih MP4 hingga 8 MB.');
 const info=inspectSilentMP4(new Uint8Array(await file.arrayBuffer()));
 const url=URL.createObjectURL(file),video=document.createElement('video');
 try{
  video.muted=true;video.playsInline=true;video.preload='auto';
  await new Promise((resolve,reject)=>{
   const bad=()=>reject(Error('Klip tidak bisa diputar. Coba MP4 dengan codec yang didukung perangkat.'));
   const timer=setTimeout(bad,12000);
   video.onerror=()=>{clearTimeout(timer);bad()};
   video.onloadeddata=()=>{clearTimeout(timer);resolve()};video.src=url;
  });
  if(video.videoWidth!==720||video.videoHeight!==1280||!Number.isFinite(video.duration)||Math.abs(video.duration-6)>.05)
   throw Error('Ukuran atau durasi klip tidak cocok.');
  return info;
 }finally{video.onerror=video.onloadeddata=null;video.removeAttribute('src');video.load();URL.revokeObjectURL(url)}
}
async function reviewImage(file,kind){
 if(!(file instanceof Blob)||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size<20||file.size>8388608)
  throw Error('Pilih PNG, JPG atau WebP hingga 8 MB.');
 const url=URL.createObjectURL(file);
 try{
  const im=new Image();im.src=url;await im.decode();
  const w=im.naturalWidth,h=im.naturalHeight;
  if(Math.min(w,h)<256||Math.max(w,h)>8192||w*h>20000000)throw Error('Gunakan gambar minimal 256 piksel per sisi dan maksimal 20 megapiksel.');
  if(kind==='logo'&&w!==h)throw Error('Gunakan logo persegi dengan rasio 1:1.');
  if(kind==='poster'&&w*5!==h*4)throw Error('Gunakan latar tanpa tulisan dengan rasio 4:5.');
  const make=async(size,matte=false)=>{
   const c=document.createElement('canvas'),scale=Math.min(1,size/Math.max(w,h));
   c.width=Math.round(w*scale);c.height=Math.round(h*scale);
   const g=c.getContext('2d');
   if(matte){g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height)}
   g.drawImage(im,0,0,c.width,c.height);
   const pixels=g.getImageData(0,0,c.width,c.height).data;
   let transparent=0,visible=0;
   for(let i=3;i<pixels.length;i+=4){if(!pixels[i])transparent++;if(pixels[i]>=32)visible++}
   if(!visible)throw Error('Gambar kosong atau transparan seluruhnya.');
   const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
   if(!blob||blob.size>8388608)throw Error('Hasil terlalu besar. Kurangi ukuran sumber.');
   return {file:new File([blob],'gasbola-'+(matte?'profil':kind)+'.png',{type:'image/png'}),transparent:transparent>0,width:c.width,height:c.height};
  };
  const result=await make(2048);
  if(kind==='logo')result.profile=(await make(256,true)).file;
  return result;
 }catch(e){if(e.name==='EncodingError')throw Error('Isi berkas gambar tidak terbaca.');throw e}
 finally{URL.revokeObjectURL(url)}
}
function mountMediaReview({host,current,onEdit,onPoster,sample}){
 host.replaceChildren();host.classList.add('gb-media-uat');
 const el=(tag,t,parent=host)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(tag==='button')n.type='button';parent.append(n);return n};
 const label=el('label','Jenis hasil'),kind=el('select',undefined,label);
 const kinds={logo:'Logo klub',photo:'Foto pemain',jersey:'Jersey depan dan belakang',poster:'Latar Matchday',video:'Video promosi'};
 for(const [key,title] of Object.entries(kinds))el('option',title,kind).value=key;
 const guide=el('p'),f=el('label','Pilih hasil di perangkat'),input=el('input',undefined,f);input.type='file';
 const example=sample?el('button','Pakai contoh latihan'):null;
 const status=el('p');status.setAttribute('role','status');const out=el('div');out.className='gb-review-grid';
 const active=()=>current()&&host.isConnected;
 let version=0,urls=[];
 function reset(){
  version++;out.replaceChildren();urls.forEach(u=>URL.revokeObjectURL(u));urls=[];status.textContent='';
  guide.textContent={logo:'Logo persegi 1:1. Periksa simbol, ejaan dan tampilan pada latar terang serta gelap.',photo:'Gunakan foto rekaan atau milik sendiri. Periksa wajah, warna dan izin sebelum dipakai.',jersey:'Satu gambar 16:9, tampak depan di kiri dan belakang di kanan. Periksa kerah, warna, sponsor dan batas tengah.',poster:'Pilih latar 4:5 tanpa tulisan. Data pertandingan ditambahkan oleh GASBOLA.',video:'MP4 vertikal 720 × 1280, 6 detik, tanpa audio. Putar sampai akhir untuk memeriksa adegan.'}[kind.value];
  input.accept=kind.value==='video'?'video/mp4':'image/png,image/jpeg,image/webp';
 }
 const observer=new MutationObserver(()=>{if(!host.isConnected){reset();observer.disconnect()}});
 observer.observe(document.documentElement,{childList:true,subtree:true});
 host.closest('dialog')?.addEventListener('close',()=>{reset();observer.disconnect()},{once:true});
 const start=async source=>{
  reset();const v=version,k=kind.value,valid=()=>active()&&version===v&&kind.value===k;
  status.textContent='Memeriksa berkas di perangkat…';
  try{
   const file=await source();if(!valid())return;
   const items=[];let note='';
   if(k==='video'){
    const info=await decodedClip(file);note='720 × 1280 · '+info.seconds.toFixed(2)+' detik · tanpa jalur audio · '+info.frames+' bingkai';
    items.push(['Klip',file,'klip.mp4']);
   }else if(k==='jersey'){
    const pair=await jerseyPortraits(file);note='Dua kartu 800 × 1000 piksel. Pastikan tidak ada bagian yang terpotong.';
    items.push(['Depan',pair.front,'depan.webp'],['Belakang',pair.back,'belakang.webp']);
   }else{
    const r=await reviewImage(file,k);note=r.width+' × '+r.height+' piksel';
    items.push([kinds[k],r.file,k+'.png']);
    if(r.profile){items.push(['Versi profil',r.profile,'profil.png']);note+=r.transparent?' · ada piksel transparan':' · latar belum transparan'}
   }
   if(!valid())return;
   const rights=el('label','Saya sudah memeriksa hasil, data dan izin penggunaan.',out);
   const check=el('input',undefined,rights);check.type='checkbox';
   const gated=(parent,title,fn)=>{
    const b=el('button',title,parent);b.disabled=true;
    check.addEventListener('change',()=>{b.disabled=!check.checked});
    b.onclick=async()=>{if(!valid()||!check.checked||b.disabled)return;
     b.disabled=true;try{await fn()}catch{if(valid())status.textContent='Proses belum berhasil. Periksa berkas dan buka kembali hasil.'}
     finally{if(valid())b.disabled=!check.checked}};
   };
   for(const [label,asset,name] of items){
    const box=el('section',undefined,out),url=URL.createObjectURL(asset);urls.push(url);
    el('strong',label,box);const media=el(k==='video'?'video':'img',undefined,box);
    if(k==='video'){media.controls=true;media.playsInline=true;media.preload='auto'}
    else{media.alt=label;if(k==='logo'&&name==='logo.png')media.className='gb-alpha-check'}
    media.src=url;
    if(k!=='video')gated(box,'Unduh '+label.toLowerCase(),()=>{const a=el('a',undefined,box);a.href=url;a.download='gasbola-'+name;a.click();a.remove()});
    if(onEdit&&k!=='video')gated(box,'Buka di editor',()=>onEdit(k,asset,()=>valid()&&check.checked));
    if(k==='poster'&&onPoster)gated(box,'Uji data pertandingan',()=>onPoster(asset,()=>valid()&&check.checked));
   }
   status.textContent=note+' · Periksa isi secara visual. Tidak ada unggahan.';
  }catch(e){if(valid()){reset();status.textContent=e.message==='INVALID_RESPONSE'?'Periksa gambar 16:9 minimal 640 × 360 dan kedua tampak jersey.':e.name==='Error'?e.message:'Berkas belum dapat dibaca.'}}
 };
 kind.onchange=()=>{input.value='';reset()};
 input.onchange=()=>{const file=input.files[0];input.value='';if(file)start(()=>file);else reset()};
 if(example)example.onclick=()=>start(()=>sample(kind.value));
 reset();
}
// Open a local draft in the same editor. Never replace a dirty project without confirmation.
function reviewEditor(container,current,context={}){
 let active=null;
 return async(kind,asset,approved)=>{
  if(!active?.isConnected)active=container.querySelector('.gb-layer-studio');
  const template={photo:'player',logo:'cover',jersey:'jersey',poster:'matchday'}[kind];
  if(!template||!current()||!approved()||!root.GBCreativeStudio)return;
  if(active?.dataset.unsaved==='true'&&!confirm('Ganti desain yang belum disimpan? Unduh proyek lebih dulu jika masih dibutuhkan.'))return;
  const staging=document.createElement('div');staging.hidden=true;container.append(staging);
  const before=active;
  try{
   const editor=root.GBCreativeStudio.mount(staging,{context,initialTemplate:template,active:()=>current()&&staging.isConnected,
    workspaceLabel:'Draf di perangkat',localOnlyNote:'Unduh proyek untuk melanjutkan nanti. Draf tidak diterapkan ke profil klub.'});
   await editor.insertGuidedImage(asset,template,approved);
   if(!current()||!approved()||active!==before)throw Error('WORKSPACE_CHANGED');
   before?.remove();active=staging;staging.hidden=false;staging.scrollIntoView({block:'start'});
  }catch(e){staging.remove();throw e}
 };
}
function guidedCreativePlan(kind,context={},ratio='4:5',personal=false){
 const colors=typeof context.accent==='string'&&/^#[0-9a-f]{6}$/i.test(context.accent)?context.accent:'';
 const club=typeof context.club==='string'?context.club.slice(0,160):'',player=typeof context.player==='string'?context.player.slice(0,160):'';
 const style='Editorial olahraga modern, komposisi bersih dan profesional';
 const routes={player:['identity.playerBio',{displayName:player}],club:['identity.brandGuide',{name:club,colors}],cover:['identity.brandGuide',{name:club,colors}],jersey:['identity.jersey',{colors,concept:'Konsep jersey olahraga profesional'}],recruit:['recruitment.poster',{style,colors,subject:'Visual rekrutmen anggota klub'}],matchday:['media.poster',{style,colors,subject:'Latar visual pertandingan'}],lineup:['media.poster',{style,colors,subject:'Latar visual susunan pemain'}],motm:['media.poster',{style,colors,subject:'Latar visual pemain terbaik'}],sponsor:['sponsor.proposal',{clubProfile:club}],blank:['media.caption',{subject:'Publikasi klub'}]};
 const route=personal?(kind==='player'?routes.player:null):Object.hasOwn(routes,kind)?routes[kind]:null;
 if(!route)return null;
 return {task:route[0],initial:route[1],aspect:['1:1','4:5','16:9','9:16'].includes(ratio)?ratio:'4:5'};
}
function mount({root:host,catalog,task,clubId,current,invoke,profileName='',clubName='',initial={},onApply=null,onBack=null,onText=null,onImage=null,fixedTask=false,initialAspect=null,captionTrial=false}){
 const dattio=captionTrial&&catalog?.captionProvider==='DATTIO_TEXT';
 const providerLabel=dattio?'Dattio AI':'BangunWeb';
 if(captionTrial){
  need(task==='media.caption'&&uuid(clubId));fixedTask=true;
  initial={subject:'Latihan',facts:'Latihan hari Rabu',channel:'Instagram'};
 }
 need(validCatalog(catalog));if(fixedTask)need(catalog.skills.some(s=>s.id===task));const taskLocked=fixedTask||!!onApply;host.replaceChildren();host.classList.add('gb-ai-workspace');
 const el=(tag,text,parent=host)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent.append(n);return n};
 const button=(label,parent,fn)=>{const b=el('button',label,parent);b.type='button';b.onclick=fn;return b};
 const top=el('div');top.className='gb-ai-workspace-top';el('small',captionTrial?'STUDIO KREATIF  /  BANTUAN AI':'STUDIO KREATIF',top);el('h3',captionTrial?'Uji caption '+providerLabel:'Ruang kreasi AI',top);el('p',dattio?'Satu kali uji dengan kuota Dattio yang sudah tersedia. Tanpa pembelian baru.':captionTrial?'Satu kali uji untuk pemilik klub yang ditunjuk. Cek estimasi gratis. Hanya tombol Konfirmasi & hasilkan yang dapat menimbulkan biaya.':'Isi bagian bertanda *. Anda bisa beralih kebutuhan tanpa kehilangan isian selama ruang ini terbuka.',top);
 const work=el('div');work.className='gb-ai-workspace-grid';const briefPane=el('section',undefined,work);briefPane.className='gb-ai-brief';el('h4',captionTrial?'1. Contoh yang akan dikirim':'1 · Apa yang ingin Anda buat?',briefPane);const outputPane=el('section',undefined,work);outputPane.className='gb-ai-output';el('h4','2 · Estimasi & hasil',outputPane);
 const label=el('label','Kebutuhan',briefPane);const pick=el('select',undefined,label);if(captionTrial)label.hidden=true;
 const groups={};for(const [cap,label] of [['TEXT','Teks & dokumen'],['IMAGE','Gambar & desain'],['VIDEO','Video']]){const g=el('optgroup',undefined,pick);g.label=label;groups[cap]=g}for(const s of catalog.skills.filter(s=>!fixedTask||s.id===task)){const o=el('option',s.label+(mediaAllowed(catalog,s)?'':s.execution==='BLOCKED_PENDING_ADAPTER'?' · belum tersedia':''),groups[s.capability]);o.value=s.id}
 if(catalog.skills.some(s=>s.id===task))pick.value=task;if(taskLocked)pick.disabled=true;if(onBack)button('Kembali ke editor',top,()=>{if(active()&&!busy&&(!pending||confirm('Pekerjaan belum selesai. Simpan ID pekerjaan untuk pemulihan. Kembali?'))){clearPreview();onBack()}});
 const fields=el('section',undefined,briefPane),status=el('p',undefined,outputPane);status.setAttribute('role','status');
 const recovery=el('details',undefined,briefPane);el('summary','Pulihkan pekerjaan sebelumnya',recovery);
 const recoveryLabel=el('label','ID pekerjaan (pilih kebutuhan dan klub yang sama)',recovery);const recoveryId=el('input',undefined,recoveryLabel);recoveryId.type='text';recoveryId.maxLength=36;recoveryId.autocomplete='off';
 button('Periksa status pekerjaan',recovery,async()=>{if(!active()||busy)return;if(!uuid(recoveryId.value.trim())){status.textContent='Masukkan ID pekerjaan yang valid.';recoveryId.focus();return}if(pending&&pending.id!==recoveryId.value.trim()){status.textContent='Selesaikan pemeriksaan pekerjaan aktif terlebih dahulu.';return}const s=catalog.skills.find(x=>x.id===pick.value);if(!s)return;const c=s.scope==='SELF'?null:clubId;const requestId=recoveryId.value.trim();busy=true;epoch++;clearResult();pick.disabled=true;try{showStatus(await invoke({op:s.capability==='TEXT'?'status':'mediaStatus',requestId}),requestId,s.id,c)}catch{if(active())status.textContent='Status tidak tersedia untuk kebutuhan atau klub ini.'}finally{busy=false;pick.disabled=taskLocked||!!pending}});
 const history=el('section',undefined,recovery);
 button('Lihat riwayat produksi',recovery,async()=>{
  if(!active()||busy||pending)return;
  const s=catalog.skills.find(x=>x.id===pick.value);if(!s)return;const c=s.scope==='SELF'?null:clubId;
  busy=true;epoch++;clearResult();pick.disabled=true;history.replaceChildren();
  try{
   const isMedia=s.capability!=='TEXT';
   const h=await invoke({op:isMedia?'mediaHistory':'history',task:s.id,clubId:c});if(!active())return;need(isMedia?validMediaHistory(h,s.id,c):validHistory(h,s.id,c));
   if(!h.jobs.length)el('p','Belum ada produksi untuk kebutuhan ini.',history);
   for(const j of h.jobs){const item=el('div',undefined,history);el('p',new Date(j.createdAt).toLocaleString('id-ID')+' · '+({SUCCEEDED:'Selesai',IMPORTED:'Aset tersedia',UNKNOWN:'Belum pasti',RESERVED:'Tercatat',RUNNING:'Diproses',SUBMITTING:'Menunggu bukti',PENDING:'Menunggu',PROCESSING:'Diproses',IMPORTING:'Impor hasil',PROVIDER_FAILED:'Provider gagal',CANCELLED:'Dibatalkan'})[j.state||j.status]+' · estimasi '+money(j.estimatedIdr),item);button('Buka pekerjaan',item,async()=>{if(!active()||busy||pending||pick.value!==s.id)return;busy=true;pick.disabled=true;try{showStatus(await invoke({op:isMedia?'mediaStatus':'status',requestId:j.requestId}),j.requestId,s.id,c)}catch{if(active())status.textContent='Pekerjaan tidak dapat dibuka.'}finally{busy=false;pick.disabled=taskLocked||!!pending}})}
  }catch{if(active())el('p','Riwayat belum tersedia.',history)}finally{busy=false;pick.disabled=taskLocked||!!pending}
 });
 const result=el('section',undefined,outputPane);result.className='gb-ai-result';let busy=false,pending=null,epoch=0;let previewUrl=null;
 const clearPreview=()=>{if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null}};const clearResult=()=>{clearPreview();result.replaceChildren()};
 const dialog=host.closest('dialog');if(dialog)dialog.addEventListener('close',clearPreview,{once:true});
 const active=()=>host.isConnected&&current();
 const money=x=>'Rp'+x.toLocaleString('id-ID');
 const drafts=new Map(); // Only retained for this mounted workspace.
 function lockTrial(id){
  if(!captionTrial)return;
  recoveryId.value=id;
  const form=fields.querySelector('form');
  if(form){
   form.hidden=true;
   const consent=form.querySelector('input[type=checkbox]');
   if(consent){consent.checked=false;consent.disabled=true}
   form.querySelector('button[type=submit]').disabled=true;
  }
  let note=fields.querySelector('.gm-receipt');
  if(!note){note=el('p',undefined,fields);note.className='gm-receipt'}
  note.textContent='Simpan ID ini untuk memeriksa status tanpa mengirim ulang. '+id;
 }
 const labels={date:'Tanggal',time:'Jam dan zona waktu',venue:'Lokasi',action:'Tindakan yang diharapkan',note:'Catatan',colors:'Warna utama',crestConcept:'Konsep lambang',positions:'Posisi yang dicari',criteria:'Persyaratan',registration:'Cara mendaftar',deadline:'Batas pendaftaran',rules:'Aturan',activities:'Kegiatan',contact:'Kontak publik',equipment:'Perlengkapan',capacity:'Jumlah peserta',fee:'Biaya',objective:'Tujuan',format:'Format kegiatan',constraints:'Batasan',home:'Tuan rumah',away:'Tim tamu',context:'Latar belakang',score:'Skor akhir',matchFacts:'Kejadian penting pertandingan',quotes:'Kutipan berizin',formation:'Formasi',observations:'Catatan pengamatan',period:'Periode',verifiedTotals:'Total yang sudah diperiksa',notes:'Catatan',events:'Kegiatan',results:'Hasil',upcoming:'Agenda berikutnya',objectives:'Sasaran',channels:'Kanal publikasi',parties:'Pihak yang terlibat',scope:'Ruang lingkup',obligations:'Kewajiban',offer:'Penawaran',contactMethod:'Cara menghubungi',agreedDeliverables:'Kesepakatan kerja sama',verifiedEvidence:'Bukti yang sudah diperiksa',gaps:'Yang belum terpenuhi',eligibility:'Syarat peserta',specs:'Spesifikasi produk',price:'Harga',availability:'Ketersediaan',orderMethod:'Cara memesan',audience:'Sasaran peserta',schedule:'Jadwal',coach:'Pelatih',facilities:'Fasilitas',slots:'Waktu yang tersedia',rate:'Tarif',bookingMethod:'Cara memesan',currentState:'Kondisi saat ini',resources:'Sumber daya',verifiedFacts:'Fakta yang sudah diperiksa',background:'Latar',lighting:'Pencahayaan',concept:'Konsep',shape:'Bentuk',kitType:'Jenis jersey',collar:'Kerah',sleeve:'Lengan',placement:'Letak logo dan elemen',formatNote:'Catatan tata letak',scene:'Adegan',audioNote:'Catatan audio',headline:'Judul',caption:'Teks publikasi',summary:'Ringkasan',displayName:'Nama tampilan',name:'Nama klub',city:'Kota',sport:'Cabang olahraga',vision:'Visi',history:'Sejarah',values:'Nilai klub',position:'Posisi',style:'Gaya bermain',experience:'Pengalaman',subject:'Topik',facts:'Fakta yang boleh dibagikan',channel:'Kanal publikasi',tone:'Gaya bahasa',cta:'Ajakan',clubProfile:'Profil klub',partner:'Calon sponsor',purpose:'Tujuan',benefits:'Manfaat',deliverables:'Paket kerja sama',duration:'Durasi',value:'Nilai penawaran',terms:'Ketentuan'};
 const cancelUnclaimed=async(id,s,c,modality)=>{
  if(!active()||busy||!confirm('Batalkan reservasi yang belum dikirim ke provider? Kredit cadangan akan dikembalikan jika masih belum dikirim.'))return;
  busy=true;try{const d=await invoke({op:'cancelUnclaimed',modality,requestId:id});need(d?.requestId===id&&d.modality===modality&&typeof d.cancelled==='boolean'&&d.actualBillingVerified===false);showStatus(await invoke({op:modality==='TEXT'?'status':'mediaStatus',requestId:id}),id,s,c)}catch{if(active())status.textContent='Pembatalan belum pasti. Periksa status, jangan ulangi produksi.'}finally{busy=false}
 };
 const showStatus=(r,id,s,c)=>{
  if(catalog.skills.find(x=>x.id===s)?.capability!=='TEXT'){
   need(validMediaStatus(r,id,s,c));if(!active())return;
   clearResult();el('p','ID pekerjaan: '+id,result);
   const names={NOT_FOUND:'Belum ditemukan',RESERVED:'Tercatat',SUBMITTING:'Menunggu bukti pengiriman',UNKNOWN:'Biaya atau hasil belum pasti',PENDING:'Menunggu produksi',PROCESSING:'Sedang diproses',IMPORTING:'Sedang diimpor',PROVIDER_FAILED:'Provider gagal',IMPORTED:'Aset privat tersedia',CANCELLED:'Reservasi dibatalkan'};
   status.textContent=names[r.state]+'. Estimasi bukan tagihan akhir.';
   const update=async(op)=>{if(!active()||busy)return;busy=true;try{showStatus(await invoke({op,requestId:id}),id,s,c)}catch{if(active())status.textContent='Status belum dapat dipastikan. Jangan ulangi produksi.'}finally{busy=false}};
   if(r.canImport)button('Periksa & impor hasil',result,()=>update('mediaImport'));
   if(r.state==='RESERVED')button('Batalkan reservasi',result,()=>cancelUnclaimed(id,s,c,'MEDIA'));
   button('Periksa status',result,()=>update('mediaStatus'));
   if(r.state==='IMPORTED'){
    button('Tinjau hasil privat',result,async()=>{if(!active()||busy)return;busy=true;try{
     const d=await invoke({op:'mediaDownload',requestId:id});if(!active())return;const file=await verifiedAsset(d,id,r.capability);if(!active())return;clearPreview();const old=result.querySelector('.gb-ai-media-preview');if(old)old.remove();const wrap=el('div',undefined,result);wrap.className='gb-ai-media-preview';previewUrl=URL.createObjectURL(file);
     const media=el(r.capability==='VIDEO'?'video':'img',undefined,wrap);media.src=previewUrl;if(r.capability==='VIDEO'){media.controls=true;media.preload='metadata';media.playsInline=true}else{media.alt='Hasil gambar AI untuk ditinjau';if(onImage)button('Masukkan sebagai layer gambar',wrap,async()=>{if(!active()||busy||!confirm('Tambahkan gambar AI ke canvas? Tinjau hak penggunaan sebelum ekspor.'))return;busy=true;try{await onImage(file);if(active())status.textContent='Gambar ditambahkan ke canvas.'}catch(e){if(active())status.textContent=e.message||'Gambar belum dapat ditambahkan.'}finally{busy=false}})}
     const dl=el('a','Unduh berkas yang ditinjau',wrap);dl.href=previewUrl;dl.download=file.name;status.textContent='Berkas privat telah diperiksa ukuran, tipe dan hash. Tinjau isi sebelum publikasi.';
    }catch{if(active())status.textContent='Pratinjau privat belum tersedia. Periksa status tanpa membuat produksi baru.'}finally{busy=false}});
    button('Siapkan unduhan privat (60 detik)',result,async()=>{if(!active()||busy)return;busy=true;try{const d=await invoke({op:'mediaDownload',requestId:id});if(!active())return;need(validDownload(d,id));const previous=result.querySelector('a');if(previous)previous.remove();const a=el('a','Unduh hasil',result);a.href=d.url;a.target='_blank';a.rel='noopener noreferrer';status.textContent='Tautan berlaku 60 detik. Tinjau karya sebelum publikasi.'}catch{if(active())status.textContent='Unduhan belum tersedia.'}finally{busy=false}});
    pending=null;pick.disabled=taskLocked;const submit=fields.querySelector('button[type=submit]');if(submit)submit.disabled=false;
   }else if(['CANCELLED','PROVIDER_FAILED'].includes(r.state)){pending=null;pick.disabled=taskLocked;const submit=fields.querySelector('button[type=submit]');if(submit&&!captionTrial)submit.disabled=false}else {pending={id,skill:s,club:c};recoveryId.value=id;pick.disabled=true}
   return;
  }
  need(validStatus(r,id,s,c));
  if(!active())return;
  if(captionTrial&&r.status!=='NOT_FOUND')lockTrial(id);
  if(r.status==='SUCCEEDED'){
   status.textContent=captionTrial?'Caption siap ditinjau. Sunting teks lalu gunakan di editor atau salin hasilnya.':'Draf tersimpan di jurnal produksi. Tinjau sebelum digunakan.';
   clearResult();
   if(captionTrial){recovery.open=false;outputPane.scrollIntoView({block:'start',behavior:'instant'})}
   if(s==='media.caption'&&r.output.usageEvidence?.provider==='BANGUNWEB_TEXT'){
    const usage=el('details',undefined,result);el('summary','Rincian pemakaian',usage);
    const note=el('p','Tagihan BangunWeb belum dicocokkan.',usage);
    const compare=button('Cocokkan pemakaian token',usage,async()=>{
     if(!active()||compare.disabled)return;
     compare.disabled=true;
     try{
      const d=await invoke({op:'bangunwebEvidence',requestId:id});
      if(!active()||!note.isConnected)return;
      need(d.contract==='GASBOLA_BW_EVIDENCE_V1'&&d.requestId===id&&d.actualBillingVerified===false);
      note.textContent=(d.reviewCharge?'Perlu ditinjau. ':'Pemakaian cocok. ')+'Respons '+d.reported.toLocaleString('id-ID')+' token, riwayat '+d.statement.toLocaleString('id-ID')+' token. Invoice belum diverifikasi.';
     }catch{if(active())note.textContent='Pemakaian belum dapat dicocokkan. Jangan membuat ulang pekerjaan.'}
     finally{compare.disabled=false}
    });
   }
   const editors={};for(const [k,v] of Object.entries(r.output.sections)){const l=el('label',labels[k]||k,result);const t=el('textarea',undefined,l);t.rows=4;t.value=v;editors[k]=t;
   button('Salin '+(labels[k]||k),l.parentElement,async()=>{
    if(!active()||busy)return;
    try{await navigator.clipboard.writeText(t.value);if(active())status.textContent='Bagian disalin.'}
    catch{if(active()){t.focus();t.select();status.textContent='Teks dipilih. Gunakan menu Salin.'}}
   });
  }const edited=()=>Object.fromEntries(Object.entries(editors).map(([k,t])=>[k,t.value]));if(onText)for(const [key,t] of Object.entries(editors)){button('Masukkan '+(labels[key]||key)+' ke canvas',t.parentElement,()=>{if(!active()||busy)return;try{onText(key,t.value);status.textContent='Teks ditambahkan sebagai layer. Tinjau tata letak.'}catch(e){status.textContent=e.message||'Teks belum dapat ditambahkan.'}})}button('Unduh draf TXT',result,()=>{if(!active())return;const url=URL.createObjectURL(new Blob([Object.entries(edited()).map(([k,v])=>(labels[k]||k)+'\n'+v).join('\n\n')],{type:'text/plain;charset=utf-8'}));const link=el('a',undefined,result);link.href=url;link.download='gasbola-draf-ai.txt';link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)});button('Salin hasil',result,async()=>{if(!active())return;try{await navigator.clipboard.writeText(Object.values(edited()).join('\n\n'));status.textContent='Hasil disalin.'}catch{status.textContent='Salin teks dari editor secara manual.'}});if(onApply&&s===task&&transferable(s,r.output.sections))button('Gunakan di editor asal',result,()=>{if(!active()||busy)return;const values=transferable(s,edited());if(!values){status.textContent='Periksa kembali isi teks sebelum digunakan.';return}
    const outcome=onApply(values);
    if(outcome===false)status.textContent='Hasil belum masuk. Ringkas teks agar muat di editor.';
    if(outcome==='cancelled')status.textContent='Teks sebelumnya tetap tersimpan. Anda bisa menyalin hasil ini.'});pending=null;pick.disabled=taskLocked;const submit=fields.querySelector('button[type=submit]');if(submit&&!captionTrial)submit.disabled=false}
  else {
   clearResult();el('p','ID pekerjaan: '+id,result);
   status.textContent=r.status==='CANCELLED'?'Reservasi dibatalkan sebelum produksi.':r.status==='NOT_FOUND'?'Pekerjaan belum ditemukan. Jangan ulangi produksi sebelum status dipastikan.':r.status==='UNKNOWN'?'Status biaya/hasil belum pasti. Jangan ulangi produksi.':'Pekerjaan tercatat. Periksa kembali status tanpa membuat pekerjaan baru.';
   if(r.status==='RESERVED')button('Batalkan reservasi',result,()=>cancelUnclaimed(id,s,c,'TEXT'));
   button('Periksa status',result,async()=>{if(!active()||busy)return;busy=true;try{showStatus(await invoke({op:'status',requestId:id}),id,s,c)}catch{if(active())status.textContent='Status belum dapat dipastikan.'}finally{busy=false}});
   if(r.status==='CANCELLED'){pending=null;pick.disabled=taskLocked;const submit=fields.querySelector('button[type=submit]');if(submit&&!captionTrial)submit.disabled=false}else{pending={id,skill:s,club:c};recoveryId.value=id;pick.disabled=true}
  }
 };
 function render(){
  if(!active()||busy||pending)return;epoch++;fields.replaceChildren();clearResult();history.replaceChildren();status.textContent='';
  const s=catalog.skills.find(x=>x.id===pick.value);if(!s)return;
  const c=s.scope==='SELF'?null:clubId;
  const isMedia=mediaAllowed(catalog,s);
  const labelFor=k=>k==='style'&&s.capability!=='TEXT'?'Gaya visual':k==='name'&&s.id==='merchandise.listing'?'Nama produk':labels[k]||k;
  if((!isMedia&&(s.execution!=='TEXT_PILOT_CANDIDATE'||s.capability!=='TEXT'))||s.scope!=='SELF'&&!uuid(c)){el('p','Fasilitas ini belum tersedia untuk produksi. Gunakan alur manual di workspace.',fields);return}
  status.textContent='Periksa estimasi sebelum membuat karya. Produksi memerlukan konfirmasi Anda.';
  const form=el('form',undefined,fields);const inputs=Object.create(null);
  if(captionTrial){const sample=el('div',undefined,form);sample.className='gm-sample';
   el('strong','Caption Instagram',sample);el('p',initial.facts,sample);
   el('small','Bahan contoh terkunci. Nama, foto, dan jadwal klub tidak ikut dikirim.',sample);
  }
  const saved=drafts.get(s.id);
  const progress=el('p',undefined,form);progress.className='gb-ai-progress';
  const tips={facts:'Cantumkan nama, waktu, lokasi, dan fakta yang sudah dipastikan.',subject:isMedia?'Jelaskan objek utama, suasana, dan ruang kosong untuk judul.':'Apa pesan utama yang ingin disampaikan?',matchFacts:'Tulis urutan kejadian sesuai catatan pertandingan.',colors:'Sebutkan warna utama dan aksen. Kode warna juga bisa digunakan.',benefits:'Sebutkan manfaat yang benar-benar bisa diberikan.',cta:'Apa yang perlu dilakukan pembaca setelah melihat publikasi?',channel:'Sebutkan tempat publikasi agar panjang teks sesuai.',verifiedTotals:'Gunakan jumlah agregat dan satuan uang. Hindari data pribadi.'};
  const requiredFields=s.fields.filter(f=>f.required),optionalFields=s.fields.filter(f=>!f.required);const requiredPane=el('div',undefined,form);requiredPane.className='gb-ai-required-fields';const optionalPane=optionalFields.length?el('details',undefined,form):null;if(optionalPane){optionalPane.className='gb-ai-optional-fields';el('summary','Informasi tambahan (opsional)',optionalPane)}
  for(const f of [...requiredFields,...optionalFields]){
   const l=el('label',labelFor(f.key)+(f.required?' *':''),f.required?requiredPane:optionalPane);
   const t=el('textarea',undefined,l);t.rows=f.max>200?3:2;t.maxLength=f.max;t.required=f.required;
   t.value=saved?.values[f.key]??(typeof initial[f.key]==='string'&&s.id===task?initial[f.key]:f.key==='displayName'?profileName:f.key==='name'&&s.id!=='merchandise.listing'?clubName:'').slice(0,f.max);
   if(captionTrial){t.readOnly=true;l.hidden=true;}else if(tips[f.key])t.placeholder=tips[f.key];
   inputs[f.key]=t;
  }
  let aspect=null;
  if(isMedia){const l=el('label','Rasio karya',form);aspect=el('select',undefined,l);for(const ratio of (s.capability==='VIDEO'?['16:9','9:16','1:1']:['1:1','4:5','16:9','9:16'])){const o=el('option',ratio,aspect);o.value=ratio}if(initialAspect&&[...aspect.options].some(o=>o.value===initialAspect))aspect.value=initialAspect;el('p',s.capability==='VIDEO'?'Video 6 detik · 720p · tanpa audio':'Gambar 1k · draf untuk review',form)}
  if(aspect&&saved?.ratio)aspect.value=saved.ratio;
  const readValues=()=>Object.fromEntries(Object.entries(inputs).map(([key,t])=>[key,t.value]));
  function updateBrief(){
   let count=0;
   for(const f of requiredFields){
    const t=inputs[f.key],filled=!!t.value.trim();
    t.setCustomValidity(filled?'':'Isi '+labelFor(f.key).toLowerCase()+' terlebih dahulu.');
    if(filled)count++;
   }
   progress.textContent=count===requiredFields.length?'Isian wajib lengkap. Periksa fakta sebelum melanjutkan.':count+' dari '+requiredFields.length+' isian wajib terisi';
   drafts.set(s.id,{values:readValues(),ratio:aspect?.value});
  }
  updateBrief();if(captionTrial){progress.hidden=true;for(const n of form.querySelectorAll('details'))n.hidden=true}
  if(!captionTrial)button('Salin isian tanpa AI',form,async()=>{
   if(!active()||busy||pending)return;
   const lines=s.fields.filter(f=>inputs[f.key].value.trim()).map(f=>labelFor(f.key)+'\n'+inputs[f.key].value.trim());
   if(!lines.length){status.textContent='Isi setidaknya satu bagian untuk disalin.';Object.values(inputs)[0]?.focus();return}
   const value=[s.label,...lines,...(aspect?['Rasio '+aspect.value]:[])].join('\n\n');
   try{await navigator.clipboard.writeText(value);if(active())status.textContent='Isian disalin tanpa dikirim ke penyedia AI.'}
   catch{if(active()&&form.isConnected){const box=el('textarea',undefined,form);box.value=value;box.readOnly=true;box.setAttribute('aria-label','Isian untuk disalin');box.onblur=()=>box.remove();box.focus();box.select();status.textContent='Teks dipilih. Gunakan menu Salin.'}}
  });
  const consent=el('label',undefined,form);consent.className='gb-ai-consent';const check=el('input',undefined,consent);el('span',captionTrial?'Saya mengizinkan contoh ini dikirim ke '+providerLabel+' setelah konfirmasi.':'Saya mengizinkan pengiriman informasi ini ke penyedia AI. Saya sudah memeriksa izin penggunaan data.',consent);check.type='checkbox';check.required=true;
  const quoteBtn=el('button','Periksa estimasi',form);quoteBtn.type='submit';quoteBtn.className='primary';
  let quoted=false;
  form.oninput=e=>{
   if(e.target===check)return;
   check.checked=false;
   updateBrief();
   if(quoted&&!pending&&result.querySelector('[data-confirm]')){quoted=false;epoch++;clearResult();check.checked=false;status.textContent='Isi berubah. Periksa estimasi lagi.'}
  };
  form.onsubmit=async e=>{
   e.preventDefault();if(!active()||busy||pending||form.hidden||!form.reportValidity())return;busy=true;quoteBtn.disabled=true;pick.disabled=true;const ticket=++epoch;quoted=false;status.textContent='Memeriksa estimasi…';clearResult();const input=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value.trim()]));const options=isMedia?(s.capability==='VIDEO'?{aspect:aspect.value,duration:6}:{aspect:aspect.value}):null;const brief={task:s.id,clubId:c,input,...(isMedia?{options}:{})};
   try{const q=await invoke({op:isMedia?'mediaQuote':'quote',...brief});if(!active()||ticket!==epoch)return;need(isMedia?validMediaQuote(q):validQuote(q));if(Object.entries(inputs).some(([k,v])=>v.value.trim()!==input[k])||isMedia&&aspect.value!==options.aspect){check.checked=false;status.textContent='Isi berubah. Periksa estimasi lagi.';return}
    if(q.quote.provider==='DATTIO_TEXT')need(dattio&&s.id==='media.caption'&&q.quote.model==='glm-5.2'&&q.quote.estimatedIdr===1&&q.quote.creditUnits===0);
    else if(captionTrial)need(!dattio&&q.quote.provider==='BANGUNWEB_TEXT'&&q.quote.model==='deepseek-v4.1-flash'&&q.quote.estimatedIdr===10&&q.quote.creditUnits===0);
    if(q.quote.provider==='BANGUNWEB_TEXT')need(s.id==='media.caption'&&['deepseek-v4.1-flash','glm-5.3-flash','gpt-6.2-sol','deepseek-v4-pro'].includes(q.quote.model));
    quoted=true;status.textContent='Periksa biaya sebelum mengonfirmasi.';clearResult();
    if(captionTrial){
     el('strong',dattio?'Pakai kuota yang tersedia · 0 kredit klub':'Estimasi '+money(q.quote.estimatedIdr)+' · 0 kredit klub',result);
     el('p',providerLabel+' · '+q.quote.model+(dattio?' · Maksimal 512 token keluaran.':'. Biaya akhir mengikuti pemakaian.')+' Hanya contoh latihan yang akan dikirim.',result);
    }else{
    if(q.quote.provider==='BANGUNWEB_TEXT')el('p','Bahan dikirim ke BangunWeb · '+q.quote.model+'. Hanya untuk bahan uji rekaan tanpa data pribadi.',result);el('p','Estimasi biaya penyedia '+money(q.quote.estimatedIdr)+'; bukan tagihan final.',result);el('p',q.quote.creditUnits>0?'Kredit promosi yang akan dicadangkan: '+q.quote.creditUnits+' kredit.':'Kredit promosi: 0 (tidak ada pengurangan).',result);el('p','Konfirmasi hanya jika brief dan jumlah kredit sudah benar.',result);
    }
    const run=button('Konfirmasi & hasilkan',result,async()=>{if(!active()||busy||pending||ticket!==epoch||pick.value!==s.id)return;if(!check.checked){status.textContent='Centang persetujuan pengiriman brief terlebih dahulu.';check.focus();return}if(Object.entries(inputs).some(([k,v])=>v.value.trim()!==input[k])||isMedia&&aspect.value!==options.aspect){status.textContent='Brief berubah. Periksa estimasi ulang.';clearResult();quoteBtn.focus();return}quoted=false;busy=true;run.disabled=true;quoteBtn.disabled=true;pick.disabled=true;const id=crypto.randomUUID();pending={id,skill:s.id,club:c};recoveryId.value=id;lockTrial(id);clearResult();el('p','ID pekerjaan: '+id,result);const recover=button('Periksa status',result,async()=>{if(!active()||busy)return;busy=true;try{showStatus(await invoke({op:isMedia?'mediaStatus':'status',requestId:id}),id,s.id,c)}catch{if(active())status.textContent='Status belum dapat diperiksa. Jangan ulangi produksi.'}finally{busy=false}});status.textContent='Memproses pekerjaan…';if(captionTrial)outputPane.scrollIntoView({block:'start',behavior:'instant'});
     try{showStatus(await invoke({op:isMedia?'mediaRun':'run',...brief,quote:q.quote,requestId:id,confirmed:true}),id,s.id,c)}catch{if(active())status.textContent='Hasil belum pasti. Pilih Periksa status. Jangan kirim ulang.'}finally{busy=false;recover.disabled=false}
    });run.dataset.confirm='true';run.className='primary';run.focus({preventScroll:true});run.scrollIntoView({block:'nearest'});
   }catch{
    if(active()){
     status.textContent=captionTrial?'Estimasi belum tersedia. Contoh belum dikirim. Uji mungkin ditutup. Kembali ke editor untuk melanjutkan tanpa AI atau periksa riwayat produksi.':'Estimasi belum tersedia. Layanan mungkin belum aktif atau kebijakan belum lengkap.';
     if(captionTrial){check.checked=false;recovery.open=true;status.scrollIntoView({block:'center',behavior:'instant'})}
    }
   }finally{busy=false;quoteBtn.disabled=form.hidden;pick.disabled=taskLocked||!!pending}
  };
 }
 pick.onchange=render;render();
}
// Read-only Super Admin check. No client key, account balance, or automatic request.
function mountBangunWeb({root,invoke,current,services=[]}){
 const add=(parent,tag,label)=>{const n=document.createElement(tag);n.textContent=label;parent.append(n);return n};
 const details=add(root,'details','');details.className='gb-admin-advanced gb-bw-check';
 add(details,'summary','BangunWeb · pemeriksaan katalog');
 add(details,'p','Periksa model teks dan tarif publik tanpa mengirim data klub atau memakai token.');
 const button=add(details,'button','Periksa 4 model teks');button.type='button';
 const out=add(details,'div','');out.setAttribute('role','status');out.setAttribute('aria-live','polite');
 const local=add(root,'details','');local.className='gb-admin-advanced gb-bw-check';
 add(local,'summary','Periksa gambar dan video di perangkat');
 add(local,'p','Gunakan bahan uji berizin. Berkas diproses di perangkat tanpa memakai kredit AI.');
 const review=add(local,'div',''),draft=add(local,'div','');
 mountMediaReview({host:review,current,onEdit:globalThis.GBCreativeStudio?reviewEditor(draft,current):null});
 const labels={MATCH:'Tarif sesuai',MISSING:'Tidak tersedia',UNSUPPORTED:'Format belum sesuai',REPRICE:'Tarif berubah'};
 button.onclick=async()=>{
  if(!current()||button.disabled)return;
  button.disabled=true;out.textContent='Memeriksa katalog…';
  try{
   const d=await invoke({op:'bangunwebCheck'});if(!current())return;
   need(d?.contract==='GASBOLA_BW_CATALOG_V1'&&d.paidExecutionTested===false&&d.actualBillingVerified===false&&d.models.length===4);
   out.replaceChildren();
   for(const r of d.models){
    need(Object.hasOwn(labels,r.state));const item=add(out,'div','');item.className='gb-bw-model';
    add(item,'strong',r.model);add(item,'span',labels[r.state]);
   }
   const gates={CAPTION_PILOT:'Kandidat uji internal',TEXT_REVIEW:'Perlu uji mutu teks',CANONICAL_REQUIRED:'Menunggu data resmi',
    IMAGE_CONTRACT:'Uji format gambar',REFERENCE_REVIEW:'Perlu pemeriksaan izin aset',SILENT_VIDEO_UNVERIFIED:'Video tanpa suara belum terbukti'};
   const byTask=new Map(d.routes.map(x=>[x.task,x.gate]));
   need(byTask.size===32&&byTask.get('media.caption')==='CAPTION_PILOT');
   add(out,'p','Pemeriksaan ini tidak mengaktifkan AI. Mutu hasil dan tagihan nyata belum diuji.');
   const tasks=add(out,'details','');add(tasks,'summary','Kesiapan '+byTask.size+' tugas AI');
   for(const [gate,label] of Object.entries(gates)){
    const n=d.routes.filter(x=>x.gate===gate).length;
    if(n)add(tasks,'p',label+' · '+n);
   }
   if(services.length){
    const products=add(out,'details','');add(products,'summary','Lihat '+services.length+' produk Studio');
    for(const item of services){
     const row=add(products,'div','');row.className='gb-bw-model';
     add(row,'strong',item.title);
     add(row,'span',item.engineReference?gates[byTask.get(item.engineReference)]||'Belum dipetakan':'Editor dan data aplikasi');
    }
   }
  }catch{if(current())out.textContent='Katalog belum dapat diperiksa. Pengaturan dan saldo tetap sama.'}
  finally{if(current())button.disabled=false}
 };
}
const api=Object.freeze({mount,mountBangunWeb,mountMediaReview,reviewEditor,reviewImage,inspectSilentMP4,decodedClip,guidedCreativePlan,validCatalog,validQuote,validStatus,validHistory,validMediaQuote,validMediaStatus,validMediaHistory,validDownload,verifiedAsset,jerseyPortraits,transferable});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBAIProduction=api;
})(globalThis);
