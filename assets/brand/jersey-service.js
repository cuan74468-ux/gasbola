/* Dedicated outcome-first jersey preparation. Existing authenticated gateway only.
 * No provider calls, reservation, deletion, publication or editor UI. */
(function(root){'use strict';
const roles=Object.freeze(['CLUB_CREST','SPONSOR_LOGO','DESIGN_REFERENCE']);
const roleNames=['Logo klub (wajib)','Logo sponsor (opsional)','Referensi desain (opsional)'];
const fields=Object.freeze([
 ['kitType','Jenis jersey',20,true,['HOME','AWAY','GOALKEEPER']],['sport','Olahraga',20,true,['FOOTBALL','FUTSAL','MINI_SOCCER']],['colors','Warna utama dan sekunder',160,true],
 ['style','Gaya',30,true,['MODERN','MINIMAL','CLASSIC','BOLD']],['collar','Kerah',30,true,['CREW','V_NECK','POLO']],['sleeve','Lengan',20,true,['SHORT','LONG']],
 ['concept','Motif dan arahan desain',800,false],['placement','Penempatan logo',300,false]
]);
const labels={HOME:'Utama',AWAY:'Tandang',GOALKEEPER:'Kiper',FOOTBALL:'Sepak bola',FUTSAL:'Futsal',MINI_SOCCER:'Mini soccer',MODERN:'Modern',MINIMAL:'Minimalis',CLASSIC:'Klasik',BOLD:'Ekspresif',CREW:'Bulat',V_NECK:'V-neck',POLO:'Polo',SHORT:'Pendek',LONG:'Panjang'};
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const need=v=>{if(!v)throw Error('JERSEY_SERVICE_INVALID')};
function compatible(c){
 const s=Array.isArray(c?.skills)?c.skills.find(x=>x.id==='identity.jersey'):null;
 return !!(s?.version==='2.0.0'&&s.scope==='OWNER'&&s.capability==='IMAGE'&&s.wrapper?.kind==='JERSEY'&&s.wrapper.executionReady===false&&s.wrapper.aspect==='16:9'&&Array.isArray(s.wrapper.referenceRoles)&&s.wrapper.referenceRoles.length===roles.length&&s.wrapper.referenceRoles.every((r,i)=>r.role===roles[i]&&r.required===(i===0))&&Array.isArray(s.fields)&&s.fields.length===fields.length&&fields.every(([key,,max,required,choices],i)=>{const f=s.fields[i];return f?.key===key&&f.max===max&&f.required===required&&(choices?JSON.stringify(f.choices)===JSON.stringify(choices):!f.choices)}));
}
function normalize(raw){
 need(raw&&typeof raw==='object'&&!Array.isArray(raw)&&Object.keys(raw).every(k=>fields.some(f=>f[0]===k)));
 const out={};for(const [k,,max,required,choices] of fields){const v=raw[k]??'';need(typeof v==='string'&&v.length<=max&&!/[\x00-\x1f\x7f]/.test(v));const x=v.trim();need(!required||x);need(!choices||choices.includes(x));if(x)out[k]=x}return out;
}
function inspectValid(d,clubId,refs){
 return !!(d?.contract==='GASBOLA_JERSEY_REFERENCE_CHECK_V1'&&d.clubId===clubId&&d.task==='identity.jersey'&&d.version==='2.0.0'&&d.executionEnabled===false&&d.providerTransferEnabled===false&&d.consentRecorded===false&&d.structuralCheckOnly===false&&d.reviewRequired===true&&sha(d.manifestDigest)&&Array.isArray(d.references)&&d.references.length===refs.length&&d.references.every((v,i)=>Object.entries(refs[i]).every(([k,val])=>k==='consent'||v[k]===val)&&sha(v.digest)&&sha(v.sanitizedDigest)&&v.mime==='image/png'&&Number.isSafeInteger(v.bytes)&&v.bytes>=45&&v.bytes<=524288&&Number.isSafeInteger(v.sanitizedBytes)&&v.sanitizedBytes>=45&&v.sanitizedBytes<=2097152&&Number.isSafeInteger(v.width)&&v.width>0&&v.width<=1200&&Number.isSafeInteger(v.height)&&v.height>0&&v.height<=1200));
}
function quoteValid(d,clubId,requestId,manifestDigest){
 const q=d?.quote;return !!(d?.contract==='GASBOLA_JERSEY_QUOTE_V1'&&d.clubId===clubId&&d.estimatedOnly===true&&d.actualBillingVerified===false&&d.executionEnabled===false&&d.providerTransferEnabled===false&&d.reviewRequired===true&&q?.requestId===requestId&&q.version==='2.0.0'&&q.mode==='EDIT_IMAGE'&&q.model==='gpt-image-2-img2img'&&q.resolution==='1k'&&sha(q.inputDigest)&&sha(q.manifestDigest)&&q.manifestDigest===manifestDigest&&['policyRevision','mediaRevision'].every(k=>Number.isSafeInteger(q[k])&&q[k]>=0)&&Number.isSafeInteger(q.estimatedIdr)&&q.estimatedIdr>0&&q.estimatedIdr<=1000000&&Number.isSafeInteger(q.creditUnits)&&q.creditUnits>0&&q.creditUnits<=100000);
}
function recoveryLayers(project){
 need(project?.ratio==='16:9'&&project.demo===false&&Array.isArray(project.layers)&&project.layers.length>=1&&project.layers.length<=3&&new Set(project.layers.map(l=>l.id)).size===project.layers.length&&project.layers.every(l=>l.type==='image'&&roles.some(k=>l.id==='jersey-'+k&&l.name==='JERSEY_REF:'+k))&&project.layers.some(l=>l.id==='jersey-CLUB_CREST'));
 return Object.fromEntries(project.layers.map(l=>[l.id.slice(7),l.src]));
}
function mount({root:host,clubId,clubName,sport,colors,catalog,library,current,invoke,validate,imageAsset}){
 need(uuid(clubId)&&host&&typeof current==='function');host.replaceChildren();host.classList.add('gb-jersey-service');
 const el=(tag,t,parent=host)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;parent.append(n);return n};
 el('h3','Desain jersey · '+clubName);el('p','Satu desain dengan tampilan depan dan belakang. Hasil akhirnya ditujukan untuk kartu katalog 4:5 tanpa editor manual.');
 if(!compatible(catalog)){el('p','Kontrak jersey tidak cocok. Tidak ada produksi atau biaya.');return}
 const history=el('section'),activeHistory=()=>current()&&host.isConnected;let recoveryBusy=false,preparationBusy=()=>false;
 if(root.GBMediaResultRecovery&&root.GBAIProduction)root.GBMediaResultRecovery.mount({root:history,task:'identity.jersey',clubId,capability:'IMAGE',current:activeHistory,invoke,verify:root.GBAIProduction.verifiedAsset,split:root.GBAIProduction.jerseyPortraits,canWork:()=>!preparationBusy(),setWorking:v=>{recoveryBusy=v}});
 if(catalog.jerseyReferenceCheckReady!==true||!library){el('p','Persiapan referensi belum tersedia untuk akun ini. Tidak ada produksi atau biaya.');return}
 const form=el('form');form.onsubmit=e=>e.preventDefault();const local={},controls={},notes={},brief={};let busy=false,dirty=true,bound=false,blocked=false,receipt=null;
 const active=()=>current()&&host.isConnected;preparationBusy=()=>busy;
 const status=el('p','Belum ada produksi AI. Penyimpanan referensi privat tidak mengurangi kredit.');status.setAttribute('role','status');
 const result=el('section');const invalidate=()=>{receipt=null;result.replaceChildren()};
 const button=(text,parent,fn)=>{const b=el('button',text,parent);b.type='button';b.onclick=fn;return b};
 el('h4','1 · Gambar referensi',form);
 for(const [i,role] of roles.entries()){
  const label=el('label',roleNames[i],form),input=el('input',undefined,label),note=el('small','Belum dipilih',label);input.type='file';input.accept='image/png,image/jpeg,image/webp';controls[role]=input;notes[role]=note;
  input.onchange=()=>{if(busy)return;const f=input.files[0];if(!f)return;invalidate();dirty=true;delete local[role];if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size<1||f.size>5*1024*1024){input.value='';note.textContent='Gunakan PNG, JPG atau WebP maksimal 5 MiB.';return}local[role]=f;note.textContent=f.name;};
  if(i>0)button('Hapus pilihan lokal',label,()=>{if(busy)return;delete local[role];input.value='';note.textContent='Belum dipilih';dirty=true;invalidate()});
 }
 el('h4','2 · Arahan desain',form);
 for(const [k,label,max,required,choices] of fields){const l=el('label',label+(required?' *':''),form),n=el(choices?'select':max>160?'textarea':'input',undefined,l);brief[k]=n;n.required=required;if(choices){for(const v of choices){const o=el('option',labels[v]||v,n);o.value=v}if(k==='sport'&&choices.includes(sport))n.value=sport}else{n.maxLength=max;if(k==='colors')n.value=typeof colors==='string'?colors.slice(0,max):''}n.oninput=()=>{result.replaceChildren()};}
 const permission=el('label','Saya memiliki izin menggunakan gambar dan menyimpannya secara privat di GASBOLA. Belum mengizinkan transfer ke AIport.',form),consent=el('input',undefined,permission);consent.type='checkbox';consent.onchange=invalidate;
 const recovery=el('details',undefined,form);el('summary','Buka referensi yang pernah disimpan',recovery);
 const list=el('select',undefined,recovery);list.setAttribute('aria-label','Proyek referensi jersey tersimpan');const placeholder=el('option','Pilih referensi',list);placeholder.value='';
 const run=async fn=>{if(!active()||busy||recoveryBusy)return;busy=true;const nodes=[...form.querySelectorAll('input,select,textarea,button')].map(n=>[n,n.disabled]);for(const [n] of nodes)n.disabled=true;try{await fn()}catch{if(active()){invalidate();const state=library.status();if(state.uncertain||state.blocked){blocked=true;status.textContent='Penyimpanan belum pasti. Buka referensi tersimpan sebelum mencoba lagi.'}else status.textContent='Pemeriksaan belum berhasil. Periksa izin, gambar, kuota dan ketersediaan layanan.'}}finally{busy=false;if(active())for(const [n,old] of nodes)n.disabled=old}};
 const refresh=async()=>{const entries=await library.list();if(!active())return;list.replaceChildren();const p=el('option','Pilih referensi',list);p.value='';for(const row of entries.filter(x=>x.title.startsWith('Jersey · Referensi '))){const o=el('option',row.title,list);o.value=row.id}const uncertain=library.status().uncertain;if(uncertain&&!entries.some(x=>x.id===uncertain)){blocked=true;status.textContent='Referensi belum dapat dipulihkan dari daftar. Jangan simpan ulang.'}return entries};
 button('Muat referensi',recovery,()=>run(refresh));
 button('Buka pilihan',recovery,()=>run(async()=>{need(uuid(list.value));const id=list.value;const rows=await library.list();if(!active())return;const row=rows.find(x=>x.id===id&&x.title.startsWith('Jersey · Referensi '));need(row);blocked=true;const opened=await library.open(id,{prepare:recoveryLayers});if(!active())return;need(opened.id===row.id&&opened.title===row.title&&opened.revision===row.revision);const images=recoveryLayers(opened.project);for(const k of roles){delete local[k];controls[k].value='';notes[k].textContent='Belum dipilih';if(images[k]){local[k]=images[k];notes[k].textContent='Referensi privat tersimpan'}}bound=true;dirty=false;blocked=false;consent.checked=false;invalidate();status.textContent='Referensi dipulihkan. Periksa izin dan isi arahan desain.'}));
 const inspect=async()=>{const refs=await library.jerseyReferences();if(!active())return;const d=await invoke({op:'jerseyReferenceCheck',clubId,references:refs});if(!active())return;need(inspectValid(d,clubId,refs));receipt=d;status.textContent=d.references.length+' referensi diperiksa. Tidak ada transfer ke AIport atau pemotongan kredit.';};
 el('h4','3 · Verifikasi & estimasi',form);
 button('Simpan dan periksa referensi',form,()=>run(async()=>{
  need(!blocked&&!library.status().uncertain&&!library.status().blocked&&consent.checked&&local.CLUB_CREST);
  invalidate();
  if(!dirty&&bound){await inspect();return}
  const images=[];for(const role of roles){if(!local[role])continue;const src=typeof local[role]==='string'?local[role]:await imageAsset(local[role]);if(!active())return;images.push({role,src})}
  need(new Set(images.map(x=>x.src)).size===images.length);
  const p=validate({version:1,ratio:'16:9',width:1920,height:1080,background:'#ffffff',demo:false,layers:images.map(({role,src},i)=>({id:'jersey-'+role,type:'image',name:'JERSEY_REF:'+role,src,x:i*600+20,y:20,w:580,h:580,locked:true}))});
  const saved=await library.save(p,bound?library.status().title:'Jersey · Referensi '+new Date().toISOString().slice(0,19).replace('T',' '),{asNew:!bound});if(!active())return;need(uuid(saved.id));bound=true;dirty=false;for(const {role,src} of images){local[role]=src;controls[role].value='';notes[role].textContent='Tersimpan privat'}await inspect();
 }));
 const estimate=button('Periksa estimasi kredit',form,()=>run(async()=>{
  result.replaceChildren();need(catalog.jerseyQuoteReady===true&&!blocked&&!dirty&&bound&&consent.checked&&receipt);
  const input=normalize(Object.fromEntries(Object.entries(brief).map(([k,n])=>[k,n.value]))),references=await library.jerseyReferences();if(!active())return;
  need(references.length===receipt.references.length&&references.every((x,i)=>Object.entries(x).every(([k,v])=>k==='consent'||receipt.references[i][k]===v)));
  const requestId=crypto.randomUUID(),d=await invoke({op:'jerseyQuote',clubId,requestId,input,references});if(!active())return;need(quoteValid(d,clubId,requestId,receipt.manifestDigest));el('strong',d.quote.creditUnits+' kredit (estimasi)',result);el('p','Estimasi biaya provider: Rp'+d.quote.estimatedIdr.toLocaleString('id-ID')+'. Bukan tagihan akhir.',result);el('p','Belum ada produksi, transfer gambar ke AIport, reservasi, atau pemotongan kredit.',result);status.textContent='Estimasi terverifikasi untuk peninjauan pilot.';
 }));
 estimate.disabled=catalog.jerseyQuoteReady!==true;
 if(estimate.disabled)el('p','Estimasi belum dibuka oleh kebijakan server.',form);
 el('p','Produksi desain, validasi visual dan penerapan ke profil klub belum tersedia. Arahan desain tidak disimpan otomatis.',form);
}
const api=Object.freeze({compatible,normalize,inspectValid,quoteValid,recoveryLayers,mount});
if(typeof module==='object'&&module.exports)module.exports=api;else root.GBJerseyService=api;
})(typeof globalThis!=='undefined'?globalThis:this);
