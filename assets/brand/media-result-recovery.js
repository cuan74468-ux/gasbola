/* Scoped recovery of existing media jobs. No quote, generation, reserve, or automatic retry.
 * Existing gateway controls and verifiedAsset are authoritative. */
(function(root){'use strict';
const tasks=Object.freeze({'identity.logo':'IMAGE','identity.jersey':'IMAGE','identity.photo':'IMAGE','media.video':'VIDEO'});
const states=['RESERVED','SUBMITTING','UNKNOWN','PENDING','PROCESSING','IMPORTING','PROVIDER_FAILED','IMPORTED','CANCELLED'];
const labels={RESERVED:'Tercatat',SUBMITTING:'Menunggu bukti pengiriman',UNKNOWN:'Status atau biaya belum pasti',PENDING:'Menunggu hasil',PROCESSING:'Diproses',IMPORTING:'Impor hasil',PROVIDER_FAILED:'Provider gagal',IMPORTED:'Aset privat tersedia',CANCELLED:'Dibatalkan'};
const need=v=>{if(!v)throw Error('MEDIA_RECOVERY_INVALID')};
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===keys.slice().sort().join(',');
const scope=(task,clubId,capability)=>Object.hasOwn(tasks,task)&&tasks[task]===capability&&(task==='identity.photo'?clubId===null:uuid(clubId));
const price=x=>Number.isSafeInteger(x)&&x>0;
function validHistory(h,task,clubId,capability){
 return !!(scope(task,clubId,capability)&&exact(h,['jobs','actualBillingVerified'])&&h.actualBillingVerified===false&&Array.isArray(h.jobs)&&h.jobs.length<=20&&new Set(h.jobs.map(j=>j?.requestId)).size===h.jobs.length&&h.jobs.every(j=>exact(j,['requestId','task','clubId','state','estimatedIdr','createdAt'])&&uuid(j.requestId)&&j.task===task&&j.clubId===clubId&&states.includes(j.state)&&price(j.estimatedIdr)&&typeof j.createdAt==='string'&&Number.isFinite(Date.parse(j.createdAt))));
}
function validStatus(x,task,clubId,capability,requestId,customer=false){
 return !!(scope(task,clubId,capability)&&uuid(requestId)&&(exact(x,['state'])&&x.state==='NOT_FOUND'||exact(x,['state','requestId','task','clubId','capability','estimatedIdr','canImport','assetReady','reviewRequired','actualBillingVerified'])&&x.task===task&&x.clubId===clubId&&x.requestId===requestId&&x.capability===capability&&states.includes(x.state)&&price(x.estimatedIdr)&&typeof x.canImport==='boolean'&&(customer?typeof x.assetReady==='boolean'&&(!x.assetReady||x.state==='IMPORTED'):x.assetReady===(x.state==='IMPORTED'))&&(!x.canImport||['PENDING','PROCESSING','IMPORTING'].includes(x.state))&&x.reviewRequired===true&&x.actualBillingVerified===false));
}
function nextActions(x){
 if(!x||x.state==='NOT_FOUND')return ['mediaStatus'];
 return ['mediaStatus',...(x.canImport===true&&['PENDING','PROCESSING','IMPORTING'].includes(x.state)?['mediaImport']:[]),...(x.state==='IMPORTED'&&x.assetReady===true?['mediaDownload']:[])];
}
// Cancellation is only for an existing RESERVED job. Never retry a dispatch.
async function cancelReserved({modality,requestId,read,invoke,current,confirm}){
 need(['TEXT','MEDIA'].includes(modality)&&uuid(requestId)&&typeof confirm==='function');
 const key=modality==='TEXT'?'status':'state',before=await read(requestId);need(current()&&confirm()===true);
 if(before[key]!=='RESERVED')return before;
 const result=await invoke({op:'cancelUnclaimed',modality,requestId});
 need(current()&&exact(result,['requestId','modality','state','cancelled','actualBillingVerified'])&&result.requestId===requestId&&result.modality===modality&&result.actualBillingVerified===false&&typeof result.cancelled==='boolean'&&result.cancelled===(result.state==='CANCELLED'));
 const fresh=await read(requestId);need(current()&&(!result.cancelled||fresh[key]==='CANCELLED'));return fresh;
}
function mount({root:host,task,clubId,capability,current,invoke,verify,split,assetTarget=null,customer=false,canWork=()=>true,setWorking=()=>{}}){
 need(host&&scope(task,clubId,capability)&&typeof verify==='function'&&typeof current==='function'&&typeof invoke==='function');
 host.replaceChildren();host.classList.add('gb-media-recovery');const el=(tag,t,parent=host)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;parent.append(n);return n};
 el('h4','Riwayat hasil AI privat');el('p','Buka pekerjaan yang sudah tercatat. Pemeriksaan dan impor tidak mengirim ulang permintaan generasi. Biaya historis yang belum pasti tetap belum pasti.');
 const load=el('button','Muat riwayat hasil');load.type='button';const msg=el('p');msg.setAttribute('role','status');const list=el('div'),output=el('section');let busy=false,revision=0,urls=[];
 const active=()=>current()&&host.isConnected;
 const clear=()=>{revision++;for(const u of urls)URL.revokeObjectURL(u);urls=[];output.replaceChildren()};
 const guard=()=>active()&&!busy&&canWork();
 const run=async fn=>{if(!guard())return;busy=true;setWorking(true);const controls=[...host.querySelectorAll('button,input')].map(n=>[n,n.disabled]);for(const [n] of controls)n.disabled=true;
  try{await fn()}catch{if(active())msg.textContent='Status atau aset belum dapat diverifikasi. Jangan mengulangi produksi.'}
  finally{busy=false;setWorking(false);if(active())for(const [n,v] of controls)if(n.isConnected)n.disabled=v}
 };
 const button=(label,parent,action)=>{const n=el('button',label,parent);n.type='button';n.onclick=()=>run(action);return n};
 const status=async requestId=>{const x=await invoke({op:'mediaStatus',requestId});need(validStatus(x,task,clubId,capability,requestId,customer));return x};
 const disposeWhenRemoved=()=>{if(!host.isConnected){clear();observer.disconnect()}};
 const observer=new MutationObserver(disposeWhenRemoved);observer.observe(document.documentElement,{childList:true,subtree:true});
 // Dialog closure also revokes previews; no signed URL is rendered or stored.
 const dialog=host.closest('dialog');if(dialog)dialog.addEventListener('close',()=>{clear();observer.disconnect()},{once:true});
 const draw=async(requestId,x)=>{
  if(!active())return;clear();const seq=revision;el('strong',labels[x.state]||'Belum ditemukan',output);if(x.estimatedIdr&&!customer)el('p','Estimasi provider Rp'+x.estimatedIdr.toLocaleString('id-ID')+' · bukan tagihan akhir',output);
  if(customer&&x.state==='IMPORTED'&&!x.assetReady)el('p','Hasil selesai, tetapi akses aset saat ini dibatasi.',output);
  button('Periksa status',output,async()=>draw(requestId,await status(requestId)));
  if(x.state==='RESERVED'){const l=el('label','Saya ingin membatalkan reservasi yang belum diklaim worker.',output),check=el('input',undefined,l);check.type='checkbox';const stop=button('Batalkan reservasi',output,async()=>{if(!check.checked)return;const fresh=await cancelReserved({modality:'MEDIA',requestId,read:status,invoke,current:active,confirm:()=>check.checked});await draw(requestId,fresh)});stop.disabled=true;check.onchange=()=>{stop.disabled=!check.checked}}
  if(nextActions(x).includes('mediaImport'))button('Periksa & impor hasil existing',output,async()=>{
   const before=await status(requestId);if(!active())return;
   if(!nextActions(before).includes('mediaImport')){await draw(requestId,before);return}
   const fresh=await invoke({op:'mediaImport',requestId});need(validStatus(fresh,task,clubId,capability,requestId,customer));await draw(requestId,fresh)
  });
  if(nextActions(x).includes('mediaDownload'))button('Tinjau berkas privat',output,async()=>{
   const before=await status(requestId);if(!active())return;need(nextActions(before).includes('mediaDownload'));
   const d=await invoke({op:'mediaDownload',requestId});if(!active())return;
   const file=await verify(d,requestId,capability);if(!active()||seq!==revision)return;
   need(file instanceof Blob&&file.size>0&&file.size<=8*1024*1024&&(capability==='VIDEO'?file.type==='video/mp4':['image/png','image/jpeg','image/webp'].includes(file.type)));
   const prior=output.querySelector('[data-recovered-preview]');if(prior)prior.remove();for(const u of urls)URL.revokeObjectURL(u);urls=[];
   const panel=el('section',undefined,output);panel.dataset.recoveredPreview='true';
   const assets=[['Berkas asli',file]];
   if(task==='identity.jersey'){need(typeof split==='function');const pair=await split(file);if(!active()||seq!==revision)return;need(pair?.front instanceof Blob&&pair?.back instanceof Blob&&pair.front.size>0&&pair.back.size>0);assets.push(['Kartu tampak depan',pair.front],['Kartu tampak belakang',pair.back])}
   if(!active()||seq!==revision)return;
   const entries=[];for(const [label,asset] of assets){const u=URL.createObjectURL(asset);urls.push(u);el('strong',label,panel);const preview=el(asset.type==='video/mp4'?'video':'img',undefined,panel);preview.src=u;if(asset.type==='video/mp4'){preview.controls=true;preview.preload='metadata';preview.playsInline=true}else preview.alt=label+' · hasil AI untuk peninjauan';entries.push([label,asset,u])}
   el('p',task==='identity.jersey'?'Periksa kedua tampilan, logo, bentuk, konsistensi warna, dan bagian yang terpotong.':task==='identity.logo'?'Periksa nama, orisinalitas dan hak penggunaan logo; bukan jaminan transparansi atau logo final.':task==='identity.photo'?'Periksa bahwa wajah, ciri fisik dan pakaian benar-benar sesuai foto diri. Jangan terapkan hasil jika identitas berubah.':'Periksa adegan, identitas, hak penggunaan dan informasi; ini klip konsep, bukan video final.',panel);
   const label=el('label','Saya sudah meninjau kualitas, fakta dan hak penggunaan hasil ini.',panel),check=el('input',undefined,label);check.type='checkbox';
   for(const [name,asset,url] of entries){const save=button('Unduh '+name.toLowerCase(),panel,async()=>{
    if(!check.checked||!panel.isConnected||seq!==revision)return;
    const fresh=await status(requestId);if(!active()||seq!==revision||!check.checked||!panel.isConnected)return;need(nextActions(fresh).includes('mediaDownload'));
    const a=document.createElement('a');a.href=url;a.download=asset.name||'gasbola-result';document.body.append(a);try{a.click()}finally{a.remove()}
   });save.disabled=true;check.addEventListener('change',()=>{save.disabled=!check.checked})}
   if(assetTarget&&root.GBCreativeAssetApply&&['identity.logo','identity.jersey','identity.photo'].includes(task)){const dest=el('section',undefined,panel);root.GBCreativeAssetApply.mount({root:dest,target:assetTarget,file:task==='identity.jersey'?assets[1][1]:file,current:()=>active()&&seq===revision&&panel.isConnected&&check.checked,canWork:guard,run,verifySource:async()=>{const fresh=await status(requestId);need(nextActions(fresh).includes('mediaDownload'));}})}
   msg.textContent='Berkas diperiksa melalui gateway dan pemeriksa aset existing. Hasil belum diterapkan atau dipublikasikan.';
  });
 };
 load.onclick=()=>run(async()=>{clear();list.replaceChildren();const h=await invoke({op:'mediaHistory',task,clubId});if(!active())return;need(validHistory(h,task,clubId,capability));if(!h.jobs.length){el('p','Belum ada pekerjaan tercatat.',list);return}for(const j of h.jobs)button(new Date(j.createdAt).toLocaleString('id-ID')+' · '+labels[j.state],list,async()=>draw(j.requestId,await status(j.requestId)));msg.textContent='Riwayat berhasil dibaca.'});
}
const api=Object.freeze({validHistory,validStatus,nextActions,cancelReserved,mount});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBMediaResultRecovery=api;
})(typeof globalThis!=='undefined'?globalThis:this);
