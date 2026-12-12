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
// A single generated 16:9 concept yields two independent portrait catalog assets.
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
// Guided editor task routing is UX only. The gateway alone resolves locked skills and authorization.
function guidedCreativePlan(kind,context={},ratio='4:5',personal=false){
 const colors=typeof context.accent==='string'&&/^#[0-9a-f]{6}$/i.test(context.accent)?context.accent:'';
 const club=typeof context.club==='string'?context.club.slice(0,160):'',player=typeof context.player==='string'?context.player.slice(0,160):'';
 const style='Editorial olahraga modern, komposisi bersih dan profesional';
 const routes={player:['identity.playerBio',{displayName:player}],club:['identity.brandGuide',{name:club,colors}],cover:['identity.brandGuide',{name:club,colors}],jersey:['identity.jersey',{colors,concept:'Konsep jersey olahraga profesional'}],recruit:['recruitment.poster',{style,colors,subject:'Visual rekrutmen anggota klub'}],matchday:['media.poster',{style,colors,subject:'Latar visual pertandingan'}],lineup:['media.poster',{style,colors,subject:'Latar visual susunan pemain'}],motm:['media.poster',{style,colors,subject:'Latar visual pemain terbaik'}],sponsor:['sponsor.proposal',{clubProfile:club}],blank:['media.caption',{subject:'Publikasi klub'}]};
 const route=personal?(kind==='player'?routes.player:null):routes[kind];
 if(!route)return null;
 return {task:route[0],initial:route[1],aspect:['1:1','4:5','16:9','9:16'].includes(ratio)?ratio:'4:5'};
}
function mount({root:host,catalog,task,clubId,current,invoke,profileName,clubName,initial={},onApply=null,onBack=null,onText=null,onImage=null,fixedTask=false,initialAspect=null,onBackLabel='Kembali ke editor',referenceLibrary=null,onJerseyApply=null}){
 need(validCatalog(catalog));if(fixedTask)need(catalog.skills.some(s=>s.id===task));const taskLocked=fixedTask||!!onApply;host.replaceChildren();host.classList.add('gb-ai-workspace');
 const el=(tag,text,parent=host)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent.append(n);return n};
 const button=(label,parent,fn)=>{const b=el('button',label,parent);b.type='button';b.onclick=fn;return b};
 const top=el('div');top.className='gb-ai-workspace-top';el('small','GASBOLA / AI CREATIVE STUDIO',top);el('h3','Ruang kreasi AI',top);el('p','Pilih kebutuhan, isi informasi, periksa biaya, lalu tinjau hasil. Akses produksi masih terbatas.',top);
 const work=el('div');work.className='gb-ai-workspace-grid';const briefPane=el('section',undefined,work);briefPane.className='gb-ai-brief';el('h4','1 · Apa yang ingin Anda buat?',briefPane);const outputPane=el('section',undefined,work);outputPane.className='gb-ai-output';el('h4','2 · Estimasi & hasil',outputPane);
 const label=el('label','Kebutuhan',briefPane);const pick=el('select',undefined,label);
 const groups={};for(const [cap,label] of [['TEXT','Teks & dokumen'],['IMAGE','Gambar & desain'],['VIDEO','Video']]){const g=el('optgroup',undefined,pick);g.label=label;groups[cap]=g}for(const s of catalog.skills.filter(s=>!fixedTask||s.id===task)){const o=el('option',s.label+(mediaAllowed(catalog,s)?'':s.execution==='BLOCKED_PENDING_ADAPTER'?' · belum tersedia':''),groups[s.capability]);o.value=s.id}
 if(catalog.skills.some(s=>s.id===task))pick.value=task;if(taskLocked)pick.disabled=true;if(onBack)button(onBackLabel,top,()=>{if(active()&&!busy&&(!pending||confirm('Pekerjaan belum selesai. Simpan ID pekerjaan untuk pemulihan. Kembali?'))){clearPreview();onBack()}});
 const fields=el('section',undefined,briefPane),status=el('p',undefined,outputPane);status.setAttribute('role','status');
 const recovery=el('details',undefined,briefPane);el('summary','Pulihkan pekerjaan sebelumnya',recovery);
 const recoveryLabel=el('label','ID pekerjaan (pilih kebutuhan dan klub yang sama)',recovery);const recoveryId=el('input',undefined,recoveryLabel);recoveryId.type='text';recoveryId.maxLength=36;recoveryId.autocomplete='off';
 button('Periksa status pekerjaan',recovery,async()=>{if(!active()||busy||!uuid(recoveryId.value.trim())||pending&&pending.id!==recoveryId.value.trim())return;const s=catalog.skills.find(x=>x.id===pick.value);if(!s)return;const c=s.scope==='SELF'?null:clubId;const requestId=recoveryId.value.trim();busy=true;epoch++;clearResult();pick.disabled=true;try{showStatus(await invoke({op:s.capability==='TEXT'?'status':'mediaStatus',requestId}),requestId,s.id,c)}catch{if(active())status.textContent='Status tidak tersedia untuk kebutuhan atau klub ini.'}finally{busy=false;pick.disabled=taskLocked||!!pending}});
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
 const result=el('section',undefined,outputPane);result.className='gb-ai-result';let busy=false,pending=null,epoch=0;let previewUrl=null;const jerseyPreviewUrls=[];
 const clearPreview=()=>{if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null}for(const u of jerseyPreviewUrls.splice(0))URL.revokeObjectURL(u)};const clearResult=()=>{clearPreview();result.replaceChildren()};
 const dialog=host.closest('dialog');if(dialog)dialog.addEventListener('close',clearPreview,{once:true});
 const active=()=>host.isConnected&&current();
 const money=x=>'Rp'+x.toLocaleString('id-ID');
 const labels={displayName:'Nama tampilan',name:'Nama klub',city:'Kota',sport:'Cabang olahraga',vision:'Visi',history:'Sejarah',values:'Nilai klub',position:'Posisi',style:'Gaya bermain',experience:'Pengalaman',subject:'Topik',facts:'Fakta yang boleh dibagikan',channel:'Kanal publikasi',tone:'Gaya bahasa',cta:'Ajakan',clubProfile:'Profil klub',partner:'Calon sponsor',purpose:'Tujuan',benefits:'Manfaat',deliverables:'Paket kerja sama',duration:'Durasi',value:'Nilai penawaran',terms:'Ketentuan'};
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
     if(s==='identity.jersey'){
      const pair=await jerseyPortraits(file);if(!active()||!wrap.isConnected)return;
      const grid=el('div',undefined,wrap);grid.className='gb-jersey-output-grid';
      for(const [key,label] of [['front','Tampak depan · kartu klub'],['back','Tampak belakang']]){
       const card=el('figure',undefined,grid);const url=URL.createObjectURL(pair[key]);jerseyPreviewUrls.push(url);
       const img=el('img',undefined,card);img.src=url;img.alt=label;img.width=800;img.height=1000;
       el('figcaption',label,card);const link=el('a','Unduh '+(key==='front'?'tampak depan':'tampak belakang'),card);link.href=url;link.download=pair[key].name;
      }
      el('p','Periksa kedua tampilan: bentuk utuh, logo benar, motif konsisten, dan tidak ada bagian jersey terpotong. Jika tidak sesuai, jangan terapkan. Pemisahan gambar tidak memakai kredit tambahan.',wrap);
      if(onJerseyApply){
       const slotLabel=el('label','Terapkan tampak depan ke',wrap),slot=el('select',undefined,slotLabel);
       for(const [value,label] of [['','Pilih slot jersey'],['primary','Jersey utama'],['secondary','Jersey cadangan']]){const o=el('option',label,slot);o.value=value}
       const label=el('label','Saya sudah meninjau kualitas, logo dan hak penggunaan desain ini.',wrap),approved=el('input',undefined,label);approved.type='checkbox';
       const apply=button('Terapkan ke profil klub',wrap,async()=>{
        if(!active()||busy||!wrap.isConnected||!approved.checked||!['primary','secondary'].includes(slot.value))return;
        const chosen=slot.value;busy=true;apply.disabled=true;slot.disabled=true;approved.disabled=true;
        try{const saved=await onJerseyApply({clubId:c,slot:chosen,file:pair.front,requestId:id});if(!active()||!wrap.isConnected)return;if(saved===false){status.textContent='Penerapan dibatalkan. Aset klub tidak berubah.';slot.disabled=false;approved.disabled=false;apply.disabled=false;return}need(saved===true);status.textContent='Jersey tersimpan dan terverifikasi pada '+(chosen==='primary'?'slot utama':'slot cadangan')+'.';}
        catch{if(active())status.textContent='Penerapan belum terkonfirmasi. Periksa aset pada profil klub sebelum mencoba lagi.'}
        finally{busy=false}
       });
       const controls=()=>{apply.disabled=!approved.checked||!['primary','secondary'].includes(slot.value)};
       slot.onchange=controls;approved.onchange=controls;controls();
       el('p','Desain kiper dapat diunduh. Profil klub saat ini mendukung dua slot resmi.',wrap);
      }
     }
     const dl=el('a','Unduh berkas yang ditinjau',wrap);dl.href=previewUrl;dl.download=file.name;status.textContent='Berkas privat telah diperiksa ukuran, tipe dan hash. Tinjau isi sebelum publikasi.';
    }catch{if(active())status.textContent='Pratinjau privat belum tersedia. Periksa status tanpa membuat produksi baru.'}finally{busy=false}});
    button('Siapkan unduhan privat (60 detik)',result,async()=>{if(!active()||busy)return;busy=true;try{const d=await invoke({op:'mediaDownload',requestId:id});if(!active())return;need(validDownload(d,id));const previous=result.querySelector('a');if(previous)previous.remove();const a=el('a','Unduh hasil',result);a.href=d.url;a.target='_blank';a.rel='noopener noreferrer';status.textContent='Tautan berlaku 60 detik. Tinjau karya sebelum publikasi.'}catch{if(active())status.textContent='Unduhan belum tersedia.'}finally{busy=false}});
    pending=null;pick.disabled=taskLocked;const submit=fields.querySelector('button[type=submit]');if(submit)submit.disabled=false;
   }else if(['CANCELLED','PROVIDER_FAILED'].includes(r.state)){pending=null;pick.disabled=taskLocked;const submit=fields.querySelector('button[type=submit]');if(submit)submit.disabled=false}else {pending={id,skill:s,club:c};recoveryId.value=id;pick.disabled=true}
   return;
  }
  need(validStatus(r,id,s,c));
  if(!active())return;
  if(r.status==='SUCCEEDED'){status.textContent='Draf tersimpan di jurnal produksi. Tinjau sebelum digunakan.';clearResult();const editors={};for(const [k,v] of Object.entries(r.output.sections)){const l=el('label',labels[k]||k,result);const t=el('textarea',undefined,l);t.rows=4;t.value=v;editors[k]=t}const edited=()=>Object.fromEntries(Object.entries(editors).map(([k,t])=>[k,t.value]));if(onText)for(const [key,t] of Object.entries(editors)){button('Masukkan '+(labels[key]||key)+' ke canvas',t.parentElement,()=>{if(!active()||busy)return;try{onText(key,t.value);status.textContent='Teks ditambahkan sebagai layer. Tinjau tata letak.'}catch(e){status.textContent=e.message||'Teks belum dapat ditambahkan.'}})}button('Unduh draf TXT',result,()=>{if(!active())return;const url=URL.createObjectURL(new Blob([Object.entries(edited()).map(([k,v])=>(labels[k]||k)+'\n'+v).join('\n\n')],{type:'text/plain;charset=utf-8'}));const link=el('a',undefined,result);link.href=url;link.download='gasbola-draf-ai.txt';link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)});button('Salin hasil',result,async()=>{if(!active())return;try{await navigator.clipboard.writeText(Object.values(edited()).join('\n\n'));status.textContent='Hasil disalin.'}catch{status.textContent='Salin teks dari editor secara manual.'}});if(onApply&&s===task&&transferable(s,r.output.sections))button('Gunakan di editor asal',result,()=>{if(!active()||busy)return;const values=transferable(s,edited());if(values&&onApply(values)===false)status.textContent='Hasil melebihi batas isian editor. Ringkas dahulu sebelum menggunakan.'});pending=null;pick.disabled=taskLocked;const submit=fields.querySelector('button[type=submit]');if(submit)submit.disabled=false}
  else {
   clearResult();el('p','ID pekerjaan: '+id,result);
   status.textContent=r.status==='CANCELLED'?'Reservasi dibatalkan sebelum produksi.':r.status==='NOT_FOUND'?'Pekerjaan belum ditemukan. Jangan ulangi produksi sebelum status dipastikan.':r.status==='UNKNOWN'?'Status biaya/hasil belum pasti. Jangan ulangi produksi.':'Pekerjaan tercatat. Periksa kembali status tanpa membuat pekerjaan baru.';
   if(r.status==='RESERVED')button('Batalkan reservasi',result,()=>cancelUnclaimed(id,s,c,'TEXT'));
   button('Periksa status',result,async()=>{if(!active()||busy)return;busy=true;try{showStatus(await invoke({op:'status',requestId:id}),id,s,c)}catch{if(active())status.textContent='Status belum dapat dipastikan.'}finally{busy=false}});
   if(r.status==='CANCELLED'){pending=null;pick.disabled=taskLocked;const submit=fields.querySelector('button[type=submit]');if(submit)submit.disabled=false}else{pending={id,skill:s,club:c};recoveryId.value=id;pick.disabled=true}
  }
 };
 function render(){
  if(!active()||busy||pending)return;epoch++;fields.replaceChildren();clearResult();history.replaceChildren();status.textContent='';
  const s=catalog.skills.find(x=>x.id===pick.value);if(!s)return;
  const c=s.scope==='SELF'?null:clubId;
  if(s.id==='identity.jersey'){
   if(s.version!=='2.0.0'||s.wrapper?.kind!=='JERSEY'||s.wrapper.executionReady!==false||!Array.isArray(s.wrapper.referenceRoles)||s.wrapper.referenceRoles.map(x=>x.role).join(',')!=='CLUB_CREST,SPONSOR_LOGO,DESIGN_REFERENCE'||!uuid(c)){el('p','Jersey Generator belum tersedia untuk akun atau versi layanan ini.',fields);return}
   el('h4','Jersey Generator',fields);el('p','Desain depan dan belakang dalam satu konsep. Editor manual tidak diperlukan untuk membuat konsep AI.',fields);
   const form=el('form',undefined,fields);form.onsubmit=e=>e.preventDefault();
   const roleLabels={CLUB_CREST:'Logo klub (wajib)',SPONSOR_LOGO:'Logo sponsor (opsional)',DESIGN_REFERENCE:'Referensi jersey (opsional)'};
   const valueLabels={HOME:'Utama',AWAY:'Tandang',GOALKEEPER:'Kiper',FOOTBALL:'Sepak bola',FUTSAL:'Futsal',MINI_SOCCER:'Mini soccer',MODERN:'Modern',MINIMAL:'Minimalis',CLASSIC:'Klasik',BOLD:'Ekspresif',CREW:'Bulat',V_NECK:'V-neck',POLO:'Polo',SHORT:'Pendek',LONG:'Panjang'};
   const local={},notes={},fileInputs={},briefInputs={};let referenceApi=null,referenceTitle='',referenceBound=false,referenceBlocked=false,referenceDirty=false;
   for(const role of s.wrapper.referenceRoles){const l=el('label',roleLabels[role.role],form),input=el('input',undefined,l);input.type='file';input.accept='image/png,image/jpeg,image/webp';input.required=role.role==='CLUB_CREST';const note=el('small','Belum dipilih',l);notes[role.role]=note;fileInputs[role.role]=input;input.onchange=()=>{referenceDirty=true;const f=input.files[0];if(f&&(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size<1||f.size>5*1024*1024)){input.value='';delete local[role.role];note.textContent='Pilih PNG, JPG, atau WebP maksimal 5 MiB.'}else {if(f)local[role.role]=f;note.textContent=f?'Dipilih secara lokal: '+f.name:local[role.role]?'Referensi sebelumnya tetap dipilih':'Belum dipilih'};clearResult()};if(role.role!=='CLUB_CREST')button('Hapus pilihan',l,()=>{if(busy)return;delete local[role.role];referenceDirty=true;input.value='';note.textContent='Belum dipilih';clearResult()})}
   for(const f of s.fields){const l=el('label',(f.label||f.key)+(f.required?' *':''),form),t=el(Array.isArray(f.choices)?'select':f.max>160?'textarea':'input',undefined,l);t.required=f.required;briefInputs[f.key]=t;t.oninput=()=>{clearResult();status.textContent='Arahan desain berubah. Periksa estimasi kembali.'};if(Array.isArray(f.choices)){for(const v of f.choices){const o=el('option',valueLabels[v]||v,t);o.value=v}}else{t.maxLength=f.max;t.value=typeof initial[f.key]==='string'?initial[f.key].slice(0,f.max):''}}
   if(catalog.jerseyReferenceCheckReady===true&&typeof referenceLibrary==='function'&&globalThis.GBCreativeStudio?.imageAsset){
    try{referenceApi=referenceLibrary()}catch{}
   }
   if(referenceApi){
    const roles=['CLUB_CREST','SPONSOR_LOGO','DESIGN_REFERENCE'];
    const permission=el('label','Saya berhak menggunakan gambar ini dan mengizinkan penyimpanan privat serta pemeriksaan referensi. Belum ada izin pengiriman ke penyedia AI.',form),consent=el('input',undefined,permission);consent.type='checkbox';
    const pane=el('section',undefined,form);el('h4','Referensi privat',pane);el('p','Simpan dan buka kembali gambar melalui penyimpanan klub. Arahan desain di atas belum disimpan. Produksi dan biaya masih nonaktif.',pane);
    const selector=el('label','ID proyek referensi tersimpan',pane),projectId=el('input',undefined,selector);projectId.type='text';projectId.maxLength=36;projectId.autocomplete='off';
    const updateControls=on=>{for(const n of form.querySelectorAll('input,select,textarea,button'))if(n!==submit)n.disabled=on;pick.disabled=on||taskLocked};
    const run=async(fn)=>{if(!active()||busy)return;busy=true;updateControls(true);clearResult();try{await fn()}catch(e){if(active()){const id=referenceApi.status().uncertain;if(id){projectId.value=id;referenceBlocked=true;status.textContent='Penyimpanan belum pasti. Buka kembali ID proyek ini sebelum menyimpan ulang.'}else{if(referenceApi.status().blocked)referenceBlocked=true;status.textContent='Referensi belum terverifikasi. Periksa izin, format, kuota, dan versi proyek.'}}}finally{busy=false;if(active())updateControls(false)}};
    const review=async()=>{const references=await referenceApi.jerseyReferences();if(!active())return;const checked=await invoke({op:'jerseyReferenceCheck',clubId:c,references});if(!active())return;need(checked?.contract==='GASBOLA_JERSEY_REFERENCE_CHECK_V1'&&checked.clubId===c&&checked.task==='identity.jersey'&&checked.version==='2.0.0'&&checked.executionEnabled===false&&checked.providerTransferEnabled===false&&checked.consentRecorded===false&&checked.structuralCheckOnly===false&&checked.reviewRequired===true&&/^[a-f0-9]{64}$/.test(checked.manifestDigest)&&Array.isArray(checked.references)&&checked.references.length===references.length&&checked.references.every((v,i)=>Object.entries(references[i]).every(([k,val])=>k==='consent'||v[k]===val)&&/^[a-f0-9]{64}$/.test(v.digest)&&v.mime==='image/png'&&Number.isSafeInteger(v.bytes)&&v.bytes>=45&&v.bytes<=524288&&/^[a-f0-9]{64}$/.test(v.sanitizedDigest)&&Number.isSafeInteger(v.sanitizedBytes)&&v.sanitizedBytes>=45&&v.sanitizedBytes<=2097152&&Number.isSafeInteger(v.width)&&v.width>0&&v.width<=2048&&Number.isSafeInteger(v.height)&&v.height>0&&v.height<=2048));el('p','Referensi tersimpan dan diperiksa: '+checked.references.length+' gambar. Belum ada pengiriman ke AIport atau pemotongan kredit.',result);for(const v of checked.references)el('p',roleLabels[v.role]+' · '+v.width+' × '+v.height+' · '+Math.ceil(v.bytes/1024)+' KiB',result);status.textContent='Pemeriksaan gambar dan integritas berhasil; produksi belum aktif.'};
    button('Simpan & periksa referensi',pane,()=>run(async()=>{
     if(!consent.checked||!local.CLUB_CREST||referenceBlocked||referenceApi.status().uncertain||referenceApi.status().blocked){status.textContent='Pilih logo klub, centang izin, dan pulihkan proyek jika penyimpanan sebelumnya belum pasti.';return}
     const images=[];for(const role of roles){if(!local[role])continue;const src=typeof local[role]==='string'?local[role]:await GBCreativeStudio.imageAsset(local[role],{cloud:true});if(!active())return;images.push({role,src})}
     if(new Set(images.map(x=>x.src)).size!==images.length){status.textContent='Gunakan gambar berbeda untuk setiap peran referensi.';return}
     const project=GBCreativeStudio.validate({version:1,ratio:'16:9',width:1920,height:1080,background:'#ffffff',demo:false,layers:images.map(({role,src},i)=>({id:'jersey-'+role,type:'image',name:'JERSEY_REF:'+role,src,x:i*600+20,y:20,w:580,h:580,locked:true}))});
     if(!referenceBound)referenceTitle='Jersey · Referensi '+new Date().toISOString().slice(0,19).replace('T',' ');
     const saved=await referenceApi.save(project,referenceTitle,{asNew:!referenceBound});if(!active())return;referenceBound=true;referenceDirty=false;projectId.value=saved.id;for(const {role,src} of images){local[role]=src;fileInputs[role].value='';notes[role].textContent='Tersimpan privat'}
     if(saved.unusedAssets>0)status.textContent='Referensi tersimpan. Aset lama dapat dibersihkan dengan tindakan terpisah.';await review();
    }));
    button('Buka referensi tersimpan',pane,()=>run(async()=>{
     if(!uuid(projectId.value.trim())){status.textContent='Masukkan ID proyek yang valid.';return}
     const id=projectId.value.trim();referenceBlocked=true;const entries=await referenceApi.list();if(!active())return;const entry=entries.find(x=>x.id===id&&x.title.startsWith('Jersey · Referensi '));need(entry);
     const opened=await referenceApi.open(id,{prepare:project=>{need(project.ratio==='16:9'&&!project.demo&&project.layers.length<=3&&new Set(project.layers.map(l=>l.id)).size===project.layers.length&&project.layers.every(l=>l.type==='image'&&roles.some(k=>l.id==='jersey-'+k&&l.name==='JERSEY_REF:'+k)))}});if(!active())return;need(opened.title===entry.title);referenceTitle=opened.title;referenceBound=true;referenceBlocked=false;referenceDirty=false;for(const k of roles){delete local[k];fileInputs[k].value='';notes[k].textContent='Belum dipilih'}for(const l of opened.project.layers){const k=l.id.slice(7);local[k]=l.src;notes[k].textContent='Tersimpan privat'}consent.checked=false;status.textContent='Referensi dibuka. Centang izin kembali sebelum pemeriksaan. Arahan desain dapat diisi ulang.';
    }));
    button('Periksa kembali referensi',pane,()=>run(async()=>{if(!referenceBound||referenceBlocked||referenceDirty||!consent.checked||!local.CLUB_CREST||Object.values(local).some(x=>typeof x!=='string')){status.textContent='Buka atau simpan referensi dan centang izin dahulu.';return}await review()}));
    button('Bersihkan aset lama',pane,()=>run(async()=>{if(!referenceBound||referenceBlocked||!consent.checked){status.textContent='Buka referensi dan centang izin dahulu.';return}if(!confirm('Hapus hanya aset yang tidak lagi digunakan oleh proyek referensi ini?'))return;await referenceApi.cleanup();if(active())status.textContent='Aset lama dibersihkan. Periksa ulang referensi untuk versi terbaru.'}));
    el('p','Catat ID proyek agar dapat dibuka kembali setelah menutup halaman.',pane);
   }else el('p','Referensi hanya dipilih di perangkat ini. Belum diunggah atau disimpan. Jangan tutup jika masih perlu menyalin arahan desain.',form);
   const submit=el('button',referenceApi&&catalog.jerseyQuoteReady===true?'Periksa estimasi':'Periksa estimasi — belum tersedia',form);submit.type='button';submit.disabled=!(referenceApi&&catalog.jerseyQuoteReady===true);
   if(!submit.disabled)submit.onclick=async()=>{if(!active()||busy||!referenceBound||referenceBlocked||referenceDirty||!local.CLUB_CREST||Object.values(local).some(x=>typeof x!=='string')){status.textContent='Simpan referensi terlebih dahulu.';return}const permission=form.querySelector('input[type=checkbox]');if(!permission?.checked){status.textContent='Centang izin pemeriksaan referensi.';return}if(Object.entries(briefInputs).some(([k,v])=>s.fields.find(f=>f.key===k)?.required&&!v.value.trim())){status.textContent='Lengkapi arahan desain.';return}busy=true;submit.disabled=true;pick.disabled=true;const controls=[...form.querySelectorAll('input,select,textarea,button')].filter(n=>n!==submit).map(n=>[n,n.disabled]);for(const [n] of controls)n.disabled=true;clearResult();try{const references=await referenceApi.jerseyReferences(),requestId=crypto.randomUUID(),input=Object.fromEntries(Object.entries(briefInputs).map(([k,v])=>[k,v.value.trim()]));if(!active())return;const d=await invoke({op:'jerseyQuote',clubId:c,requestId,input,references});if(!active())return;const q=d?.quote;need(d?.contract==='GASBOLA_JERSEY_QUOTE_V1'&&d.clubId===c&&d.estimatedOnly===true&&d.actualBillingVerified===false&&d.executionEnabled===false&&d.providerTransferEnabled===false&&d.reviewRequired===true&&q?.requestId===requestId&&q.version==='2.0.0'&&q.mode==='EDIT_IMAGE'&&q.model==='gpt-image-2-img2img'&&q.resolution==='1k'&&/^[a-f0-9]{64}$/.test(q.inputDigest)&&/^[a-f0-9]{64}$/.test(q.manifestDigest)&&Number.isSafeInteger(q.estimatedIdr)&&q.estimatedIdr>0&&Number.isSafeInteger(q.creditUnits)&&q.creditUnits>0);el('p','Estimasi biaya provider '+money(q.estimatedIdr)+'; bukan tagihan final.',result);el('p','Estimasi kredit promosi: '+q.creditUnits+' unit. Belum ada reservasi atau pemotongan.',result);el('p','Produksi belum aktif. Tidak ada transfer gambar ke AIport.',result);status.textContent='Estimasi tersedia untuk peninjauan pilot.'}catch{if(active())status.textContent='Estimasi belum tersedia. Periksa referensi dan kebijakan layanan.'}finally{busy=false;if(active()){for(const [n,was] of controls)n.disabled=was;submit.disabled=false;pick.disabled=taskLocked}}};
   status.textContent=referenceApi?'Persiapan referensi privat tersedia untuk pilot terbatas. Produksi belum aktif.':'Produksi Jersey Generator belum aktif. Pengiriman referensi privat dan kebijakan biaya belum terverifikasi.';return;
  }
  const isMedia=mediaAllowed(catalog,s);
  if((!isMedia&&(s.execution!=='TEXT_PILOT_CANDIDATE'||s.capability!=='TEXT'))||s.scope!=='SELF'&&!uuid(c)){el('p','Fasilitas ini belum tersedia untuk produksi. Gunakan alur manual di workspace.',fields);return}
  const form=el('form',undefined,fields);const inputs={};const requiredFields=s.fields.filter(f=>f.required),optionalFields=s.fields.filter(f=>!f.required);const requiredPane=el('div',undefined,form);requiredPane.className='gb-ai-required-fields';const optionalPane=optionalFields.length?el('details',undefined,form):null;if(optionalPane){optionalPane.className='gb-ai-optional-fields';el('summary','Informasi tambahan (opsional)',optionalPane)}
  for(const f of [...requiredFields,...optionalFields]){const l=el('label',(labels[f.key]||f.key.replace(/([A-Z])/g,' $1'))+(f.required?' *':''),f.required?requiredPane:optionalPane);const t=el('textarea',undefined,l);t.rows=f.max>200?3:2;t.maxLength=f.max;t.required=f.required;t.value=typeof initial[f.key]==='string'&&s.id===task?initial[f.key].slice(0,f.max):f.key==='displayName'?profileName.slice(0,f.max):f.key==='name'?clubName.slice(0,f.max):'';inputs[f.key]=t}
  let aspect=null;
  if(isMedia){const l=el('label','Rasio karya',form);aspect=el('select',undefined,l);for(const ratio of (s.capability==='VIDEO'?['16:9','9:16','1:1']:['1:1','4:5','16:9','9:16'])){const o=el('option',ratio,aspect);o.value=ratio}if(initialAspect&&[...aspect.options].some(o=>o.value===initialAspect))aspect.value=initialAspect;el('p',s.capability==='VIDEO'?'Video 6 detik · 720p · tanpa audio':'Gambar 1k · draf untuk review',form)}
  const consent=el('label','Saya setuju mengirim brief ini ke penyedia AI; tanpa data pribadi atau internal yang tidak diizinkan.',form);const check=el('input',undefined,consent);check.type='checkbox';check.required=true;
  const quoteBtn=el('button','Periksa estimasi',form);quoteBtn.type='submit';quoteBtn.className='primary';
  form.onsubmit=async e=>{
   e.preventDefault();if(!active()||busy||pending||!form.reportValidity())return;busy=true;quoteBtn.disabled=true;pick.disabled=true;const ticket=++epoch;clearResult();const input=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value.trim()]));const options=isMedia?(s.capability==='VIDEO'?{aspect:aspect.value,duration:6}:{aspect:aspect.value}):null;const brief={task:s.id,clubId:c,input,...(isMedia?{options}:{})};
   try{const q=await invoke({op:isMedia?'mediaQuote':'quote',...brief});if(!active()||ticket!==epoch)return;need(isMedia?validMediaQuote(q):validQuote(q));clearResult();el('p','Estimasi biaya provider '+money(q.quote.estimatedIdr)+'; bukan tagihan final.',result);el('p',q.quote.creditUnits>0?'Kredit promosi yang akan dicadangkan: '+q.quote.creditUnits+' kredit.':'Kredit promosi: 0 (tidak ada pengurangan).',result);el('p','Konfirmasi hanya jika brief dan jumlah kredit sudah benar.',result);
    const run=button('Konfirmasi & hasilkan',result,async()=>{if(!active()||busy||pending||ticket!==epoch||pick.value!==s.id||!check.checked)return;if(Object.entries(inputs).some(([k,v])=>v.value.trim()!==input[k])||isMedia&&aspect.value!==options.aspect){status.textContent='Brief berubah. Periksa estimasi ulang.';clearResult();return}busy=true;run.disabled=true;quoteBtn.disabled=true;pick.disabled=true;const id=crypto.randomUUID();pending={id,skill:s.id,club:c};recoveryId.value=id;clearResult();el('p','ID pekerjaan: '+id,result);const recover=button('Periksa status',result,async()=>{if(!active()||busy)return;busy=true;try{showStatus(await invoke({op:isMedia?'mediaStatus':'status',requestId:id}),id,s.id,c)}catch{if(active())status.textContent='Status belum dapat diperiksa. Jangan ulangi produksi.'}finally{busy=false}});status.textContent='Memproses pekerjaan…';
     try{showStatus(await invoke({op:isMedia?'mediaRun':'run',...brief,quote:q.quote,requestId:id,confirmed:true}),id,s.id,c)}catch{if(active())status.textContent='Hasil belum dapat dipastikan. Gunakan Periksa status; jangan ulangi produksi.'}finally{busy=false;recover.disabled=false}
    });run.className='primary';
   }catch{if(active())status.textContent='Estimasi belum tersedia. Layanan mungkin belum aktif atau kebijakan belum lengkap.'}finally{busy=false;quoteBtn.disabled=false;pick.disabled=taskLocked||!!pending}
  };
 }
 pick.onchange=render;render();
}
const api=Object.freeze({mount,guidedCreativePlan,validCatalog,validQuote,validStatus,validHistory,validMediaQuote,validMediaStatus,validMediaHistory,validDownload,verifiedAsset,jerseyPortraits,transferable});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBAIProduction=api;
})(globalThis);
