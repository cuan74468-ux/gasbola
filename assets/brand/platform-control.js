'use strict';(()=>{
const guards=new WeakMap();
function canLeave(root){return !root||!guards.has(root)||guards.get(root).leave()}
function hasPending(root){return !!(root&&guards.get(root)?.pending())}
function selectService(root,id){guards.get(root)?.selectService(id)}
function go(root,id){guards.get(root)?.go(id)}
function mount(root,{current,invoke,connected=false,services=[],openService=()=>{},leaveService=()=>true}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const button=(label,fn)=>{const n=el('button',label);n.type='button';n.onclick=fn;return n};
 const local=new Map([...root.querySelectorAll('[data-platform-local]')].map(n=>[n.dataset.platformLocal,n]));
 const sections=[['overview','Ringkasan'],['accounts','Pengguna'],['clubs','Klub'],['verification','Verifikasi klub & pengurus'],['content','Draf konten'],['services','AI & integrasi'],['audit','Audit transaksi']].filter(([id])=>!['verification','services'].includes(id)||local.has(id));
 const groups=[['Operasional',['overview','accounts','clubs','verification']],['Website',['content']],['AI & integrasi',services.length?services.map(s=>s[0]):['services']],['Sistem',['audit']]];
 const publicReader=()=>connected&&window.GASBOLA_SUPABASE_PREVIEW?.originalPlatformPublicContentCandidate===true;
 const clubEditor=()=>connected&&window.GASBOLA_SUPABASE_PREVIEW?.originalPlatformClubEditCandidate===true;
 const clubLifecycle=()=>connected&&window.GASBOLA_SUPABASE_PREVIEW?.originalPlatformClubLifecycleCandidate===true;
 const contract=window.GBPlatformContract;if(!contract)throw Error('PLATFORM_CONTRACT_UNAVAILABLE');const kinds=contract.kinds;
 const nav=el('nav'),main=el('div'),body=el('section'),message=el('p');nav.className='gb-platform-sidebar';nav.setAttribute('aria-label','Administrasi platform');main.className='gb-platform-main';body.className='gb-platform-body';message.setAttribute('role','status');main.append(message,body);
 root.className='gb-platform-console';root.replaceChildren(nav,main);let section='overview',offset=0,seq=0,busy=false,dirty=()=>false;const lifecycleAttempts=new Map(),clubAttempts=new Map(),statusAttempts=new Map();
 const mayLeave=()=>!dirty()||confirm('Perubahan belum disimpan. Tinggalkan editor?');
 const setActive=id=>{for(const b of nav.querySelectorAll('button[data-section]')){b.setAttribute('aria-pressed',String(b.dataset.section===id));b.setAttribute('aria-current',b.dataset.section===id?'page':'false')}};
 guards.set(root,{go,selectService:id=>setActive(id||section),pending:()=>busy||dirty(),leave:()=>{if(busy){message.textContent='Penyimpanan sedang berlangsung.';return false}if(!mayLeave())return false;dirty=()=>false;return true}});
 function go(id){if(!current()||!canLeave(root)||!leaveService())return;if(services.some(s=>s[0]===id)){setActive(id);window.scrollTo(0,0);openService(id);return}if(id==='services'&&services.length){setActive(services[0][0]);window.scrollTo(0,0);openService(services[0][0]);return}if(!sections.some(s=>s[0]===id))return;section=id;offset=0;message.textContent='';load();window.scrollTo(0,0)}
 function shortcuts(){const box=el('div');box.className='gb-platform-shortcuts';box.append(el('h3','Tindakan cepat'));for(const [id,label,desc] of [['verification','Tinjau pengajuan','Klub dan pengurus'],['clubs','Kelola klub','Identitas dan status operasional'],['services','Kelola layanan','Integrasi, AI dan biaya'],['content','Kelola konten website',connected?'Draf dan versi publik':'Database CMS belum terhubung']]){if(!sections.some(s=>s[0]===id))continue;const b=button(label,()=>go(id));b.append(el('small',desc));box.append(b)}return box}
 function edit(item=null){
  if(!current()||busy)return;
  const form=el('form'),heading=el('h2',item?'Edit draf':'Draf baru'),kind=el('select'),title=el('input'),text=el('textarea'),error=el('p'),save=el('button','Simpan draf');
  const label=(name,control)=>{const n=el('label',name);n.append(control);return n};
  for(const [key,name] of Object.entries(kinds)){const opt=el('option',name);opt.value=key;kind.append(opt)}
  kind.value=item?.kind||'ANNOUNCEMENT';title.value=item?.title||'';title.required=true;title.minLength=2;title.maxLength=120;text.value=item?.body||'';text.maxLength=1200;text.rows=5;error.setAttribute('role','alert');save.type='submit';save.className='primary';
  const id=item?.id||crypto.randomUUID();let attempt=null;
  const preview=el('article'),previewTitle=el('strong'),previewBody=el('p'),previewKind=el('small'),counter=el('small');preview.className='gb-platform-row gb-cms-preview';preview.append(el('h3','Pratinjau teks'),previewKind,previewTitle,previewBody);const paint=()=>{previewKind.textContent=kinds[kind.value];previewTitle.textContent=title.value;previewBody.textContent=text.value;counter.textContent=text.value.length+' / 1200 karakter'};title.oninput=text.oninput=kind.onchange=paint;paint();
  const baseline=JSON.stringify([kind.value,title.value,text.value]);dirty=()=>JSON.stringify([kind.value,title.value,text.value])!==baseline;
  form.append(heading,el('p','Perubahan draf tidak mengganti versi publik sampai Anda menerbitkannya.'),label('Jenis konten',kind),label('Judul',title),label('Isi',text),counter,preview,error,save,button('Batal',()=>{if(canLeave(root))load()}));
  body.replaceChildren(form);
  form.onsubmit=async e=>{e.preventDefault();if(!current()||busy)return;const input={op:'write',action:'SAVE',id,revision:item?.revision??-1,kind:kind.value,title:title.value.trim(),body:text.value};const next=contract.contentIntent(input,attempt,()=>crypto.randomUUID());if(attempt&&next!==attempt){error.textContent='Hasil penyimpanan sebelumnya belum terkonfirmasi. Kembalikan isian semula untuk mencoba ulang, atau buka kembali daftar dan periksa revisi.';return}attempt=next;
   busy=true;for(const control of form.querySelectorAll('input,textarea,select,button'))control.disabled=true;error.textContent='';try{await invoke({...input,request:attempt.request});if(current()){message.textContent='Draf tersimpan.';dirty=()=>false;busy=false;await load()}}catch{if(current()){error.textContent='Penyimpanan belum terkonfirmasi. Segarkan daftar untuk memeriksa revisi; jangan membuat draf baru sebagai pengganti.'}}finally{busy=false;if(current()&&save.isConnected)for(const control of form.querySelectorAll('input,textarea,select,button'))control.disabled=false}
  };
 }
 function editClub(item){
  if(!current()||busy||!clubEditor()||!contract.clubEditAvailable(item))return;
  const form=el('form'),error=el('p'),save=el('button','Simpan perubahan'),name=el('input'),city=el('input'),venue=el('input'),reason=el('textarea');
  const field=(label,node,value,min,max)=>{node.value=value;node.required=true;node.minLength=min;node.maxLength=max;const wrap=el('label',label);wrap.append(node);return wrap};
  error.setAttribute('role','alert');save.type='submit';save.className='primary';reason.rows=3;
  const baseline=JSON.stringify([item.name,item.city,item.venue,'']);
  dirty=()=>JSON.stringify([name.value,city.value,venue.value,reason.value])!==baseline;
  form.append(el('h2','Edit identitas klub'),el('p',item.name+' · '+item.sport),el('p','Perubahan hanya mencakup nama, kota dan lokasi. Status, pengurus, anggota, keuangan dan izin publikasi tidak diubah.'),field('Nama klub',name,item.name,2,80),field('Kota',city,item.city,2,80),field('Lokasi bermain',venue,item.venue,2,80),field('Alasan perubahan',reason,'',3,180),error,save,button('Batal',()=>{if(canLeave(root))load()}));
  body.replaceChildren(form);
  form.onsubmit=async e=>{
   e.preventDefault();if(!current()||busy||!clubEditor()||!form.isConnected)return;
   const input={op:'editClub',clubId:item.id,revision:item.revision,name:name.value.trim(),city:city.value.trim(),venue:venue.value.trim(),reason:reason.value.trim()};
   const previous=clubAttempts.get(item.id),attempt=contract.clubEditIntent(input,previous,()=>crypto.randomUUID());
   if(previous&&previous!==attempt&&previous.revision===item.revision){error.textContent='Hasil perubahan sebelumnya belum terkonfirmasi. Muat ulang daftar dan periksa revisi, atau ulangi isian yang sama.';return}
   try{contract.request({...input,request:attempt.request})}catch{error.textContent='Periksa panjang nama, kota, lokasi dan alasan perubahan.';return}
   if(!confirm('Simpan perubahan identitas '+item.name+' menjadi '+input.name+'? Alasan akan dicatat dalam audit.'))return;
   if(!current()||!clubEditor()||!form.isConnected)return;
   clubAttempts.set(item.id,{...attempt,revision:item.revision});busy=true;error.textContent='';
   for(const control of form.querySelectorAll('input,textarea,button'))control.disabled=true;
   try{await invoke({...input,request:attempt.request});clubAttempts.delete(item.id);if(current()){message.textContent='Identitas klub diperbarui.';dirty=()=>false;busy=false;await load()}}catch{if(current())error.textContent='Perubahan belum terkonfirmasi. Periksa daftar terbaru sebelum mengulangi; permintaan yang sama memakai ID yang sama.'}finally{busy=false;if(current()&&form.isConnected)for(const control of form.querySelectorAll('input,textarea,button'))control.disabled=false}
  };
 }
 async function reviewClubStatus(item){
  if(!current()||busy||!clubLifecycle()||!contract.clubLifecycleAvailable(item))return;
  const ticket=++seq;busy=true;body.replaceChildren(el('p','Memeriksa kewajiban klub…'));
  let p;try{p=await invoke({op:'clubPreflight',clubId:item.id})}catch{if(current()&&ticket===seq)body.replaceChildren(el('p','Pemeriksaan belum tersedia. Tidak ada perubahan status.'),button('Kembali',()=>load()));return}finally{busy=false}
  if(!current()||ticket!==seq||!clubLifecycle())return;
  if(p.revision!==item.revision||p.status!==item.status){message.textContent='Status klub berubah. Periksa daftar terbaru.';load();return}
  const action=p.status==='APPROVED'?'SUSPEND':'REACTIVATE',label=action==='SUSPEND'?'Tangguhkan klub':'Aktifkan kembali';
  const form=el('form'),reason=el('textarea'),error=el('p'),submit=el('button',label),details=el('dl');
  const labels={approvedOwners:'Pemilik aktif',pendingMemberships:'Keanggotaan menunggu',pendingRoleRequests:'Permintaan peran',unfinishedFixtures:'Laga belum selesai',openAgendas:'Agenda terbuka',openRegistrations:'Pendaftaran terbuka',activeGuests:'Tamu aktif',pendingRecovery:'Transaksi klub tertunda',pendingUnscopedClubRecovery:'Transaksi belum terpetakan',openPaidOffers:'Penawaran aktif',ordersToReview:'Pesanan perlu diperiksa',activeProofIntents:'Bukti pembayaran tertunda',unpaidDues:'Iuran tertunggak',unresolvedAiText:'Pekerjaan AI teks',unresolvedAiMedia:'Pekerjaan AI media',commercePendingRequests:'Permintaan Commerce tertunda',commerceOpenOrders:'Pesanan Commerce belum selesai',commerceUnlinkedReceipts:'Penerimaan Commerce belum direkonsiliasi'};
  for(const k of Object.keys(labels).filter(k=>Object.hasOwn(p.obligations,k)))details.append(el('dt',labels[k]),el('dd',String(p.obligations[k])));
  const permitted=p.transitionEnabled===true&&p.obligations.approvedOwners===1&&(action!=='SUSPEND'||!p.hasDetectedObligations);
  reason.required=true;reason.minLength=3;reason.maxLength=180;reason.rows=3;reason.disabled=!permitted;submit.type='submit';submit.className='primary';submit.disabled=!permitted;error.setAttribute('role','alert');
  const field=el('label','Alasan tindakan');field.append(reason);
  form.append(el('h2',label),el('p',item.name),details,el('p','Histori tetap disimpan. Undangan dan publikasi ditutup; reaktivasi tidak membuka kembali publikasi atau pendaftaran otomatis.'),el('p',!p.transitionEnabled?'Perubahan status belum diaktifkan.':!permitted?'Kewajiban atau kepemilikan klub perlu ditinjau.':'Pemeriksaan awal tersedia. Server akan memeriksa ulang sebelum perubahan.'),field,error,submit,button('Kembali',()=>{if(canLeave(root))load()}));body.replaceChildren(form);dirty=()=>reason.value.trim()!=='';

  if(p.status==='APPROVED'&&p.obligations.commercePendingRequests>0&&window.GASBOLA_SUPABASE_PREVIEW?.originalCommerceCandidate===true){
   const cleanup=el('section'),why=el('textarea'),feedback=el('p');
   why.minLength=3;why.maxLength=180;why.rows=2;why.setAttribute('aria-label','Alasan penyelesaian permintaan tanpa akses');
   feedback.setAttribute('role','status');
   const resolve=button('Selesaikan permintaan tanpa akses',async()=>{
    if(!current()||busy||!cleanup.isConnected||!clubLifecycle()||window.GASBOLA_SUPABASE_PREVIEW?.originalCommerceCandidate!==true)return;
    const note=why.value.trim();if(note.length<3||note.length>180){feedback.textContent='Isi alasan 3–180 karakter.';return}
    if(!confirm('Hentikan hanya permintaan yang kehilangan hak akses? Pesanan dan kas yang sudah tercatat tidak berubah.'))return;
    busy=true;resolve.disabled=true;why.disabled=true;
    try{const result=await invoke({op:'commerceCleanup',clubId:item.id,reason:note});if(current()&&cleanup.isConnected){message.textContent=result.cleared+' permintaan tanpa akses diselesaikan. Permintaan yang masih memenuhi syarat dipertahankan.';busy=false;await reviewClubStatus(item)}}
    catch{if(current()&&cleanup.isConnected)feedback.textContent='Penyelesaian belum terkonfirmasi. Tinjau ulang sebelum mencoba kembali.'}
    finally{busy=false;if(current()&&cleanup.isConnected){resolve.disabled=false;why.disabled=false}}
   });
   cleanup.append(el('h3','Pemulihan Commerce'),el('p','Hanya permintaan tertunda yang kehilangan akses atau kewenangan dapat dihentikan. Alasan tindakan dicatat.'),why,resolve,feedback);body.append(cleanup);
   dirty=()=>reason.value.trim()!==''||why.value.trim()!=='';
  }
  form.onsubmit=async e=>{
   e.preventDefault();if(!current()||busy||!form.isConnected||!clubLifecycle()||!permitted)return;
   const input={op:'transitionClub',clubId:item.id,revision:p.revision,action,reason:reason.value.trim()},prior=statusAttempts.get(item.id),attempt=contract.clubLifecycleIntent(input,prior,()=>crypto.randomUUID());
   if(prior&&prior!==attempt&&prior.revision===p.revision){error.textContent='Hasil permintaan sebelumnya belum terkonfirmasi. Ulangi alasan yang sama atau periksa daftar terbaru.';return}
   try{contract.request({...input,request:attempt.request})}catch{error.textContent='Isi alasan yang valid.';return}
   if(!confirm(label+' '+item.name+'? Alasan dicatat pada audit.'))return;
   if(!current()||!clubLifecycle()||!form.isConnected)return;
   statusAttempts.set(item.id,{...attempt,revision:p.revision});busy=true;error.textContent='';for(const n of form.querySelectorAll('textarea,button'))n.disabled=true;
   try{await invoke({...input,request:attempt.request});statusAttempts.delete(item.id);if(current()){message.textContent='Status klub diperbarui.';dirty=()=>false;busy=false;await load()}}catch{if(current())error.textContent='Perubahan belum terkonfirmasi. Periksa daftar terbaru atau ulangi permintaan yang sama.'}finally{busy=false;if(current()&&form.isConnected)for(const n of form.querySelectorAll('textarea,button'))n.disabled=false}
  };
 }
 async function lifecycle(item,action){
  if(!current()||busy||(action==='PUBLISH'&&!publicReader())||!confirm(({ARCHIVE:'Arsipkan dan tarik konten dari publik? Riwayat tetap disimpan.',RESTORE:'Pulihkan sebagai draf privat?',PUBLISH:'Terbitkan versi draf ini ke halaman publik?',UNPUBLISH:'Tarik konten dari halaman publik?'})[action]))return;
  const input={op:'write',action,id:item.id,revision:item.revision,kind:item.kind,title:item.title,body:item.body},prior=lifecycleAttempts.get(item.id),attempt=contract.contentIntent(input,prior,()=>crypto.randomUUID());if(prior&&prior!==attempt&&prior.revision===item.revision){message.textContent='Tindakan sebelumnya belum terkonfirmasi. Muat ulang daftar dan periksa revisi, atau ulangi tindakan yang sama.';return}lifecycleAttempts.set(item.id,{...attempt,revision:item.revision});
  busy=true;try{await invoke({...input,request:attempt.request});lifecycleAttempts.delete(item.id);if(current()){message.textContent='Status draf diperbarui.';busy=false;await load()}}catch{if(current())message.textContent='Status belum terkonfirmasi. Muat ulang daftar, periksa revisi, atau ulangi tindakan yang sama.'}finally{busy=false}
 }
 async function load(){
  if(!current()||busy)return;const n=++seq,selected=section,at=offset;
  setActive(selected);
  if(local.has(selected)){body.replaceChildren(el('h2',sections.find(s=>s[0]===selected)[1]),local.get(selected));if(selected==='overview')body.append(shortcuts());return;}
  if(!connected){body.replaceChildren(el('h2',sections.find(s=>s[0]===selected)[1]),el('p',selected==='content'?'Editor CMS belum terhubung ke database. Website menggunakan konten bawaan; publikasi tidak tersedia.':selected==='accounts'?'Registri pengguna belum tersedia. Pengaturan akun tidak dapat dilakukan sebelum koneksi administrasi aktif.':'Riwayat audit terpusat belum tersedia. Tidak ada data simulasi yang ditampilkan.'));return;}
  body.replaceChildren(el('p','Memuat data platform…'));
  try{
   const d=await invoke({op:'read',section:selected,offset:at});if(!current()||n!==seq)return;
   body.replaceChildren(el('h2',sections.find(s=>s[0]===selected)[1]));
   if(selected==='overview'){const cards=el('div');cards.className='gb-platform-metrics';for(const [k,label] of [['accounts','Akun'],['profiles','Profil'],['activeClubs','Klub aktif'],['pendingClubs','Pengajuan klub'],...(Number.isSafeInteger(d.counts.suspendedClubs)?[['suspendedClubs','Klub ditangguhkan']]:[]),['activeAdmins','Super Admin'],['drafts','Draf konten']]){const c=el('div');c.append(el('strong',String(d.counts[k]??'—')),el('span',label));cards.append(c)}body.append(cards,shortcuts());return}
   if(selected==='accounts')body.append(el('p','Catatan hak layanan bukan bukti pembayaran atau pembatasan akses. Semua layanan tetap mengikuti kebijakan platform.'));
   if(selected==='content')body.append(button('Buat draf konten',()=>edit()),el('p',publicReader()?'Atur draf dan versi publik secara terpisah. Bank aset belum tersedia.':'Penyimpanan draf privat tersedia. Publikasi website belum diaktifkan; website menggunakan konten bawaan. Bank aset belum tersedia.'));
   const list=el('div'),tools=el('div'),search=el('input'),filter=el('select'),count=el('p'),empty=el('p','Tidak ada data yang cocok pada halaman ini.');list.className='gb-platform-list';tools.className='gb-platform-list-tools';search.type='search';search.placeholder='Cari pada halaman ini';search.setAttribute('aria-label','Cari pada halaman ini');count.setAttribute('role','status');count.className='gb-platform-list-count';const opts=selected==='content'?[['ALL','Semua status'],['UNPUBLISHED','Belum terbit'],['PUBLISHED','Terbit'],['CHANGED','Perubahan belum terbit'],['ARCHIVED','Arsip']]:selected==='accounts'?[['ALL','Semua pengguna'],['ADMIN','Super Admin'],['REGULAR','Pengguna reguler']]:selected==='clubs'?[['ALL','Semua status'],['APPROVED','Aktif'],['PENDING','Menunggu'],...(clubLifecycle()?[['SUSPENDED','Ditangguhkan']]:[]),['ARCHIVED','Diarsipkan'],['REJECTED','Ditolak']]:[['ALL','Semua aktivitas']];for(const [value,label] of opts){const o=el('option',label);o.value=value;filter.append(o)}filter.setAttribute('aria-label','Filter status pada halaman ini');tools.append(search);if(opts.length>1)tools.append(filter);tools.append(button('Muat ulang daftar',()=>load()));body.append(tools,count,list,empty);const entries=[];
   for(const item of d.rows){const row=el('article');row.className='gb-platform-row';
    if(selected==='clubs'){row.append(el('strong',item.name),el('p',[item.city,item.sport,item.status,item.members+' anggota'].join(' · ')));if(clubEditor()&&contract.clubEditAvailable(item))row.append(button('Edit identitas',()=>editClub(item)));if(clubLifecycle()&&contract.clubLifecycleAvailable(item))row.append(button(item.status==='APPROVED'?'Tinjau penangguhan':'Tinjau reaktivasi',()=>reviewClubStatus(item)))}
    if(selected==='accounts'){row.append(el('strong',item.name||'Profil belum lengkap'),el('p',(item.platform_admin?'Super Admin · ':'')+(item.has_profile?'Profil tersedia':'Belum ada profil')+' · '+item.memberships+' keanggotaan'));const label={NONE:'Belum ada catatan',ACTIVE:'Pemberian tercatat',EXPIRED:'Masa berlaku berakhir',REVOKED:'Pencabutan tercatat'}[item.service_record];row.append(el('p','Catatan hak layanan: '+(label||'Belum tersedia')+(item.service_valid_until?' · '+new Date(item.service_valid_until).toLocaleDateString('id-ID'):'')));}
    if(selected==='audit')row.append(el('strong',item.operation),el('p',item.status+' · '+new Date(item.updated_at).toLocaleString('id-ID')));
    if(selected==='content'){row.append(el('strong',item.title),el('p',(kinds[item.kind]||item.kind)+' · '+item.status+' · Revisi '+item.revision));if(item.status==='DRAFT'){row.append(el('p',item.published_revision==null?'Belum terbit':item.published_revision===item.revision?'Terbit · revisi '+item.published_revision:'Versi publik '+item.published_revision+' · ada perubahan draf'),button('Edit draf',()=>edit(item)));if(publicReader())row.append(button('Terbitkan',()=>lifecycle(item,'PUBLISH')));row.append(button('Arsipkan',()=>lifecycle(item,'ARCHIVE')));if(item.published_revision!=null)row.append(button('Tarik publikasi',()=>lifecycle(item,'UNPUBLISH')))}else row.append(button('Pulihkan',()=>lifecycle(item,'RESTORE')))}
    const state=contract.status(selected,item);
    entries.push({row,state,search:row.textContent.toLocaleLowerCase('id-ID')});list.append(row)
   }
   const apply=()=>{const q=search.value.trim().toLocaleLowerCase('id-ID');let visible=0;for(const e of entries){const show=(!q||e.search.includes(q))&&(filter.value==='ALL'||filter.value===e.state);e.row.hidden=!show;if(show)visible++}count.textContent=visible+' dari '+entries.length+' pada halaman ini · '+d.total+' total';empty.hidden=visible!==0};search.oninput=filter.onchange=apply;apply();
   if(selected==='clubs'&&local.has('club-actions'))body.append(local.get('club-actions'));
   const pager=el('div');pager.className='gb-platform-tabs';const prev=button('Sebelumnya',()=>{offset=Math.max(0,at-contract.pageSize);load()}),next=button('Berikutnya',()=>{offset=at+contract.pageSize;load()});prev.disabled=at===0;next.disabled=at+contract.pageSize>=d.total;pager.append(prev,el('span',(d.total?at+1:0)+'–'+Math.min(at+d.rows.length,d.total)+' dari '+d.total),next);body.append(pager);
  }catch{if(current()&&n===seq){body.replaceChildren(el('p','Data platform belum dapat dimuat. Akses dan koneksi harus diverifikasi.'),button('Coba lagi',load))}}
 }
 nav.append(el('strong','Pusat kendali'));for(const [group,ids] of groups){const heading=el('span',group);heading.className='gb-platform-nav-group';nav.append(heading);for(const [id,label] of [...sections,...services].filter(([id])=>ids.includes(id))){const b=button(label,()=>go(id));b.dataset.section=id;nav.append(b)}}const back=button('Kembali ke ruang klub',()=>{});back.dataset.a='creatorRoute';back.dataset.id='home';back.onclick=e=>{if(!current()||!canLeave(root)||!leaveService()){e.preventDefault();e.stopPropagation()}};back.className='gb-platform-back';nav.append(back);load();
}
window.GBPlatformControl=Object.freeze({mount,canLeave,hasPending,selectService,go});
})();
