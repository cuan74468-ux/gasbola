/* Private, local reference preparation. This is not identity.photo AI execution. */
(function(root){'use strict';
const MAX_FILE=5*1024*1024,MAX_PIXELS=1800*1800;
const need=v=>{if(!v)throw Error('PHOTO_REFERENCE_INVALID')};
const validFile=f=>!!(f&&['image/jpeg','image/png','image/webp'].includes(f.type)&&Number.isSafeInteger(f.size)&&f.size>0&&f.size<=MAX_FILE);
const validData=s=>typeof s==='string'&&s.length<=12*1024*1024&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(s);
const validDimensions=(w,h)=>Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&w>0&&h>0&&w<=1800&&h<=1800&&w*h<=MAX_PIXELS;
function referenceBlob(src){need(validData(src));const raw=atob(src.split(',')[1]),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return new Blob([bytes],{type:'image/jpeg'})}
function mount({root:host,current,prepare,assetTarget=null}){
 need(host&&typeof current==='function'&&typeof prepare==='function');host.replaceChildren();host.classList.add('gb-player-photo-prep');
 const el=(tag,t,parent=host)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;parent.append(n);return n};
 el('h3','Siapkan foto pribadi');el('p','Pilih foto diri sendiri. Sistem menormalkan foto menjadi JPEG lokal tanpa metadata asli. Tidak ada perubahan wajah, penggantian latar atau pengiriman ke AIport. Foto hanya disimpan ke profil jika Anda memilih dan menyetujuinya.');
 const l=el('label','Foto JPG, PNG atau WebP · maksimal 5 MB'),file=el('input',undefined,l);file.type='file';file.accept='image/jpeg,image/png,image/webp';
 const consent=el('label','Foto ini menampilkan diri saya dan saya berhak menggunakannya.'),check=el('input',undefined,consent);check.type='checkbox';
 const build=el('button','Siapkan referensi');build.type='button';build.disabled=true;
 const status=el('p');status.setAttribute('role','status');const out=el('section');
 let selected=null,rev=0,busy=false;const active=()=>current()&&host.isConnected;
 const reset=()=>{rev++;out.replaceChildren();status.textContent='';build.disabled=busy||!selected||!check.checked};
 file.onchange=()=>{selected=validFile(file.files?.[0])?file.files[0]:null;reset();if(!selected)status.textContent='Pilih foto yang valid (maksimal 5 MB).'};
 check.onchange=reset;
 build.onclick=async()=>{if(!active()||busy||!check.checked||!validFile(selected))return;const seq=++rev,chosen=selected;busy=true;build.disabled=file.disabled=check.disabled=true;out.replaceChildren();status.textContent='Memeriksa dan menyiapkan foto…';
  try{const src=await prepare(chosen);if(!active()||seq!==rev)return;need(validData(src));const img=new Image();img.src=src;await img.decode();if(!active()||seq!==rev)return;need(validDimensions(img.naturalWidth,img.naturalHeight));img.alt='Pratinjau foto pribadi yang dinormalisasi';out.append(img);
   el('p',img.naturalWidth+' × '+img.naturalHeight+' piksel · JPEG lokal · bukan hasil AI',out);
   const label=el('label','Saya sudah meninjau foto referensi ini.',out),review=el('input',undefined,label);review.type='checkbox';
   const b=el('button','Unduh foto referensi'),valid=()=>active()&&seq===rev&&check.checked&&review.checked&&b.isConnected;b.type='button';b.disabled=true;out.append(b);review.onchange=()=>{b.disabled=!valid()};
   b.onclick=()=>{if(!valid())return;try{const blob=referenceBlob(src),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='gasbola-photo-reference.jpg';document.body.append(a);try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}}catch{if(active())status.textContent='Foto belum dapat diunduh.'}};
   if(assetTarget?.kind==='profile'&&root.GBCreativeAssetApply){const dest=el('section',undefined,out);const allowed=()=>valid()&&assetTarget.current();const run=async fn=>{if(busy||!allowed())return;busy=true;const controls=[...host.querySelectorAll('button,input,select')].map(n=>[n,n.disabled]);for(const [n] of controls)n.disabled=true;try{await fn()}finally{busy=false;if(active())for(const [n,old] of controls)if(n.isConnected)n.disabled=old}};root.GBCreativeAssetApply.mount({root:dest,target:assetTarget,file:referenceBlob(src),current:allowed,canWork:()=>!busy,run,verifySource:async()=>{need(allowed()&&seq===rev&&validData(src))}})}
   el('p','Editing AI profesional belum tersedia. Referensi ini bukan hasil AI dan belum dikirim ke provider.',out);status.textContent='Foto referensi siap ditinjau.';
  }catch{if(active()&&seq===rev){out.replaceChildren();status.textContent='Foto belum dapat disiapkan. Gunakan berkas foto yang valid.'}}
  finally{busy=false;if(active()){file.disabled=check.disabled=false;build.disabled=!selected||!check.checked}}
 };
}

const task='identity.photo',uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x),sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),positive=x=>Number.isSafeInteger(x)&&x>0;
const choices={style:[['SPORTS_STUDIO','Sports Studio'],['TEAM_MEDIA_DAY','Team Media Day'],['CLEAN_EDITORIAL','Clean Editorial']],background:[['NEUTRAL_LIGHT','Netral terang'],['NEUTRAL_DARK','Netral gelap'],['SOFT_STADIUM','Stadion lembut']],lighting:[['SOFT_STUDIO','Studio lembut'],['NATURAL','Natural'],['SPORTS_EDITORIAL','Editorial olahraga']]};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function photoCatalog(c,actor){
 const e=c?.entitlement,s=c?.skills?.[0];
 return !!(c?.pilotOnly===true&&c.executionEnabled===false&&Array.isArray(c.skills)&&c.skills.length===1&&s?.id===task&&s.scope==='SELF'&&s.capability==='IMAGE'&&s.version==='1.0.0'&&typeof c.playerPhotoRunReady==='boolean'&&e?.contract==='GASBOLA_AI_USER_ENTITLEMENT_V1'&&e.actor===actor&&e.task===task&&e.clubId===null&&e.scopeEligible===true&&e.executionEnabled===false&&e.paymentsEnabled===false&&e.cashValue===false&&['policyEnabled','entitled','creditEnabled','sufficientCredit'].every(k=>typeof e[k]==='boolean')&&['available','held','spent'].every(k=>Number.isSafeInteger(e[k])&&e[k]>=0)&&(e.creditUnits===null||positive(e.creditUnits))&&(!c.playerPhotoRunReady||e.policyEnabled&&e.entitled&&e.creditEnabled&&e.sufficientCredit&&positive(e.creditUnits)&&e.available>=e.creditUnits));
}
function validPhotoQuote(x,r,id){
 const q=x?.quote,v=x?.reference;
 return !!(r?.selfConsent===true&&uuid(r.projectId)&&uuid(r.assetId)&&positive(r.revision)&&uuid(id)&&x?.contract==='GASBOLA_PLAYER_PHOTO_QUOTE_V1'&&x.task===task&&x.version==='1.0.0'&&x.promptVersion==='PHOTO_SELF_PORTRAIT_V1'&&x.executionEnabled===false&&x.providerTransferEnabled===false&&x.identityVerified===false&&x.consentRecorded===false&&x.estimatedOnly===true&&x.actualBillingVerified===false&&x.dispatchEnabled===false&&x.reviewRequired===true&&v?.role==='SELF_PORTRAIT'&&v.projectId===r.projectId&&v.revision===r.revision&&v.assetId===r.assetId&&v.mime==='image/png'&&sha(v.digest)&&sha(v.sanitizedDigest)&&positive(v.bytes)&&v.bytes<=524288&&positive(v.sanitizedBytes)&&v.sanitizedBytes<=2097152&&Number.isInteger(v.width)&&v.width>=320&&v.width<=1200&&Number.isInteger(v.height)&&v.height>=320&&v.height<=1200&&q?.requestId===id&&Object.keys(q).sort().join(',')==='creditUnits,estimatedIdr,inputDigest,manifestDigest,mediaRevision,mode,model,policyRevision,promptDigest,requestId,resolution'&&sha(q.inputDigest)&&sha(q.manifestDigest)&&q.manifestDigest===x.manifestDigest&&sha(q.promptDigest)&&q.mode==='EDIT_IMAGE'&&q.model==='gpt-image-2-img2img'&&q.resolution==='1k'&&positive(q.creditUnits)&&q.creditUnits<=100000&&positive(q.estimatedIdr)&&['policyRevision','mediaRevision'].every(k=>Number.isSafeInteger(q[k])&&q[k]>=0));
}
function createPhotoJournal({actor,storage,withLock,invoke,current,recovery}){
 need(uuid(actor)&&storage&&typeof withLock==='function'&&typeof invoke==='function'&&typeof current==='function'&&recovery);
 const key='gasbola:customer-photo:v1:'+actor,terminal=['IMPORTED','PROVIDER_FAILED','CANCELLED'];
 const read=()=>{const raw=storage.getItem(key);if(raw===null)return null;const j=JSON.parse(raw);need(j&&Object.keys(j).sort().join(',')==='estimatedIdr,requestId'&&uuid(j.requestId)&&positive(j.estimatedIdr));return j};
 const recover=()=>withLock(key,async()=>{need(current());const j=read();if(!j)return 'EMPTY';const x=await invoke({op:'customerMediaStatus',requestId:j.requestId});need(current()&&recovery.validStatus(x,task,null,'IMAGE',j.requestId,true));if(x.state!=='NOT_FOUND')need(x.estimatedIdr===j.estimatedIdr);if(terminal.includes(x.state)){need(same(read(),j));storage.removeItem(key);need(read()===null)}return x.state});
 const start=({reference,input,estimate,confirmed,fresh})=>withLock(key,async()=>{
  const q=estimate.quote;need(current()&&confirmed()===true&&read()===null&&validPhotoQuote(estimate,reference,q.requestId));
  const h=await invoke({op:'customerMediaHistory',task,clubId:null});need(current()&&confirmed()===true&&recovery.validHistory(h,task,null,'IMAGE')&&h.jobs.every(j=>terminal.includes(j.state))&&read()===null);
  need(same(await fresh(),reference)&&current()&&confirmed()===true);
  const j={requestId:q.requestId,estimatedIdr:q.estimatedIdr};storage.setItem(key,JSON.stringify(j));need(same(read(),j));
  const x=await invoke({op:'playerPhotoRun',requestId:q.requestId,reference,input,quote:q,confirmed:true,transferConsent:true});
  need(current()&&x?.contract==='GASBOLA_PLAYER_PHOTO_RUN_V1'&&x.requestId===j.requestId&&typeof x.replayed==='boolean'&&x.reviewRequired===true&&x.actualBillingVerified===false&&['RESERVED','SUBMITTING','UNKNOWN','PENDING','PROCESSING','IMPORTING',...terminal].includes(x.state));
  return x.state;
 });
 return Object.freeze({read,recover,start});
}
function mountAI({root:host,actor,current,invoke,library,imageAsset,assetTarget}){
 need(host&&uuid(actor)&&library&&typeof imageAsset==='function');host.replaceChildren();host.classList.add('gb-player-photo-prep');
 const el=(tag,text,parent=host)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent.append(n);return n};
 const active=()=>current()&&host.isConnected;let busy=false,revision=0,ref=null,bound=false,ready=false,journal=null;
 el('h3','Foto pemain profesional');el('p','Gunakan foto diri sendiri. Pilih gaya, latar dan pencahayaan. Foto referensi disimpan privat; transfer ke AIport hanya setelah persetujuan terpisah.');
 const balance=el('p','Memeriksa akses layanan…'),status=el('p');status.setAttribute('role','status');
 const form=el('section'),refOut=el('section',undefined,form),result=el('section'),history=el('section');
 const run=async fn=>{if(!active()||busy)return;busy=true;const nodes=[...host.querySelectorAll('button,input,select')].map(n=>[n,n.disabled]);for(const [n] of nodes)n.disabled=true;
  try{await fn()}catch{if(active())status.textContent='Permintaan belum terverifikasi. Periksa referensi, akses atau riwayat sebelum mencoba lagi.'}finally{busy=false;if(active())for(const [n,v] of nodes)if(n.isConnected)n.disabled=v}};
 const button=(label,parent,fn)=>{const n=el('button',label,parent);n.type='button';n.onclick=()=>run(fn);return n};
 const reset=()=>{revision++;result.replaceChildren();};
 const file=el('input',undefined,el('label','Foto JPG, PNG atau WebP · maksimal 5 MB',form));file.type='file';file.accept='image/jpeg,image/png,image/webp';
 const consent=el('input',undefined,el('label','Foto ini adalah diri saya dan saya memiliki hak penggunaan.',form));consent.type='checkbox';
 const invalidate=()=>{ref=null;reset();refOut.replaceChildren();status.textContent='Simpan dan tinjau referensi baru sebelum estimasi.'};file.onchange=invalidate;consent.onchange=reset;
 button('Simpan referensi privat',form,async()=>{
  need(consent.checked&&validFile(file.files?.[0]));ref=null;reset();const src=await imageAsset(file.files[0]);need(active()&&consent.checked);
  const im=new Image();im.src=src;await im.decode();need(active()&&im.naturalWidth>=320&&im.naturalHeight>=320&&im.naturalWidth<=1200&&im.naturalHeight<=1200);
  const doc={version:1,width:1080,height:1080,ratio:'1:1',background:'#FFFFFF',demo:false,layers:[{id:'player-photo-reference',type:'image',name:'PHOTO_REF:SELF',x:0,y:0,w:1080,h:1080,rotation:0,opacity:1,visible:true,locked:true,color:'#FFFFFF',text:'',font:'sport',weight:700,size:48,align:'center',src}]};
  await library.save(doc,bound?library.status().title:'Foto pemain · Referensi '+new Date().toISOString().slice(0,19).replace('T',' '),{asNew:!bound});
  need(active()&&consent.checked);bound=true;ref=await library.playerPhotoReference();need(active());reset();refOut.replaceChildren();im.alt='Foto pribadi tersimpan sebagai referensi';refOut.append(im);status.textContent='Referensi tersimpan privat. Belum ada transfer ke provider.';
 });
 const archive=el('details',undefined,form);el('summary','Buka referensi tersimpan',archive);const list=el('select',undefined,archive);
 button('Muat daftar',archive,async()=>{const rows=await library.list();need(active());list.replaceChildren();for(const row of rows.filter(x=>x.title.startsWith('Foto pemain · Referensi '))){const o=el('option',row.title,list);o.value=row.id}});
 button('Buka referensi',archive,async()=>{need(uuid(list.value));const x=await library.open(list.value);need(active()&&x.project.layers.length===1&&x.project.layers[0].id==='player-photo-reference'&&x.project.layers[0].name==='PHOTO_REF:SELF');bound=true;file.value='';consent.checked=false;ref=await library.playerPhotoReference();need(active());reset();refOut.replaceChildren();const im=new Image();im.src=x.project.layers[0].src;await im.decode();need(active());im.alt='Referensi privat tersimpan';refOut.append(im);status.textContent='Tinjau referensi lalu centang ulang izin.'});
 const selectors={};for(const [key,options] of Object.entries(choices)){const select=el('select',undefined,el('label',({style:'Gaya foto',background:'Latar',lighting:'Pencahayaan'})[key],form));for(const [val,label] of options){const o=el('option',label,select);o.value=val}select.onchange=reset;selectors[key]=select}
 const input=()=>Object.fromEntries(Object.entries(selectors).map(([k,n])=>[k,n.value]));
 const estimate=button('Periksa estimasi kredit',form,async()=>{
  need(ready&&consent.checked&&bound&&ref&&journal&&!journal.read());const reference=await library.playerPhotoReference();need(active()&&same(reference,ref));const b=input(),requestId=crypto.randomUUID(),seq=++revision;result.replaceChildren();
  const q=await invoke({op:'playerPhotoQuote',requestId,reference,input:b});need(active()&&seq===revision&&validPhotoQuote(q,reference,requestId));el('strong',q.quote.creditUnits+' kredit (estimasi)',result);el('p','Belum ada pemotongan kredit atau transfer foto.',result);
  const transfer=el('input',undefined,el('label','Saya menyetujui transfer foto pribadi dan brief ke AIport serta reservasi kredit ini.',result));transfer.type='checkbox';
  const submit=button('Konfirmasi & hasilkan foto',result,async()=>{const confirmed=()=>active()&&seq===revision&&transfer.checked&&consent.checked&&same(input(),b);need(confirmed());const state=await journal.start({reference,input:b,estimate:q,confirmed,fresh:()=>library.playerPhotoReference()});if(active()){result.replaceChildren();status.textContent='Pekerjaan tercatat ('+state+'). Buka riwayat hasil privat; jangan kirim ulang.'}});submit.disabled=true;transfer.onchange=()=>{submit.disabled=!transfer.checked};
 });estimate.disabled=true;
 try{if(navigator.locks?.request&&typeof crypto.randomUUID==='function')journal=createPhotoJournal({actor,storage:localStorage,withLock:(key,fn)=>navigator.locks.request(key,{mode:'exclusive',ifAvailable:true},lock=>{need(lock);return fn()}),invoke,current:active,recovery:root.GBMediaResultRecovery})}catch{}
 if(journal)button('Periksa pekerjaan tertunda',history,async()=>{const state=await journal.recover();if(active())status.textContent=state==='EMPTY'?'Tidak ada pekerjaan tertunda pada perangkat ini.':'Status: '+state+' · periksa riwayat hasil privat.'});
 const mapping={mediaStatus:'customerMediaStatus',mediaHistory:'customerMediaHistory',mediaImport:'customerMediaImport',mediaDownload:'customerMediaDownload',cancelUnclaimed:'customerMediaCancel'};
 root.GBMediaResultRecovery.mount({root:el('section',undefined,history),task,clubId:null,capability:'IMAGE',customer:true,current:active,invoke:body=>{need(Object.hasOwn(mapping,body.op));return body.op==='mediaHistory'?invoke({op:mapping[body.op],task,clubId:null}):invoke({op:mapping[body.op],requestId:body.requestId})},verify:root.GBAIProduction.verifiedAsset,assetTarget,canWork:()=>!busy,setWorking:v=>{busy=v}});
 // Catalogue availability is a UI hint, not authority to spend.
 invoke({op:'customerCatalog',task,clubId:null}).then(c=>{if(!active())return;need(photoCatalog(c,actor));ready=c.playerPhotoRunReady;balance.textContent='Kredit tersedia: '+c.entitlement.available+' · Tertahan: '+c.entitlement.held+' · Terpakai: '+c.entitlement.spent;estimate.disabled=!ready||!journal;if(!ready)el('p','Produksi belum tersedia. Foto lokal dan pemulihan hasil tetap dapat digunakan.',balance)}).catch(()=>{if(active())balance.textContent='Akses produksi belum dapat diverifikasi.'});
}

const api=Object.freeze({validFile,validData,validDimensions,referenceBlob,mount,mountAI,photoCatalog,validPhotoQuote,createPhotoJournal});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBPlayerPhotoPreparation=api;
})(typeof globalThis!=='undefined'?globalThis:this);
