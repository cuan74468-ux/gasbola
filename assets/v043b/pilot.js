'use strict';(()=>{const originalMode=['supabase-original-read','supabase-original-write-candidate'].includes(window.GASBOLA_APP_BACKEND?.mode);if(!window.GASBOLA_APP_BACKEND||(!originalMode&&window.GASBOLA_APP_BACKEND.mode!=='legacy')||(window.GASBOLA_APP_BACKEND.mode==='legacy'&&(window.GASBOLA_RELEASE_POLICY?.supabaseOnly!==false||!window.GASBOLA_SUPABASE_PREVIEW||typeof window.GASBOLA_RELEASE_GATE?.ready!=='function'))){
 if(['supabase-read','supabase-uat'].includes(window.GASBOLA_APP_BACKEND?.mode)&&typeof window.GasbolaMainWorkspace?.start==='function'){window.GasbolaMainWorkspace.start();return}
 window.GBAccountLoading?.finish();document.body.classList.remove('gb-account-loading');document.getElementById('screen').textContent='Konfigurasi backend tidak tersedia. Tidak ada perpindahan otomatis ke server lama.';return
}const $=x=>document.getElementById(x),E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),key='gb.auth.session.v1',endpoint=window.GASBOLA_AUTH_ENDPOINT;let state=null,tab=['home','team','schedule','profile','creator','members','league','creative','business','finance','settings','club-setup','platform'].includes(location.hash.slice(1))?location.hash.slice(1):'home',cid='',busy=false,leaving=false,timer;const err={INVALID_STARTING_LINEUP:'Pilih jumlah starter yang sama dari kedua tim.',INVALID_DISMISSAL_REPLACEMENT:'Penggantian setelah pengusiran tidak memenuhi aturan laga.',DISMISSAL_REPLACEMENT_NOT_ALLOWED:'Penggantian setelah pengusiran tidak diizinkan.',DISMISSAL_POLICY_REQUIRED:'Aktifkan regulasi disiplin terlebih dahulu.',STARTING_LINEUP_LOCKED:'Susunan starter sudah terkunci.',STARTING_LINEUP_ROSTER_LOCKED:'Batalkan susunan starter sebelum mengubah peserta atau identitas laga.',STARTING_LINEUP_KICKOFF_REQUIRED:'Mulai pertandingan terlebih dahulu.',STARTING_LINEUP_PLAYED_MISMATCH:'Daftar bermain harus sesuai starter dan histori pergantian.',INVALID_ACTIVE_SUBSTITUTION:'Pilih pemain aktif dan cadangan yang memenuhi aturan.',PLAYER_NOT_ACTIVE:'Pemain belum atau tidak sedang berada di lapangan.',SUBSTITUTION_LIMIT:'Batas pergantian tim tercapai.',SUBSTITUTION_BEFORE_KICKOFF:'Mulai timer pertandingan sebelum mencatat pergantian.',INVALID_SUBSTITUTION_SEQUENCE:'Urutan pergantian bertentangan dengan histori. Koreksi aktivitas terkait.',PLAYER_SUBSTITUTED_OUT:'Pemain sudah keluar. Catat pemain masuk kembali terlebih dahulu.',SUBSTITUTION_KIND_LOCKED:'Jenis pergantian tidak dapat diubah menjadi aktivitas lain.',PLAYER_SUSPENDED:'Pemain sedang menjalani skorsing. Pilih pemain lain.',PLAYER_DISMISSED:'Aktivitas bermain setelah pengusiran tidak diizinkan. Koreksi aktivitas terkait terlebih dahulu.',DISCIPLINE_MATCH_ORDER:'Selesaikan laga sebelumnya dahulu agar skorsing dihitung dengan benar.',DISCIPLINE_LATER_MATCH_USED:'Laga berikutnya sudah digunakan. Koreksi hasil dari laga terakhir terlebih dahulu.',INVALID_DISCIPLINE_POLICY:'Aturan kartu tidak valid.',ORIGINAL_RECOVERY_REQUIRED:'Status penyimpanan belum dapat dipastikan atau catatan pemulihan tidak tersedia. Jangan ulangi transaksi. Hubungi pengelola untuk memeriksa riwayat; penyimpanan pada tab ini diblokir.',ORIGINAL_SAVED_REFRESH_FAILED:'Perubahan diterima server, tetapi tampilan belum dapat dimuat ulang. Segarkan halaman, jangan ulangi penyimpanan.',LEGACY_ACTION_NOT_MAPPED:'Fungsi ini belum tersambung ke Supabase.',MATCHDAY_PILOT_SCOPE:'Fitur ini belum tersedia.',MATCHDAY_JOURNAL_SCOPE:'Perubahan ini belum dapat disimpan.',MATCHDAY_SAVE_FAILED:'Perubahan tidak tersimpan. Muat ulang dan periksa data sebelum mencoba kembali.',MATCHDAY_SAVE_CANCELLED:'Penyimpanan sudah dibatalkan. Muat ulang data sebelum mencoba kembali.',ATOMIC_PLAN_NOT_MAPPED:'Penyimpanan rencana pertandingan belum diaktifkan.',DRAFT_RECONCILIATION_REQUIRED:'Konfigurasi tim lama masih digunakan. Periksa konfigurasi sebelum mengubah jumlah tim atau pemain.',MIGRATION_READ_ONLY:'Perubahan ini belum dapat disimpan.',SESSION_REQUIRED:'Silakan masuk kembali melalui akun Google.',PREPARATION_STALE:'Jumlah tim rencana berubah. Simpan ulang konfigurasi skuad sebelum undian.',SEASON_ABSENT:'Anda berhalangan pada season ini. Hubungi pengurus untuk pemulihan slot.',JOIN_CLOSED:'Klub sedang menutup pengajuan anggota baru.',INVITE_REQUIRED:'Klub hanya menerima pengajuan dengan kode undangan.',DEMO_ACCOUNT_CONFLICT:'Akun demo sudah memiliki data asli. Hubungi pengelola.',DEMO_INTEGRITY:'Data demo perlu diperiksa pengelola.',PILOT_DISABLED:'Ruang klub belum dibuka. Hubungi pengelola.',ACTION_DENIED:'Ruang klub belum tersedia.',FORBIDDEN:'Anda tidak memiliki izin.',STALE:'Data telah berubah. Segarkan dan coba lagi.',SESSION_EXPIRED:'Sesi berakhir. Masuk kembali.',SESSION_INVALID:'Silakan masuk kembali.',TEST_USER_DENIED:'Akun belum diundang.',REQUEST_EXISTS:'Pengajuan sudah tercatat.',CLUB_FULL:'Kuota anggota penuh.',JERSEY_TAKEN:'Nomor punggung sudah digunakan di klub.',USERNAME_TAKEN:'Username sudah digunakan.',RSVP_FULL:'Kuota hadir sudah penuh.',RSVP_LOCKED:'Daftar hadir dikunci karena tim sudah disusun.',GUEST_MEMBER:'Anggota klub menggunakan absensi biasa, bukan slot tamu.',GUEST_ACTIVE:'Pemain masih terdaftar sebagai tamu pada agenda aktif.',SEASON_WINDOW:'Pendaftaran belum dibuka, sudah ditutup, atau telah melewati batas waktu.',SEASON_POSITION_FULL:'Kuota posisi Anda sudah penuh.',LEAGUE_PLAN_INVALID:'Periksa tanggal liga, kuota, dan jumlah tim.',LEAGUE_NOT_READY:'Jumlah pemain terdaftar belum cukup untuk pembagian tim.',FORMAT_INVALID:'Jumlah tim, putaran atau pertandingan tidak sesuai format.',MEDIA_SIZE:'Gambar terlalu besar.',MEDIA_FORMAT:'Format gambar tidak didukung.',MEDIA_DIMENSIONS:'Gambar harus 256 × 256 piksel.',MEDIA_CAPACITY:'Penyimpanan gambar penuh.',MEDIA_SCHEMA:'Penyimpanan gambar perlu diperiksa pengelola.',MEMBER_IN_MATCH:'Selesaikan pertandingan yang masih melibatkan pemain ini terlebih dahulu.',LEDGER_REVIEW:'Riwayat kas perlu diperiksa pengelola.',INSUFFICIENT_CASH:'Saldo kas tidak mencukupi.',CYCLE_INVALID_OR_OVERLAP:'Tanggal periode tidak valid atau bertumpang tindih dengan periode yang sudah ada.',INVALID_REASON:'Alasan koreksi harus 3–160 karakter.',DUE_ALREADY_PAID_OR_FREE:'Iuran sudah lunas atau gratis.',DUE_EXISTS:'Tagihan anggota sudah tersedia.',SCHEDULE_LOCKED:'Jadwal terkunci karena pertandingan sudah disusun atau aktivitas tercatat.',PILOT_INTEGRITY:'Data perlu diperiksa pengelola. Perubahan tidak disimpan.',PILOT_CAPACITY:'Kapasitas uji coba tercapai. Hubungi pengelola.',INVALID_INPUT:'Periksa kembali isian Anda.',INVALID_STATE:'Tindakan tidak tersedia.',SCHEDULE_CONFLICT:'Jadwal bertabrakan.',AUTH_ERROR:'Perubahan belum berhasil. Segarkan data sebelum mencoba lagi.'};const notice=t=>{clearTimeout(timer);$('notice').textContent=t;timer=setTimeout(()=>$('notice').textContent='',6000)},today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),money=x=>'Rp'+Number(x).toLocaleString('id-ID'),btn=(t,a,id='',primary=false)=>'<button type="button" class="'+(primary?'primary':'')+'" data-a="'+a+'" data-id="'+E(id)+'">'+E(t)+'</button>',card=(t,c)=>'<section class="card"><h2>'+E(t)+'</h2>'+c+'</section>',empty=t=>'<p>'+E(t)+'</p>',field=(t,n,v='',type='text',extra='')=>'<label>'+E(t)+'<input name="'+n+'" value="'+E(v)+'" type="'+type+'" required '+extra+'></label>',select=(t,n,opts)=>'<label>'+E(t)+'<select name="'+n+'">'+opts.map(([v,l])=>'<option value="'+E(v)+'">'+E(l)+'</option>').join('')+'</select></label>',row=(t,d,a='')=>'<div class="row"><div><strong>'+E(t)+'</strong><p>'+E(d)+'</p></div>'+a+'</div>',positions=[['FW','Penyerang'],['MF','Gelandang'],['DF','Bek'],['GK','Kiper']],roles={OWNER:'Owner',MEMBER:'Pemain',MATCH_ADMIN:'Admin lapangan',TREASURER:'Bendahara'},status={PENDING:'Menunggu persetujuan',APPROVED:'Aktif',REJECTED:'Ditolak',INACTIVE:'Nonaktif'},sport={MINI_SOCCER:'Mini Soccer',FUTSAL:'Futsal',FOOTBALL:'Sepak Bola'};
function session(){try{return JSON.parse(sessionStorage.getItem(key)||'null')}catch{return null}}
async function api(action,payload){if(originalMode){if(!window.GasbolaOriginalEntry)throw Error('ACTION_DENIED');if(action==='pilot.view')return window.GasbolaOriginalEntry.read();if(action==='media.get')return window.GasbolaOriginalEntry.media(payload);if(action==='pilot.mutate'&&state?.originalWriteCandidate===true)return window.GasbolaOriginalEntry.mutate(payload);throw Error('MIGRATION_READ_ONLY')}const s=session();if(!s)throw Error('SIGN_IN_REQUIRED');if(s.expiresAt<=Date.now())throw Error('SESSION_EXPIRED');if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint||''))throw Error('ACTION_DENIED');const ctrl=new AbortController(),t=setTimeout(()=>ctrl.abort(),25000);try{const r=await fetch(endpoint,{method:'POST',body:JSON.stringify({action,token:s.token,payload}),headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',signal:ctrl.signal});const x=await r.json();if(!x.ok)throw Error(x.error||'AUTH_ERROR');return x.data}finally{clearTimeout(t)}}
function error(e){return err[e.message]||(/^[A-Z_]+$/.test(e.message)?'Tindakan belum berhasil.':e.message==='Failed to fetch'||e.name==='AbortError'?'Koneksi terputus. Segarkan data sebelum mencoba lagi.':e.message)}
function workspaceMembership(m){const c=state?.clubs.find(c=>c.id===m.clubId);return !!(c&&(m.status==='APPROVED'&&c.status==='APPROVED'||feature('privateCreatorSetup')&&m.role==='OWNER'&&m.status==='PENDING'&&c.status==='PENDING'&&c.privateSetup===true))}
function privateSetupActive(){return !!(cid&&state?.clubs.some(c=>c.id===cid&&c.status==='PENDING'&&c.privateSetup===true)&&mine()?.role==='OWNER')}
function pendingOwned(){return state?.myMemberships.find(m=>m.role==='OWNER'&&m.status==='PENDING'&&m.clubStatus==='PENDING')}
function canStartCreator(){return !!(state&&feature('creatorDrafts')&&(canCreateClub()||pendingOwned()))}
const mine=()=>state.myMemberships.find(m=>m.clubId===cid&&workspaceMembership(m)),club=()=>state.clubs.find(c=>c.id===cid),can=(...r)=>r.includes(mine()?.role),members=()=>state.members.filter(m=>m.clubId===cid),approved=()=>members().filter(m=>m.status==='APPROVED'),scoped=k=>state[k].filter(x=>x.clubId===cid),mname=id=>members().find(m=>m.id===id)?.name||(state.guestRoster||[]).find(g=>g.clubId===cid&&g.id===id)?.name||scoped('comps').flatMap(c=>c.teams.flatMap(t=>t.players)).find(m=>m.id===id)?.name||'Anggota',find=(k,id)=>state[k].find(x=>x.id===id);
// Browser navigation state is presentation only; every restore is checked against the current authenticated workspace.
function agendaHistory(){if(!originalMode||!state?.profile?.uid||!cid||!mine()||!matchdayFocus)return null;const d=scoped('days').find(d=>d.id===matchdayFocus&&!d.archivedAt);return d?{gbAgenda:{actor:state.profile.uid,demo:state.demo===true,club:cid,day:d.id,panel:matchdayPanel}}:null}
function restoreAgendaHistory(saved){if(!originalMode)return;const x=saved?.gbAgenda,hadFocus=!!matchdayFocus;matchdayFocus='';matchdayPanel='auto';scheduleCompetition='';if(hadFocus)scheduleSection='active';if(!x||!state?.profile?.uid||x.actor!==state.profile.uid||x.demo!==(state.demo===true)||!state.myMemberships.some(m=>m.clubId===x.club&&workspaceMembership(m)))return;const d=state.days.find(d=>d.id===x.day&&d.clubId===x.club&&!d.archivedAt);if(!d)return;if(cid!==x.club){cid=x.club;resetClubUI();mediaEpoch++;mediaCache.clear();mediaInflight.clear();clocks.clear()}matchdayFocus=d.id;matchdayPanel=['auto','attendance','teams','scores','timeline'].includes(x.panel)?x.panel:'auto';scheduleSection=archivedAgenda(d)?'history':'active'}
function syncAgendaHistory(){if(!originalMode||tab!=='schedule')return;const next=agendaHistory(),old=history.state?.gbAgenda;if(!next&&matchdayFocus){matchdayFocus='';matchdayPanel='auto';scheduleCompetition='';scheduleSection='active'}if(JSON.stringify(old??null)!==JSON.stringify(next?.gbAgenda??null))history.replaceState(next,'','#schedule')}
function accept(v,deferRender=false){if(leaving)return;const old=state,prev=cid,prevRole=old?mine()?.role:null;state=v;if(!state.myMemberships.some(m=>m.clubId===cid&&workspaceMembership(m))){cid=state.myMemberships.find(m=>workspaceMembership(m)&&m.role==='OWNER')?.clubId||state.myMemberships.find(workspaceMembership)?.clubId||'';resetClubUI()}if(!old&&tab==='schedule')restoreAgendaHistory(history.state);if(old&&(old.profile?.uid!==v.profile?.uid||old.demo!==v.demo)){resetClubUI();if(originalMode&&tab==='schedule'&&history.state?.gbAgenda)history.replaceState(null,'','#schedule')}if(old&&(old.profile?.uid!==v.profile?.uid||old.demo!==v.demo||prev!==cid||prevRole!==mine()?.role||old.platformAccess!==v.platformAccess)){mediaEpoch++;mediaCache.clear();mediaInflight.clear();bulletinPhotos.clear();clocks.clear();statClub='';if($('dialog').open)$('dialog').close();$('body').replaceChildren();if(!clubAdminAllowed()&&clubSection==='manage'||clubSection==='catalog'&&!revenueCatalog())clubSection='overview';if(!can('OWNER','MATCH_ADMIN')&&scheduleSection==='archive')scheduleSection='active'}const cms=$('clubCmsRoot');if(cms&&(cms.dataset.scope!==cid||!can('OWNER')||!feature('dynamicCms'))){if($('dialog').open)$('dialog').close();$('body').replaceChildren()}$('signout').hidden=false;$('nav').hidden=false;for(const b of $('nav').querySelectorAll('button[data-tab]:not([data-creator-nav])'))b.disabled=false;if(!deferRender||!(($('gbAttendanceChecklist')?.isConnected&&$('dialog').open)||($('gbMatchdayAttendance')?.isConnected&&inlineAttendanceActive($('gbMatchdayAttendance').dataset.dayId))))render()}
async function load(){if(busy||leaving)return;busy=true;const initial=!state&&document.body.classList.contains('gb-account-loading');try{if(initial&&!originalMode)window.GBAccountLoading?.advance(1);const view=await api('pilot.view');if(initial)window.GBAccountLoading?.advance(3);accept(view);if((!originalMode||state.originalWriteCandidate)&&!leaving&&tab!=='club-setup'&&!$('dialog').open)openPendingInvite()}catch(e){if(leaving)return;state=null;mediaEpoch++;mediaCache.clear();mediaInflight.clear();resetNavPhoto();const authFailure=['SIGN_IN_REQUIRED','SESSION_REQUIRED','SESSION_EXPIRED','SESSION_INVALID','SESSION_CHANGED'].includes(e.message);$('signout').hidden=originalMode?authFailure:['SIGN_IN_REQUIRED','SESSION_EXPIRED'].includes(e.message);if($('gbHeaderNotifications'))$('gbHeaderNotifications').hidden=true;if($('dialog').open)$('dialog').close();$('body').replaceChildren();const safeShell=originalMode&&!authFailure;const nav=$('nav');nav.querySelectorAll('[data-creator-nav]').forEach(el=>el.remove());delete nav.dataset.creatorKey;for(const b of nav.querySelectorAll('button[data-tab]')){b.disabled=true;b.setAttribute('aria-current','false')}nav.hidden=!safeShell;delete $('screen').dataset.page;document.body.classList.remove('gb-setup-mode');clubSetupDraft=null;clubSetupRequest=null;$('screen').innerHTML='<h1>Ruang klub</h1>'+((originalMode?authFailure:['SIGN_IN_REQUIRED','SESSION_REQUIRED'].includes(e.message))?card('Masuk ke ruang klub',empty(['SIGN_IN_REQUIRED','SESSION_REQUIRED'].includes(e.message)?'Gunakan akun Google yang terdaftar di GASBOLA untuk melihat tim dan jadwal Anda.':e.message==='SESSION_EXPIRED'?error(e):'Sesi Anda tidak lagi berlaku. Masuk kembali untuk melanjutkan.')+'<div class="actions"><a href="'+(originalMode&&!['SIGN_IN_REQUIRED','SESSION_REQUIRED'].includes(e.message)?'auth.html?switch=1':'auth.html')+'">Masuk dengan Google</a></div>'):card('Belum dapat dibuka',empty(error(e))+(safeShell?'<p role="status"><small>Referensi pemuatan: '+E(['INVALID_WORKSPACE_RESPONSE','WORKSPACE_CHANGED','WORKSPACE_READ_LIMIT','PREVIEW_NOT_CONFIGURED','SDK_UNAVAILABLE','ORIGINAL_RECOVERY_REQUIRED','ACTION_DENIED'].includes(e.message)?e.message:'WORKSPACE_LOAD_FAILED')+'</small></p>':'')+'<div class="actions"><button type="button" onclick="location.reload()">Coba lagi</button><a href="auth.html">Kembali ke akun</a></div>'))}finally{busy=false;if(initial)window.GBAccountLoading?.finish();document.body.classList.remove('gb-account-loading')}}
async function mutate(action,p={},requestId=crypto.randomUUID()){if(originalMode&&!state?.originalWriteCandidate){notice(error(Error('MIGRATION_READ_ONLY')));return false}if(busy||leaving)return false;busy=true;try{accept(await api('pilot.mutate',{...p,action,clubId:p.clubId??cid,rev:state.rev,requestId}));notice('Tersimpan');return true}catch(e){if(e.message==='STALE'){try{accept(await api('pilot.view'))}catch{}notice('Data telah diperbarui. Periksa kembali sebelum menyimpan.')}else notice(error(e));return false}finally{busy=false}}
let locationObserver=null,configOrigin=null;
function undockAdmin(){const d=$('dialog');if(!d?.classList.contains('gb-admin-inline'))return;d.classList.remove('gb-admin-inline');document.body.append(d);window.GBPlatformControl?.selectService($('gbPlatformControl'),null)}
function dockAdmin(active){const root=$('gbPlatformControl'),host=root?.querySelector('.gb-platform-main'),d=$('dialog');if(tab!=='platform'||!host)return false;d.classList.add('gb-admin-inline');host.append(d);window.GBPlatformControl?.selectService(root,active);return true}
function leaveAdminService(){const d=$('dialog');if(!d?.classList.contains('gb-admin-inline'))return true;if(busy||!studioCanLeave())return false;if(d.open)d.close();undockAdmin();return true}
function presentPanel(page){
 undockAdmin();const d=$('dialog'),wasPage=d.classList.contains('gb-config-page');
 if(d.open&&wasPage!==page)d.close();
 if(page&&!wasPage)configOrigin={focus:document.activeElement,scroll:window.scrollY,tab};
 if(!page)configOrigin=null;
 d.classList.remove('gb-admin-config');$('close').textContent='×';d.classList.toggle('gb-config-page',page);
 const section=d.querySelector('.gb-config-brand span');if(section){const labels={home:'WORKSPACE',team:'CLUB',schedule:'MATCHDAY',profile:'PLAYER',creator:'CLUB MANAGEMENT',members:'MEMBERS',league:'COMPETITION',creative:'CREATIVE STUDIO',business:'BUSINESS',finance:'FINANCE',settings:'SETTINGS','club-setup':'CLUB SETUP'};section.textContent=labels[tab]||'WORKSPACE';}
 if(!d.open){if(page)d.show();else d.showModal()}
 if(page){window.scrollTo(0,0);$('title').setAttribute('tabindex','-1');$('title').focus({preventScroll:true})}
}
function studioCanLeave(){if(!$('dialog').open)return true;if(!adminCanLeave())return false;if($('body').querySelector('.gb-layer-studio[data-cloud-busy=true]')){notice('Proyek cloud sedang diproses.');return false}return !$('body').querySelector('.gb-layer-studio[data-unsaved=true],.gb-maker[data-unsaved=true]')||confirm('Perubahan desain belum disimpan. Tutup tanpa menyimpan proyek?')}
function closeConfig(){if(busy){notice('Penyimpanan sedang berlangsung.');return}if(studioCanLeave())$('dialog').close()}
$('dialog').addEventListener('close',()=>{const d=$('dialog');if(d.open)return;undockAdmin();const origin=configOrigin;d.classList.remove('gb-config-page','gb-admin-config');$('close').textContent='×';configOrigin=null;if(origin){locationObserver?.disconnect();if(tab===origin.tab){if(origin.focus?.isConnected)origin.focus.focus({preventScroll:true});window.scrollTo(0,origin.scroll)}}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('dialog').open&&$('dialog').classList.contains('gb-config-page')){e.preventDefault();closeConfig()}});
function configSummary(form){
 if(form.querySelector("[data-gallery-consent],.gb-squad-picker"))return;
 if(form.querySelector("[data-club-invitation]")){form.querySelector("button[type=submit]").textContent="Kirim pengajuan";return}
 const aside=document.createElement('aside');aside.className='gb-config-rail';
 const kicker=document.createElement('span');kicker.className='gb-config-eyebrow';kicker.textContent='GAME PLAN';
 const heading=document.createElement('h3');heading.textContent=club()?.name||'Ruang pemain';
 const mark=document.createElement('div');mark.className='gb-config-fieldmark';mark.setAttribute('aria-hidden','true');mark.innerHTML='<svg viewBox="0 0 140 80"><g fill="none" stroke="#b4dbc5" stroke-width="1.2"><rect x="3" y="3" width="134" height="74" rx="2"/><path d="M70 3v74"/><circle cx="70" cy="40" r="12"/><path d="M3 23h23v34H3M137 23h-23v34h23"/></g><g fill="#e1f5e7"><circle cx="13" cy="40" r="3"/><circle cx="39" cy="18" r="3"/><circle cx="39" cy="40" r="3"/><circle cx="39" cy="62" r="3"/><circle cx="61" cy="40" r="3"/></g><g fill="#e2b75f"><circle cx="127" cy="40" r="3"/><circle cx="101" cy="18" r="3"/><circle cx="101" cy="40" r="3"/><circle cx="101" cy="62" r="3"/><circle cx="79" cy="40" r="3"/></g></svg>';
 const summary=document.createElement('dl');summary.className='gb-config-live';
 const hint=document.createElement('p');hint.textContent='Simpan untuk menerapkan.';
 aside.append(kicker,heading,mark,summary,hint);form.before(aside);
 const fields={defaultPlayersPerTeam:'Format utama',playersPerTeam:'Pemain / tim',capacity:'Kuota hadir',cap:'Kuota',agendaTeams:'Jumlah tim',teams:'Jumlah tim',agendaDuration:'Durasi (menit)',duration:'Durasi (menit)',date:'Tanggal',time:'Jam',start:'Mulai',end:'Berakhir',memberCap:'Kapasitas anggota',seasonCap:'Kuota season',fee:'Iuran (Rp)'};
 function update(){summary.replaceChildren();let count=0;for(const [key,label] of Object.entries(fields)){const el=form.elements.namedItem(key);if(!(el instanceof HTMLElement)||el.disabled||el.closest('[hidden]')||!el.value||count>=7)continue;const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=key==='playersPerTeam'||key==='defaultPlayersPerTeam'?el.value+'v'+el.value:el.value;summary.append(dt,dd);count++}if(!count){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent='Status';dd.textContent=privateSetupActive()?'Persiapan privat':'Konfigurasi';summary.append(dt,dd)}}
 form.addEventListener('input',update);form.addEventListener('change',update);update();
}
function configForm(t,h,fn){modal(t,h,fn,true)}
function modal(t,h,fn,page=false){$('close').setAttribute('aria-label','Tutup');locationObserver?.disconnect();$('title').textContent=t;$('body').innerHTML='<form id="form">'+h+(page?'<p id="formError" class="error" role="alert"></p><div class="gb-config-actions"><button type="button" id="gbConfigCancel">Batal</button><button type="submit" class="primary">Simpan</button></div>':'<button type="submit" class="primary full">Simpan</button><p id="formError" class="error"></p>')+'</form>';presentPanel(page);bindAgendaConfig();bindPlayingFormat();locationObserver=GBLocations.observe($('form'),cid?club()?.city:'');const form=$('form');const req=crypto.randomUUID();form.onsubmit=async e=>{e.preventDefault();if(busy)return;const b=e.target.querySelector('button[type=submit]'),cancel=$('gbConfigCancel');b.disabled=true;if(cancel)cancel.disabled=true;try{const fd=new FormData(e.target);if(await fn(Object.fromEntries(fd),fd,req)){$('dialog').close()}else if(form.isConnected&&$('formError'))$('formError').textContent=$('notice').textContent||'Belum tersimpan. Periksa pemberitahuan atau segarkan data.'}catch(e){if(form.isConnected&&$('formError'))$('formError').textContent=error(e)}finally{b.disabled=false;if(cancel)cancel.disabled=false}};if(page){$('gbConfigCancel').onclick=closeConfig;window.GBPrecision?.enhance(form);configSummary(form)}}

// Creator routes expose existing authorized functions, not placeholder products.
const creatorRoutes=[
 ['creator','Kelola klub','OWNER,MATCH_ADMIN,TREASURER','<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M9 9v12"/>'],
 ['members','Anggota','OWNER,MATCH_ADMIN','<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 5a3 3 0 0 1 0 6m0 3a5 5 0 0 1 4 5v2"/>'],
 ['league','Kompetisi','OWNER,MATCH_ADMIN','<path d="M8 21h8M12 17v4M7 3h10v7a5 5 0 0 1-10 0V3ZM7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4"/>'],
 ['creative','Studio kreatif','OWNER,MATCH_ADMIN','<path d="m3 17 14-14 4 4L7 21H3zM13 7l4 4"/>'],
 ['business','Bisnis','OWNER,TREASURER','<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 5V3h8v2M3 11h18m-12 0v3h6v-3"/>'],
 ['finance','Keuangan','OWNER,TREASURER','<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18m-7 5h4"/>'],
 ['settings','Pengaturan','OWNER','<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/><circle cx="12" cy="12" r="8"/>']
];
function canonicalPlatformAllowed(){return !!(originalMode&&state?.platform===true&&state.demo!==true)}
function setupProfileRequired(){return !!(state&&originalMode&&feature('originalOnboarding')&&canCreateClub()&&!feature('profileExists'))}
function routeFallback(t){return t==='club-setup'&&setupProfileRequired()?'profile':'home'}
function personalCreativeAllowed(){return !!(originalMode&&state?.profile?.uid&&state.originalWriteCandidate===true&&state.demo!==true&&feature('localCreative'))}
function creativeCloudAvailable(scope){return !!(personalCreativeAllowed()&&window.GASBOLA_SUPABASE_PREVIEW?.originalCreativeProjectsCandidate===true&&window.GBCreativeProjectLibrary&&window.GasbolaOriginalEntry?.creativeProject&&(!scope||can('OWNER')))}
function clubCreativeAllowed(){return !!(state&&cid&&feature('creatorDrafts')&&can('OWNER','MATCH_ADMIN'))}
function personalCreativeMode(){return personalCreativeAllowed()&&!clubCreativeAllowed()}
function routeAllowed(t){if(t==='creative'&&personalCreativeAllowed())return true;if(t==='platform')return canonicalPlatformAllowed();if(t==='club-setup')return (!originalMode||feature('originalOnboarding'))&&!!(state&&canCreateClub())&&!setupProfileRequired();if(['home','team','schedule','profile'].includes(t))return true;if(t==='creator'&&canStartCreator())return true;const x=creatorRoutes.find(x=>x[0]===t);return !!(state&&cid&&x&&feature('creatorDrafts')&&can(...x[2].split(',')))}
function starterWorkspace(){return !!(state&&!cid&&canStartCreator()&&feature('privateCreatorSetup'))}
function canonicalStarterWorkspace(){return !!(originalMode&&!cid&&window.GBBuildFirst?.available(state))}
function previewRoute(t){if(t==='creative'&&personalCreativeAllowed())return false;return (starterWorkspace()||canonicalStarterWorkspace())&&creatorRoutes.some(x=>x[0]===t)}
function workspaceRouteAllowed(t){return routeAllowed(t)||previewRoute(t)}
// One catalog for sidebar and canonical dashboard. No club is an availability state, not a different product or permission grant.
function creatorNavigation(){const waiting=originalMode&&!cid&&canStartCreator();return creatorRoutes.map(([id,label,roles,icon])=>({id,label,icon,enabled:workspaceRouteAllowed(id)})).filter(x=>x.enabled||waiting)}
function syncCreatorNav(){
 const notificationButton=$('gbHeaderNotifications');if(notificationButton)notificationButton.hidden=false;
 const nav=$('nav'),starter=canStartCreator()&&!clubAdminAllowed(),catalog=creatorNavigation().map(x=>!originalMode&&x.id==='creator'&&starter?{...x,label:'Bangun klub'}:x),allowed=catalog.filter(x=>x.enabled),key=catalog.map(x=>x.id+':'+x.label+':'+x.enabled).join('|')+'|platform:'+canonicalPlatformAllowed();
 if(nav.dataset.creatorKey!==key){
 nav.querySelectorAll('[data-creator-nav]').forEach(el=>el.remove());const spacer=nav.querySelector('.gb-nav-spacer');
 if(catalog.length){const caption=document.createElement('span');caption.className='gb-nav-caption gb-creator-caption';caption.dataset.creatorNav='caption';caption.setAttribute('aria-hidden','true');caption.textContent=originalMode?'RUANG KERJA':personalCreativeAllowed()?'RUANG KERJA':'KELOLA KLUB';nav.insertBefore(caption,spacer)}
 for(const {id,label,icon,enabled} of catalog){const b=document.createElement('button');b.type='button';b.dataset.tab=id;b.dataset.creatorNav=id;b.className=id==='business'&&enabled?'gb-business-nav':id==='creator'&&starter&&!starterWorkspace()?'gb-start-nav':'gb-desktop-creator-nav';b.setAttribute('aria-label',label);b.title=enabled?label:'Aktif setelah Anda memiliki klub dan hak pengelolaan';b.disabled=!enabled;if(!enabled)b.dataset.requiresClub='true';b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icon+'</svg><span class="gb-nav-label">'+E(label)+'</span>';nav.insertBefore(b,spacer)}
 if(canonicalPlatformAllowed()){const caption=document.createElement('span');caption.className='gb-nav-caption gb-creator-caption';caption.dataset.creatorNav='platform-caption';caption.setAttribute('aria-hidden','true');caption.textContent='PLATFORM';nav.insertBefore(caption,spacer);const b=document.createElement('button');b.type='button';b.dataset.tab='platform';b.dataset.creatorNav='platform';b.className='gb-desktop-creator-nav';b.setAttribute('aria-label','Pengelola GASBOLA');b.title='Pengelola GASBOLA';b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></svg><span class="gb-nav-label">Admin platform</span>';nav.insertBefore(b,spacer)}
 nav.dataset.creatorKey=key;
 }
 const shortLabels={home:'Beranda',team:'Skuad',schedule:'Jadwal',creator:'Klub',creative:'Kreasi',finance:'Keuangan',profile:'Profil'};for(const [id,label] of Object.entries(shortLabels)){const item=nav.querySelector('[data-tab="'+id+'"] .gb-nav-label');if(item)item.dataset.mobileLabel=label;}
 nav.classList.toggle('gb-has-business',allowed.some(x=>x.id==='business'));nav.classList.toggle('gb-dash-mobile-nav',true);nav.classList.toggle('gb-mobile-creative',allowed.some(x=>x.id==='creative'));nav.classList.toggle('gb-mobile-finance',allowed.some(x=>x.id==='finance'));nav.classList.toggle('gb-has-start',starter&&!starterWorkspace());
}
function creatorShortcuts(){if(canStartCreator()&&!clubAdminAllowed())return '<section class="gb-creator-shortcuts gb-creator-start"><h2>Bangun klub impian Anda</h2><p>Mulai dari klub sendiri. Siapkan tim, rencanakan kegiatan, dan rancang usaha klub sebelum mengundang pemain.</p>'+btn('Bangun klub saya','creatorRoute','creator',true)+'</section>';const labels={creator:'Persiapan klub',members:'Anggota & pengurus',league:'Liga, skuad & formasi',creative:'Studio kreatif',business:'Program usaha klub',finance:'Kas & iuran',settings:'Pengaturan klub'};const allowed=creatorRoutes.filter(x=>routeAllowed(x[0]));return allowed.length?'<section class="gb-creator-shortcuts"><h2>Ruang klub</h2><p>Semua kebutuhan pengelolaan klub dalam satu tempat.</p><div class="gb-creator-links">'+allowed.map(([id,label,,paths])=>'<button type="button" data-a="creatorRoute" data-id="'+id+'"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+paths+'</svg><span>'+E(labels[id]||label)+'</span></button>').join('')+'</div></section>':''}
// Capability navigation is independent of the number of participants or fixtures.
function ownerQuickAccess(){if(!feature('creatorDrafts')||(!clubAdminAllowed()&&!starterWorkspace()))return '';return '<div class="gb-owner-access"><button type="button" data-a="ownerModules" data-id="" class="gb-owner-access-button"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg><span>Semua modul klub</span><span aria-hidden="true">›</span></button></div>'}
function ownerModules(){if(!feature('creatorDrafts')||(!clubAdminAllowed()&&!starterWorkspace()))throw Error('FORBIDDEN');const allowed=creatorRoutes.filter(x=>workspaceRouteAllowed(x[0]));configPanel('Semua modul klub','<div class="gb-owner-module-grid">'+allowed.map(([id,label,,paths])=>'<button type="button" data-a="creatorRoute" data-id="'+id+'"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">'+paths+'</svg><span>'+E(label)+'</span></button>').join('')+'</div>'+(can('OWNER','MATCH_ADMIN')?'<section class="gb-owner-lab-entry"><h3>Papan taktik</h3>'+btn('Buka papan taktik','tacticalBoard')+'</section>':''))}
function creatorPage(title,content){const descriptions={members:'Kelola identitas, keanggotaan, dan komposisi skuad.',league:'Siapkan kompetisi, peserta, jadwal, dan hasil resmi.',finance:'Kelola iuran dan mutasi kas klub secara transparan.',business:'Siapkan program revenue dan pantau pemasukan yang tercatat.',creator:'Bangun identitas dan kelola operasional klub.',creative:'Buat materi visual untuk identitas dan promosi.',settings:'Atur fasilitas dan kebijakan sesuai hak akses.'};return '<h1>'+E(title)+'</h1>'+(descriptions[tab]?'<p class="gb-sports-only gb-sports-page-intro">'+E(descriptions[tab])+'</p>':'')+clubSwitcher()+content}
function startCreatorPage(){if(canonicalStarterWorkspace())return '<h1>Ruang klub</h1>'+card('Bangun klub sepak bola',empty('Mulai dari ide Anda. Simpan identitas klub, lalu gunakan seluruh fasilitas pengelolaan tanpa menunggu persetujuan admin atau merekrut anggota.')+btn(setupProfileRequired()?'Lengkapi profil terlebih dahulu':'Buat klub saya','request','',true))+card('Tahapan pembangunan klub',row('1. Identitas dan desain','Logo, jersey, profil dan promosi')+row('2. Rencana operasional','Jadwal, kompetisi, taktik dan program')+row('3. Bisnis dan komunitas','Sponsor, merchandise dan perekrutan'))+card('Mulai berkarya',btn('Studio pribadi','personalCreativeStudio','',true)+btn('Papan taktik','tacticalBoard'))+card('Bergabung sebagai pemain',btn('Cari klub','directory')+btn('Kode undangan','joinCode'));const pending=pendingOwned(),c=pending&&state.clubs.find(c=>c.id===pending.clubId),privateReady=feature('privateCreatorSetup')&&dashboardWritable(),canSubmit=(!originalMode||feature('originalOnboarding'))&&dashboardWritable();const steps=privateReady?['Identitas, logo, jersey dan aturan klub','Agenda, season, skuad, formasi dan klasemen awal','Poster, taktik dan konten promosi','Rencana membership, Open Mabar dan sponsor']:['Lengkapi identitas pemain','Simpan identitas klub dan warna jersey','Tunggu verifikasi Super Admin','Kelola anggota, kegiatan dan undangan setelah persetujuan'];return '<h1>Ruang klub</h1>'+card('Bangun klub sepak bola',empty(privateReady?'Mulai bangun klub Anda, meski belum memiliki anggota. Siapkan identitas, kegiatan, promosi dan rencana usaha. Klub dapat dipublikasikan setelah verifikasi.':'Siapkan identitas klub tanpa harus merekrut pemain terlebih dahulu. Fasilitas operasional dibuka setelah klub disetujui.')+(pending?empty((c?.name||pending.clubName||'Klub')+' · Menunggu verifikasi')+(privateReady?btn('Lanjutkan persiapan klub','startPrivateSetup',pending.clubId,true):canSubmit&&feature('clubProfileSetup')?btn('Edit identitas klub','editPendingClub',pending.clubId):btn('Lihat status klub','gotoTeam')):canCreateClub()?(canSubmit?btn(setupProfileRequired()?'Lengkapi profil terlebih dahulu':'Buat klub saya','request','',true):empty('Pendaftaran klub belum tersedia pada akun ini.')):btn('Pilih klub saya','gotoTeam')))+card(privateReady?'Apa yang dapat Anda siapkan?':'Tahapan pembangunan klub',steps.map((x,i)=>row(x,'Tahap '+(i+1))).join(''))+card('Bergabung sebagai pemain',empty('Anda juga bisa bermain di klub lain tanpa menjadi pengurus.')+btn('Cari klub','directory')+btn('Kode undangan','joinCode'))}
function privateCreatorManage(){return creatorPage('Kelola klub',card('Persiapan privat',empty('Klub Anda belum dipublikasikan. Semua rencana disimpan pada klub asli Anda, bukan akun demo. Undangan dan kegiatan resmi tersedia setelah verifikasi.')+btn('Atur identitas','editClub','',true)+(feature('media')?btn('Unggah logo klub','clubLogo'):'')+(feature('socialProfiles')?btn('Atur sosial klub','clubSocial'):'')+btn('Konfigurasi awal klub','clubSettings')+btn('Atur statistik karier','careerDefaults')+(feature('dynamicCms')?btn('Atur halaman & konten','clubCms'):'') )+card('Rencana kegiatan',btn('Rencanakan agenda','chooseScheduleMode','',true)+btn('Rencanakan liga','newLeague')+btn('Buka kompetisi','creatorRoute','league')+btn('Papan taktik','tacticalBoard'))+card('Rencana bisnis',btn('Bisnis klub','businessCenter','',true)+availableSetting('Atur rencana bisnis','businessEdit',businessDraftWritable())+btn('Pengaturan klub','creatorRoute','settings'))+card('Status publikasi',empty('Verifikasi Super Admin masih diperlukan. Jangan undang pemain sebelum klub disetujui.')+btn('Periksa pengajuan klub','gotoTeam')))}
function creatorManage(){return privateSetupActive()?privateCreatorManage():clubAdminAllowed()?creatorPage('Kelola klub',clubAdminHub()):startCreatorPage()}
function creatorMembers(){return privateSetupActive()?creatorPage('Anggota & pengurus',card('Belum ada rekrutmen',empty('Anda adalah calon Owner klub. Atur kapasitas dan aturan sebelum verifikasi; undangan aktif dan penunjukan pengurus dibuka setelah klub disetujui.')+btn('Atur kebijakan anggota','clubSettings','',true))):creatorPage('Anggota & pengurus',sportsRosterSummary()+memberPanel()+roleRequests())}
function creatorLeague(){return creatorPage('Kompetisi','<div class="gb-task-guide"><strong>Mulai dari periode kompetisi</strong><p>Buat liga, siapkan peserta, susun pertandingan, lalu catat hasil. Klasemen mengikuti hasil resmi.</p><div class="gb-task-progress"><span>1 · Liga</span><span>2 · Peserta</span><span>3 · Jadwal</span><span>4 · Hasil</span></div></div>'+seasonCards()+(privateSetupActive()?card('Pertandingan resmi',empty('Undian, pendaftaran dan hasil resmi tersedia setelah verifikasi dan peserta nyata bergabung.')):card('Pertandingan resmi',empty('Lihat pertandingan, skor, klasemen dan riwayat melalui jadwal.')+btn('Buka jadwal pertandingan','gotoSchedule'))))}

function aiDesignContext(){
 const c=mine()?.status==='APPROVED'||privateSetupActive()?club():null,m=playerCardModel(statClub)||playerCardModel('');
 const hasProfile=!originalMode||feature('profileExists'),member=mine()?.status==='APPROVED'?mine():null;
 return {player:hasProfile?(m?.name||state.profile.name):(member?.playerName||member?.name||state.profile.name),identity:hasProfile?(m?.identity||''):[member?.position,member?.jersey?'#'+member.jersey:''].filter(Boolean).join(' · '),club:c?.name||'',venue:c?.venue||'',accent:c?.jerseyPrimary,demo:state.demo===true};
}
function creativeProjectLibrary(context,active,scope){if(!creativeCloudAvailable(scope))return null;const clubId=scope||null;return GBCreativeProjectLibrary.create({clubId,current:active,validate:GBCreativeStudio.validate,invoke:input=>window.GasbolaOriginalEntry.creativeProject(input)})}
function creativeDesignStudio(kind='player',personalRequested=false){
 if(personalRequested&&!personalCreativeAllowed())throw Error('FORBIDDEN');
 if(!state?.profile||leaving||originalMode&&!state.profile.uid)throw Error('FORBIDDEN');
 const snapshot=state,selectedClub=cid,personal=personalRequested||personalCreativeMode(),scope=personal?null:cid,epoch=mediaEpoch,uid=state.profile.uid,context=aiDesignContext();if(personal){context.club='';context.venue='';delete context.accent}
 configPanel('Creative Studio','<div id="gbCreativeDesign"></div><div id="gbCreativeAI" hidden></div>');
 const host=$('gbCreativeDesign'),aiHost=$('gbCreativeAI');
 const active=()=>!leaving&&state===snapshot&&cid===selectedClub&&mediaEpoch===epoch&&state?.profile.uid===uid&&$('dialog').open&&host.isConnected;
 let api,opening=false;
 const openAI=async design=>{if(opening||!active()||!aiControlAllowed())return;const plan=window.GBAIProduction.guidedCreativePlan(design.kind,context,design.ratio,!scope);if(!plan){notice('Kebutuhan AI belum tersedia untuk desain ini. Gunakan editor manual.');return}opening=true;aiHost.hidden=false;host.hidden=true;aiHost.textContent='Memuat kebutuhan AI…';
  const back=()=>{aiHost.replaceChildren();aiHost.hidden=true;host.hidden=false;};
  try{const catalog=await window.GasbolaOriginalEntry.aiProduction({op:'catalog'});if(!active()||!aiControlAllowed())return back();
   window.GBAIProduction.mount({root:aiHost,catalog,task:plan.task,fixedTask:true,initial:plan.initial,initialAspect:plan.aspect,clubId:scope||null,current:()=>active()&&!aiHost.hidden&&aiControlAllowed(),invoke:b=>window.GasbolaOriginalEntry.aiProduction(b),profileName:context.player||'',clubName:context.club||'',onBack:back,onImage:['jersey','matchday','lineup','motm','recruit'].includes(design.kind)?file=>api.insertGuidedImage(file,design.kind):null});
  }catch{back();notice('Ruang AI belum tersedia. Karya canvas tetap tersimpan dalam sesi.')}finally{opening=false}
 };
 api=GBCreativeStudio.mount(host,{context,active,initialTemplate:kind,onAI:aiControlAllowed()?openAI:null,library:creativeProjectLibrary(context,active,scope),workspaceLabel:originalMode&&!state.demo?(personal||!scope?'Studio pribadi':'Studio klub · '+(context.club||'Klub')):'',localOnlyNote:originalMode&&!state.demo?(scope&&!can('OWNER')?'Desain klub dapat diunduh. Penyimpanan cloud klub tersedia untuk Owner; gunakan Studio pribadi untuk menyimpan karya sendiri.':'Penyimpanan cloud belum tersedia. Unduh proyek agar dapat dibuka kembali.') :''});
}

function creativeDocumentIds(personal){
 if(!originalMode||!state?.profile?.uid||state.demo||leaving||!window.GBCreativeDocuments)return [];
 if(personal)return personalCreativeAllowed()&&feature('profileExists')?['career-highlight','player-promotion']:[];
 if(!dashboardActiveClub()||!clubCreativeAllowed())return [];
 const ids=['club-cover'];
 // Gateway context is not part of this local release; no AI gateway request.
 if(dashboardWritable()&&can('OWNER')&&routeAllowed('business')&&businessDraftWritable()&&club()?.businessDraftRevision>0&&window.GasbolaOriginalEntry?.commercialDetails){const offers=currentBusinessDraft().offers;for(const id of ['merchandise','membership','venue'])if(offers.some(o=>o.category===window.GBCreativeDocuments.category(id)))ids.push(id)}
 return ids;
}
function creativeDocumentOpen(id){
 const personal=['career-highlight','player-promotion'].includes(id),D=window.GBCreativeDocuments;
 if(!creativeDocumentIds(personal).includes(id))throw Error('FORBIDDEN');
 const snapshot=state,scope=cid,uid=state.profile.uid,epoch=mediaEpoch,owner=personal?state.profile.name:club().name;
 const title=D.title(id);configPanel(title,'<section id="gbCreativeDocument"></section>');
 const root=$('gbCreativeDocument'),current=()=>root.isConnected&&$('dialog').open&&!leaving&&state===snapshot&&cid===scope&&state?.profile.uid===uid&&mediaEpoch===epoch&&creativeDocumentIds(personal).includes(id);
 if(id==='club-cover'){D.mountCover({root,current,read:()=>{if(!current())throw Error('WORKSPACE_CHANGED');const c=club();return D.cover({name:c.name,sport:sport[c.sport]||'',city:c.city||'',color:c.jerseyPrimary||''})},photo:feature('media')?()=>readMedia('CLUB',scope):null});return}
 const category=D.category(id),fixtures=[{id:'current',label:owner}];
 const read=async record=>{
  if(!current())throw Error('WORKSPACE_CHANGED');
  if(personal){const m=playerCardModel('');return D.career(id,m)}

  if(category){const c=club(),offer=currentBusinessDraft().offers.find(x=>x.category===category);if(!offer)throw Error('OFFER_REQUIRED');
   const rev=c.businessDraftRevision,before=JSON.stringify(offer);const d=await window.GasbolaOriginalEntry.commercialDetails({op:'READ',clubId:scope});if(!current()||club().businessDraftRevision!==rev||JSON.stringify(currentBusinessDraft().offers.find(x=>x.category===category))!==before)throw Error('STALE');
   return D.commercial(id,scope,rev,offer,d,owner)}
  throw Error('FORBIDDEN');
 };
 D.mount({root,id,records:fixtures,read,current});
}
function creativeDocumentOutputs(personal=false){
 const available=new Set([...creativeDocumentIds(true),...creativeDocumentIds(false)]);
 const names={'club-cover':'Banner identitas klub','career-highlight':'Ringkasan karier pemain','player-promotion':'Materi perkenalan pemain','merchandise':'Draf merchandise','membership':'Draf membership','venue':'Draf penawaran venue'};
 const ids=personal?['career-highlight','player-promotion']:['club-cover','career-highlight','player-promotion','merchandise','membership','venue'];
 const control=id=>available.has(id)?btn(names[id],'creativeDocumentOpen',id):'<button type="button" disabled title="Lengkapi data atau periksa hak akses">'+E(names[id])+'</button>';
 return '<section class="gb-creative-quick gb-document-outputs"><h2>Dokumen & identitas siap pakai</h2><p>Gunakan catatan yang tersedia. Tinjau sebelum mengunduh; draf bukan transaksi atau penawaran aktif.</p><div class="gb-creative-quick-grid">'+ids.map(control).join('')+'</div></section>';
}

function sportingServiceIds(personal){
 if(!originalMode||!state?.profile?.uid||state.demo||leaving||!window.GBSportingServices)return [];
 if(personal)return personalCreativeAllowed()?['player-card']:[];
 if(!dashboardActiveClub()||!clubCreativeAllowed())return [];
 return ['matchday','match-result','lineup','motm','standings'];
}
function sportingServiceModels(kind){
 const personal=kind==='player-card';if(!sportingServiceIds(personal).includes(kind))throw Error('FORBIDDEN');
 const S=window.GBSportingServices;
 if(personal){const m=playerCardModel('');return m?[S.player(m)]:[]}
 const c=club(),ctx={id:cid,name:c.name,color:c.jerseyPrimary||''};
 if(['lineup','motm','standings'].includes(kind))return S.advanced(kind,ctx,scoped('days'),scoped('comps'),{score,rank:comp=>sportingRankedRows(GBCompetition.standings(comp)),participants:(comp,f)=>GBCompetition.participants(comp,f),today:today()});
 return S.collect(kind,ctx,scoped('days'),scoped('comps'),today(),score,()=>false);
}
function sportingServiceOpen(kind,initialBackground=null){
 const rows=sportingServiceModels(kind),scope=cid,snapshot=state,uid=state.profile.uid,epoch=mediaEpoch,personal=kind==='player-card';
 configPanel({'player-card':'Kartu pemain',matchday:'Poster Matchday','match-result':'Poster hasil pertandingan',mabar:'Poster Open Mabar',lineup:'Starting Lineup',motm:'Man of the Match',standings:'Klasemen & statistik',recruitment:'Kampanye rekrutmen','player-announcement':'Perkenalan pemain'}[kind],'<section id="gbSportingService"></section>');
 const root=$('gbSportingService'),current=()=>root.isConnected&&$('dialog').open&&!leaving&&state===snapshot&&cid===scope&&state?.profile.uid===uid&&mediaEpoch===epoch&&sportingServiceIds(personal).includes(kind);
 const fresh=id=>{if(!current())throw Error('WORKSPACE_CHANGED');return sportingServiceModels(kind).find(m=>m.id===id)||null};
 if(!rows.length){
  const c=personal?null:club();
  window.GBCreativeServices.mountWorkspace({host:root,current,onlyId:kind,
   scope:{personal,owner:!personal&&can('OWNER'),readyOutputs:[kind]},
   context:personal?{displayName:state.profile.name||''}:{name:c.name,main:c.jerseyPrimary,accent:c.jerseySecondary},
   records:()=>[],caption:studioCaptionBridge(root,personal)});
  return;
 }
 window.GBSportingServices.mount({root,rows,current,fresh,initialBackground,photo:feature('media')?()=>readMedia(personal?'PROFILE':'CLUB',personal?'':scope):null,share:window.GBShare?.mount});
}
function localPlayerPhotoAllowed(){return !!(personalCreativeAllowed()&&feature('profileExists')&&!leaving&&window.GBPlayerPhotoPreparation&&window.GBPlayerPoster?.prepare)}
function localPlayerPhotoOpen(){
 if(!localPlayerPhotoAllowed())throw Error('FORBIDDEN');
 const snapshot=state,scope=cid,uid=state.profile.uid,epoch=mediaEpoch;
 configPanel('Siapkan foto pribadi','<section id="gbLocalPhoto"></section>');
 const root=$('gbLocalPhoto'),current=()=>root.isConnected&&$('dialog').open&&!leaving&&state===snapshot&&cid===scope&&state?.profile.uid===uid&&mediaEpoch===epoch&&localPlayerPhotoAllowed();
 window.GBPlayerPhotoPreparation.mount({root,current,prepare:file=>GBPlayerPoster.prepare(file,5*1024*1024,'#fff')});
}
// Shared output catalogue; availability changes controls, never the page structure.
function localCreativeOutputs(personal=false){
 const names={'player-card':'Kartu pemain','matchday':'Poster Matchday','match-result':'Poster hasil pertandingan','lineup':'Starting Lineup','motm':'Man of the Match','standings':'Klasemen & statistik'};
 const clubIds=['matchday','match-result','lineup','motm','standings'],personalIds=['player-card'];
 const enabled=new Set([...sportingServiceIds(false),...sportingServiceIds(true)]),photo=localPlayerPhotoAllowed();
 const control=(id)=>enabled.has(id)?btn(names[id],'sportingServiceOpen',id):'<button type="button" disabled title="Belum tersedia untuk akun ini">'+E(names[id])+'</button>';
 const photoControl=photo?btn('Siapkan foto pribadi','localPlayerPhotoOpen'):'<button type="button" disabled title="Belum tersedia untuk akun ini">Siapkan foto pribadi</button>';
 const group=(title,contents)=>'<div class="gb-local-output-group"><h3>'+E(title)+'</h3><div class="gb-creative-quick-grid">'+contents+'</div></div>';
 const personalGroup=group('Materi pribadi',personalIds.map(control).join('')+photoControl);
 return '<section class="gb-creative-quick gb-local-outputs"><h2>Materi siap pakai</h2><p>Pilih data olahraga yang sudah tercatat, tinjau hasil dan unduh. Tanpa kredit AI atau publikasi otomatis.</p>'+(personal?'':group('Materi pertandingan',clubIds.map(control).join('')))+personalGroup+(!enabled.size&&!photo?'<p>Produksi materi belum tersedia untuk akun ini.</p>':'')+'</section>';
}

function creatorCreative(){
 if(personalCreativeMode())return '<h1>Studio kreatif</h1>'+creativeOutcomeCatalog(true)+creativeArchiveAccess(true)+'<section class="gb-creator-hero gb-creative-command"><div><small>STUDIO PRIBADI</small><h2>Karya saya</h2><p>'+E(creativeCloudAvailable(null)?'Sesuaikan desain atau buka proyek pribadi yang tersimpan.':'Buat desain dan unduh proyek untuk membukanya kembali. Penyimpanan cloud belum tersedia.')+'</p></div><div class="gb-creative-launch">'+btn('Buka Creative Studio','creativeDesignStudio','',false)+'</div></section>'+card('Mulai berkarya',empty('Gunakan editor desain untuk membuat poster profil atau desain sendiri. Karya pribadi tidak dipublikasikan otomatis.')+btn('Poster pemain','creativeDesignStudio','player')+btn('Profil saya','gotoProfile')+btn('Papan taktik','tacticalBoard'))+localCreativeOutputs(true)+creativeDocumentOutputs(true);
 const priv=privateSetupActive(),c=club(),owner=can('OWNER');
 const icons={design:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 3v18M8 9h13"/>',publish:'<path d="M4 12v5h5l11-6V5L4 12zM9 17l2 4"/>',promotion:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2M20 4v6M17 7h6"/>',tactics:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12h18"/><circle cx="12" cy="12" r="3"/>',asset:'<path d="M3 7V5h7l2 2h9v14H3z"/><path d="M7 15h10"/>',ai:'<path d="m12 3 2.7 6.3L21 12l-6.3 2.7L12 21l-2.7-6.3L3 12l6.3-2.7L12 3z"/>'};
 const block=(k,n,title,desc,actions)=>'<section class="gb-creative-module" data-creative-module="'+k+'"><div class="gb-creative-module-head"><span class="gb-creative-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg></span><small>'+n+'</small></div><h2>'+E(title)+'</h2><p>'+E(desc)+'</p><div class="gb-creative-module-actions">'+actions+'</div></section>';
 const unavailable=label=>'<button type="button" disabled title="Publikasi tersedia setelah verifikasi">'+E(label)+'</button>';
 const hero=(originalMode?'<details class="gm-tools"><summary>Alat lain dan template manual</summary>':'')+'<section class="gb-creator-hero gb-creative-command"><div><small>STUDIO KLUB</small><h2>'+E(c.name)+'</h2><p>Buka proyek lama atau atur teks, foto dan lapisan secara manual.</p></div>'+(feature('media')?avatar('CLUB',cid,c.name):'<span class="avatar">'+E(c.name.slice(0,2).toUpperCase())+'</span>')+'<div class="gb-creative-launch">'+btn('Buka Creative Studio','creativeDesignStudio','',false)+'</div></section>';
 const design=block('design','01','Poster & profil','Gunakan data klub dan pemain sebagai dasar desain.',(priv?unavailable('Poster klub')+unavailable('Buletin klub'):btn('Poster klub','clubIdentityPoster','',true)+btn('Buletin klub','clubBulletin')+btn('Poster pemain','clubPoster')));
 const publication=block('publish','02','Pengumuman','Tulis pesan, tinjau, lalu bagikan.',priv?unavailable('Buat pengumuman'):btn('Buat pengumuman','manualAnnouncement','',true));
 const promotion=block('promotion','03','Rekrut pemain','Siapkan materi untuk mengajak anggota baru.',owner?(priv?unavailable('Buat materi rekrutmen'):btn('Buat materi rekrutmen','recruitment','',true)+btn('Poster rekrutmen','recruitPoster')):'<p>Materi rekrutmen dikelola Owner klub.</p>');
 const tactics=block('tactics','04','Susun taktik','Atur susunan pemain dan strategi.',btn('Papan taktik','tacticalBoard','',true)+btn('Buka kompetisi','creatorRoute','league'));
 const assets=block('asset','05','Identitas visual klub',clubCoverAvailable()?'Buat konsep banner dan jersey, lalu kelola aset privat melalui profil klub.':'Buat konsep banner dan jersey, lalu unduh desain. Aset jersey dapat diunggah melalui profil klub. Penyimpanan banner pada profil belum tersedia.',btn('Desain banner klub','creativeDesignStudio','cover')+btn('Konsep jersey','creativeDesignStudio','jersey')+btn('Aset jersey klub','viewClubJerseys')+(owner&&feature('media')?btn('Unggah logo klub','clubLogo'):'')+(owner&&feature('dynamicCms')?btn(priv?'Kelola draft & aset':'Kelola konten klub','clubCms'):'')+(aiPrepAvailable('library')?btn('Buka aset & dokumen','privateLibrary','',true):'<p>Gunakan aset lokal di Creative Studio.</p>'));
 const ai=block('ai','06','Bantuan AI',aiControlAllowed()?'Mulai dari contoh caption. Periksa estimasi sebelum mengirim.':'AI belum tersedia. Anda tetap bisa membuat desain sendiri.',(aiControlAllowed()&&owner?btn('Uji caption','aiProductionOpen','bw-caption-trial',true):'')+(studioAvailable()&&!originalMode?btn('Tulis pengumuman dengan AI','studioText','',true):'')+integrationTile('ai-club')+integrationTile('ai-bulletin')+integrationTile('ai-poster')+(aiPrepAvailable('visual')?btn('Buka studio gambar & video','visualBrief','',true):''));
 const quick='<section class="gb-creative-quick"><h2>Template editor lanjutan</h2><div class="gb-creative-quick-grid">'+[['matchday','Poster pertandingan'],['lineup','Susunan pemain'],['motm','Pemain terbaik'],['sponsor','Sponsor']].map(([kind,label])=>btn(label,'creativeDesignStudio',kind)).join('')+'</div><p>Pilih template, ganti teks atau foto, lalu unduh.</p></section>';return creatorPage('Studio kreatif',creativeOutcomeCatalog(false)+creativeArchiveAccess(false)+hero+localCreativeOutputs(false)+creativeDocumentOutputs(false)+quick+'<div class="gb-creative-catalog" aria-label="Alat produksi klub">'+design+publication+promotion+tactics+assets+ai+'</div>'+(originalMode?'</details>':''));
}

// Safe 05B.3: fixed outcome discovery and customer wrappers, separate from platform admin.
function guidedServiceIds(personal){
 const cfg=window.GASBOLA_SUPABASE_PREVIEW,S=window.GBGuidedServices;
 if(!originalMode||!state?.profile?.uid||state.demo||leaving||!dashboardWritable()||!S||!window.GasbolaOriginalEntry?.aiProduction)return [];
 const allowed=id=>{const d=S.get(id);return d&&(d.capability==='TEXT'?cfg?.originalAICustomerTextCandidate===true&&feature('aiCustomerText'):cfg?.originalAICustomerMediaCandidate===true&&feature('aiCustomerMedia')&&['club-logo','promo-video'].includes(id))};
 if(personal)return personalCreativeAllowed()&&feature('profileExists')?S.allowed(['SELF']).filter(allowed):[];
 if(!dashboardActiveClub()||!clubCreativeAllowed())return [];
 return S.allowed(can('OWNER')?['OWNER','CLUB']:['CLUB']).filter(allowed);
}
async function guidedServiceOpen(id,proposed={}){
 const S=window.GBGuidedServices,definition=S?.get(id),personal=definition?.scope==='SELF';
 if(!definition||!guidedServiceIds(personal).includes(id))throw Error('FORBIDDEN');
 const snapshot=state,scope=cid,uid=state.profile.uid,epoch=mediaEpoch,clubId=personal?null:scope,c=personal?null:club(),profile=state.profile;
 const initial=personal?{displayName:profile.name||'',position:profile.position||''}:{name:c.name||'',city:c.city||'',sport:sport[c.sport]||'',colors:[c.jerseyPrimary,c.jerseySecondary].filter(Boolean).join(' / '),clubProfile:[c.name,sport[c.sport],c.city].filter(Boolean).join(' · ')};
 for(const f of definition.fields)if(typeof proposed[f.key]==='string'&&!['name','displayName','clubProfile'].includes(f.key))initial[f.key]=proposed[f.key].slice(0,f.max);
 configPanel(definition.title,'<section id="gbGuidedService"><p role="status">Memeriksa kontrak layanan…</p></section>');
 const root=$('gbGuidedService'),current=()=>root.isConnected&&$('dialog').open&&!leaving&&state===snapshot&&cid===scope&&state?.profile.uid===uid&&mediaEpoch===epoch&&guidedServiceIds(personal).includes(id);
 const invoke=body=>{if(!current())throw Error('WORKSPACE_CHANGED');return window.GasbolaOriginalEntry.aiProduction(body)};
 try{const catalog=await invoke({op:'customerCatalog',task:definition.task,clubId});if(current())S.mount({root,id,clubId,catalog,initial,current,invoke,actor:uid,customer:true,assetTarget:id==='club-logo'?creativeAssetTarget('identity.logo',scope,current):null});}catch{if(current())root.textContent='Kontrak atau akses layanan belum dapat diverifikasi.'}
}
function creativeOutcomeCatalog(personal=false){
 if(!originalMode||!window.GBCreativeServices)return '';
 const switcher=!personal&&personalCreativeAllowed()?'<div class="gm-switch"><label>Ruang karya<select id="gbMakerScope"><option value="club">Klub</option><option value="personal">Pribadi</option></select></label>'+btn('Studio pribadi','personalCreativeStudio')+'</div>':'';
 return '<div class="gm-entry">'+switcher+'<section id="gbStudioMaker" data-creative-outcomes="true" aria-label="Ruang kerja kreatif"></section></div>';
}
// Reuse the caption composer beside the current draft. Switching views never discards the canvas or assets.
function studioCaptionBridge(host,personal){
 if(personal||!cid||!can('OWNER')||!aiControlAllowed())return null;
 return async(alive,apply)=>{
  if(!alive()||host.hidden||!can('OWNER')||!aiControlAllowed())return;
  const scope=cid,target=document.createElement('section');
  target.className='gm-caption-panel';host.after(target);host.hidden=true;
  const current=()=>target.isConnected&&alive()&&scope===cid&&can('OWNER')&&aiControlAllowed();
  const back=()=>{target.remove();if(host.isConnected){host.hidden=false;host.scrollIntoView({block:'start'})}};
  target.textContent='Menyiapkan contoh caption…';target.scrollIntoView({block:'start'});
  try{
   const catalog=await window.GasbolaOriginalEntry.aiProduction({op:'catalog'});
   if(!current())return back();
   window.GBAIProduction.mount({root:target,catalog,task:'media.caption',captionTrial:true,clubId:scope,current,
    invoke:body=>window.GasbolaOriginalEntry.aiProduction(body),onBack:back,
    onApply:apply?values=>{
     if(!current())return false;
     const result=apply(values.caption);
     if(result!==true)return result;
     back();host.querySelector('.gm-sheet')?.scrollIntoView({block:'start',behavior:'instant'});return true;
    }:null});
  }catch(e){back();throw e}
 };
}
function bindCreativeMaker(){
 const host=$('gbStudioMaker'),S=window.GBCreativeServices;
 if(!host||!originalMode||!S?.mountWorkspace||!state?.profile)return;
 host.parentElement.querySelector('.gm-caption-panel')?.remove();host.hidden=false;
 const picker=$('gbMakerScope'),personal=personalCreativeMode()||picker?.value==='personal';
 const snapshot=state,who=state.profile.uid,selected=cid,owner=!personal&&!!cid&&can('OWNER');
 const revision=String(Number(host.dataset.binding||0)+1);host.dataset.binding=revision;
 host.replaceChildren();
 if(picker)picker.onchange=()=>{
  if(host.dataset.unsaved==='true'&&!confirm('Ganti ruang? Simpan draf lebih dulu jika perubahan masih diperlukan.')){picker.value=personal?'personal':'club';return}
  bindCreativeMaker();
 };
 const current=()=>host.isConnected&&state===snapshot&&state?.profile?.uid===who&&cid===selected&&tab==='creative'&&!leaving&&
   host.dataset.binding===revision&&(personal?personalCreativeAllowed():clubCreativeAllowed()&&owner===can('OWNER'));
 if(!current())return;
 const c=personal?null:club(),p=state.profile;
 const scope={personal,owner,readyOutputs:sportingServiceIds(personal),documentOutputs:creativeDocumentIds(personal),
  guidedOutputs:guidedServiceIds(personal),photoPreparation:personal&&localPlayerPhotoAllowed(),jerseyPilot:!personal&&jerseyServiceAllowed(),photoAI:personal&&professionalPhotoAllowed()};
 const context=personal?{displayName:p.name||'',position:p.position||'',demo:!!state.demo}:
  {name:c.name||'',city:c.city||'',sport:sport[c.sport]||'',clubProfile:[c.name,sport[c.sport],c.city].filter(Boolean).join(' · '),
   main:c.jerseyPrimary,accent:c.jerseySecondary,demo:!!state.demo};
 S.mountWorkspace({host,scope,context,current,caption:studioCaptionBridge(host,personal),records:id=>current()?sportingServiceModels(id):[],
  launch:async(id,fields,files)=>{
   if(!current())throw Error('WORKSPACE_CHANGED');
   const item=S.list(scope).find(x=>x.id===id);
   switch(S.availability(item,scope)?.action){
    case 'guidedServiceOpen':return guidedServiceOpen(id,fields);
    case 'jerseyServiceOpen':return jerseyServiceOpen(fields,files);
    case 'sportingServiceOpen':return sportingServiceOpen(id,['matchday','match-result'].includes(id)?files.visual:null);
    case 'creativeDocumentOpen':return creativeDocumentOpen(id);
    case 'playerPhotoPrepare':return professionalPhotoOpen();
    default:throw Error('FORBIDDEN');
   }
  },
  edit:async(id,file,approved)=>{
   if(!current()||!approved())return;
   configPanel('Editor gambar','<div id="gbCreativeDesign"></div>');
   const target=$('gbCreativeDesign'),active=()=>current()&&target.isConnected&&$('dialog').open;
   const ctx=personal?{player:p.name||'',demo:!!state.demo}:{club:c.name||'',demo:!!state.demo};
   const library=creativeProjectLibrary(ctx,active,personal?null:selected);
   try{
    const project=await GBCreativeStudio.reviewedProject(file,{demo:ctx.demo,cloud:!!library});
    if(!active()||!approved())return;
    GBCreativeStudio.mount(target,{context:ctx,active,initialProject:project,library,workspaceLabel:'Sunting hasil Studio'});
   }catch{if(active())target.textContent='Gambar belum dapat dibuka. Tutup editor dan periksa berkas sumber.'}
  }});
}
// End safe 05B.3 wrapper boundary.
// Safe 05B.4 — explicit reference, review and asset application gates.
function creativeAssetTarget(task,scope,current){
 const bridge=window.GasbolaOriginalEntry;
 if(task==='identity.photo'&&scope===null&&feature('canonicalMediaWrite')&&bridge?.mediaWrite){
  const actor=state.profile.uid,writable=()=>current()&&originalMode&&!state.demo&&state.profile.uid===actor&&personalCreativeAllowed()&&feature('profileExists')&&feature('canonicalMediaWrite')&&dashboardWritable();
  return {kind:'profile',current:writable,prepare:async file=>{
   if(!writable())throw Error('FORBIDDEN');const src=await GBPlayerPoster.prepare(file,12*1024*1024,'#fff'),img=await GBPlayerPoster.decode(src);
   if(!writable())throw Error('WORKSPACE_CHANGED');return GBPlayerPoster.square(img,{x:0,y:0,zoom:100,rotation:0,flip:false,brightness:100},false);
  },read:async()=>{if(!writable())throw Error('FORBIDDEN');const v=await api('media.get',{kind:'PROFILE'});if(!writable())throw Error('WORKSPACE_CHANGED');return v;},save:async(revision,jpeg)=>{
   if(!writable())throw Error('FORBIDDEN');const v=await bridge.mediaWrite({kind:'PROFILE',revision,jpeg});if(!writable())throw Error('WORKSPACE_CHANGED');return v;
  },refresh:jpeg=>{if(!writable())return;mediaEpoch++;mediaInflight.clear();mediaCache.set(mediaKey('PROFILE',''),jpeg);if($('dialog').open)$('dialog').close();render();notice('Foto profil tersimpan dan terverifikasi.')}};
 }
 const allowed=()=>current()&&originalMode&&!state.demo&&cid===scope&&club()?.status==='APPROVED'&&mine()?.status==='APPROVED'&&can('OWNER')&&dashboardWritable();
 if(task==='identity.logo'&&feature('canonicalMediaWrite')&&bridge?.mediaWrite){
  const writable=()=>allowed()&&feature('canonicalMediaWrite');
  return {kind:'logo',current:writable,prepare:async file=>{
   if(!writable())throw Error('FORBIDDEN');const src=await GBPlayerPoster.prepare(file,8*1024*1024,'#fff'),img=await GBPlayerPoster.decode(src);
   if(!writable())throw Error('WORKSPACE_CHANGED');return GBPlayerPoster.square(img,{x:0,y:0,zoom:100,rotation:0,flip:false,brightness:100},false);
  },read:async()=>{if(!writable())throw Error('FORBIDDEN');const v=await api('media.get',{kind:'CLUB',subject:scope});if(!writable())throw Error('WORKSPACE_CHANGED');return v;},save:async(revision,jpeg)=>{
   if(!writable())throw Error('FORBIDDEN');const v=await bridge.mediaWrite({kind:'CLUB',subject:scope,revision,jpeg});if(!writable())throw Error('WORKSPACE_CHANGED');return v;
  },refresh:jpeg=>{if(!writable())return;mediaCache.set(mediaKey('CLUB',scope),jpeg);render()}};
 }
 if(task==='identity.jersey'&&feature('jerseyAssets')&&bridge?.jersey){
  const writable=()=>allowed()&&feature('jerseyAssets');
  return {kind:'jersey',current:writable,read:async slot=>{if(!writable())throw Error('FORBIDDEN');const v=await bridge.jersey(scope,slot,'read');if(!writable())throw Error('WORKSPACE_CHANGED');return v;},create:async(slot,file)=>{
   if(!writable())throw Error('FORBIDDEN');const v=await bridge.jersey(scope,slot,'create',file);if(!writable())throw Error('WORKSPACE_CHANGED');return v;
  },refresh:()=>{if(writable())render()}};
 }
 return null;
}
function jerseyServiceAllowed(){return !!(window.GASBOLA_SUPABASE_PREVIEW?.originalAIJerseyPilotCandidate===true&&originalMode&&cid&&state?.profile?.uid&&state.originalWriteCandidate===true&&!state.demo&&!leaving&&club()?.status==='APPROVED'&&mine()?.status==='APPROVED'&&can('OWNER')&&clubCreativeAllowed()&&aiControlAllowed()&&creativeCloudAvailable(cid)&&window.GBJerseyService&&window.GasbolaOriginalEntry?.aiProduction)}
async function jerseyServiceOpen(initial={},picked={}){
 if(!jerseyServiceAllowed())throw Error('FORBIDDEN');
 const scope=cid,snapshot=state,uid=state.profile.uid,epoch=mediaEpoch,c=club();
 configPanel('Desain jersey','<section id="gbJerseyService"><p role="status">Memeriksa ketersediaan layanan…</p></section>');
 const root=$('gbJerseyService');
 const current=()=>root.isConnected&&$('dialog').open&&state===snapshot&&cid===scope&&state?.profile.uid===uid&&mediaEpoch===epoch&&jerseyServiceAllowed();
 const invoke=body=>{if(!current())throw Error('WORKSPACE_CHANGED');return window.GasbolaOriginalEntry.aiProduction(body)};
 try{const catalog=await invoke({op:'catalog'});if(!current())return;const library=creativeProjectLibrary(aiDesignContext(),current,scope);
 window.GBJerseyService.mount({root,initial,picked,actor:uid,assetTarget:creativeAssetTarget('identity.jersey',scope,current),clubId:scope,clubName:c.name,sport:c.sport,colors:c.jerseyPrimary||'',catalog,library,current,invoke,validate:GBCreativeStudio.validate,imageAsset:f=>GBCreativeStudio.imageAsset(f,{cloud:true})});
 }catch{if(current())root.textContent='Persiapan jersey belum tersedia untuk akun ini.'}
}
function professionalPhotoAllowed(){
 return !!(localPlayerPhotoAllowed()&&window.GASBOLA_SUPABASE_PREVIEW?.originalAIPlayerPhotoCandidate===true&&feature('aiPlayerPhoto')&&!aiControlAllowed()&&creativeCloudAvailable(null)&&window.GBPlayerPhotoPreparation?.mountAI&&window.GBMediaResultRecovery&&window.GBAIProduction&&window.GasbolaOriginalEntry?.aiProduction);
}
function professionalPhotoOpen(){
 if(!localPlayerPhotoAllowed())throw Error('FORBIDDEN');
 if(!professionalPhotoAllowed())return localPlayerPhotoOpen();
 const snapshot=state,scope=cid,uid=state.profile.uid,epoch=mediaEpoch;
 configPanel('Foto pemain profesional','<section id="gbProfessionalPhoto"></section>');
 const root=$('gbProfessionalPhoto'),current=()=>root.isConnected&&$('dialog').open&&!leaving&&state===snapshot&&cid===scope&&state?.profile.uid===uid&&mediaEpoch===epoch&&professionalPhotoAllowed();
 const back=document.createElement('button');back.type='button';back.textContent='Siapkan foto lokal tanpa AI';back.onclick=()=>{if(current())localPlayerPhotoOpen()};root.append(back);
 const panel=document.createElement('section');root.append(panel);
 const active=()=>current()&&panel.isConnected;
 const invoke=body=>{if(!active())throw Error('WORKSPACE_CHANGED');return window.GasbolaOriginalEntry.aiProduction(body)};
 const library=creativeProjectLibrary(aiDesignContext(),active,null);
 window.GBPlayerPhotoPreparation.mountAI({root:panel,actor:uid,current:active,invoke,library,imageAsset:file=>GBCreativeStudio.imageAsset(file,{cloud:true}),assetTarget:creativeAssetTarget('identity.photo',null,active)});
}
// End safe 05B.4 media boundary.
function creativeArchiveAccess(personal=false){
 if(!originalMode||!personalCreativeAllowed()||leaving||state.demo)return '';
 const clubAccess=!personal&&cid&&can('OWNER')&&creativeCloudAvailable(cid);
 return '<section class="gb-creative-reset-recovery" data-creative-archive-access="true"><h3>Arsip karya privat</h3><p>Buka daftar dan unduh salinan karya yang sudah tersimpan. Tidak perlu membuka editor; arsip tidak mengubah atau memublikasikan data.</p><div class="actions">'+(clubAccess?btn('Arsip karya klub','creativeArchive','club'):'')+btn('Arsip karya pribadi','creativeArchive','personal')+'</div></section>';
}
function creativeArchivePanel(kind='personal'){
 if(!originalMode||!personalCreativeAllowed()||state.demo||!['club','personal'].includes(kind)||kind==='club'&&(!cid||!can('OWNER')))throw Error('FORBIDDEN');
 const scope=kind==='club'?cid:null,snapshot=state,selected=cid,uid=state.profile.uid,epoch=mediaEpoch;
 configPanel('Arsip karya','<section id="gbCreativeArchive"><h3>'+E(scope?'Karya klub':'Karya pribadi')+'</h3><p>Mode baca-saja. Tidak ada editor, penyimpanan ulang, penghapusan, atau produksi AI.</p><div id="gbCreativeArchiveRows"></div><p id="gbCreativeArchiveStatus" role="status" aria-live="polite"></p></section>');
 const root=$('gbCreativeArchive'),rows=$('gbCreativeArchiveRows'),status=$('gbCreativeArchiveStatus');
 const active=()=>root.isConnected&&$('dialog').open&&!leaving&&state===snapshot&&cid===selected&&state?.profile.uid===uid&&mediaEpoch===epoch&&(!scope||can('OWNER'))&&personalCreativeAllowed()&&!state.demo;
 const library=creativeCloudAvailable(scope)?GBCreativeProjectLibrary.create({clubId:scope,current:active,validate:GBCreativeStudio.validate,invoke:input=>{if(!active()||!creativeCloudAvailable(scope)||!['LIST','GET','DOWNLOAD'].includes(input.op)||input.clubId!==scope)throw Error('FORBIDDEN');return window.GasbolaOriginalEntry.creativeProject(input)}}):null;
 if(!library){status.textContent='Penyimpanan cloud belum tersedia pada akun ini. Berkas yang pernah diunduh tetap berada di perangkat Anda.';return}
 let busy=false;
 const load=document.createElement('button');load.type='button';load.textContent='Muat daftar';root.insertBefore(load,rows);
 const lock=v=>{busy=v;load.disabled=v;for(const b of rows.querySelectorAll('button'))b.disabled=v};
 load.onclick=async()=>{if(!active()||busy)return;lock(true);rows.replaceChildren();status.textContent='Memeriksa arsip…';
  try{const projects=await library.list();if(!active())return;status.textContent=projects.length?projects.length+' karya tersimpan.':'Belum ada karya tersimpan.';
   for(const item of projects){const row=document.createElement('article'),name=document.createElement('strong'),download=document.createElement('button');name.textContent=item.title;download.type='button';download.textContent='Unduh salinan';row.className='gb-creative-archive-row';row.append(name,download);rows.append(row);
    download.onclick=async()=>{if(!active()||busy)return;lock(true);status.textContent='Memeriksa versi dan aset privat…';try{const opened=await library.open(item.id);if(!active())return;if(opened.id!==item.id||opened.revision!==item.revision||opened.title!==item.title)throw Error('STALE');const blob=new Blob([JSON.stringify(opened.project)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='gasbola-karya-'+opened.id+'.json';document.body.append(a);try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}status.textContent='Salinan proyek dan gambar siap diunduh. Berkas JSON dapat dibuka melalui editor lanjutan.';}catch{if(active())status.textContent='Arsip belum dapat diverifikasi. Muat daftar kembali.'}finally{if(active())lock(false)}};
   }
  }catch{if(active())status.textContent='Daftar arsip belum dapat dimuat.'}finally{if(active())lock(false)}
 };
}

function manualAnnouncementPanel(){
 if(!state||leaving||!clubCreativeAllowed()||privateSetupActive()||club()?.status!=='APPROVED')throw Error('FORBIDDEN');
 const snapshot=state,scope=cid,uid=state.profile.uid,name=club().name;
 configPanel('Buat pengumuman klub',empty('Draf manual pada perangkat ini. Jangan cantumkan nomor pribadi, kode undangan atau data internal tanpa izin. Tidak disimpan ke server.')+
 '<form id="gbManualAnnouncement"><label>Judul<input name="subject" required minlength="3" maxlength="100" placeholder="Contoh: Latihan rutin"></label><label>Isi pengumuman<textarea name="message" required minlength="5" maxlength="1200" rows="7" placeholder="Isi jadwal dan informasi yang sudah dikonfirmasi."></textarea></label><label>Ajakan (opsional)<input name="action" maxlength="160" placeholder="Contoh: Konfirmasi ke pengurus klub"></label><p role="alert" id="gbManualAnnouncementError" class="error"></p><button type="submit" class="primary">Tinjau caption</button></form>');
 const form=$('gbManualAnnouncement');
 form.onsubmit=event=>{event.preventDefault();if(!form.isConnected||!$('dialog').open||busy||leaving||state!==snapshot||cid!==scope||state.profile.uid!==uid||!clubCreativeAllowed()||privateSetupActive()||!form.reportValidity())return;
  try{const data=Object.fromEntries(new FormData(form));shareText('Bagikan pengumuman',GBShare.announcementCaption({clubName:name,...data}))}catch(e){if(form.isConnected)$('gbManualAnnouncementError').textContent='Periksa judul dan isi pengumuman.'}
 };
}
function creatorFinance(){return privateSetupActive()?creatorPage('Keuangan klub',card('Rencana keuangan',empty('Atur iuran dan biaya kegiatan sebelum klub disetujui. Tidak ada tagihan, penerimaan atau pengeluaran aktif pada tahap ini.')+btn('Konfigurasi iuran & biaya','clubSettings','',true)+availableSetting('Atur rencana bisnis','businessEdit',businessDraftWritable()))):creatorPage('Keuangan klub',finance())}
function availableSetting(label,action,ready){return ready?btn(label,action):'<button type="button" disabled title="Fitur belum tersedia pada layanan ini">'+E(label)+'</button>'}
function creatorSettings(){const group=(title,desc,actions)=>card(title,'<p class="gb-task-description">'+E(desc)+'</p><div class="gb-task-actions">'+actions+'</div>');return creatorPage('Pengaturan klub','<div class="gb-task-guide"><strong>Apa yang ingin Anda ubah?</strong><p>Pilih pengaturan sesuai kebutuhan klub. Perubahan mengikuti hak akses Anda.</p></div>'+group('Profil & tampilan','Nama, identitas visual dan tautan publik.',btn('Atur identitas','editClub','',true)+availableSetting('Unggah logo klub','clubLogo',feature('media')&&dashboardWritable())+availableSetting('Atur media sosial','clubSocial',feature('socialProfiles')))+group('Anggota & undangan','Atur cara pemain bergabung dan keamanan undangan.',(feature('originalOnboarding')&&can('OWNER')?btn('Pendaftaran anggota','clubAdmission','',true):'')+((!originalMode||feature('originalInvite'))&&!privateSetupActive()&&club().settings?.admission!=='CLOSED'?btn('Ganti kode undangan','rotateInvite'):'')+availableSetting('Konfigurasi klub','clubSettings',feature('clubSettings')))+group('Pertandingan & bisnis','Aturan statistik dan rencana usaha klub.',btn('Atur statistik karier','careerDefaults')+availableSetting('Atur rencana bisnis','businessEdit',businessDraftWritable())))}
function change(t,push=true){if($('gbMatchdayAttendance')?.hasAttribute('data-attendance-saving')){notice('Kehadiran sedang disimpan.');return}if(tab==='club-setup'&&t!=='club-setup'){clubSetupDraft=null;clubSetupRequest=null}if(!['home','team','schedule','profile','creator','members','league','creative','business','finance','settings','club-setup','platform'].includes(t))return;const denied=!workspaceRouteAllowed(t);if(denied)t=routeFallback(t);if(tab==='platform'&&window.GBPlatformControl?.canLeave($('gbPlatformControl'))===false){if(!push)history.replaceState(null,'','#platform');return}if(!studioCanLeave())return;if(denied&&!push&&location.hash!=='#'+t)history.replaceState(null,'','#'+t);if($('dialog').open)$('dialog').close();tab=t;const next=originalMode&&t==='schedule'?agendaHistory():null;if(push&&(location.hash!=='#'+t||(originalMode&&t==='schedule'&&history.state?.gbAgenda?.day!==next?.gbAgenda?.day)))history.pushState(next,'','#'+t);render();scrollTo(0,0)}

const clocks=new Map();
const feature=k=>state?.features?.[k]===true;
let tickHandle=null,statClub='',boardSelection=null,boardPoints=[];
function configPanel(title,html){openPanel(title,html,true)}
function openPanel(title,html,page=false){$('close').setAttribute('aria-label','Tutup');locationObserver?.disconnect();$('title').textContent=title;$('body').innerHTML=html;presentPanel(page)}
function getFixture(id){const [compId,fixtureId]=id.split('|'),c=find('comps',compId),f=c?.fixtures.find(x=>x.id===fixtureId);if(!c||c.clubId!==cid||!f)throw Error('NOT_FOUND');return [c,f]}
function clockText(ms){const s=Math.ceil(Math.max(0,ms)/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
function remaining(c){return c.end?Math.max(0,c.end-Date.now()):c.left}
function clockPanel(id){const [c,f]=getFixture(id);if(!can('OWNER','MATCH_ADMIN')&&!feature('sharedClock'))throw Error('FORBIDDEN');if(!clocks.has(id))clocks.set(id,{left:c.duration*60000,end:0,initial:c.duration*60000});const k=feature('sharedClock')?(f.clock||{left:c.duration*60000,end:0}):clocks.get(id);openPanel('Timer pertandingan','<p>'+E(c.teams.find(t=>t.id===f.home).label)+' vs '+E(c.teams.find(t=>t.id===f.away).label)+'</p><div id="matchClock" class="clock" data-gb-clock-running="'+String(!!k.end&&remaining(k)>0)+'">'+clockText(remaining(k))+'</div><div class="actions">'+(can('OWNER','MATCH_ADMIN')&&dashboardWritable()?btn('Mulai / lanjut','clockStart',id,true)+btn('Jeda','clockPause',id)+btn('Reset','clockReset',id):'')+(feature('sharedClock')?btn('Segarkan timer','clockRefresh',id):'')+'</div><p class="muted">'+(feature('sharedClock')?'Timer tersimpan di server. Segarkan untuk melihat perubahan dari perangkat lain.':'Timer berjalan pada perangkat ini, bukan timer bersama antar perangkat.')+'</p>');clearInterval(tickHandle);tickHandle=setInterval(()=>{const el=$('matchClock');if(!el||!$('dialog').open){clearInterval(tickHandle);return}const n=remaining(k);el.textContent=clockText(n);el.dataset.gbClockRunning=String(!!k.end&&n>0);if(n===0&&k.end){if(!feature('sharedClock')){k.end=0;k.left=0}clearInterval(tickHandle);notice('Waktu pertandingan selesai.')}},250)}
function arrange(t){const order=['GK','DF','MF','FW'],groups=order.map(p=>t.players.filter(x=>x.position===p));return groups.flatMap((g,i)=>g.map((m,j)=>({id:m.id,name:m.name,position:m.position,x:(j+1)/(g.length+1)*100,y:[85,65,43,20][i]})))}
let formationBoardScope=null;
function officialFormationAllowed(c){return !!c&&c.clubId===cid&&dashboardWritable()&&can('OWNER','MATCH_ADMIN')&&feature('sharedFormation')&&(!originalMode||feature('canonicalOfficialFormation')&&c.fixtures.length>0&&c.fixtures.every(f=>fixtureEditable(f,c)))}
function pitchPanel(id,reset=false){const [compId,teamId]=id.split('|'),c=find('comps',compId),t=c?.teams.find(x=>x.id===teamId);if(!c||c.clubId!==cid||!t)throw Error('NOT_FOUND');formationBoardScope={club:cid,id,rev:state.rev,actor:state.profile?.uid};boardSelection=null;boardPoints=arrange(t).map(m=>({...m,...(!reset?(t.formation||[]).find(p=>p.id===m.id):{})}));const col=/^#[0-9a-f]{6}$/i.test(t.color)?t.color:'#145b37';configPanel('Formasi '+t.label,'<p>Pilih pemain lalu sentuh posisi di lapangan untuk menyusun formasi.</p><div id="pitch" class="pitch"><svg viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#ffffffbc" stroke-width=".5"><rect x="5" y="5" width="90" height="130"/><path d="M5 70H95"/><circle cx="50" cy="70" r="12"/><rect x="26" y="5" width="48" height="19"/><rect x="26" y="116" width="48" height="19"/><rect x="39" y="5" width="22" height="8"/><rect x="39" y="127" width="22" height="8"/></g></svg>'+boardPoints.map((m,i)=>'<button type="button" class="pitch-player" data-player="'+i+'" style="left:'+m.x+'%;top:'+m.y+'%;--jersey:'+col+'" aria-label="'+E(m.name)+'"><b>'+E(m.position)+'</b><small>'+E(m.name)+'</small></button>').join('')+'</div><div class="actions">'+btn('Reset formasi','pitchReset',id)+btn('Unduh formasi','pitchSave',id,true)+btn('Bagikan formasi','pitchShare',id)+(officialFormationAllowed(c)?btn('Simpan formasi','pitchCommit',id,true):'')+'</div><p class="muted">'+(officialFormationAllowed(c)?'Formasi tersimpan untuk anggota klub dan perangkat lain.':'Pratinjau formasi; penyimpanan resmi terkunci atau belum tersedia.')+'</p>');const el=$('pitch');el.onclick=e=>{const b=e.target.closest('[data-player]');if(b){boardSelection=Number(b.dataset.player);for(const x of el.querySelectorAll('[data-player]'))x.classList.toggle('selected',x===b);return}if(boardSelection===null)return;const r=el.getBoundingClientRect(),m=boardPoints[boardSelection];m.x=Math.max(8,Math.min(92,(e.clientX-r.left)/r.width*100));m.y=Math.max(7,Math.min(93,(e.clientY-r.top)/r.height*100));const x=el.querySelector('[data-player="'+boardSelection+'"]');x.style.left=m.x+'%';x.style.top=m.y+'%';x.classList.remove('selected');boardSelection=null}}
function saveCanvas(canvas,name,share=false){if(state?.demo===true){const g=canvas.getContext('2d');g.save();g.fillStyle='#10271c';g.fillRect(0,0,canvas.width,Math.max(30,canvas.height*.04));g.fillStyle='#d9f76b';g.font='bold '+Math.max(16,Math.round(canvas.width*.025))+'px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText('DEMO · DATA FIKTIF',canvas.width/2,Math.max(30,canvas.height*.04)/2);g.restore()}const scope=cid,uid=state?.profile?.uid,epoch=mediaEpoch,origin=$('body').firstElementChild,snapshot=state;canvas.toBlob(blob=>{if(leaving||!state||state!==snapshot||state.profile.uid!==uid||cid!==scope||mediaEpoch!==epoch||share&&(!$('dialog').open||!origin?.isConnected))return;if(!blob){notice('Gambar belum dapat dibuat.');return}if(share){const file=new File([blob],name,{type:'image/png'});openPanel('Bagikan gambar','<p>Periksa gambar dan nama pemain sebelum berbagi.</p><div id="canvasSharePreview"></div><div id="gbTacticsCaptionTools"></div><label for="gbTacticsCaption">Caption<textarea id="gbTacticsCaption" rows="4" maxlength="1800"></textarea></label><div id="shareTargets"></div>');const preview=$('canvasSharePreview'),url=URL.createObjectURL(blob),img=document.createElement('img');img.src=url;img.alt='Pratinjau formasi atau taktik';img.className='share-preview';preview.append(img);const root=$('shareTargets');$('dialog').addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});const editor=$('gbTacticsCaption'),active=()=>root.isConnected&&$('dialog').open&&!leaving&&!busy&&state===snapshot&&cid===scope&&state?.profile?.uid===uid&&mediaEpoch===epoch;const caption=[club()?.name||'','Formasi dan rencana permainan','Rancangan taktik sebelum pertandingan.'].filter(Boolean).join('\n\n');editor.value=caption;const refresh=()=>{if(!active())return;GBShare.mount(root,{title:'Papan taktik',text:GBShare.protectedCaption(editor.value,state.demo===true),file,active,download:()=>{const a=document.createElement('a');a.href=url;a.download=name;a.click()}})};GBShare.captionTools($('gbTacticsCaptionTools'),editor,{variants:{editorial:()=>caption,compact:()=>caption.split(/\n+/).join(' · ')},active,onChange:refresh});editor.oninput=refresh;refresh();return}const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)},'image/png')}
function pitchSave(id,share=false){const [compId,teamId]=id.split('|'),c=find('comps',compId),t=c?.teams.find(x=>x.id===teamId);if(!t||c.clubId!==cid)return;const a=document.createElement('canvas');a.width=900;a.height=1240;const g=a.getContext('2d');g.fillStyle='#183d2c';g.fillRect(0,0,900,1240);g.fillStyle='#fff';g.font='bold 38px system-ui';g.fillText('GASBOLA • '+t.label.slice(0,25),45,58);g.font='25px system-ui';g.fillText(c.name.slice(0,45),45,98);g.fillStyle='#287442';g.fillRect(45,130,810,1060);g.strokeStyle='#f0f6ec';g.lineWidth=3;g.strokeRect(70,150,760,1020);g.beginPath();g.moveTo(70,660);g.lineTo(830,660);g.stroke();g.beginPath();g.arc(450,660,95,0,Math.PI*2);g.stroke();g.strokeRect(265,150,370,140);g.strokeRect(265,1030,370,140);for(const m of boardPoints){const x=45+m.x*8.1,y=130+m.y*10.6;g.fillStyle=/^#[0-9a-f]{6}$/i.test(t.color)?t.color:'#145b37';g.beginPath();g.arc(x,y,29,0,Math.PI*2);g.fill();g.stroke();g.fillStyle='#fff';g.textAlign='center';g.font='bold 22px system-ui';g.fillText(m.position,x,y+7);g.font='bold 20px system-ui';g.fillText(m.name.slice(0,18),x,y+49,130)}saveCanvas(a,'gasbola-formasi.png',share)}
function careerStats(clubId=''){return GBCareer.performance(state,clubId).totals}
const bulletinPhotos = new Map();
const DEMO_POSE='assets/demo/cuan-hoki/full-pose.png',DEMO_CREST='assets/demo/cuan-hoki/crest.svg';
function playerCardModel(clubId) {
  const own=GBCareer.own(state);
  const member=own.find(m=>m.clubId===clubId);
  const selected=member && state.clubs.find(c=>c.id===clubId && c.status==='APPROVED');
  if(clubId && !selected) return null;
  const p=state.profile,hasProfile=!originalMode||feature('profileExists'),fallback=hasProfile?null:(member||own.find(x=>x.clubId===cid)||(own.length===1?own[0]:null)),jersey=member?member.jersey:hasProfile?p.jersey:fallback?.jersey??null,position=member?.position||(hasProfile?p.position:fallback?.position)||'';
  return {kind:'player', name:hasProfile?(p.name||'Pemain'):(fallback?.playerName||fallback?.name||p.name||'Pemain'), jersey, position, city:hasProfile?p.city:'',
    identity:[position,jersey?'#'+jersey:'',hasProfile?p.city:''].filter(Boolean).join(' · '),
    scope:selected?selected.name:'Semua klub · '+own.length+' klub aktif',
    stats:careerStats(clubId),kicker:'KARTU KARIER'};
}
function imageEditor(root, model, clubId='', issue='') {
  model.demo=state.demo===true;
  const clubImage=model.kind==='club', key=clubImage?'club:'+clubId:'player';
  const subject=clubImage?clubId:'', epoch=mediaEpoch,snapshot=state;
  const filename='gasbola-'+(model.attributes?'atribut-':issue?'buletin-':'poster-')+
    (model.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||model.kind)+(issue?'-'+issue:'')+'.jpg';
  root.replaceChildren();const quick=document.createElement('div'),advanced=document.createElement('section');advanced.hidden=true;advanced.className='gb-contextual-design';root.append(quick,advanced);
  const scope=cid,uid=state.profile.uid,active=()=>!leaving&&state===snapshot&&cid===scope&&state?.profile?.uid===uid&&epoch===mediaEpoch&&$('dialog').open&&root.isConnected;
  let api=null;
  const openDesign=async file=>{if(!active())return;
    if(!api){const back=document.createElement('button'),host=document.createElement('div');back.type='button';back.className='gb-contextual-back';back.textContent='Kembali ke desain cepat';back.onclick=()=>{if(active()){if(host.querySelector('[data-cloud-busy=true]')||host.dataset.cloudBusy==='true'){notice('Proyek cloud sedang diproses.');return}advanced.hidden=true;quick.hidden=false}};advanced.append(back,host);
      const selectedClub=state.clubs.find(c=>c.id===clubId&&c.status==='APPROVED'),context={...aiDesignContext(),club:clubImage?model.name:(selectedClub?.name||''),accent:selectedClub?.jerseyPrimary,demo:model.demo};
      advanced.hidden=false;quick.hidden=true;
      const editorActive=()=>active()&&!advanced.hidden;api=GBCreativeStudio.mount(host,{context,active:editorActive,initialProject:GBCreativeStudio.contextualProject(model,context),library:creativeProjectLibrary(context,editorActive,scope)});
      if(file)try{await api.insertPortrait(file)}catch{if(active()){const note=document.createElement('p');note.textContent='Foto belum dapat dipindahkan. Tambahkan ulang dari menu gambar.';advanced.prepend(note)}}
    }else{advanced.hidden=false;quick.hidden=true}
  };
  GBPlayerPoster.editor(quick,{model,filename,onDesign:openDesign,remembered:bulletinPhotos.get(key),defaultSrc:model.demo?(clubImage?DEMO_CREST:DEMO_POSE):'',
    photo:()=>feature('media')?readMedia(clubImage?'CLUB':'PROFILE',subject):null,
    active,
    save:v=>{
      if(v)bulletinPhotos.set(key,v);else bulletinPhotos.delete(key);
    }});
}
function poster(clubId=statClub) {
  const model=playerCardModel(clubId);
  if(!model){notice('Keanggotaan klub tidak tersedia.');return;}
  configPanel('Poster pemain','<div id="editionImage"></div>');
  imageEditor($('editionImage'),model,clubId);
}
function bulletin(personal, clubId='') {
  const selected=clubId && state.clubs.find(c=>c.id===clubId && c.status==='APPROVED');
  if((!personal||clubId) && (!selected || !state.myMemberships.some(m=>m.clubId===clubId && m.status==='APPROVED')))return;
  const day=today(), clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
  const archive=GBBulletin.collect(state,{personal,clubId,today:day,nowTime:clock},score);
  configPanel(personal?'Buletin pemain':'Buletin klub','<label>Edisi mingguan<select id="editionWeek">'+archive.weeks.map(w=>
    '<option value="'+E(w)+'" '+(w===archive.current?'selected':'')+'>'+E(GBBulletin.period(w))+'</option>').join('')+
    '</select></label><div id="editionImage"></div><section id="editionNews"></section>');
  function draw() {
    const week=$('editionWeek').value, issue=archive.edition(week);
    const stamp=e=>[GBBulletin.formatDate(e.date),e.time?e.time+' WIB':''].filter(Boolean).join(' · ');
    function section(title,items,emptyMessage) {
      return '<h3>'+E(title)+'</h3>'+(items.length?'<ul>'+items.map(e=>'<li><strong>'+
        E([e.kind==='agenda'?'Agenda klub':'',e.name,e.score].filter(Boolean).join(' · '))+'</strong><br>'+E([stamp(e),e.detail].filter(Boolean).join(' · '))+'</li>').join('')+'</ul>':empty(emptyMessage));
    }
    const last=issue.results[0], historic=week<archive.current, upcoming=historic?issue.schedule[0]:issue.next;
    const model=personal?playerCardModel(clubId):{kind:'club',name:selected.name,scope:sport[selected.sport]||'',city:selected.city};
    if(!model)return;
    model.lines=[['Hasil terakhir',last?last.name+'   '+last.score:'Belum ada hasil edisi ini',last?stamp(last):''],
        [historic?'Jadwal edisi':'Agenda berikutnya',upcoming?upcoming.name:(historic?'Belum ada jadwal edisi ini':'Belum ada agenda mendatang'),upcoming?stamp(upcoming):'']];
    if(personal)model.stats=issue.stats;
    model.period=issue.period;model.kicker=(personal?'BULETIN PEMAIN':'BULETIN KLUB')+'   /   '+issue.period;
    $('editionNews').innerHTML=section('Hasil edisi ini',issue.results,'Belum ada pertandingan selesai pada edisi ini.')+
      section('Jadwal edisi ini',issue.schedule,personal?'Belum ada jadwal atau konfirmasi hadir Anda pada edisi ini.':'Belum ada jadwal klub pada edisi ini.');
    const holder=$('editionImage'), root=document.createElement('div');
    holder.replaceChildren(root);
    imageEditor(root,model,clubId,week);
  }
  $('editionWeek').onchange=draw;draw();
}
function shareAttributes(){
 const m=playerCardModel(statClub);if(!m){notice('Keanggotaan klub tidak tersedia.');return;}
 const perf=GBCareer.performance(state,statClub);m.attributes=GBCareer.attributes(perf);
 const details='<section class="attribute-details"><h3>Dasar perhitungan</h3><p>Persentase pertandingan dengan kejadian tercatat. Ini bukan rating kemampuan, kecepatan, akurasi umpan, atau kualitas teknik.</p><dl>'+m.attributes.map(a=>'<div><dt>'+E(a.label)+'</dt><dd>'+E(a.value===null?'Belum ada data':a.value+'% · '+a.count+'/'+a.total+' laga')+'</dd></div>').join('')+'</dl><p>Win hanya memakai pertandingan dengan tim pemain diketahui. Gol bunuh diri tidak dihitung sebagai gol atau assist. Tidak ada penilaian kemampuan rekaan.</p></section>';
 configPanel('Player Attributes','<p class="attribute-intro">Pratinjau kartu performa • '+E(m.scope)+' • '+m.stats[0]+' pertandingan selesai. Periksa sebelum membagikan ke luar GASBOLA.</p><div id="editionImage"></div>'+details+'<div class="actions">'+btn('Bagikan sebagai teks','shareCareerText')+'</div>');
 imageEditor($('editionImage'),m,statClub);
}
function shareText(title,t,privateInvite=false,links=[],aiFacts=t){
 const kind=GBShare.publicationKinds[title];
 if(privateInvite||!kind)return shareRestrictedText(title,t,privateInvite,links);
 const scope=cid,uid=state.profile.uid,epoch=mediaEpoch,snapshot=state,demo=state.demo===true;
 const extra=demo?[]:links.filter(x=>x.visible&&socialValid([x]));
 const variants={editorial:()=>GBShare.protectedCaption(GBShare.editorialCaption(kind,t,'editorial'),demo),compact:()=>GBShare.protectedCaption(GBShare.editorialCaption(kind,t,'compact'),demo)};
 openPanel(title,'<section class="gb-caption-composer" data-caption-kind="'+E(kind)+'"><div id="gbPublicationTools"></div><label class="gb-caption-label" for="shareText">Caption</label><textarea id="shareText" rows="8" aria-label="Caption">'+E(variants.editorial())+'</textarea>'+(extra.length?'<label class="check"><input id="shareIncludeSocial" type="checkbox"> Sertakan media sosial</label>':'')+'<div id="shareTargets"></div></section>');
 const root=$('shareTargets'),editor=$('shareText'),active=()=>root.isConnected&&$('dialog').open&&!leaving&&!busy&&state===snapshot&&state?.profile?.uid===uid&&cid===scope&&mediaEpoch===epoch;
 const refresh=()=>{if(!active())return;const selected=$('shareIncludeSocial')?.checked?extra.map(x=>socialLabels[x.platform]+': '+x.url):[];const text=GBShare.protectedCaption(editor.value,demo,selected);if(!text){root.textContent='Isi caption untuk membagikan.';return}GBShare.mount(root,{title,text,active,compactNote:true})};
 GBShare.captionTools($('gbPublicationTools'),editor,{variants,active,onChange:refresh});if(!demo&&typeof aiFacts==='string'&&aiFacts.trim())attachAIProduction($('gbPublicationTools'),'media.caption',()=>({subject:title,facts:aiFacts,channel:'Media sosial'}),{caption:editor},active,refresh);editor.oninput=refresh;if($('shareIncludeSocial'))$('shareIncludeSocial').onchange=refresh;refresh();
}
function shareRestrictedText(title,t,privateInvite=false,links=[]){if(state?.demo===true)t='[DEMO — DATA FIKTIF]\n'+t;const scope=cid,uid=state.profile.uid,epoch=mediaEpoch,snapshot=state;const extra=state.demo===true?[]:links.filter(x=>x.visible&&socialValid([x]));openPanel(title,'<p>Periksa isi sebelum membagikan ke luar GASBOLA. Jangan bagikan informasi internal tanpa izin.</p><textarea id="shareText" readonly rows="4">'+E(t)+'</textarea>'+(extra.length?'<label class="check"><input id="shareIncludeSocial" type="checkbox"> Sertakan tautan media sosial yang ditampilkan</label>':'')+'<div id="shareTargets"></div>');const root=$('shareTargets'),active=()=>root.isConnected&&$('dialog').open&&!leaving&&!busy&&state===snapshot&&state?.profile?.uid===uid&&cid===scope&&mediaEpoch===epoch;const refresh=()=>{const text=t+($('shareIncludeSocial')?.checked?'\n'+extra.map(x=>socialLabels[x.platform]+': '+x.url).join('\n'):'');$('shareText').value=text;GBShare.mount(root,{title,text,privateInvite,active})};if($('shareIncludeSocial'))$('shareIncludeSocial').onchange=refresh;refresh()}
function shareClubComposer(){
 const c=club(),summary=GBCareer.clubSummary(state,cid);if(!c||!summary||!mine())throw Error('FORBIDDEN');
 const scope=cid,uid=state.profile.uid,epoch=mediaEpoch,snapshot=state,demo=state.demo===true;
 const model={name:c.name,sport:sport[c.sport],city:c.city,roster:summary.roster,finished:summary.finished};
 const extra=demo?[]:(c.social||[]).filter(x=>x.visible&&socialValid([x]));
 openPanel('Bagikan profil klub','<section class="gb-caption-composer"><div class="gb-caption-style" role="group" aria-label="Gaya caption">'+GBShare.clubStyles.map(x=>'<button type="button" data-caption-style="'+x.id+'" aria-pressed="'+(x.id==='intro')+'">'+E(x.label)+'</button>').join('')+'</div><div class="gb-caption-ai">'+(!aiControlAllowed()?'<button type="button" disabled>Hasilkan dengan AI</button><small>AI belum aktif. Caption manual tetap tersedia.</small>':'')+'</div><label class="gb-caption-label" for="shareText">Caption <small id="gbCaptionCount"></small></label>'+(demo?'<p class="gb-caption-demo">Data contoh · label DEMO otomatis disertakan.</p>':'')+'<textarea id="shareText" rows="8" maxlength="1800" aria-label="Caption klub">'+E(GBShare.clubCaption(model))+'</textarea>'+(extra.length?'<label class="check"><input id="shareIncludeSocial" type="checkbox"> Sertakan media sosial klub</label>':'')+'<div id="shareTargets"></div></section>');
 const root=$('shareTargets'),editor=$('shareText'),active=()=>root.isConnected&&$('dialog').open&&!leaving&&!busy&&state===snapshot&&state?.profile?.uid===uid&&cid===scope&&mediaEpoch===epoch;
 let style='intro',generated=editor.value;
 const refresh=()=>{if(!active())return;$('gbCaptionCount').textContent=editor.value.length+'/1800';const links=$('shareIncludeSocial')?.checked?extra.map(x=>socialLabels[x.platform]+': '+x.url):[];const text=GBShare.clubShareOutput(editor.value,demo,links);if(!text){root.replaceChildren();const note=document.createElement('p');note.className='muted';note.textContent='Isi caption untuk membagikan.';root.append(note);return}GBShare.mount(root,{title:'Profil klub',text,active,compactNote:true})};
 const buttons=[...$('body').querySelectorAll('[data-caption-style]')];for(const b of buttons)b.onclick=()=>{if(!active())return;const next=b.dataset.captionStyle;if(next===style)return;if(editor.value!==generated&&!confirm('Ganti caption yang sudah Anda edit?'))return;style=next;generated=GBShare.clubCaption(model,style);editor.value=generated;for(const el of buttons)el.setAttribute('aria-pressed',String(el.dataset.captionStyle===style));refresh()};
 attachAIProduction($('body').querySelector('.gb-caption-ai'),'media.caption',()=>({subject:'Profil klub '+c.name,facts:[c.name,sport[c.sport],c.city,'Anggota: '+summary.roster,'Laga selesai: '+summary.finished].join('\n'),channel:'Media sosial'}),{caption:editor},active,refresh);
 editor.oninput=refresh;if($('shareIncludeSocial'))$('shareIncludeSocial').onchange=refresh;refresh();
}
function shareMatch(id){const [c,f]=getFixture(id),m=GBCompetition.fixturePublication(c,f);if(!m||privateSetupActive())throw Error('FORBIDDEN');const facts=club().name+'\n'+m.facts;shareText('Bagikan hasil',facts+'\nGASBOLA',false,[],m.stage==='temporary'?null:facts)}
function agendaPublication(d){
 if(!d||d.clubId!==cid||privateSetupActive()||d.archivedAt||d.status==='CANCELLED')return null;
 const facts=GBShare.agendaFacts({name:club().name,day:d,fee:money}),writable=dashboardWritable()&&d.status==='OPEN'&&d.date>=today()&&!d.externalResult&&!scoped('comps').some(c=>c.dayId===d.id);
 const destination=new URL(originalMode?(dashboardWritable()?'app.html?uat=original-write#schedule':'app.html?uat=original#schedule'):'app.html',location.href).href;
 return {facts,text:GBShare.agendaCaption(facts,{demo:state.demo===true,destination,writable})};
}
function shareAgenda(id){const d=find('days',id),publication=agendaPublication(d);if(!publication)throw Error('FORBIDDEN');shareText('Bagikan jadwal',publication.text,false,[],publication.facts)}

function availableClubs(){return state.directory.filter(c=>c.count<(c.memberCap??100)&&(!c.admission||c.admission==='OPEN')&&!state.myMemberships.some(m=>m.clubId===c.id&&m.status!=='REJECTED')).slice().sort((a,b)=>a.name.localeCompare(b.name,'id'))}
function clubPicker(){const list=availableClubs();return list.length?'<label>Pilih klub yang tersedia<select id="joinClubSelect"><option value="">— Pilih klub —</option>'+list.map(c=>'<option value="'+E(c.id)+'">'+E(c.name+' · '+c.city)+'</option>').join('')+'</select></label>'+btn('Ajukan bergabung','joinSelected','',true):empty('Belum ada klub aktif yang bisa Anda ikuti. Periksa kembali setelah klub diverifikasi atau gunakan kode undangan.')}
function clubVisibility(c={},guest=false){return guest?'<label>Publikasi profil & Open Mabar<select name="publicShowcase" required><option value="false"'+(c.publicShowcase!==true?' selected':'')+'>Privat</option><option value="true"'+(c.publicShowcase===true?' selected':'')+'>Publik</option></select></label><p class="muted">Pilih Publik agar nama dan logo klub bisa tampil di galeri 3D beranda. Galeri memuat hingga 10 klub berdasarkan aktivitas. Unggah logo melalui Ubah logo. Profil dan agenda Open Mabar yang Anda buka bisa ditemukan pemain lain. Tidak otomatis membuka agenda. Anda dapat menarik izin publikasi kapan saja.</p>':feature('publicClubRing')?'<label>Tampil di beranda publik<select name="publicShowcase" required><option value="">Pilih izin publikasi</option><option value="false"'+(c.id&&c.publicShowcase!==true?' selected':'')+'>Tidak, hanya pengguna terdaftar</option><option value="true"'+(c.publicShowcase===true?' selected':'')+'>Ya, tampilkan nama dan logo klub</option></select></label><p class="muted">Jika setuju, nama dan logo klub dapat dilihat tanpa login setelah disetujui platform. Bisa diubah kembali kapan saja.</p>':''}
function clubFormatOptions(kind){const sizes={MINI_SOCCER:[5,6,7,8,9,10],FUTSAL:[5],FOOTBALL:[11]}[kind]||[];return sizes.filter(n=>feature('expandedPlayingFormats')||[5,7,8,11].includes(n)).map(n=>[String(n),n+' vs '+n+' · '+(kind==='MINI_SOCCER'?(n===7?'Mini Soccer (umum)':n===10?'Format komunitas fleksibel':'Mini Soccer'):sport[kind])])}
function clubFormatDefault(kind){return ({MINI_SOCCER:7,FUTSAL:5,FOOTBALL:11})[kind]||7}
function currentClubFormat(){const c=club();return c&&feature('clubPlayingFormat')&&clubFormatOptions(c.sport).some(([n])=>Number(n)===c.defaultPlayersPerTeam)?c.defaultPlayersPerTeam:clubFormatDefault(c?.sport)}
function setupSportFields(){return select('Jenis olahraga','sport',[['MINI_SOCCER','Mini Soccer · 5–10 pemain'],['FUTSAL','Futsal · 5 pemain'],['FOOTBALL','Sepak Bola · 11 pemain']])+(feature('clubPlayingFormat')?'<div class="gb-setup-format-field">'+settingsSelect('Format utama klub','defaultPlayersPerTeam',7,clubFormatOptions('MINI_SOCCER'))+'<p class="muted">Jumlah pemain inti per tim termasuk kiper. Format ini menjadi pilihan awal kegiatan baru; dapat diubah per pertandingan.</p></div>':'<div class="gb-setup-format-field"><strong>Format pertandingan</strong><p id="setupFormatHint" class="muted">Mini Soccer: 5v5, 6v6, 7v7, 8v8, 9v9, 10v10.</p><p class="muted">Pilih jumlah pemain saat membuat agenda atau kompetisi. Penyimpanan format bawaan klub belum tersedia di backend aktif.</p></div>')}
function clubIdentityFields(c={}){return field('Nama klub','name',c.name||'')+field('Kota','city',c.city||'')+field('Lapangan utama / homebase','venue',c.venue||'')}
function clubVisualFields(c={}){return '<label>Deskripsi klub<textarea name="caption" maxlength="180">'+E(c.caption||'')+'</textarea></label>'+field('Jersey utama','jerseyPrimary',c.jerseyPrimary||'#175b37','color')+field('Jersey cadangan','jerseySecondary',c.jerseySecondary||'#ffffff','color')}
function clubFields(c={},extended=false,guest=false){return clubIdentityFields(c)+(extended?clubVisualFields(c):'')+clubVisibility(c,guest)}


let clubSetupOrigin='home',clubSetupDestination='',clubSetupDraft=null,clubSetupRequest=null;
function beginClubSetup(destination=''){
 if(originalMode&&!feature('originalOnboarding')){notice('Pendaftaran klub baru belum tersedia. Silakan gunakan klub yang sudah terdaftar.');return}
 if(originalMode&&!feature('profileExists')){notice('Lengkapi profil pemain sebelum membuat klub.');change('profile');return}
 if(!canCreateClub()){notice('Anda sudah mempunyai klub atau pengajuan aktif.');return}
 clubSetupOrigin=tab==='club-setup'?'home':tab;clubSetupDestination=destination||'';clubSetupDraft=null;clubSetupRequest=null;change('club-setup');
}
function renderClubSetup(){
 locationObserver?.disconnect();
 const root=$('screen');root.dataset.page='club-setup';
 const extended=feature('clubProfileSetup'),publication=!originalMode&&feature('publicClubRing');
 const jersey=(id,label)=>'<div class="gb-setup-kit"><svg viewBox="0 0 100 100" aria-hidden="true"><path id="'+id+'" d="M33 14 12 25 4 49 23 58 31 44 31 91 69 91 69 44 77 58 96 49 88 25 67 14 60 22 40 22Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="'+(id==='setupPrimary'?'#175b37':'#ffffff')+'"/><path d="M40 23 Q50 36 60 23" fill="none" stroke="#879e96" stroke-width="2"/><path d="M39 51h22" stroke="#879e96" stroke-width="2" opacity=".6"/></svg><small>'+label+'</small></div>';
 const section=(n,title,sub,content)=>'<fieldset id="setup-'+n+'" class="gb-setup-section"><legend><span>'+n+'</span> '+title+'</legend><p class="gb-setup-help">'+sub+'</p><div class="gb-setup-fields">'+content+'</div></fieldset>';
 root.innerHTML='<div class="gb-setup-shell"><header class="gb-setup-header"><button type="button" data-a="cancelClubSetup" aria-label="Kembali ke ruang klub"><span aria-hidden="true">←</span> Kembali</button><div class="gb-setup-brand"><img src="assets/gasbola-logo-header.png" alt="GASBOLA"><small>CLUB CONFIGURATION</small></div><span class="gb-setup-tag">RUANG KERJA KLUB</span></header>'+
 '<div class="gb-setup-intro"><div><p class="gb-setup-kicker">CLUB CREATOR / GAME PLAN</p><h1>Bangun klub Anda</h1><p>Isi nama klub, lokasi dan jenis permainan. Warna jersey dan deskripsi bisa diatur nanti.</p></div><span class="gb-setup-status">'+(state.demo===true?'MODE DEMO':'PERSIAPAN KLUB')+'</span></div>'+
 '<form id="clubSetupForm"><div class="gb-setup-layout"><aside class="gb-setup-preview" aria-label="Pratinjau klub"><div class="gb-setup-preview-head"><span>CLUB PREVIEW</span><span>01</span></div><div class="gb-setup-pitch"><div class="gb-setup-crest" aria-hidden="true"><svg viewBox="0 0 100 110"><path d="M50 5 91 20v41c0 21-20 35-41 45C29 96 9 82 9 61V20Z" fill="#142e25" stroke="#c6d8cc" stroke-width="3"/><path d="M50 13 82 25v35c0 15-13 28-32 37C31 88 18 75 18 60V25Z" fill="none" stroke="#71b18a" stroke-width="1.5"/><text id="setupInitial" x="50" y="62" text-anchor="middle" fill="white" font-size="27" font-weight="800">GB</text></svg></div><h2 id="setupPreviewName">Klub Anda</h2><p id="setupPreviewLocation">Homebase belum diisi</p><span id="setupPreviewSport">Mini Soccer</span></div>'+
 (extended?'<div class="gb-setup-kits">'+jersey('setupPrimary','HOME')+jersey('setupSecondary','AWAY')+'</div>':'')+
 '<div class="gb-setup-preview-foot"><small>Pratinjau, bukan logo resmi. Logo klub dapat diunggah setelah identitas disimpan.</small></div></aside><div class="gb-setup-config">'+
 '<div class="gb-setup-index" aria-label="Bagian konfigurasi"><span>01 Identitas</span>'+(extended?'<span>02 Visual</span>':'')+'<span>'+(extended?'03':'02')+' '+(originalMode?'Privasi':publication?'Publikasi':'Verifikasi')+'</span></div>'+
 section('01','Identitas & homebase','Mulai dari nama dan lokasi bermain.',clubIdentityFields()+setupSportFields())+
 (extended?'<details class="gb-setup-optional"><summary style="padding:14px 10px;cursor:pointer;font-weight:700">Warna jersey dan deskripsi (opsional)</summary>'+section('02','Karakter visual','Warna awal sudah tersedia. Anda bisa mengubahnya kapan saja.',clubVisualFields())+'</details>':'')+
 section(extended?'03':'02',originalMode?'Privasi klub':publication?'Izin publikasi':'Verifikasi klub',originalMode?'Setelah disimpan, ruang kerja klub langsung tersedia. Anda menentukan kapan membuka publikasi dan perekrutan.':feature('privateCreatorSetup')?'Klub disimpan sebagai persiapan privat.':'Super Admin memeriksa pengajuan klub sebelum kegiatan resmi.',originalMode?'<p>Profil klub dan pendaftaran anggota tertutup secara bawaan.</p>':publication?clubVisibility():'<p>Identitas klub belum dipublikasikan sebelum disetujui.</p>')+
 '</div></div><footer class="gb-setup-footer"><p id="clubSetupError" role="alert" class="error"></p><div class="gb-setup-save-actions"><button type="button" data-a="cancelClubSetup">Batal</button><button type="submit" class="primary">Simpan & lanjutkan</button></div></footer></form></div>';
 const form=$('clubSetupForm');
 if(clubSetupDraft&&form.querySelector('.gb-setup-optional'))form.querySelector('.gb-setup-optional').open=true;
 if(clubSetupDraft)for(const [name,value] of Object.entries(clubSetupDraft)){const control=form.elements.namedItem(name);if(control)control.value=value}
 GBLocations.bind(form);
 window.GBPrecision?.enhance(form);
 const sportInput=form.elements.namedItem('sport'),formatInput=form.elements.namedItem('defaultPlayersPerTeam');
 function syncFormat(preferred){const options=clubFormatOptions(sportInput.value);if(formatInput){formatInput.replaceChildren(...options.map(([v,label])=>new Option(label,v)));formatInput.value=options.some(([v])=>v===String(preferred))?String(preferred):String(clubFormatDefault(sportInput.value))}else if($('setupFormatHint'))$('setupFormatHint').textContent=sport[sportInput.value]+': '+options.map(([v])=>v+'v'+v).join(', ')+'.'}
 syncFormat(clubSetupDraft?.defaultPlayersPerTeam);
 sportInput.addEventListener('change',()=>syncFormat());
 function preview(){
  const f=form.elements,n=f.namedItem('name').value.trim(),loc=[f.namedItem('venue').value.trim(),f.namedItem('city').value.trim()].filter(Boolean).join(' · ');
  $('setupPreviewName').textContent=n||'Klub Anda';$('setupInitial').textContent=n?n.split(/\s+/).slice(0,2).map(x=>Array.from(x)[0]?.toUpperCase()||'').join(''):'GB';
  $('setupPreviewLocation').textContent=loc||'Homebase belum diisi';$('setupPreviewSport').textContent=(sport[sportInput.value]||'Pilih olahraga')+(formatInput?' · '+formatInput.value+'v'+formatInput.value:'');
  for(const [name,id] of [['jerseyPrimary','setupPrimary'],['jerseySecondary','setupSecondary']]){const el=f.namedItem(name);if(el&&/^#[0-9a-f]{6}$/i.test(el.value))$(id).setAttribute('fill',el.value)}
 }
 function capture(){clubSetupDraft=Object.fromEntries(new FormData(form));preview()}
 form.addEventListener('input',capture);form.addEventListener('change',capture);preview();
 form.onsubmit=async e=>{
  e.preventDefault();if(busy||leaving||!canCreateClub())return;
  capture();const p={...clubSetupDraft,...(formatInput?{defaultPlayersPerTeam:Number(formatInput.value)}:{})},origin=clubSetupOrigin,destination=clubSetupDestination,setup=feature('privateCreatorSetup');
  const key=JSON.stringify(p);if(!clubSetupRequest||clubSetupRequest.key!==key)clubSetupRequest={key,id:crypto.randomUUID()};
  const submit=form.querySelector('[type=submit]');submit.disabled=true;submit.textContent='Menyimpan…';
  const ok=await mutate('club.request',{...p,...(setup?{privateSetup:true}:{}),...(publication?{publicShowcase:p.publicShowcase==='true'}:{})},clubSetupRequest.id);
  if(ok){clubSetupDraft=null;clubSetupRequest=null;const own=setup?pendingOwned():null;if(own){cid=own.clubId;resetClubUI();mediaEpoch++;mediaCache.clear();mediaInflight.clear();change(destination&&creatorRoutes.some(x=>x[0]===destination)&&routeAllowed(destination)?destination:'creator')}else change(originalMode&&destination&&workspaceRouteAllowed(destination)?destination:origin);return}
  const active=$('clubSetupForm');if(active){const errorNode=$('clubSetupError');errorNode.textContent=originalMode?($('notice').textContent||'Status penyimpanan belum dapat dipastikan. Segarkan halaman dan periksa klub Anda sebelum mencoba kembali.'):'Belum tersimpan. Periksa pemberitahuan dan coba lagi.';const b=active.querySelector('[type=submit]');b.disabled=false;b.textContent='Simpan & lanjutkan';errorNode.scrollIntoView({block:'nearest'})}
 };
}

function canSetClubGallery(){
 return originalMode&&!state?.demo&&dashboardWritable()&&dashboardActiveClub()&&can('OWNER')&&typeof club()?.publicShowcase==='boolean';
}
function setClubGallery(id){
 if(id!==cid||!canSetClubGallery())throw Error('FORBIDDEN');
 const current=club(),publish=!current.publicShowcase;
 const note=publish?'Nama, logo dan profil klub dapat dilihat siapa saja. Galeri 3D menampilkan hingga 10 klub aktif. Agenda Open Mabar yang sudah Anda buka juga bisa ditemukan.':'Profil dan logo tidak lagi tampil di galeri publik. Agenda Open Mabar juga tidak lagi ditemukan di sana.';
 configForm(publish?'Tampilkan klub di beranda?':'Jadikan klub privat?','<h3 data-gallery-consent>'+E(current.name)+'</h3><p>'+note+'</p><p>Pendaftaran anggota tidak berubah.</p>',(_,fd,request)=>{
  if(cid!==id||!canSetClubGallery()||club().publicShowcase!==current.publicShowcase||club().name!==current.name||club().city!==current.city||club().venue!==current.venue)throw Error('STALE');
  return mutate('club.edit',{clubId:id,name:current.name,city:current.city,venue:current.venue,publicShowcase:publish},request);
 });
 $('form').querySelector('button[type=submit]').textContent=publish?'Tampilkan ke publik':'Jadikan privat';
}
function editClubProfile(id){const c=state.clubs.find(x=>x.id===id),m=state.myMemberships.find(x=>x.clubId===id&&x.role==='OWNER');if(!c||!m||!['APPROVED','PENDING'].includes(c.status)||m.status!==c.status||c.status==='PENDING'&&!feature('clubProfileSetup'))throw Error('FORBIDDEN');const guest=originalMode&&feature('openMabar')&&c.status==='APPROVED';configForm('Edit profil klub',empty('Identitas klub tidak memerlukan jumlah pemain minimum.')+clubFields(c,feature('matchdayV2'),guest)+(feature('clubPlayingFormat')?settingsSelect('Format utama klub','defaultPlayersPerTeam',c.defaultPlayersPerTeam??clubFormatDefault(c.sport),clubFormatOptions(c.sport)):''),(p,_,r)=>mutate('club.edit',{...p,...(feature('clubPlayingFormat')?{defaultPlayersPerTeam:Number(p.defaultPlayersPerTeam)}:{}),...((guest||feature('publicClubRing'))?{publicShowcase:p.publicShowcase==='true'}:{}),clubId:id},r))}
function clubIdentityCard(c){return card('Profil klub',empty(c.name+' · '+sport[c.sport]+(feature('clubPlayingFormat')&&c.defaultPlayersPerTeam? ' · '+c.defaultPlayersPerTeam+'v'+c.defaultPlayersPerTeam:'')+' · '+c.city)+empty('Homebase: '+c.venue)+(c.caption?empty(c.caption):'')+'<div class="jersey-preview">'+[['Jersey utama',c.jerseyPrimary],['Jersey cadangan',c.jerseySecondary]].map(([label,color])=>'<div><span class="jersey-swatch" style="background:'+(/^#[0-9a-f]{6}$/i.test(color||'')?color:'#dfe8df')+'"></span><small>'+label+'</small></div>').join('')+'</div>')}

function searchableId(id) {
  const value = String(id).trim().toUpperCase();
  return /^[A-F0-9]{8}(?:-[A-F0-9]{4}){3}-[A-F0-9]{12}$/.test(value) ? value.replace(/-/g, '') : value;
}
function teamCode(id) {
  const full = searchableId(id);
  const short = full.slice(0, 8);
  const ambiguous = state.directory.some(c => c.id !== id && searchableId(c.id).startsWith(short));
  return '#' + (ambiguous ? full : short);
}
function teamIdButton(id) {
  return btn('Salin ID tim', 'copyTeamId', id);
}
async function copyTeamId(id, button) {
  const code = teamCode(id);
  try {
    await navigator.clipboard.writeText(code);
    notice('ID tim disalin.');
  } catch {
    if (!button?.isConnected) return;
    let input = button.nextElementSibling;
    if (!input?.matches('input.copy-team-id')) {
      input = document.createElement('input');
      input.className = 'copy-team-id';
      input.readOnly = true;
      input.setAttribute('aria-label', 'ID tim untuk disalin');
      button.after(input);
    }
    input.value = code;
    input.focus();
    input.select();
    notice('ID tim sudah dipilih. Gunakan perintah salin.');
  }
}
function directoryPanel() {
  openPanel('Cari tim', empty('Pilih klub yang sudah diverifikasi. Pengurus klub akan meninjau pengajuan bergabung.')
    + '<label>Cari nama, kota, olahraga atau ID tim<input id="directorySearch" type="search" placeholder="Nama klub atau #ID tim"></label><div id="directoryRows"></div>');
  function draw() {
    const q = $('directorySearch').value.trim().toLowerCase();
    const byId = q.startsWith('#');
    const code = searchableId(byId ? q.slice(1) : q);
    const list = state.directory.filter(c =>
      (code && searchableId(c.id).startsWith(code)) ||
      (!byId && [c.name, c.city, sport[c.sport]].some(x => String(x || '').toLowerCase().includes(q))));
    const matches = byId && code && list.length > 1 ? empty('Beberapa klub cocok. Periksa nama dan ID lengkap sebelum memilih.') : '';
    $('directoryRows').innerHTML = matches + (pageList(list.map(c => {
      const m = state.myMemberships.find(x => x.clubId === c.id && x.status !== 'REJECTED');
      const join = m ? '<span class="chip">' + E(m.status === 'PENDING' ? 'Menunggu pengurus klub' : status[m.status] || m.status) + '</span>'
        : c.count >= (c.memberCap??100) ? '<span class="chip">Klub penuh</span>' : c.admission==='CLOSED'?'<span class="chip">Pendaftaran ditutup</span>':c.admission==='INVITE'?btn('Masukkan kode','joinCode','',true):btn('Gabung', 'join', c.id, true);
      return row(c.name, [c.city, sport[c.sport], c.count + '/'+(c.memberCap??100), 'ID tim ' + teamCode(c.id)].join(' · '),
        '<div class="actions">' + teamIdButton(c.id) + join + '</div>'+(feature('socialProfiles')&&c.social?.length?socialLinks(c.social):''));
    })) || empty('Tidak ada klub yang sesuai. Periksa ID tim atau nama klub.'));
  }
  $('directorySearch').oninput = draw;
  draw();
}

function profilePositionField(label,value){return '<label>'+E(label)+'<select name="position" required><option value="" disabled '+(!positions.some(x=>x[0]===value)?'selected':'')+'>Pilih posisi</option>'+positions.map(([id,name])=>'<option value="'+E(id)+'" '+(id===value?'selected':'')+'>'+E(name)+'</option>').join('')+'</select></label>'}
function playerFields(p={}){const selected=positions.find(x=>x[0]===p.position)||positions[0];return select('Posisi di klub','position',[selected,...positions.filter(x=>x[0]!==selected[0])])+'<label>Nomor punggung (opsional)<input name="jersey" type="number" min="1" max="99" value="'+E(p.jersey??'')+'"></label>'}
function playerPayload(v){return {position:v.position,jersey:v.jersey===''?null:Number(v.jersey)}}
function memberIdentity(clubId,memberId){const m=state.myMemberships.find(x=>x.clubId===clubId&&x.id===memberId)||state.members.find(x=>x.clubId===clubId&&x.id===memberId);if(!m||!feature('clubPlayerIdentity'))throw Error('FORBIDDEN');const c=state.clubs.find(x=>x.id===clubId)||state.directory.find(x=>x.id===clubId);if(!c||c.status&&c.status!=='APPROVED')throw Error('FORBIDDEN');configForm('Identitas pemain di '+c.name,empty(m.name+' · Perubahan hanya berlaku pada klub ini. Posisi yang sudah tercatat dalam pendaftaran liga tidak berubah.')+playerFields(m),(v,_,r)=>mutate('member.identity',{clubId,memberId,...playerPayload(v)},r))}
function memberIdentityButton(m){return feature('clubPlayerIdentity')&&['PENDING','APPROVED'].includes(m.status)&&m.clubStatus!=='SUSPENDED'&&(m.clubStatus==='APPROVED'||m.status==='APPROVED')?btn('Identitas di klub','memberIdentity',m.clubId+'|'+m.id):''}
function joinClubProfile(id){if(originalMode&&!feature('profileExists')){change('profile');notice('Lengkapi profil pemain sebelum mengajukan bergabung.');return}const c=availableClubs().find(x=>x.id===id);if(!c)throw Error('NOT_FOUND');configForm('Gabung '+c.name,empty('Pilih posisi dan nomor punggung untuk klub ini. Pengurus akan menyetujui pengajuan Anda.')+playerFields({position:state.profile.position,jersey:null}),(v,_,r)=>mutate('club.join',{clubId:id,...playerPayload(v)},r))}

function joinForm(code=''){if(originalMode&&!feature('profileExists')){change('profile');notice('Lengkapi profil pemain sebelum mengajukan bergabung.');return}configForm('Gabung klub',empty('Tempel kode '+(originalMode?'32':'12')+' karakter dari pengurus klub. Setelah dikirim, tunggu persetujuan pengurus.')+field('Kode undangan','code',code,'text',''+(originalMode?'maxlength="32" minlength="32" pattern="[A-Fa-f0-9]{32}"':'maxlength="12" minlength="12" pattern="[A-Za-z0-9]{12}"')+' data-club-invitation autocapitalize="off" spellcheck="false" autocomplete="off"')+(feature('clubPlayerIdentity')?playerFields({position:state.profile.position,jersey:null}):''),async(p,_,r)=>{const ok=await mutate('club.join',{clubId:'',code:p.code.trim().toUpperCase(),...(feature('clubPlayerIdentity')?playerPayload(p):{})},r);if(ok)try{sessionStorage.removeItem('gb.invite.v1')}catch{}return ok})}
function openPendingInvite(){let x;try{x=JSON.parse(sessionStorage.getItem('gb.invite.v1')||'null');if(!x||!(originalMode?/^[A-F0-9]{32}$/:/^[A-Z0-9]{12}$/).test(x.code)||!Number.isFinite(x.at)||Date.now()<x.at||Date.now()-x.at>1800000){sessionStorage.removeItem('gb.invite.v1');return}if(!originalMode)sessionStorage.removeItem('gb.invite.v1')}catch{return}joinForm(x.code)}

async function issueInvite(mode){if(!feature('originalInvite')||!can('OWNER')||state.demo===true)throw Error('FORBIDDEN');const scope=cid;const ok=await mutate('club.invite.rotate',mode?{mode}:{});if(ok&&cid===scope){if(club()?.inviteCode)shareInvite();else notice('Kode telah diterbitkan tetapi tidak dapat ditampilkan kembali. Periksa status, lalu terbitkan kode baru jika diperlukan.')}return ok}
function shareInvite(){if(privateSetupActive()){notice('Undangan aktif tersedia setelah klub disetujui.');return}if(state?.demo===true){notice('Undangan klub demo tidak dapat digunakan oleh anggota asli.');return}if(!club()||!mine())throw Error('NOT_FOUND');if(club().settings?.admission==='CLOSED')throw Error('JOIN_CLOSED');if(!club().inviteCode){if(originalMode){if(!feature('originalInvite')||!can('OWNER')){notice('Hubungi Owner klub untuk memperoleh kode undangan.');return}if(confirm('Terbitkan kode undangan? Kode lama, jika ada, tidak berlaku lagi. Simpan atau bagikan kode baru setelah diterbitkan.'))issueInvite();return}throw Error('JOIN_CLOSED')}const u=new URL('auth.html',location.href);u.searchParams.set('join',club().inviteCode);shareText('Undang anggota','Gabung '+club().name+' di GASBOLA!\n'+u.href+'\nKode cadangan: '+club().inviteCode,true)}


const dayGuests=id=>(state.guestRoster||[]).filter(g=>g.dayId===id&&g.status==='APPROVED');
function guestOfferAction(q,g,member){if(member)return '<span class="chip">Klub Anda</span>';if(g&&!['WITHDRAWN','REJECTED'].includes(g.status))return '<span class="chip">'+E(guestStatusLabel(g.status))+'</span>';return q.remaining>0?btn('Ikut main','guestApply',q.id,true):'<span class="chip">Penuh</span>'}
function guestStatusLabel(s){return {PENDING:'Menunggu persetujuan',APPROVED:'Disetujui',REJECTED:'Ditolak',WITHDRAWN:'Ditarik',CANCELLED:'Dibatalkan'}[s]||'Status belum diketahui'}
function guestRosterSummary(gs){return ['PENDING','APPROVED','REJECTED','WITHDRAWN','CANCELLED'].map(s=>guestStatusLabel(s)+': '+gs.filter(g=>g.status===s).length).join(' · ')}
function guestPanel(){const mine=state.guestApplications||[],offers=(state.guestOffers||[]).filter(x=>x.date>=today());openPanel('Open Mabar',card('Jadwal terbuka',offers.length?pageList(offers.map(q=>{const g=mine.find(x=>x.dayId===q.id),member=state.myMemberships.some(m=>m.clubId===q.clubId&&['APPROVED','PENDING'].includes(m.status));return row(q.clubName,q.date+' · '+q.time+' WIB · '+q.venue+' · '+q.remaining+' slot'+(q.keeperRemaining!=null?' · Kiper '+q.keeperRemaining+' / pemain '+q.outfieldRemaining:'')+' · '+sport[q.sport]+' · '+q.city+' · Biaya / patungan: '+q.cost+(q.caption?' · '+q.caption:''),guestOfferAction(q,g,member))})):empty('Belum ada jadwal terbuka.'))+card('Pengajuan saya',mine.length?pageList(mine.map(g=>row(g.clubName,g.date+' · '+g.venue+' · '+guestStatusLabel(g.status),['PENDING','APPROVED'].includes(g.status)&&g.dayStatus==='OPEN'&&g.date>=today()?btn('Batal ikut','guestWithdraw',g.id):''))):empty('Belum ada pengajuan.')))}
function guestAdmin(id){const d=find('days',id),gs=(state.guestRoster||[]).filter(g=>g.dayId===id);if(!d||d.clubId!==cid||!can('OWNER','MATCH_ADMIN'))throw Error('FORBIDDEN');configPanel('Kelola Open Mabar',empty(d.date+' · '+d.venue)+empty(guestRosterSummary(gs))+empty('Biaya / patungan: '+(d.guestCost||'Belum ditetapkan')+'. Status pendaftaran bukan bukti pembayaran atau penerimaan kas.')+btn(d.openGuest?'Atur slot tamu':'Buka Open Mabar','guestConfig',id,true)+(d.openGuest?btn('Tutup pendaftaran','guestClose',id):'')+card('Permintaan pemain',pageList(gs.filter(g=>g.status==='PENDING').map(g=>row(g.name,g.position,btn('Terima','guestAccept',g.id,true)+btn('Tolak','guestReject',g.id))))||empty('Belum ada pengajuan.'))+card('Tamu disetujui',pageList(gs.filter(g=>g.status==='APPROVED').map(g=>row(g.name,g.position,btn('Batalkan','guestRemove',g.id))))||empty('Belum ada tamu.'))+card('Riwayat status',pageList(gs.filter(g=>!['PENDING','APPROVED'].includes(g.status)).map(g=>row(g.name,guestStatusLabel(g.status),'')))||empty('Belum ada riwayat status lain.')))}
function spinReveal(id){const c=find('comps',id);if(!c||c.clubId!==cid)throw Error('NOT_FOUND');const order=c.teams.flatMap(t=>t.players.map(m=>({name:m.name,position:m.position,team:t.label,color:t.color})));let ix=0;const draw=()=>{const m=order[ix];if(!m)return;const x=$('spinName');if(!x)return;x.textContent=m.name;$('spinTeam').textContent=m.team+' · '+m.position;$('spinProgress').textContent=(ix+1)+' / '+order.length;const list=$('spinList');const li=document.createElement('p');li.textContent=m.name+' → '+m.team;list.append(li);ix++;$('spinNext').disabled=ix>=order.length};openPanel('Hasil undian tim','<div class="spin-wheel" aria-hidden="true"><span>⚽</span></div><div class="spin-result" aria-live="polite"><h2 id="spinName">Siap membuka hasil</h2><p id="spinTeam">Hasil undian resmi tersimpan.</p><p id="spinProgress">0 / '+order.length+'</p></div><button type="button" class="primary full" id="spinNext">Putar & buka pemain</button><button type="button" class="full" id="spinAll">Lihat seluruh hasil</button><div id="spinList"></div>');$('spinNext').onclick=()=>{const b=$('spinNext');b.disabled=true;const w=document.querySelector('.spin-wheel');if(matchMedia('(prefers-reduced-motion: reduce)').matches){draw();return}w.classList.remove('turn');void w.offsetWidth;w.classList.add('turn');setTimeout(()=>{if($('spinNext')!==b)return;draw()},620)};$('spinAll').onclick=()=>{while(ix<order.length)draw()}}


const mediaCache=new Map(),mediaInflight=new Map();
let mediaEpoch=0;
function squadSource(subject){
  const [type,uid,teamId]=subject.split('|');
  return {source:find(({S:'seasons',D:'days',C:'comps'})[type],uid),teamId};
}
function mediaKey(kind,id){
  if(kind==='SQUAD'){const {source,teamId}=squadSource(id);return 'SQUAD:'+id+':'+(source?.squadLogos?.[teamId]||'')}
  return kind+':'+(kind==='PROFILE'?'SELF':id)
}
function avatar(kind,id,name){const demoImage=state?.demo===true?(kind==='CLUB'?DEMO_CREST:kind==='PROFILE'?DEMO_POSE:''):'';return '<span class="avatar '+(kind==='CLUB'?'club-avatar':'')+'" data-media-kind="'+kind+'" data-media-id="'+E(id||'')+'" aria-label="'+E(name)+'">'+(demoImage?'<img src="'+demoImage+'" alt="">':E(String(name||'GB').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase()))+'</span>'}
function resetNavPhoto(){const el=$('navProfilePhoto');if(!el)return;el.replaceChildren();el.hidden=true;const fallback=$('navProfileIcon');if(fallback)fallback.removeAttribute('hidden')}
function hydrateNavPhoto(){
 const el=$('navProfilePhoto'),fallback=$('navProfileIcon');if(!el||!fallback)return;
 resetNavPhoto();if(!state||!feature('media')||leaving||$('nav').hidden)return;
 const epoch=mediaEpoch;readMedia('PROFILE','').then(jpeg=>{
  if(epoch!==mediaEpoch||leaving||!state||$('nav').hidden||!jpeg||typeof jpeg!=='string'||!/^[A-Za-z0-9+/]+={0,2}$/.test(jpeg)||jpeg.length>53336)return;
  const img=document.createElement('img');img.alt='';
  img.onload=()=>{if(epoch!==mediaEpoch||leaving||!state||$('nav').hidden)return;el.replaceChildren(img);el.hidden=false;fallback.setAttribute('hidden','')};
  img.src='data:image/jpeg;base64,'+jpeg;
 }).catch(()=>{});
}
// Presentation only: remove a white, edge-connected JPEG matte from the agenda crest.
 // Do not infer a backdrop from complex or colored art; never write the derivative to storage.
 function cleanAgendaCrest(img){
  const src=img.getAttribute('src'),w=img.naturalWidth,h=img.naturalHeight;
  if(!src?.startsWith('data:image/jpeg;base64,')||w<24||h<24||w>512||h>512)return null;
  try{
   const c=document.createElement('canvas');c.width=w;c.height=h;
   const g=c.getContext('2d',{willReadFrequently:true});if(!g)return null;
   g.drawImage(img,0,0);const d=g.getImageData(0,0,w,h),p=d.data,at=(x,y)=>(y*w+x)*4;
   const corners=[at(1,1),at(w-2,1),at(1,h-2),at(w-2,h-2)];
   const ref=[0,1,2].map(k=>Math.round(corners.reduce((sum,i)=>sum+p[i+k],0)/4));
   const distance=i=>Math.max(...ref.map((v,k)=>Math.abs(p[i+k]-v)));
   if(Math.min(...ref)<225||Math.max(...ref)-Math.min(...ref)>16||corners.some(i=>distance(i)>14))return null;
   const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,tail=0;
   const add=n=>{if(seen[n])return;seen[n]=1;if(distance(n*4)<=24)queue[tail++]=n};
   for(let x=0;x<w;x++){add(x);add((h-1)*w+x)}
   for(let y=0;y<h;y++){add(y*w);add(y*w+w-1)}
   while(head<tail){const n=queue[head++],x=n%w,y=Math.floor(n/w);if(x>0)add(n-1);if(x<w-1)add(n+1);if(y>0)add(n-w);if(y<h-1)add(n+w)}
   if(tail<w*h*.05||tail>w*h*.85)return null;
   for(let n=0;n<tail;n++)p[queue[n]*4+3]=0;
   g.putImageData(d,0,0);return c.toDataURL('image/png');
  }catch{return null}
 }
 function applyAvatar(el,jpeg){
  if(!el.isConnected||!jpeg||!/^[A-Za-z0-9+/]+={0,2}$/.test(jpeg)||jpeg.length>53336)return;
  const img=document.createElement('img');img.alt='';
  const src='data:image/jpeg;base64,'+jpeg;
  const heroCrest=el.dataset.mediaKind==='CLUB'&&!!el.closest('.gb-dash-hero .gb-dash-watermark,.gb-dash-hero .gb-dash-hero-club');
  if(heroCrest)img.addEventListener('load',()=>{
   if(!img.isConnected||el.firstElementChild!==img||img.getAttribute('src')!==src)return;
   const transparent=cleanAgendaCrest(img);if(transparent)img.src=transparent;
  },{once:true});
  img.src=src;el.replaceChildren(img);
 }
function readMedia(kind, id) {
  const key = mediaKey(kind, id), epoch = mediaEpoch;
  if (mediaCache.has(key)) return Promise.resolve(mediaCache.get(key));
  if (!mediaInflight.has(key)) {
    const request = api('media.get', {kind, subject: id || undefined}).then(x => {
      if (epoch === mediaEpoch && !leaving) mediaCache.set(key, x.jpeg || null);
      return x.jpeg;
    }).catch(() => null).finally(() => {
      if (mediaInflight.get(key) === request) mediaInflight.delete(key);
    });
    mediaInflight.set(key, request);
  }
  return mediaInflight.get(key);
}
function hydrateMedia() {
  if (!feature('media') || leaving) return;
  for (const el of document.querySelectorAll('#screen [data-media-kind]')) {
    if(el.dataset.mediaKind==='MEMBER_PROFILE')continue;
    const epoch = mediaEpoch;
    readMedia(el.dataset.mediaKind, el.dataset.mediaId).then(jpeg => {
      if (epoch === mediaEpoch && !leaving) applyAvatar(el, jpeg);
    });
  }
}
async function compressPhoto(file){if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024||file.size===0)throw Error('Pilih JPG, PNG atau WebP maksimal 8 MB.');const u=URL.createObjectURL(file);try{const img=new Image();img.src=u;await img.decode();if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>40000000)throw Error('Resolusi foto terlalu besar.');const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),side=Math.min(img.naturalWidth,img.naturalHeight);g.fillStyle='#fff';g.fillRect(0,0,256,256);g.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,256,256);for(const q of [.88,.75,.6,.45,.3,.2]){const b=c.toDataURL('image/jpeg',q).split(',')[1];if(b&&b.length<=53332)return b}throw Error('Foto belum dapat dikompres. Pilih gambar lain.')}finally{URL.revokeObjectURL(u)}}
function mediaEditor(kind,id){const canonical=originalMode&&(kind==='SQUAD'?feature('canonicalSquadLogos')&&feature('squadLogos')&&dashboardWritable()&&can('OWNER','MATCH_ADMIN'):feature('canonicalMediaWrite')&&(kind==='PROFILE'||kind==='CLUB'&&id===cid&&club()?.status==='APPROVED'&&can('OWNER'))),writable=!originalMode||canonical;let mediaRevision=canonical?null:0;if(!feature('media')||(kind==='CLUB'&&!can('OWNER')))throw Error('FORBIDDEN');if(kind==='SQUAD'&&(!can('OWNER','MATCH_ADMIN')||!feature('squadLogos')))throw Error('FORBIDDEN');let jpeg=null,exportJpeg=null,selected=0,picture=null;const key=mediaKey(kind,id);configPanel(kind==='PROFILE'?'Foto profil':kind==='SQUAD'?'Logo skuad':'Logo klub','<div class="gb-media-studio"><div class="gb-studio-stage"><label class="gb-studio-upload">Unggah foto<input id="mediaFile" type="file" accept="image/jpeg,image/png,image/webp"></label><div class="gb-media-frame"><div id="mediaPreview" class="media-preview"></div></div><p class="gb-photo-exact-note">Pratinjau 1:1 — persis foto yang disimpan.</p><button type="button" id="mediaDrag" class="gb-drag-mode" aria-pressed="false" disabled>Geser foto</button></div><div class="gb-studio-tools"><h3>Atur foto</h3><p class="gb-photo-exact-note">'+(writable?'Hasil dapat disimpan atau diunduh.':'Editor lokal: unduh hasil ke perangkat. Penyimpanan foto profil dan logo ke akun belum tersedia.')+'</p><label>Mode foto<select id="mediaFit"><option value="fill">Penuhi bingkai</option><option value="whole">Gambar utuh</option></select></label><div id="mediaAdjust"></div><p id="mediaError" role="status"></p></div></div><div class="actions"><button type="button" class="primary" id="mediaSave" disabled>Simpan gambar</button><button type="button" id="mediaDownload" disabled>Unduh JPEG</button><button type="button" id="mediaRemove" '+(writable?'':'disabled')+'>Hapus gambar</button></div>');const preview=$('mediaPreview'),file=$('mediaFile'),save=$('mediaSave'),remove=$('mediaRemove'),download=$('mediaDownload'),errorEl=$('mediaError');const epoch=mediaEpoch,fit=$('mediaFit'),adjust=GBPlayerPoster.controls($('mediaAdjust'),null,()=>draw());adjust.enable(false);fit.disabled=true;fit.value=kind==='PROFILE'?'fill':'whole';const drag=$('mediaDrag');drag.onclick=()=>{const on=drag.getAttribute('aria-pressed')!=='true';drag.setAttribute('aria-pressed',String(on));preview.classList.toggle('gb-drag-active',on)};adjust.drag(preview,()=>!!picture&&drag.getAttribute('aria-pressed')==='true'&&epoch===mediaEpoch&&preview.isConnected&&!busy);function draw(){if(!picture||!preview.isConnected||epoch!==mediaEpoch||!$('dialog').open||busy)return;try{jpeg=GBPlayerPoster.square(picture,adjust.value(),fit.value==='fill');previewImage(jpeg);save.disabled=!writable||mediaRevision===null;errorEl.textContent=!writable?'Gambar siap diunduh.':mediaRevision===null?'Memeriksa versi gambar tersimpan…':'Gambar siap disimpan.'}catch(e){jpeg=null;exportJpeg=null;download.disabled=true;save.disabled=true;errorEl.textContent=error(e)}}fit.onchange=draw;function previewImage(b){exportJpeg=b&&/^[A-Za-z0-9+/]+={0,2}$/.test(b)&&b.length<=53336?b:null;download.disabled=!exportJpeg;if(b){let img=preview.querySelector('img');if(!img){img=document.createElement('img');img.alt='Pratinjau gambar';preview.replaceChildren(img)}img.src='data:image/jpeg;base64,'+b}else preview.textContent='Belum ada gambar'}
async function existing(b){if(!b||epoch!==mediaEpoch||!preview.isConnected||selected)return;previewImage(b);try{const im=await GBPlayerPoster.decode('data:image/jpeg;base64,'+b);if(epoch!==mediaEpoch||!preview.isConnected||selected)return;picture=im;adjust.enable(true);fit.disabled=false;drag.disabled=false}catch{if(preview.isConnected&&!selected)errorEl.textContent='Gambar lama tidak dapat dibaca. Unggah foto baru.'}}if(canonical){remove.disabled=true;api('media.get',{kind,subject:id||undefined}).then(r=>{if(epoch!==mediaEpoch||!preview.isConnected||!$('dialog').open)return;if(!Number.isSafeInteger(r.revision)||r.revision<0)throw Error('INVALID_MEDIA');mediaRevision=r.revision;remove.disabled=false;save.disabled=!jpeg;if(jpeg)errorEl.textContent='Gambar siap disimpan.';return existing(r.jpeg)}).catch(()=>{if(preview.isConnected)errorEl.textContent='Status gambar belum dapat diverifikasi. Buka ulang editor sebelum menyimpan.'})}else if(mediaCache.has(key))existing(mediaCache.get(key));else readMedia(kind,id).then(existing);file.onchange=async()=>{const source=file.files[0];if(!source)return;file.value='';const seq=++selected;save.disabled=true;jpeg=null;exportJpeg=null;download.disabled=true;previewImage(null);picture=null;adjust.enable(false);fit.disabled=true;drag.disabled=true;errorEl.textContent='Memproses gambar…';try{const src=await GBPlayerPoster.prepare(source,8*1024*1024,'#fff'),im=await GBPlayerPoster.decode(src);if(seq!==selected||!preview.isConnected||epoch!==mediaEpoch||!$('dialog').open)return;picture=im;adjust.reset();adjust.enable(true);fit.disabled=false;drag.disabled=false;draw()}catch(e){if(seq===selected&&errorEl.isConnected){picture=null;adjust.enable(false);fit.disabled=true;drag.disabled=true;errorEl.textContent=error(e)}}};
async function write(action){if(!writable||mediaRevision===null)return;if(busy||leaving||!preview.isConnected||!$('dialog').open||epoch!==mediaEpoch)return;
if(kind==='SQUAD'&&!canonical){
 const ok=await mutate('squad.logo',{subject:id,jpeg:action==='media.put'?jpeg:null});
 if(ok){mediaCache.set(mediaKey(kind,id),action==='media.put'?jpeg:null);if($('dialog').open)$('dialog').close();render()}
 else errorEl.textContent='Logo belum tersimpan. Periksa pemberitahuan lalu coba lagi.';
 return;
}
busy=true;save.disabled=true;download.disabled=true;remove.disabled=true;file.disabled=true;drag.disabled=true;adjust.enable(false);fit.disabled=true;try{const expected=action==='media.put'?jpeg:null;const v=canonical?await window.GasbolaOriginalEntry.mediaWrite({kind,subject:id||undefined,revision:mediaRevision,jpeg:expected}):await api(action,{kind,subject:id||undefined,...(action==='media.put'?{jpeg}:{})});if((v.jpeg||null)!==expected){mediaEpoch++;mediaInflight.clear();mediaCache.delete(key);throw Error('Hasil penyimpanan tidak sama dengan pratinjau. Buka kembali editor untuk memeriksa gambar tersimpan.')}mediaEpoch++;mediaInflight.clear();mediaCache.set(key,expected);if($('dialog').open)$('dialog').close();render();notice(action==='media.remove'?'Gambar dihapus':'Gambar tersimpan')}catch(e){if(canonical){mediaRevision=null;mediaCache.delete(key);errorEl.textContent='Status penyimpanan perlu diperiksa. Buka kembali editor sebelum mencoba lagi.'}else errorEl.textContent=error(e)}finally{busy=false;save.disabled=!writable||mediaRevision===null||!jpeg;download.disabled=!exportJpeg;remove.disabled=!writable||mediaRevision===null;file.disabled=false;adjust.enable(!!picture);fit.disabled=!picture;drag.disabled=!picture}}
download.onclick=()=>{if(!exportJpeg||busy||leaving||!preview.isConnected||!$('dialog').open||epoch!==mediaEpoch)return;const bytes=Uint8Array.from(atob(exportJpeg),x=>x.charCodeAt(0)),u=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'})),a=document.createElement('a');a.href=u;a.download=state.demo===true?'gasbola-demo-image.jpg':kind==='PROFILE'?'gasbola-foto-profil.jpg':'gasbola-logo.jpg';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)};save.onclick=()=>{if(jpeg)write('media.put')};remove.onclick=()=>{if(writable&&confirm('Hapus gambar ini?'))write('media.remove')}}

function membershipCards(){return pageList(state.myMemberships.map(m=>{const c=state.clubs.find(x=>x.id===m.clubId)||state.directory.find(x=>x.id===m.clubId),name=c?.name||m.clubName||'Klub',owner=m.role==='OWNER',ex=m.clubStatus==='SUSPENDED'?'Klub ditangguhkan oleh Super Admin. Hubungi pengelola.':m.status==='PENDING'?(owner?'Menunggu verifikasi Super Admin GASBOLA. Setelah disetujui, Anda menjadi Owner klub.':'Menunggu persetujuan Owner atau admin lapangan klub.'):m.status==='APPROVED'?'Aktif · '+(roles[m.role]||m.role):m.status==='REJECTED'?(m.withdrawnAt?'Pengajuan dibatalkan oleh Anda. Anda dapat mengajukan kembali.':owner?'Pengajuan klub ditolak. Anda dapat mengajukan klub kembali.':'Pengajuan bergabung ditolak. Anda dapat mencari klub atau mengajukan kembali jika tersedia.'):'Keanggotaan nonaktif. Hubungi Owner klub.';const listed=state.directory.some(x=>x.id===m.clubId);return row(name,ex+(listed?' · ID tim '+teamCode(m.clubId):''),'<div class="actions">'+(listed?teamIdButton(m.clubId):'')+(m.status==='APPROVED'&&m.clubStatus!=='SUSPENDED'?btn('Buka','pick',m.clubId,true):owner&&m.status==='PENDING'&&feature('clubProfileSetup')?btn('Edit profil klub','editPendingClub',m.clubId):'')+memberIdentityButton(m)+(feature('lifecycleCrud')&&m.status==='PENDING'?btn('Batalkan pengajuan',owner?'withdrawClub':'withdrawMember',m.clubId+'|'+m.id):'')+'</div>')}))||empty('Belum bergabung dengan klub.')}
function canCreateClub(){return !state.myMemberships.some(m=>m.role==='OWNER'&&m.status!=='REJECTED')}
function onboarding(){const has=state.myMemberships.some(m=>m.status==='APPROVED'),pending=state.myMemberships.some(m=>m.status==='PENDING');return '<div class="hero"><h2>'+(has?'Siap main?':pending?'Pengajuan sedang diproses':'Mulai dari sini')+'</h2><p>'+(has?'Pilih klub untuk melihat jadwal, anggota dan kegiatan.':pending?'Akun Anda sudah aktif. Lihat siapa yang harus menyetujui pengajuan di bawah. Gunakan tombol segarkan untuk memeriksa status terbaru.':'Akun Google Anda sudah terdaftar gratis. Buat klub sendiri atau bergabung dengan klub yang sudah ada.')+'</p></div>'}
function footballStats(st,cleanSheets){return '<div class="football-stats">'+['Main','Gol','Assist','Save','Own goal','MOTM',...(feature('keeperCleanSheets')?['Clean sheet']:[])].map((label,i)=>'<div><strong>'+E(i===6?cleanSheets:st[i])+'</strong><small>'+label+'</small></div>').join('')+'</div>'}
function footballBio(rows){return '<dl class="football-bio">'+rows.map(([k,v])=>'<div><dt>'+E(k)+'</dt><dd>'+E(v??'Belum diisi')+'</dd></div>').join('')+'</dl>'}
function footballHistory(data,limit=5,showForm=true){const recent=data.matches.slice(0,limit),form=showForm?recent.filter(m=>m.form):[];return (recent.length?'<div class="football-form" aria-label="Hasil terakhir">'+form.map(m=>'<span class="form-'+m.form+'" title="'+({M:'Menang',S:'Seri',K:'Kalah'}[m.form])+'">'+m.form+'</span>').join('')+'</div>'+(form.length?empty('M: menang · S: seri · K: kalah'):'')+'<ul class="football-history">'+recent.map(m=>'<li><div><small>'+E([m.date,m.club].filter(Boolean).join(' · '))+'</small><strong>'+E(m.home+' — '+m.away)+'</strong><small>'+E('Gol '+m.stats[1]+' · Assist '+m.stats[2]+' · Save '+m.stats[3]+(m.stats[5]?' · MOTM':''))+'</small></div><strong class="result-score">'+E(m.score)+'</strong></li>').join('')+'</ul>':empty('Belum ada pertandingan selesai dengan partisipasi tercatat.'))}
function footballSection(title,body){return '<section class="football-section"><h2>'+E(title)+'</h2>'+body+'</section>'}
function footballPlayerHero(m,buttons,compact=false){
 const p=state.profile,art=feature('media')?avatar('PROFILE','',p.name):'<span class="avatar">'+E((p.name||'GB').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase())+'</span>';
 return '<section class="football-hero career-card"><div class="player-stage"><div class="player-identity"><p class="football-heading">GASBOLA / '+(compact?'PLAYER CARD':'PLAYER PROFILE')+'</p>'+(m.jersey?'<strong class="football-number">#'+E(m.jersey)+'</strong>':'')+'<span class="football-position">'+E(m.position||'Posisi belum diisi')+'</span><h2>'+E(m.name)+'</h2><p>'+E([m.scope,m.city].filter(Boolean).join(' · '))+'</p></div>'+art+'</div><div class="career-grid">'+[['Main',m.stats[0]],['Gol',m.stats[1]],['Assist',m.stats[2]],['MOTM',m.stats[5]]].map(([k,v])=>'<div><strong>'+v+'</strong><small>'+k+'</small></div>').join('')+'</div><div class="actions">'+buttons+'</div></section>'
}
function clubMemberProfile(id){const m=members().find(x=>x.id===id&&x.status==='APPROVED');if(!m||!GBCareer.own(state,cid).length)throw Error('FORBIDDEN');const perf=GBCareer.performance(state,cid,id);openPanel('Profil pemain','<div class="football-member-bio">'+squadPortrait(m)+'<p class="football-heading">SQUAD / '+E(club().name)+'</p><h3>'+E(m.name)+'</h3><p>'+E(m.position+(m.jersey?' · #'+m.jersey:''))+'</p></div>'+footballBio([['Klub',club().name],['Posisi',m.position||'Belum diisi'],['Nomor punggung',m.jersey?'#'+m.jersey:'Belum diatur'],['Peran',roles[m.role]||m.role]])+socialPanel(m.social,false,'player')+footballSection('Performa di klub',footballStats(perf.totals,perf.cleanSheets))+GBProPerformance.playerHtml(perf)+footballSection('Atribut performa',squadProfileAttributes(perf,m.position))+footballSection('Lima pertandingan terakhir',footballHistory(perf)));hydrateSquadPortraits($('body'));const own=$('body').querySelector('[data-media-kind=PROFILE]');if(own){const epoch=mediaEpoch;readMedia('PROFILE','').then(jpeg=>{if(epoch===mediaEpoch&&!leaving)applyAvatar(own,jpeg)})}}
function adminWorkspaceLink(){if(originalMode)return canonicalPlatformAllowed()?btn('Buka pengelola platform','platformRoute','',true):'';return (state.platformAccess===true||state.platform===true&&feature('platformConsole'))?'<a class="share-link" href="ruang-pengelola-8e51c9a6d0f34b72.html">Buka Admin Panel</a>':''}
function planCard(){return card('Layanan GASBOLA',empty('GASBOLA Premium · Akses uji coba aktif. Langganan belum dibuka dan tidak ada tagihan platform saat ini.'))}
function nextClubTask() {
  if(privateSetupActive())return footballSection('Lanjutkan persiapan',empty('Klub belum dipublikasikan. Lengkapi rencana sebelum verifikasi.')+btn('Buka ruang persiapan','creatorRoute','creator',true));
  if (!cid) return '';
  const matchAdmin = can('OWNER','MATCH_ADMIN');
  const day = scoped('days').filter(d => !d.archivedAt && d.status !== 'CANCELLED' && d.date >= today()).sort(chronological)[0];
  const season = scoped('seasons').filter(q => q.open && q.end >= today()).sort((a,b) => a.start.localeCompare(b.start))[0];
  if (day) return footballSection('Agenda terdekat', empty(day.date + ' · ' + day.time + ' WIB · ' + day.venue) +
    btn('Buka agenda','matchdayFocus',day.id,true));
  if (season) return footballSection('Season berjalan', empty(season.name + ' · ' + season.entries.length + '/' + season.cap + ' peserta') +
    btn('Lihat season','openSeasonList',season.id,true));
  const count = approved().length;
  if (matchAdmin && count < 2) return footballSection('Mulai operasional klub', empty('Baru ' + count +
    ' anggota aktif. Siapkan agenda dan rencana liga terlebih dahulu, kemudian undang pemain. Undian resmi dilakukan setelah peserta cukup.') +
    btn('Lihat ruang pengurus','cmsOpen','',true));
  return footballSection('Aktivitas berikutnya', empty(matchAdmin ? 'Belum ada agenda mendatang. Buat kegiatan pertama melalui ruang pengurus.' :
    'Belum ada agenda mendatang. Pengurus klub akan menyiapkan jadwal.') + (matchAdmin ? btn('Siapkan agenda','gotoSchedule','',true) : ''));
}


function aiPrepAvailable(kind){
 const ids=state?.aiPreparation?.[kind+'ClubIds'];return !!(state&&!state.demo&&!privateSetupActive()&&can('OWNER')&&Array.isArray(ids)&&ids.includes(cid));
}
async function preparePrivateJPEG(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size===0||file.size>8*1024*1024)throw Error('Pilih JPG, PNG atau WebP maksimal 8 MB.');
 const u=URL.createObjectURL(file);try{const img=new Image();img.src=u;await img.decode();const w=img.naturalWidth,h=img.naturalHeight;if(!w||!h||w*h>40000000)throw Error('Resolusi gambar terlalu besar.');
 const c=document.createElement('canvas'),g=c.getContext('2d');if(!g)throw Error('Editor gambar tidak tersedia.');
 for(const max of [640,480,320,256]){const scale=Math.min(1,max/Math.max(w,h));c.width=Math.max(64,Math.round(w*scale));c.height=Math.max(64,Math.round(h*scale));g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);const fit=Math.min(c.width/w,c.height/h),dw=w*fit,dh=h*fit;g.drawImage(img,(c.width-dw)/2,(c.height-dh)/2,dw,dh);for(const quality of [.85,.65,.45,.25]){const b=c.toDataURL('image/jpeg',quality).split(',')[1];if(b&&b.length<=24000)return b}}
 throw Error('Gambar belum dapat dikompres ke kapasitas pilot.');
 }finally{URL.revokeObjectURL(u)}
}
function privateLibraryPanel(){
 if(!aiPrepAvailable('library'))throw Error('FORBIDDEN');
 const scope=cid,uid=state.profile.uid;
 openPanel('Perpustakaan aset privat','<p>Dokumen klub, gambar dan draf AI. Tidak dipublikasikan otomatis.</p><label>Jenis aset<select id="gbLibraryKind"><option value="">Semua</option><option value="IMAGE">Gambar</option><option value="DOCUMENT">Dokumen</option><option value="AI_DRAFT">Draf AI</option><option value="ARCHIVED">Arsip gambar</option></select></label><p id="gbLibraryStatus" role="status"></p><div id="gbLibraryRows"></div><div id="gbLibraryPreview"></div><section><h3>Simpan gambar privat</h3><p>Salinan JPEG kecil untuk pilot, bukan file asli. Tidak dikirim ke provider AI.</p><form id="gbLibraryUpload"><label>Tujuan<select name="target"><option value="">Aset baru</option></select></label><label>Nama aset<input name="label" required minlength="2" maxlength="120"></label><label>Pilih gambar<input name="image" type="file" accept="image/jpeg,image/png,image/webp" required></label><button type="button" id="gbLibraryPrepare">Siapkan pratinjau</button><div id="gbLibraryUploadPreview"></div><button type="submit" disabled>Simpan versi privat</button><p role="status"></p></form></section>');
 const rows=$('gbLibraryRows'),status=$('gbLibraryStatus'),preview=$('gbLibraryPreview'),filter=$('gbLibraryKind');let inventory=[],epoch=0,loaded=false;
 const current=()=>rows.isConnected&&$('dialog').open&&cid===scope&&state?.profile.uid===uid&&aiPrepAvailable('library');
 const add=(parent,tag,value)=>{const el=document.createElement(tag);el.textContent=value;parent.append(el);return el};
 const show=async(asset,versionId)=>{const request=++epoch;preview.replaceChildren();status.textContent='Membuka aset…';try{const v=await api('library.get',{clubId:scope,kind:asset.kind,assetId:asset.id,versionId});if(!current()||request!==epoch)return;add(preview,'h3',asset.label);if(v.kind==='IMAGE'&&typeof v.jpeg==='string'&&/^[A-Za-z0-9+/]+={0,2}$/.test(v.jpeg)&&v.jpeg.length<=24000){const image=document.createElement('img');image.alt=asset.label;image.src='data:image/jpeg;base64,'+v.jpeg;image.style.maxWidth='100%';preview.append(image)}else if(v.kind==='DOCUMENT'||v.kind==='AI_DRAFT'){const fields=v.kind==='DOCUMENT'?v.data:v.draft?.sections;for(const [key,value] of Object.entries(fields||{})){add(preview,'strong',key);add(preview,'p',String(value))}}else throw Error('INVALID_RESPONSE');status.textContent='Versi privat dibuka.'}catch{if(current()&&request===epoch)status.textContent='Aset belum dapat dibuka. Periksa akses atau koneksi.'}};
 const render=()=>{epoch++;preview.replaceChildren();rows.replaceChildren();const assets=inventory.filter(a=>filter.value==='ARCHIVED'?a.status==='ARCHIVED':a.status!=='ARCHIVED'&&(!filter.value||a.kind===filter.value));if(!assets.length){add(rows,'p','Belum ada aset pada kategori ini.');return}for(const asset of assets){const section=document.createElement('section');rows.append(section);add(section,'h3',asset.label);add(section,'p',asset.kind==='IMAGE'?'Gambar':asset.kind==='DOCUMENT'?'Dokumen':'Draf AI — perlu review');const select=document.createElement('select');select.setAttribute('aria-label','Versi '+asset.label);for(const v of asset.versions.slice().reverse())select.add(new Option('Versi '+(v.at?v.at.slice(0,10)+' · ':'')+v.id.slice(0,8),v.id));select.value=asset.currentVersion;section.append(select);const button=add(section,'button','Buka versi');button.type='button';button.onclick=()=>{if(current())show(asset,select.value)};if(asset.kind==='IMAGE'){const toggle=add(section,'button',asset.status==='ARCHIVED'?'Pulihkan aset':'Arsipkan aset');toggle.type='button';let receipt=null;toggle.onclick=async()=>{if(!current()||busy||pending)return;if(!receipt){if(!confirm(asset.status==='ARCHIVED'?'Pulihkan gambar untuk digunakan kembali?':'Arsipkan gambar? Riwayat tetap tersimpan, tetapi gambar tidak dapat dipakai sebagai referensi baru.'))return;receipt={clubId:scope,assetId:asset.id,expectedEvent:asset.statusEvent||null,expectedVersion:asset.currentVersion,requestId:crypto.randomUUID(),status:asset.status==='ARCHIVED'?'ACTIVE':'ARCHIVED'}}lock(true);toggle.disabled=true;try{await api('library.status',receipt);if(!current())return;receipt=null;clear();await refresh();status.textContent='Status aset diperbarui.'}catch(e){if(!current())return;if(['STALE','INVALID_STATE','ASSET_CAPACITY','REQUEST_CONFLICT','FORBIDDEN'].includes(e.message)){receipt=null;status.textContent='Perubahan ditolak. Buka ulang perpustakaan.'}else status.textContent='Hasil belum pasti. Ulangi tombol yang sama untuk memeriksa.'}finally{if(current()){lock(false);toggle.disabled=false}}}}}};
 const form=$('gbLibraryUpload'),prepare=$('gbLibraryPrepare'),uploadPreview=$('gbLibraryUploadPreview'),save=form.querySelector('button[type=submit]'),uploadStatus=form.querySelector('[role=status]');let pending=null,prepared=null,busy=false;
 const target=()=>inventory.find(a=>a.kind==='IMAGE'&&a.id===form.elements.target.value);
 const clear=()=>{prepared=null;uploadPreview.replaceChildren();save.disabled=true;uploadStatus.textContent='';};
 const lock=on=>{busy=on;for(const el of [...form.elements])el.disabled=on;save.disabled=on||!prepared||!loaded;prepare.disabled=on||!loaded;form.elements.label.readOnly=!!target()};
 const targets=()=>{const selected=form.elements.target.value;form.elements.target.replaceChildren(new Option('Aset baru',''));for(const a of inventory.filter(x=>x.kind==='IMAGE'&&x.status!=='ARCHIVED'))form.elements.target.add(new Option(a.label,a.id));if(inventory.some(a=>a.kind==='IMAGE'&&a.id===selected))form.elements.target.value=selected;form.elements.label.readOnly=!!target()};
 const refresh=async()=>{const v=await api('library.list',{clubId:scope});if(!current())return;inventory=Array.isArray(v.assets)?v.assets:[];loaded=true;targets();render();status.textContent='Aset privat tersedia.'};
 form.elements.target.onchange=()=>{clear();form.elements.label.value=target()?.label||'';form.elements.label.readOnly=!!target()};form.elements.image.onchange=clear;form.elements.label.oninput=clear;
 prepare.onclick=async()=>{if(!current()||busy||pending||!loaded||!form.reportValidity())return;lock(true);clear();try{const jpeg=await preparePrivateJPEG(form.elements.image.files[0]);if(!current())return;prepared=jpeg;const img=document.createElement('img');img.alt='Pratinjau salinan privat';img.src='data:image/jpeg;base64,'+jpeg;img.style.maxWidth='100%';uploadPreview.append(img);uploadStatus.textContent='Periksa pratinjau sebelum menyimpan.'}catch(e){if(current())uploadStatus.textContent=String(e.message||'Gambar belum siap.')}finally{if(current())lock(false)}};
 form.onsubmit=async e=>{e.preventDefault();if(!current()||busy||!prepared||!loaded||!form.reportValidity())return;const t=target();if(!pending)pending={clubId:scope,assetId:t?.id||crypto.randomUUID(),expectedVersion:t?.currentVersion||null,requestId:crypto.randomUUID(),label:t?.label||form.elements.label.value.trim(),jpeg:prepared};lock(true);
 try{await api('library.saveImage',pending);if(!current())return;pending=null;clear();form.reset();try{await refresh();uploadStatus.textContent='Versi privat tersimpan.'}catch{loaded=false;uploadStatus.textContent='Versi tersimpan. Buka ulang perpustakaan untuk memperbarui daftar.'}}
 catch(e){if(!current())return;if(['STALE','FORBIDDEN','INVALID_INPUT','ASSET_CAPACITY','MEDIA_FORMAT','MEDIA_DIMENSIONS','ASSET_INTEGRITY','REQUEST_CONFLICT'].includes(e.message)){pending=null;clear();uploadStatus.textContent='Penyimpanan ditolak. Buka ulang perpustakaan atau gunakan file lebih kecil.'}else{uploadStatus.textContent='Hasil belum pasti. Ulangi tombol Simpan untuk permintaan yang sama.'}}
 finally{if(current()){lock(false);if(pending){for(const el of [form.elements.target,form.elements.label,form.elements.image,prepare])el.disabled=true;save.disabled=false}}}};
 filter.onchange=render;lock(false);status.textContent='Memuat aset…';refresh().catch(()=>{if(current())status.textContent='Daftar aset belum tersedia.'}).finally(()=>{if(current())lock(false)});

}
function visualBriefPanel(){
 if(!aiPrepAvailable('visual'))throw Error('FORBIDDEN');
 const scope=cid,uid=state.profile.uid,skills=state.aiPreparation.visualSkills||[];
 if(!skills.length)throw Error('ACTION_DENIED');
 openPanel('Rancang karya AI','<p>Siapkan konsep gambar dan video. Pemeriksaan konsep tidak menghasilkan media, tidak mengirim aset ke provider, dan tidak memotong kredit.</p><form id="gbVisualForm"><label>Jenis karya<select name="task"></select></label><div id="gbVisualFields"></div><label>Rasio<select name="aspect"></select></label><label id="gbVisualDuration">Durasi<select name="duration"><option value="4">4 detik</option><option value="6">6 detik</option><option value="8">8 detik</option></select></label><div id="gbVisualRefs"></div><button type="submit" class="primary">Periksa konsep</button><p role="status"></p></form><div id="gbVisualResult"></div><section id="gbVisualJobs" hidden><h3>Riwayat persiapan</h3><p>Estimasi saja. Tidak ada pemotongan kredit.</p><div id="gbVisualJobRows"></div><p id="gbVisualJobStatus" role="status"></p></section>');
 const form=$('gbVisualForm'),fields=$('gbVisualFields'),refs=$('gbVisualRefs'),duration=$('gbVisualDuration'),result=$('gbVisualResult'),status=form.querySelector('[role=status]');let assets=[],busy=false;
 const current=()=>form.isConnected&&$('dialog').open&&cid===scope&&state?.profile.uid===uid&&aiPrepAvailable('visual');
 const jobSection=$('gbVisualJobs'),jobRows=$('gbVisualJobRows'),jobStatus=$('gbVisualJobStatus');let jobBusy=false;
 const jobEnabled=()=>current()&&aiPrepAvailable('visualJob');
 const refreshJobs=async()=>{if(!jobEnabled())return;const response=await api('visual.jobs',{clubId:scope});if(!jobEnabled())return;jobSection.hidden=false;jobRows.replaceChildren();for(const j of response.jobs.slice().reverse()){const el=document.createElement('section'),title=document.createElement('p');title.textContent=(skills.find(t=>t.id===j.task)?.label||j.task)+' · '+j.estimatedCredits+' kredit (estimasi) · '+(j.status==='CANCELLED'?'Dibatalkan':j.expired?'Kedaluwarsa':j.status==='PREPARED'?'Disiapkan':j.status);el.append(title);if(j.status==='PREPARED'){const button=document.createElement('button');button.type='button';button.textContent='Batalkan persiapan';button.onclick=async()=>{if(!jobEnabled()||jobBusy||busy)return;jobBusy=true;button.disabled=true;try{await api('visual.cancel',{clubId:scope,jobId:j.id});await refreshJobs();if(jobEnabled())jobStatus.textContent='Persiapan dibatalkan.'}catch{if(jobEnabled())jobStatus.textContent='Hasil belum pasti. Periksa ulang daftar.'}finally{jobBusy=false;if(button.isConnected)button.disabled=false}};el.append(button)}jobRows.append(el)}if(!response.jobs.length)jobRows.textContent='Belum ada persiapan.'};
 if(aiPrepAvailable('visualJob')){jobSection.hidden=false;refreshJobs().catch(()=>{if(jobEnabled())jobStatus.textContent='Daftar belum tersedia.'})}
 const labels={name:'Nama klub',colors:'Warna',concept:'Konsep',shape:'Bentuk',style:'Gaya visual',background:'Latar belakang',lighting:'Pencahayaan',placement:'Penempatan elemen',pattern:'Pola',subject:'Subjek',formatNote:'Catatan komposisi',scene:'Adegan',audioNote:'Catatan audio'};
 const skill=()=>skills.find(s=>s.id===form.elements.task.value);
 const render=()=>{fields.replaceChildren();refs.replaceChildren();result.replaceChildren();status.textContent='';const t=skill();if(!t)return;for(const f of t.fields){const l=document.createElement('label');l.textContent=(labels[f.key]||f.key)+(f.required?' *':'');const el=document.createElement('textarea');el.name='field_'+f.key;el.required=f.required;el.maxLength=f.max;el.rows=2;if(t.id==='identity.logo'&&f.key==='name'){el.value=club().name;el.readOnly=true}l.append(el);fields.append(l)}const ratios=t.capability==='VIDEO'?['16:9','9:16']:['1:1','4:5','16:9','9:16'];form.elements.aspect.replaceChildren(...ratios.map(x=>new Option(x,x)));duration.hidden=t.capability!=='VIDEO';form.elements.duration.disabled=t.capability!=='VIDEO';
 const note=document.createElement('p');note.textContent=t.referenceRequired?'Aset referensi wajib; izin penggunaan eksternal masih memerlukan verifikasi.':'Referensi opsional. Tidak akan dikirim ke provider.';refs.append(note);
 const choices=document.createElement('select');choices.name='reference';choices.setAttribute('aria-label','Aset referensi privat');choices.add(new Option('Tanpa referensi',''));for(const a of assets)for(const v of a.versions.slice().reverse())choices.add(new Option(a.label+' — '+v.id.slice(0,8),a.id+'|'+v.id));refs.append(choices);
 };
 for(const t of skills)form.elements.task.add(new Option(t.label,t.id));form.elements.task.onchange=render;form.addEventListener('input',()=>{if(!busy&&!jobBusy)result.replaceChildren()});form.addEventListener('change',()=>{if(!busy&&!jobBusy)result.replaceChildren()});render();
 if(aiPrepAvailable('library'))api('library.list',{clubId:scope}).then(v=>{if(!current())return;assets=(v.assets||[]).filter(a=>a.kind==='IMAGE'&&a.status!=='ARCHIVED');const choices=form.elements.reference;for(const a of assets)for(const ver of a.versions.slice().reverse())choices.add(new Option(a.label+' — '+ver.id.slice(0,8),a.id+'|'+ver.id))}).catch(()=>{if(current())status.textContent='Daftar referensi belum tersedia.'});
 form.onsubmit=async e=>{e.preventDefault();if(!current()||busy||jobBusy||!form.reportValidity())return;const t=skill(),input=Object.fromEntries(t.fields.map(f=>[f.key,form.elements['field_'+f.key].value])),options={aspect:form.elements.aspect.value},ref=form.elements.reference.value.split('|'),references=ref.length===2?[{assetId:ref[0],versionId:ref[1]}]:[];if(t.capability==='VIDEO')options.duration=Number(form.elements.duration.value);busy=true;const controls=[...form.elements].map(el=>[el,el.disabled]);for(const [el] of controls)el.disabled=true;result.replaceChildren();status.textContent='Memeriksa konsep…';try{const v=await api('visual.plan',{clubId:scope,task:t.id,input,references,options});if(!current())return;const add=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;result.append(el)};add('h3','Konsep tervalidasi');add('p',t.label+' · '+v.aspect+(v.duration?' · '+v.duration+' detik':''));add('p',v.blockers?.length?'Referensi belum memiliki izin eksternal terverifikasi. Generasi tetap terkunci.':'Konsep dapat ditinjau. Generasi belum diaktifkan.');add('p','Data resmi klub akan ditambahkan melalui editor; jangan gunakan hasil AI sebagai bukti fakta.');status.textContent='Tidak ada kredit dipotong.';if(jobEnabled()&&!v.blockers?.length){const brief={clubId:scope,task:t.id,input,references,options},payload={brief,requestId:crypto.randomUUID()},button=document.createElement('button');button.type='button';button.textContent='Simpan estimasi kredit';button.onclick=async()=>{if(!jobEnabled()||!button.isConnected||jobBusy||busy)return;jobBusy=true;button.disabled=true;try{const j=await api('visual.prepare',payload);if(!jobEnabled()||!button.isConnected)return;add('p','Estimasi '+j.estimatedCredits+' kredit · '+j.connector+' · belum ada biaya.');button.remove();await refreshJobs()}catch(e){if(jobEnabled()&&button.isConnected)jobStatus.textContent=e.message==='CONNECTOR_NOT_READY'?'Provider belum dikonfigurasi.':e.message==='VISUAL_JOB_CAPACITY'?'Kapasitas pilot tercapai.':'Belum pasti. Ulangi tombol yang sama.'}finally{jobBusy=false;if(button.isConnected)button.disabled=false}};result.append(button)}}catch{if(current())status.textContent='Konsep belum dapat diperiksa. Periksa isian dan akses klub.'}finally{if(current()){busy=false;for(const [el,was] of controls)el.disabled=was}}};
}
function studioAvailable() {
 const config=state?.studioAi;
 return config && !state.demo && !privateSetupActive() && can('OWNER','MATCH_ADMIN') &&
  Array.isArray(config.clubs) && config.clubs.includes(cid) ? config : null;
}
function studioPanel() {
 const config=studioAvailable();
 if (!config) throw Error('FORBIDDEN');
 const scope=cid, user=state.profile.uid, requestId=crypto.randomUUID();
 const names={GEMINI:'Gemini',DEEPSEEK:'DeepSeek',CLAUDE:'Claude'};
 const service=names[config.provider];
 if (!service) throw Error('ACTION_DENIED');
 openPanel('Tulis pengumuman klub', '<form id="gbStudioBrief"><label>Catatan untuk pengumuman<textarea name="brief" required minlength="5" maxlength="600" rows="4" placeholder="Contoh: Latihan Sabtu pukul 16.00. Bawa dua warna kaus."></textarea></label><label><input type="checkbox" required> Saya setuju mengirim catatan ini ke '+E(service)+' ('+E(config.model)+'). Cantumkan hanya informasi yang boleh dibagikan.</label><button type="submit" class="primary">Buat draf teks</button></form><p role="status" id="gbStudioStatus"></p><div id="gbStudioReview" hidden><label>Tinjau dan edit draf<textarea rows="6" maxlength="1200"></textarea></label></div>');
 const form=$('gbStudioBrief'),status=$('gbStudioStatus'),review=$('gbStudioReview');
 const current=()=>form.isConnected && $('dialog').open && cid===scope && state?.profile.uid===user && !!studioAvailable();
 form.onsubmit=async event=>{
  event.preventDefault();
  if (!current() || !form.reportValidity() || form.querySelector('button').disabled) return;
  form.querySelector('button').disabled=true;
  form.elements.brief.readOnly=true;
  status.textContent='Menyiapkan draf…';
  try {
   const result=await api('studio.draft',{clubId:scope,requestId,provider:config.provider,model:config.model,day:config.day,brief:form.elements.brief.value,consent:true});
   if (!current()) return;
   review.hidden=false;form.hidden=true;
   const draft=review.querySelector('textarea');draft.value=result.text;draft.focus();
   status.textContent='Periksa fakta dan ejaan sebelum menggunakan draf.';
   if (can('OWNER') && feature('dynamicCms')) {
    const open=document.createElement('button');open.type='button';open.textContent='Buka di editor konten klub';
    open.onclick=()=>{if(current() && draft.value.trim()) clubCms(draft.value.trim())};review.append(open);
   }
   const copy=document.createElement('button');copy.type='button';copy.textContent='Salin draf';
   copy.onclick=async()=>{try{await navigator.clipboard.writeText(draft.value);status.textContent='Draf disalin.'}catch{draft.focus();draft.select();status.textContent='Pilih Salin pada perangkat Anda.'}};review.append(copy);
  } catch(e) {
   if(!current())return;
   const messages={STUDIO_CHANGED:'Penyedia atau tanggal layanan berubah. Buka kembali Studio setelah menyegarkan halaman.',STUDIO_LIMIT:'Batas penggunaan hari ini tercapai.',STUDIO_ALREADY_SENT:'Permintaan ini sudah dikirim.',STUDIO_PROVIDER_ERROR:'Penyedia belum mengembalikan draf yang bisa digunakan.',STUDIO_UNAVAILABLE:'Bantuan teks sedang dinonaktifkan.'};
   status.textContent=(messages[e.message]||error(e))+' Catatan Anda masih bisa disalin untuk ditulis manual.';
  }
 };
}

const pilotIntegrations={
 'ai-player':{label:'Bantuan AI profil pemain',scope:'profile',manual:'Edit profil manual',action:'profileEdit'},
 'ai-club':{label:'Bantuan AI profil klub',scope:'creative',manual:'Buat pengumuman manual',action:'manualAnnouncement'},
 'ai-bulletin':{label:'Bantuan AI buletin',scope:'profile',manual:'Buat buletin manual',action:'myBulletin'},
 'ai-poster':{label:'Bantuan AI poster',scope:'profile',manual:'Buat poster manual',action:'homePoster'},
 'qris':{label:'Atur QRIS usaha',scope:'business',manual:'Lihat rencana bisnis',action:'creatorRoute',id:'business'},
 'ticketing':{label:'Ticketing online',scope:'business',manual:'Lihat rencana bisnis',action:'creatorRoute',id:'business'}
};
function integrationAllowed(key){const x=Object.prototype.hasOwnProperty.call(pilotIntegrations,key)?pilotIntegrations[key]:null;return !!(state&&feature('creatorDrafts')&&x&&(x.scope==='profile'||workspaceRouteAllowed(x.scope)))}
function integrationTile(key){if(!integrationAllowed(key))return '';const x=pilotIntegrations[key],tasks={'ai-player':'identity.playerBio','ai-club':'identity.bio','ai-bulletin':'media.bulletin','ai-poster':'media.poster'};if(aiControlAllowed()&&tasks[key])return btn('Hasilkan dengan AI · '+x.label.replace('Bantuan AI ',''),'aiProductionOpen',tasks[key],true);return '<button type="button" class="gb-integration-tile" data-a="pilotIntegration" data-id="'+E(key)+'"><span>'+E(x.label)+'</span><small class="gb-integration-badge">'+(originalMode?'Belum aktif · opsi manual':'Menunggu Integrasi')+'</small></button>'}
function integrationPanel(key){
 if(!integrationAllowed(key))throw Error('FORBIDDEN');
 const x=pilotIntegrations[key],payment=x.scope==='business';
 openPanel('Menunggu Integrasi','<section class="gb-integration-panel"><h3>'+E(x.label)+'</h3><p>Belum tersedia. '+(payment?'Belum ada aktivasi QRIS, pembayaran otomatis atau tiket online. Dana klub tetap diterima langsung oleh merchant melalui metode yang dikelola klub.':'Bantuan AI belum aktif. Anda tetap bisa menyusun konten secara manual menggunakan data dan aset sendiri.')+'</p><p>Tidak ada transaksi atau hasil AI yang dibuat dari tombol ini.</p><div class="gb-command-actions">'+(key==='ai-club'&&privateSetupActive()?btn('Buka studio klub','creatorRoute','creative',true):btn(x.manual,x.action,x.id||'',true))+btn('Lihat jadwal','gotoSchedule')+btn('Tutup','closeIntegration')+'</div></section>');
 // Header already has a close control; expose one unambiguous accessible name.
 $('close').setAttribute('aria-label','Tutup dialog');
 $('dialog').addEventListener('close',()=>{$('close').setAttribute('aria-label','Tutup')},{once:true});
}
function pilotContext(){
 if(!feature('creatorDrafts'))return '';
 if(state.demo===true)return '<aside class="demo-strip gb-pilot-context" role="status"><strong>MODE DEMO</strong><span>Data simulasi, bukan klub asli.</span>'+btn('Masuk ke akun asli','pilotExitDemo')+'</aside>';
 if(originalMode)return '';
 return '<aside class="gb-pilot-context" aria-label="Status layanan"><span>Gratis selama uji coba</span></aside>';
}
function agendaShareLink(d){
 const publication=agendaPublication(d);if(!publication)return '';
 return '<a class="share-link gb-agenda-wa" href="https://wa.me/?text='+E(encodeURIComponent(publication.text))+'" target="_blank" rel="noopener noreferrer">Bagikan ke WhatsApp</a>';
}
function starterClubAction(label='Buat klub saya',primary=true,destination=''){
 const own=pendingOwned();return own?btn(label,'startPrivateSetup',own.clubId,primary):canCreateClub()?btn(label,'request',destination,primary):btn('Lihat status klub','gotoTeam','',primary)
}
function starterModule(t){
 if(!previewRoute(t))throw Error('FORBIDDEN');
 if(canonicalStarterWorkspace())return window.GBBuildFirst.render(t,state,{E,card,btn,empty});
 const modules={
  members:['Anggota & pengurus','Siapkan kapasitas, posisi, dan susunan pengurus. Undangan dibuka setelah klub disetujui.'],
  league:['Kompetisi','Siapkan format pertandingan, skuad, formasi, season, jadwal dan klasemen.'],
  creative:['Studio kreatif','Mulai dari profil pribadi dan papan taktik. Setelah membuat klub, gunakan logo dan aset klub sendiri untuk poster serta buletin.'],
  business:['Bisnis klub','Siapkan program anggota, Open Mabar, liga, sponsor, merchandise, akademi dan sewa lapangan. Pembayaran online belum aktif.'],
  finance:['Keuangan klub','Pembukuan tersedia setelah klub dibuat dan disetujui. Tagihan tidak dihitung sebagai penerimaan.'],
  settings:['Pengaturan klub','Siapkan identitas, lapangan, kapasitas, aturan, biaya dan kebijakan klub.']
 };
 const [title,desc]=modules[t];
 return '<h1>'+E(title)+'</h1>'+card('Siapkan klub Anda',empty(desc)+empty('Buat identitas klub untuk memulai.')+starterClubAction('Buat klub saya',true,t))+
 (t==='creative'?card('Mulai sekarang',btn('Buka Creative Studio','creativeDesignStudio','',true)+btn('Profil pemain','gotoProfile')+btn('Papan taktik','tacticalBoard')+integrationTile('ai-player')+integrationTile('ai-poster')):'')+
 (t==='business'?card('Program usaha klub',businessCategories.map(([,label])=>row(label,'Rencana penawaran')).join('')+integrationTile('qris')+integrationTile('ticketing')):'')+
 (t==='finance'?card('Saldo kas tercatat','<h2>Rp0</h2>'+empty('Belum ada klub dan transaksi.')+empty('Tagihan belum lunas: Rp0')):'')+
 (t==='league'?card('Formasi',empty('Coba papan taktik sebelum membuat klub.')+btn('Papan taktik','tacticalBoard')):'');
}
function dashboardIdentity(){
 const p=state.profile,art=feature('media')?avatar('PROFILE','',p.name):'<span class="avatar">'+E(String(p.name||'GB').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase())+'</span>',owner=!!(cid&&can('OWNER')),starter=starterWorkspace();
 const copy=owner||starter?'Kelola tim, raih prestasi, dan kembangkan potensi revenue klub.':'Pantau performa, tingkatkan kemampuan, dan nikmati setiap pertandingan.';
 const primary=owner&&routeAllowed('creator')?btn('Kelola klub saya','creatorRoute','creator',true):starter?starterClubAction(pendingOwned()?'Lanjutkan persiapan':'Bangun klub saya',true):'';
 return '<section class="gb-dashboard-identity gb-pride-hero"><div class="gb-dashboard-person">'+art+'<div><small>'+E(owner||starter?'CLUB MANAGEMENT':'PLAYER DASHBOARD')+'</small><h1>Halo, '+E(p.name)+'</h1></div></div><p class="gb-pride-copy">'+E(copy)+'</p><div class="gb-pride-actions">'+primary+'<button type="button" class="gb-dashboard-profile" data-a="gotoProfile" data-id=""><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/></svg><span>Lihat profil saya</span></button></div></section>';
}
function revenueMabarEligible(d){return !!d&&d.clubId===cid&&!d.archivedAt&&d.status==='OPEN'&&d.date>=today()&&!d.externalResult&&!scoped('comps').some(c=>c.dayId===d.id)}
function revenueMabarActions(d){if(!feature('openMabar')||!revenueMabarEligible(d)||!can('OWNER','MATCH_ADMIN')||!dashboardWritable()||privateSetupActive())return '';const hidden=originalMode&&club()?.publicShowcase!==true;
 if(hidden)return (can('OWNER')?btn('Atur publikasi klub','editClub','',true):'')+(d.openGuest?btn('Kelola pendaftar','guestManage',d.id):'');
 return btn(d.openGuest?'Kelola pendaftar':'Buka slot tamu',d.openGuest?'guestManage':'guestConfig',d.id,true)+(d.openGuest?btn('Bagikan Open Mabar','businessShareMabar',d.id):'');
}
function canonicalCatalogDraftStatus(category,offer,writable){
 if(!['MERCHANDISE','ACADEMY','VENUE'].includes(category))return null;
 return {detail:offer?'Draf tersimpan · katalog transaksi belum tersedia':'Belum ada draf · katalog transaksi belum tersedia',next:writable?(offer?'Lengkapi detail program':'Siapkan penawaran'):'Lihat rencana'};
}
function businessWorkStatus(category,preview=false){
 if(preview||!cid)return {detail:'Buat klub terlebih dahulu',next:'Siapkan identitas'};
 if(privateSetupActive())return {detail:'Persiapan privat',next:'Siapkan rencana'};
 if(category==='MABAR'){if(!feature('openMabar'))return {detail:'Pendaftaran tamu belum tersedia',next:'Lihat jadwal'};if(originalMode&&club()?.publicShowcase!==true)return {detail:'Profil klub privat · tidak ditampilkan di direktori',next:can('OWNER')?'Atur publikasi':'Lihat jadwal'};const days=scoped('days').filter(revenueMabarEligible).sort(chronological),open=days.filter(d=>d.openGuest);return {detail:open.length?open.length+' agenda menerima pendaftar':days.length?days.length+' agenda belum membuka tamu':'Belum ada jadwal main',next:open.length?'Kelola pendaftar':days.length?'Buka slot tamu':'Buat agenda'}}
 if(category==='MEMBERSHIP'){const dues=scoped('dues').filter(x=>!x.paid&&x.amount>0);return {detail:dues.length?dues.length+' tagihan belum lunas · '+money(dues.reduce((n,x)=>n+dueRemaining(x),0)):scoped('cycles').length?scoped('cycles').length+' periode iuran tercatat':'Belum ada periode iuran',next:dues.length?'Periksa tagihan':'Kelola iuran'}}
 if(category==='SPONSOR'){const draft=club().businessDraft?.offers?.find(o=>o.category==='SPONSOR');return {detail:draft?'Rencana paket: '+draft.title:'Belum ada paket sponsor',next:'Susun proposal'}}
 if(category==='CREATIVE')return {detail:'Desain dan materi promosi klub; produksi AI sesuai ketersediaan',next:'Pilih kebutuhan produksi'};
 if(originalMode&&['MERCHANDISE','ACADEMY','VENUE'].includes(category)){if(canonicalCommerceAvailable())return {detail:'Katalog dan pesanan internal tersedia',next:'Kelola katalog & pesanan'};return canonicalCatalogDraftStatus(category,club()?.businessDraft?.offers?.find(o=>o.category===category),businessDraftWritable())}
 const records=revenueCatalog()?.records,offers=records?.offers.filter(o=>o.category===category)||[],active=offers.filter(o=>o.status==='ACTIVE').length,draft=offers.filter(o=>o.status==='DRAFT').length;
 return {detail:records?active+' terbit · '+draft+' draf':'Katalog internal belum dibuka',next:active?'Kelola produk':draft?'Tinjau dan terbitkan':'Buat produk / layanan'}
}
function dashboardOpportunities(preview=false){
 if(!workspaceRouteAllowed('business'))return '';
 const icon=(p)=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
 const cards=[
 ['MABAR','Open Mabar','Jadwal terbuka & pendaftaran','<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/><circle cx="12" cy="12" r="3"/>'],
 ['MEMBERSHIP','Membership','Keanggotaan & tagihan iuran','<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 5a3 3 0 0 1 0 6m0 3a5 5 0 0 1 4 5v2"/>'],
 ['SPONSOR','Sponsor & mitra','Proposal kerja sama','<path d="m3 12 4-5 5 2 5-2 4 5-7 7-4-3-2 1-5-5zM8 9l4 4 3-2"/>'],
 ['CREATIVE','Konten & promosi','Poster, buletin & publikasi','<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="2"/><path d="m3 18 6-5 4 3 4-5 4 4"/>']
 ];
 return '<section class="gb-pride-opportunities"><div class="gb-pride-sectionhead"><h2>Revenue &amp; pengembangan</h2><p>Mulai pekerjaan nyata: cari peserta, kelola tagihan, susun proposal, atau buat materi promosi.</p></div><div class="gb-pride-grid">'+cards.filter(x=>x[0]!=='CREATIVE'||workspaceRouteAllowed('creative')).map(([key,label,desc,svg])=>'<button type="button" class="gb-pride-opportunity" data-a="'+(preview||key==='CREATIVE'?'creatorRoute':'businessOffer')+'" data-id="'+(key==='CREATIVE'?'creative':preview?'business':key)+'"><span class="gb-pride-icon">'+icon(svg)+'</span><span class="gb-pride-item-text"><strong>'+E(label)+'</strong><small>'+E(businessWorkStatus(key,preview).detail)+'</small><small><strong>'+E(businessWorkStatus(key,preview).next)+' →</strong></small></span><span class="gb-pride-arrow" aria-hidden="true">›</span></button>').join('')+'</div><p class="gb-pride-disclaimer">Pembayaran online belum aktif. Aktivitas manual, tagihan dan karya yang tersedia dapat digunakan sekarang.</p></section>';
}
function dashboardGroup(title,desc,actions){
 const kind=title==='Kelola tim & agenda'?'sport':title==='Studio & taktik'?'creative':'business';
 const paths={sport:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M3 8h4v8H3m18-8h-4v8h4"/><circle cx="12" cy="12" r="3"/>',creative:'<path d="m14 6 4 4M4 20l4-1 12-12-4-4L4 15Z"/><path d="M4 4h6M7 1v6"/>',business:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18m-11 0v3h4v-3"/>'};
 return '<section class="gb-command-group gb-dashboard-group gb-dashboard-'+kind+'"><div class="gb-dashboard-group-head"><span class="gb-dashboard-emblem"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[kind]+'</svg></span><div><h3>'+E(title)+'</h3><p>'+E(desc)+'</p></div></div><div class="gb-dashboard-links">'+actions+'</div></section>';
}
function starterCommandCenter(){
 const route=(label,id)=>btn(label,'creatorRoute',id);
 const group=dashboardGroup;
 const steps=[['Identitas & lapangan','settings'],['Jadwal pertama','league'],['Skuad & formasi','league']];
 return '<section class="gb-command-card gb-command-intro"><div class="gb-club-stage"><div class="gb-club-crest" aria-hidden="true">GB</div><div><small class="gb-stage-label">PROFIL KLUB</small><h2>Klub Anda</h2><p>Belum ada klub.</p></div></div>'+starterClubAction(pendingOwned()?'Lanjutkan persiapan klub':'Buat klub saya')+'</section>'+
 '<div class="gb-pilot-summary"><section class="gb-command-card gb-command-setup"><div class="gb-command-head"><h2>Persiapan klub</h2><strong>0/3</strong></div><progress aria-label="Persiapan bermain" value="0" max="3"></progress><div class="gb-command-steps">'+steps.map(([label,id])=>'<button type="button" data-a="creatorRoute" data-id="'+id+'"><span aria-hidden="true">○</span><span>'+E(label)+'</span><small>Lengkapi</small></button>').join('')+'</div><p>Siapkan klub, tanpa menunggu anggota.</p></section>'+
 '<section class="gb-command-card gb-command-money"><h2>Keuangan & revenue</h2><div class="gb-command-metrics"><div class="gb-cash-confirmed"><small>Saldo kas tercatat</small><strong>Rp0</strong></div><div class="gb-cash-pending"><small>Tagihan belum lunas</small><strong>Rp0</strong></div></div><p>Belum ada klub atau transaksi. Pembayaran online belum aktif.</p><div class="gb-command-actions">'+route('Rencana revenue','business')+integrationTile('qris')+'</div></section></div>'+dashboardOpportunities(true)+
 '<section class="gb-command-workspace"><h2>Kembangkan klub Anda</h2><p>Semua ruang kerja dapat dijelajahi. Simpan identitas klub untuk mulai mengelolanya.</p><div class="gb-command-groups">'+
 group('Kelola tim & agenda','Bangun klub dan rencanakan kegiatan.',route('Persiapan klub','creator')+route('Pengaturan klub','settings')+route('Anggota & pengurus','members')+route('Liga & formasi','league')+btn('Jadwal main','gotoSchedule'))+
 group('Studio & taktik','Mulai dengan profil pribadi dan strategi.',route('Studio kreatif','creative')+btn('Papan taktik','tacticalBoard')+btn('Profil pemain','gotoProfile')+integrationTile('ai-poster'))+
 group('Bisnis & pengembangan','Kembangkan program sesuai karakter klub.',route('Program revenue','business')+route('Kas & iuran','finance')+integrationTile('ticketing'))+
 '</div></section><section class="gb-command-card gb-command-agenda"><h2>Agenda terdekat</h2><p>Belum ada agenda klub.</p>'+route('Rencanakan agenda','league')+'</section><details class="gb-command-card gb-command-discovery"><summary>Jelajahi komunitas</summary><div class="gb-command-actions">'+btn('Cari tim','directory')+btn('Kode undangan','joinCode')+(feature('openMabar')?btn('Cari jadwal main','guestBrowse'):'')+'</div></details>';
}
// Mobile-first activity dashboard. All content is derived from the already scoped workspace.
function dashboardActiveClub(){return !!(cid&&mine()&&club()?.status==='APPROVED'&&mine().status==='APPROVED'&&!privateSetupActive())}
function dashboardWritable(){return !originalMode||state?.originalWriteCandidate===true}
function dashboardNextAgenda(){return scoped('days').filter(d=>{if(d.archivedAt||d.status==='CANCELLED'||d.date<today()||d.externalResult)return false;const cs=scoped('comps').filter(c=>c.dayId===d.id);return !cs.length||!cs.every(c=>c.fixtures.length>0&&c.fixtures.every(f=>f.status==='FINISHED'))}).sort(chronological)[0]||null}
function dashboardRoster(d){
 const byId=new Map(state.attendance.filter(a=>a.clubId===cid&&a.dayId===d?.id).map(a=>[a.memberId,a.status]));
 return approved().map(m=>({member:m,status:['PRESENT','ABSENT','MAYBE','WAITING'].includes(byId.get(m.id))?byId.get(m.id):'NONE'}));
}
function dashboardClubControl(){
 const c=club(),m=mine(),options=state.myMemberships.filter(workspaceMembership);
 if(canonicalStarterWorkspace())return '<section class="gb-dash-club" aria-label="Ruang kerja pribadi"><div class="gb-dash-crest">'+(feature('media')?avatar('PROFILE','',state.profile.name):'<span class="avatar" aria-hidden="true">GB</span>')+'</div><div class="gb-dash-club-text"><small>Ruang kerja pribadi</small><strong>Siap membangun</strong></div><span class="gb-dash-active">Personal</span></section>';
 if(!c||!m){const pending=state.myMemberships.some(x=>x.status==='PENDING');return '<section class="gb-dash-club" aria-label="Konteks klub aktif"><div class="gb-dash-crest"><span class="avatar" aria-hidden="true">GB</span></div><div class="gb-dash-club-text"><small>Status klub</small><strong>'+E(pending?'Pengajuan sedang diperiksa':'Belum memiliki klub aktif')+'</strong></div><span class="gb-dash-active">'+E(pending?'Menunggu':'Belum aktif')+'</span></section>'}
 return '<section class="gb-dash-club" aria-label="Konteks klub aktif"><div class="gb-dash-crest">'+(feature('media')?avatar('CLUB',cid,c.name):'<span class="avatar">'+E(c.name.slice(0,2).toUpperCase())+'</span>')+'</div><div class="gb-dash-club-text"><small>'+E(privateSetupActive()?'Klub dalam persiapan':'Klub aktif')+' · '+E(roles[m.role]||m.role)+'</small>'+(options.length>1?'<select id="activeClub" aria-label="Pilih klub aktif">'+options.map(x=>'<option value="'+E(x.clubId)+'" '+(x.clubId===cid?'selected':'')+'>'+E(state.clubs.find(c=>c.id===x.clubId).name)+'</option>').join('')+'</select>':'<strong>'+E(c.name)+'</strong>')+'</div><span class="gb-dash-active">'+E(privateSetupActive()?'Verifikasi':'Aktif')+'</span></section>';
}
function dashboardAction(label,action,id='',primary=false,icon=''){
 return '<button type="button" class="gb-dash-action'+(primary?' gb-dash-primary':'')+'" data-a="'+E(action)+'" data-id="'+E(id)+'">'+icon+'<span>'+E(label)+'</span></button>';
}
function dashboardIcon(name){
 const paths={team:'<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 5a3 3 0 0 1 0 6m0 3a5 5 0 0 1 4 5v2"/>',pitch:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M3 8h4v8H3m18-8h-4v8h4"/><circle cx="12" cy="12" r="3"/>',wallet:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18m-7 5h4"/>',timer:'<circle cx="12" cy="13" r="8"/><path d="M12 9v5l3 2M9 2h6m-3 0v3"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>'};
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.calendar)+'</svg>';
}
// Canonical home uses real lifecycle and existing authorized routes; no synthetic dashboard metrics.
function dashboardBuildHero(){
 const incomplete=setupProfileRequired(),pending=state.myMemberships.some(m=>m.status==='PENDING');
 const title=pending?'Pengajuan sedang diperiksa':incomplete?'Mau mulai dari mana?':'Buat atau gabung klub';
 const guide=pending?'Tunggu persetujuan pengurus. Anda bisa melihat statusnya di menu Tim.':incomplete?'Coba papan taktik sekarang. Lengkapi profil saat Anda ingin membuat atau bergabung dengan klub.':'Punya kode dari pengurus? Gunakan kode itu untuk bergabung. Jika Anda pengurus klub baru, pilih Buat klub saya.';
 const primary=pending?dashboardAction('Lihat status klub','gotoTeam','',true):dashboardAction(incomplete?'Lengkapi profil terlebih dahulu':'Buat klub saya','request','',!incomplete);
 const other=pending?dashboardAction('Buat klub saya','request'):incomplete?dashboardAction('Coba papan taktik','tacticalBoard','',true):dashboardAction('Gabung dengan kode','joinCode');
 return '<section class="gb-command-card gb-command-agenda gb-dash-hero" data-home-state="BUILD" aria-label="Mulai membangun klub"><div class="gb-dash-kicker"><span>LANGKAH AWAL</span></div><h2>'+title+'</h2><p>'+guide+'</p><div class="gb-dash-hero-actions">'+(incomplete&&!pending?other+primary:primary+other)+'</div><div class="gb-dash-hero-foot">Klub baru bersifat privat. Anda bisa menambah pemain nanti.</div></section>';
}
function dashboardBuildTools(preparing=false){
 const tasks=[['Papan taktik','Susun strategi dan formasi sesuai ide Anda.','tacticalBoard','', 'pitch'],['Profil saya','Bangun identitas dan perjalanan karier Anda.','gotoProfile','','team']];
 if(personalCreativeAllowed())tasks.unshift(['Creative Studio','Buat desain, konsep jersey dan materi promosi pribadi.','personalCreativeStudio','player','pitch']);
 if(preparing&&can('OWNER')){tasks.unshift(['Profil & identitas klub','Atur profil, logo dan jersey klub.','gotoClubProfile','','team']);if(workspaceRouteAllowed('business'))tasks.push(['Rencana bisnis klub','Siapkan sponsor, Open Mabar, merchandise dan program revenue.','creatorRoute','business','wallet'])}
 return '<section class="gb-dash-operations gb-dash-build-tools"><div class="gb-dash-section-head"><h2>'+E(preparing?'Lanjutkan pembangunan klub':'Mulai berkarya sekarang')+'</h2></div><p>'+E(preparing?(dashboardWritable()?'Pilih pekerjaan yang ingin Anda mulai. Tidak perlu menunggu perekrutan.':'Jelajahi identitas dan rencana klub yang tersedia. Perubahan data klub tidak tersedia.'):'Fasilitas pribadi tidak membutuhkan klub atau anggota.')+'</p><div class="gb-dash-task-list">'+tasks.map(([label,desc,action,id,icon])=>'<button type="button" class="gb-dash-task" data-a="'+E(action)+'" data-id="'+E(id)+'">'+dashboardIcon(icon)+'<span><strong>'+E(label)+'</strong><small>'+E(desc)+'</small></span><span aria-hidden="true">›</span></button>').join('')+'</div></section>';
}
// Lifecycle presentation depends on scoped data and role, not write permission or demo identity.
function dashboardPreparingOwner(d){return !!(originalMode&&dashboardActiveClub()&&can('OWNER')&&!d&&approved().length<=1&&!scoped('days').length&&!scoped('seasons').length&&!scoped('comps').length)}
function dashboardOwnerBuild(){
 const writable=dashboardWritable();
 return '<section class="gb-command-card gb-command-agenda gb-dash-hero" data-home-state="PREPARE" aria-label="Siapkan klub"><div class="gb-dash-kicker"><span>BUILD · '+E(club().name)+'</span></div><h2>Bangun identitas klub Anda</h2><p>'+E(writable?'Rancang profil, logo, jersey dan program klub. Belum ada jadwal; Anda dapat membuat kegiatan kapan saja, tanpa menunggu perekrutan.':'Klub masih dalam persiapan. Belum ada jadwal; lihat identitas, rencana dan ruang klub tanpa mengubah data.')+'</p><div class="gb-dash-hero-actions">'+dashboardAction(writable?'Kelola klub saya':'Lihat ruang klub','creatorRoute','creator',true)+(writable?dashboardAction('Buat jadwal','chooseScheduleMode'):dashboardAction('Lihat jadwal','gotoSchedule'))+'</div><div class="gb-dash-hero-foot">'+E(!writable?'Mode lihat: perubahan data klub tidak tersedia.':club().publicShowcase===true?'Profil publik tersedia.':'Periksa privasi dan pendaftaran di Pengaturan klub.')+'</div></section>';
}
function dashboardAgenda(d,roster){
 const writable=dashboardWritable(),admin=can('OWNER','MATCH_ADMIN'),priv=privateSetupActive();
 if(canonicalStarterWorkspace())return dashboardBuildHero();
 if(dashboardPreparingOwner(d))return dashboardOwnerBuild();
 if(!club()||!mine()){const pending=state.myMemberships.some(x=>x.status==='PENDING'),build=writable&&feature('originalOnboarding')&&canCreateClub();const primary=pending?dashboardAction('Lihat status klub','gotoTeam','',true):build?dashboardAction(setupProfileRequired()?'Lengkapi profil terlebih dahulu':'Bangun klub saya','request','',true):dashboardAction('Cari tim','directory','',true);return '<section class="gb-command-card gb-command-agenda gb-dash-hero" aria-label="Agenda terdekat"><div class="gb-dash-kicker"><span>AGENDA TERDEKAT</span></div><h2>'+E(pending?'Menunggu persetujuan klub':'Belum ada agenda klub')+'</h2><p>'+E(pending?'Periksa status pengajuan sebelum mengelola jadwal.':'Buat atau gabung klub untuk mulai mengatur kegiatan dan melihat agenda.')+'</p><div class="gb-dash-hero-actions">'+primary+dashboardAction('Kode undangan','joinCode')+(canonicalPlatformAllowed()?dashboardAction('Buka pengelola platform','platformRoute'):'')+'</div></section>'}
 if(!d){const c=club(),crest=feature('media')?avatar('CLUB',cid,c.name):'<span class="avatar">'+E(c.name.slice(0,2).toUpperCase())+'</span>';return '<section class="gb-command-card gb-command-agenda gb-dash-hero" aria-label="Agenda terdekat"><div class="gb-dash-watermark" aria-hidden="true">'+crest+'</div><div class="gb-dash-kicker"><span>AGENDA TERDEKAT</span><span class="gb-dash-hero-club" aria-hidden="true">'+crest+'<span>'+E(c.name)+'</span></span></div><h2>Belum ada jadwal mendatang</h2><p>'+(admin?'Siapkan kegiatan berikutnya untuk skuad Anda.':'Jadwal akan tampil setelah pengurus membuat kegiatan.')+'</p><div class="gb-dash-hero-actions">'+(admin&&writable?dashboardAction('Buat jadwal','chooseScheduleMode','',true):dashboardAction('Lihat jadwal','gotoSchedule','',true))+'</div></section>'}
 const present=roster.filter(x=>x.status==='PRESENT').length,absent=roster.filter(x=>x.status==='ABSENT').length,waiting=roster.filter(x=>x.status==='WAITING').length,maybe=roster.filter(x=>x.status==='MAYBE').length,unknown=roster.length-present-absent-waiting-maybe;
 const guests=(state.guestRoster||[]).filter(g=>g.clubId===cid&&g.dayId===d.id&&g.status==='APPROVED').length;
 const locked=!!d.externalResult||scoped('comps').some(c=>c.dayId===d.id),open=d.status==='OPEN'&&!locked&&d.date>=today();
 const me=roster.find(x=>x.member.id===mine().id),title=d.external?.opponent?'Sparring vs. '+d.external.opponent:d.kind==='TRAINING'?'Latihan klub':d.kind==='INTERNAL_GAME'||d.agendaPlan?'Internal Game':'Agenda klub';
 const canConfirm=!priv&&writable&&open&&!!me;
 const confirm=priv?dashboardAction('Lihat rencana agenda','gotoSchedule','',true):canConfirm?dashboardAction(me.status==='PRESENT'?'Ubah konfirmasi':me.status==='WAITING'?'Lihat antrean':'Konfirmasi hadir','matchdayFocus',d.id,true):dashboardAction('Lihat agenda','matchdayFocus',d.id,true);
 // Existing agenda page owns RSVP capacity, waiting-list and edit checks.
 const dots=roster.slice(0,36).map(x=>'<span data-rsvp="'+E(x.status)+'"></span>').join('');
 const c=club(),crest=feature('media')?avatar('CLUB',cid,c.name):'<span class="avatar">'+E(c.name.slice(0,2).toUpperCase())+'</span>';
 const clubTag='<span class="gb-dash-hero-club" aria-hidden="true">'+crest+'<span>'+E(c.name)+'</span></span>';
 const watermark='<div class="gb-dash-watermark" aria-hidden="true">'+crest+'</div>';
 return '<section class="gb-command-card gb-command-agenda gb-dash-hero" aria-label="Agenda terdekat">'+watermark+'<div class="gb-dash-kicker"><span>AGENDA TERDEKAT</span>'+clubTag+'<span class="gb-dash-hero-status">'+(priv?'Rencana privat':locked?'Skuad disusun':open?'RSVP terbuka':'RSVP ditutup')+'</span></div><h2>'+E(title)+'</h2><p class="gb-dash-meta">'+dashboardIcon('calendar')+'<span>'+E(d.date+' · '+d.time+' WIB')+'</span></p><p class="gb-dash-venue gb-dash-meta">'+dashboardIcon('pin')+'<span>'+E(d.venue||'Lokasi belum ditentukan')+'</span></p><div class="gb-dash-rsvp-summary">'+(dots?'<div class="gb-dash-dots" aria-hidden="true">'+dots+'</div>':'')+'<div>'+present+' hadir · '+unknown+' belum konfirmasi · '+(maybe?maybe+' ragu · ':'')+absent+' absen'+(waiting?' · '+waiting+' antrean':'')+(guests?' · '+guests+' tamu':'')+'</div></div><div class="gb-dash-hero-actions">'+confirm+(!priv?dashboardAction('Daftar hadir','attendance',d.id)+(can('OWNER')?agendaShareLink(d):''):'')+'</div><div class="gb-dash-hero-foot">'+(priv?'Menunggu verifikasi · belum membuka pendaftaran':open?'Konfirmasi melalui agenda':locked?'Absensi terkunci':'Pendaftaran ditutup')+(d.capacity!=null?' · '+(present+guests)+'/'+E(d.capacity)+' hadir':'')+(!writable?' · Hanya-baca':'')+'</div></section>';
}
function dashboardTopScorer(){
 const roster=new Map(scoped('members').map(m=>[m.id,m.name])),goals=new Map();
 const add=(id,n)=>{if(roster.has(id)&&Number.isInteger(n)&&n>0)goals.set(id,(goals.get(id)||0)+n)};
 for(const c of scoped('comps'))for(const f of c.fixtures||[]){if(f.status!=='FINISHED'||f.careerCounting?.goals===false)continue;for(const e of f.events||[])if(e.kind==='GOAL'&&(f.played||[]).includes(e.memberId))add(e.memberId,1)}
 for(const d of scoped('days')){const result=d.externalResult;if(!result||result.careerCounting?.goals===false)continue;for(const m of result.players||[])add(m.id,m.goals)}
 const leaders=[...goals].sort((a,b)=>b[1]-a[1]||String(roster.get(a[0])).localeCompare(String(roster.get(b[0])),'id'));
 if(!leaders.length)return null;const [id,n]=leaders[0];return {name:roster.get(id),goals:n,tied:leaders.filter(x=>x[1]===n).length};
}
function dashboardCashBalance(){return cashMovementSummary(scoped('cash'),Array.isArray(state.cashTotals)?scoped('cashTotals'):null,can('OWNER','TREASURER')).balance}
// Presentation-only components: existing authorized view, no requests, no write capability.
function sportsKpi(label,value,detail,icon='team'){
 return '<article class="gb-sports-kpi"><span class="gb-sports-icon">'+dashboardIcon(icon)+'</span><div><small>'+E(label)+'</small><strong>'+E(value)+'</strong><span>'+E(detail)+'</span></div></article>';
}
function sportsRosterSummary(){
 const roster=approved(),total=roster.length,groups=[['GK','Kiper'],['DF','Bek'],['MF','Gelandang'],['FW','Penyerang']];
 const known=groups.reduce((n,[key])=>n+roster.filter(m=>m.position===key).length,0);
 const counts=groups.map(([key,label])=>[label,roster.filter(m=>m.position===key).length]).concat([['Lainnya / belum diatur',total-known]]);
 return '<section class="gb-sports-only gb-sports-roster card" aria-label="Ringkasan komposisi pemain"><div class="gb-sports-kpi-grid">'+sportsKpi('Pemain aktif',total,'Roster klub')+sportsKpi('Posisi terisi',counts.slice(0,4).filter(x=>x[1]>0).length+' / 4','Kelompok posisi','pitch')+sportsKpi('Pengajuan',members().filter(m=>m.status==='PENDING').length,'Menunggu tinjauan','timer')+'</div><h2>Komposisi skuad per posisi</h2><p>Distribusi pemain aktif berdasarkan posisi yang tercatat, bukan formasi pertandingan.</p><div class="gb-sports-distribution">'+counts.map(([label,n])=>'<div><span>'+E(label)+'</span><span class="gb-sports-track" aria-hidden="true"><i style="width:'+(total?Math.round(n/total*100):0)+'%"></i></span><strong>'+n+'</strong></div>').join('')+'</div></section>';
}
function dashboardMetrics(d,roster){
 const n=roster.length,p=roster.filter(x=>x.status==='PRESENT').length,percent=d&&n?Math.round(p/n*100):null,top=dashboardTopScorer(),finance=can('OWNER','TREASURER');
 const metric=(name,value,detail,extra='')=>'<article class="gb-dash-metric"><span class="gb-sports-only gb-sports-icon">'+dashboardIcon(name==='Kehadiran'?'timer':name==='Top skor'?'pitch':'wallet')+'</span><small>'+E(name)+'</small><strong>'+E(value)+'</strong><span>'+E(detail)+'</span>'+extra+'</article>';
 if(!club()||!mine())return '<section class="gb-dash-metrics" aria-label="Ringkasan klub"><h2>Ringkasan klub</h2><div class="gb-dash-metric-track" tabindex="0" role="group" aria-label="Geser untuk melihat ringkasan">'+metric('Kehadiran','—','Belum ada klub aktif')+metric('Iuran saya','—','Belum ada klub aktif')+metric('Top skor','—','Belum ada klub aktif')+'</div></section>';
 let cash='';
 if(finance){const entries=scoped('cash'),periods=scoped('cycles'),totals=Array.isArray(state.cashTotals)?scoped('cashTotals'):[],has=entries.length||totals.length||periods.length;const balance=dashboardCashBalance();cash=metric('Kas klub',has&&Number.isFinite(balance)?money(balance):'—',has?'Saldo tercatat':'Belum ada pembukuan')}
 else {const dues=scoped('dues').filter(x=>x.memberId===mine().id&&!x.paid),sum=dues.reduce((n,x)=>n+dueRemaining(x),0);cash=metric('Iuran saya',dues.length&&Number.isFinite(sum)?money(sum):'—',dues.length?'Belum lunas':'Tidak ada tagihan tercatat')}
 const month=today().slice(0,7),monthDays=scoped('days').filter(x=>!x.archivedAt&&x.status!=='CANCELLED'&&String(x.date||'').slice(0,7)===month).length;
 const extra='<div class="gb-sports-only gb-sports-home-extra">'+sportsKpi('Total pemain',n,'Pemain aktif')+sportsKpi('Total jadwal',monthDays,'Bulan ini','calendar')+'</div>';
 return '<section class="gb-dash-metrics" aria-label="Ringkasan klub"><h2>Ringkasan klub</h2>'+extra+'<div class="gb-dash-metric-track" tabindex="0" role="group" aria-label="Geser untuk melihat ringkasan">'+metric('Kehadiran',percent===null?'—':percent+'%',d?n?p+'/'+n+' anggota hadir':'Belum ada anggota':'Belum ada agenda',percent===null?'':'<div class="gb-dash-ring" role="img" aria-label="Persentase anggota hadir '+percent+'%"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" class="gb-dash-ring-track"/><circle cx="24" cy="24" r="19" pathLength="100" stroke-dasharray="'+percent+' 100" class="gb-dash-ring-value"/></svg></div>')+cash+metric('Top skor',top?top.name:'—',top?top.goals+' gol resmi'+(top.tied>1?' · '+top.tied+' setara':''):'Belum ada gol resmi')+'</div></section>';
}
function dashboardOperations(d,roster){
 if(!club()||!mine())return '<section class="gb-dash-operations"><div class="gb-dash-section-head"><h2>Kehadiran skuad</h2></div><p class="gb-dash-empty">Kehadiran tersedia setelah Anda bergabung dengan klub aktif.</p><div class="gb-dash-tools"><h2>Akses cepat</h2><div>'+dashboardAction('Cari tim','directory','',false,dashboardIcon('team'))+dashboardAction('Profil saya','gotoProfile','',false,dashboardIcon('team'))+dashboardAction('Papan strategi','tacticalBoard','',false,dashboardIcon('pitch'))+'</div></div></section>';
 const icons=dashboardIcon,admin=can('OWNER','MATCH_ADMIN'),finance=can('OWNER','TREASURER'),statusLabels={PRESENT:'Hadir',MAYBE:'Ragu',ABSENT:'Absen',WAITING:'Antrean',NONE:'Belum konfirmasi'},pos={GK:'Kiper',DF:'Bek',MF:'Gelandang',FW:'Penyerang'};
 const priority={WAITING:0,MAYBE:0.5,NONE:1,PRESENT:2,ABSENT:3},preview=roster.slice().sort((a,b)=>Number(b.member.id===mine().id)-Number(a.member.id===mine().id)||priority[a.status]-priority[b.status]||String(a.member.name).localeCompare(String(b.member.name),'id'));const rows=preview.slice(0,4).map(({member:m,status:s})=>'<li class="gb-dash-player"><span class="gb-dash-player-photo">'+(feature('clubMemberPhoto')&&m.photoVisible&&!m.playerOnly?avatar('MEMBER_PROFILE',m.id,m.name):'<span class="avatar" aria-hidden="true">'+E(String(m.name||'P').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase())+'</span>')+'</span><span class="gb-dash-player-info"><strong>'+E(m.name)+'</strong><small>'+E(pos[m.position]||m.position||'Pemain')+'</small></span><span class="gb-dash-rsvp" data-rsvp="'+E(s)+'">'+E(statusLabels[s]||'Belum konfirmasi')+'</span></li>').join('');
 const tool=(label,act,id,ico)=>dashboardAction(label,act,id,false,icons(ico));
 // Tools navigate to existing authorized screens; no direct new mutation paths.
 const priv=privateSetupActive(),canDraw=!priv&&admin&&dashboardWritable()&&agendaCanDraw(d);const tools=[canDraw?tool('Bagi tim','newComp',d.id,'team'):tool('Daftar skuad','gotoTeam','','team'),d&&!priv?tool('Pusat laga','matchdayFocus',d.id,'timer'):tool('Jadwal main','gotoSchedule','','calendar'),finance&&routeAllowed('finance')?tool('Kas & iuran','creatorRoute','finance','wallet'):tool('Papan strategi','tacticalBoard','','pitch')];
 return '<section class="gb-dash-operations"><div class="gb-dash-section-head"><h2>Kehadiran skuad</h2>'+(d&&!priv?dashboardAction('Lihat semua','attendance',d.id):'')+'</div>'+(d&&!priv?(rows?'<ul class="gb-dash-player-list">'+rows+'</ul>':'<p class="gb-dash-empty">Belum ada pemain aktif.</p>'):'<p class="gb-dash-empty">Kehadiran ditampilkan setelah agenda tersedia.</p>')+'<div class="gb-dash-tools"><h2>Akses cepat hari pertandingan</h2><div>'+tools.join('')+'</div></div></section>';
}
function dashboardNextSeason(){const now=today(),registrationOpen=q=>q.open===true&&now>=(q.registrationStart||'0000-00-00')&&now<=(q.registrationEnd||q.end);return scoped('seasons').filter(q=>!q.archivedAt&&!q.cancelledAt&&q.end>=now).sort((a,b)=>Number(a.start>now)-Number(b.start>now)||Number(registrationOpen(b))-Number(registrationOpen(a))||a.start.localeCompare(b.start)||String(a.id).localeCompare(String(b.id)))[0]||null}
function dashboardNotifications(){
 const items=[],d=dashboardNextAgenda(),m=mine(),c=club();
 if(c&&m&&dashboardActiveClub()){
  if(d){const own=dashboardRoster(d).find(x=>x.member.id===m.id),locked=!!d.externalResult||scoped('comps').some(x=>x.dayId===d.id),actionable=dashboardWritable()&&d.status==='OPEN'&&!locked&&d.date>=today()&&own?.status==='NONE';items.push(row(actionable?'Konfirmasi kehadiran':'Agenda klub',d.date+' · '+d.time+' WIB · '+d.venue,btn(actionable?'Konfirmasi':'Lihat agenda','matchdayFocus',d.id)))}
  const q=dashboardNextSeason();if(q)items.push(row('Season '+q.name,q.start+' — '+q.end,btn('Lihat season','openSeasonList',q.id)));
  const due=scoped('dues').filter(x=>x.memberId===m.id&&!x.paid&&Number.isSafeInteger(x.amount)&&x.amount>0);if(due.length)items.push(row('Iuran saya',due.length+' tagihan belum lunas · '+money(due.reduce((n,x)=>n+dueRemaining(x),0)),btn('Lihat iuran','homeOwnDues')));
  if(can('OWNER')&&workspaceRouteAllowed('members')){const pending=members().filter(x=>x.status==='PENDING'&&!x.playerOnly).length;if(pending)items.push(row('Pengajuan anggota',pending+' menunggu keputusan pengurus',btn('Periksa','creatorRoute','members')))}
 }
 if(!cid&&state.myMemberships.some(x=>x.status==='PENDING'))items.push(row('Pengajuan keanggotaan','Periksa status pengajuan klub Anda.',btn('Lihat status','gotoTeam')));
 openPanel('Notifikasi',card('Aktivitas yang perlu diperhatikan',empty('Ringkasan dari data workspace yang sedang dimuat. Bukan notifikasi push atau daftar pesan belum dibaca.')+(items.length?items.join(''):empty('Belum ada aktivitas yang perlu diperhatikan.'))));
}
function dashboardSeasonCard(season){return '<section class="gb-dash-season" aria-label="Season berjalan"><div><small>'+E(season&&season.start>today()?'SEASON MENDATANG':'SEASON BERJALAN')+'</small><strong>'+E(season?season.name:'Belum ada season aktif')+'</strong><span>'+E(season?season.entries.length+'/'+season.cap+' peserta · '+seasonLifecycleStatus(season):'Rencana dan pendaftaran season')+'</span></div>'+(season&&!privateSetupActive()?dashboardAction('Lihat season','openSeasonList',season.id):dashboardAction('Buka jadwal','gotoSchedule'))+'</section>'}
function dashboardActivity(){const d=dashboardNextAgenda(),roster=dashboardRoster(d),season=dashboardNextSeason();const seasonCard=dashboardSeasonCard(season);return dashboardClubControl()+dashboardAgenda(d,roster)+dashboardMetrics(d,roster)+dashboardOperations(d,roster)+seasonCard}

function dashboardGrowthActions(){
 if(!originalMode||!dashboardActiveClub()||!routeAllowed('business'))return '';
 const owner=can('OWNER'),items=[
  ...(feature('openMabar')?[['MABAR','Open Mabar','calendar','businessOffer','MABAR']]:[]),
  ['MEMBERSHIP','Membership & iuran','wallet','businessOffer','MEMBERSHIP'],
  ['SPONSOR','Sponsor & kemitraan','team','businessOffer','SPONSOR'],
  ...(owner&&clubCreativeAllowed()?[['CREATIVE','Produksi materi klub','pitch','creatorRoute','creative']]:[])
 ];
 const task=([key,label,icon,action,id])=>{const v=businessWorkStatus(key);return '<button type="button" class="gb-dash-task" data-a="'+E(action)+'" data-id="'+E(id)+'">'+dashboardIcon(icon)+'<span><strong>'+E(label)+'</strong><small>'+E(v.detail)+'</small><small>'+E(v.next)+' →</small></span><span aria-hidden="true">›</span></button>'};
 return '<section class="gb-dash-growth" data-product-stage="GROW" aria-label="Revenue dan pengembangan"><div class="gb-dash-section-head"><div><small>GROW</small><h2>Revenue &amp; pengembangan</h2></div>'+dashboardAction('Semua program','creatorRoute','business')+'</div><p>Pilih pekerjaan sesuai kebutuhan klub. Rencana dan tagihan bukan penerimaan kas.</p><div class="gb-dash-task-list">'+items.map(task).join('')+'</div><p>Pembayaran online belum aktif. Layanan produksi AI tunduk pada ketersediaan dan konfirmasi biaya.</p></section>';
}
function dashboardCompactHome(){
 const d=dashboardNextAgenda(),roster=dashboardRoster(d),season=dashboardNextSeason();
 const build=canonicalStarterWorkspace(),preparing=dashboardPreparingOwner(d),productive=build||preparing,seasonCard=productive?'':dashboardSeasonCard(season);
 const modules=originalMode?creatorNavigation():creatorRoutes.filter(x=>routeAllowed(x[0])).map(([id,label,,icon])=>({id,label,icon,enabled:true}));
 const links=modules.map(({id,label,icon,enabled})=>'<button type="button" class="gb-dash-module" data-a="creatorRoute" data-id="'+E(id)+'"'+(enabled?'':' disabled data-requires-club="true" title="Aktif setelah Anda memiliki klub dan hak pengelolaan"')+'><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icon+'</svg><span>'+E(id==='creator'?(build?'Bangun klub':originalMode?'Kelola klub':cid?'Kelola klub saya':'Bangun klub'):id==='settings'?'Pengaturan klub':label)+'</span></button>');
 if(clubAdminAllowed()&&feature('creatorDrafts')){links.push('<button type="button" class="gb-dash-module" data-a="ownerModules" data-id="">'+dashboardIcon('pitch')+'<span>Semua modul klub</span></button>');if(!privateSetupActive())links.push('<button type="button" class="gb-dash-module" data-a="cmsOpen" data-id="">'+dashboardIcon('team')+'<span>Buka ruang pengurus</span></button>')}
 if(clubAdminAllowed()&&!feature('creatorDrafts'))links.push('<button type="button" class="gb-dash-module" data-a="cmsOpen" data-id="">'+dashboardIcon('team')+'<span>Buka ruang pengurus</span></button>');
 if(can('OWNER')&&!feature('creatorDrafts'))links.push('<button type="button" class="gb-dash-module" data-a="recruitment" data-id="">'+dashboardIcon('team')+'<span>Buat promosi klub</span></button>');
 if(!productive)links.push('<button type="button" class="gb-dash-module" data-a="tacticalBoard" data-id="">'+dashboardIcon('pitch')+'<span>Papan taktik</span></button>');
 const community=[dashboardAction('Cari tim','directory'),dashboardAction('Kode undangan','joinCode'),...(feature('openMabar')?[dashboardAction('Cari Open Mabar','guestBrowse')]:[]),...(feature('sparring')?[dashboardAction('Cari lawan','sparring')]:[])];
 return '<div class="gb-dash-greeting"><div><h1>Halo, '+E(state.profile.name)+'</h1><p>'+E(build?'Anda bisa mulai tanpa klub atau anggota.':preparing?'Persiapkan klub Anda, selangkah demi selangkah.':cid?'Ringkasan aktivitas klub Anda':'Ringkasan aktivitas GASBOLA Anda')+'</p></div></div>'+dashboardClubControl()+'<div class="gb-dash-main-grid">'+dashboardAgenda(d,roster)+(productive?dashboardBuildTools(preparing):dashboardMetrics(d,roster))+'</div><div class="gb-dash-content-grid'+(productive?' gb-dash-build-content':'')+'">'+(productive?'':dashboardOperations(d,roster))+'<div class="gb-dash-side">'+dashboardGrowthActions()+seasonCard+(links.length?'<section class="gb-dash-module-section"><h2>'+(originalMode||personalCreativeAllowed()?'Ruang kerja':'Ruang klub')+'</h2>'+(modules.some(x=>!x.enabled)?'<p class="gb-dash-empty">'+(personalCreativeAllowed()?'Mulai dengan fasilitas pribadi. Buat atau gabung klub untuk membuka fasilitas pengelolaan sesuai peran.':'Bangun atau bergabung sebagai pengurus klub untuk mengaktifkan fasilitas pengelolaan.')+'</p>':'')+'<div class="gb-dash-module-grid">'+links.join('')+'</div></section>':'')+'<section class="gb-dash-community"><h2>Jelajahi komunitas</h2><div>'+community.join('')+'</div></section></div></div>'+(adminWorkspaceLink()?card('Ruang kerja platform',adminWorkspaceLink()):'')+(!originalMode&&state.platform&&!feature('platformConsole')?card('Pengelola platform',btn('Verifikasi klub & pengurus','review','',true)):'');
}

function home(){
 if(originalMode||dashboardActiveClub()||privateSetupActive())return dashboardCompactHome();
 const pending=state.reviewClubs.length+state.requests.filter(r=>r.status==='PENDING').length;
 const module=(title,action,desc,icon,primary=false)=>'<button type="button" class="gb-module'+(primary?' gb-module-primary':'')+'" data-a="'+action+'" data-id="" aria-label="'+E(title)+'"><span class="gb-module-icon" aria-hidden="true">'+icon+'</span><span class="gb-module-copy"><strong>'+E(title)+'</strong><small>'+E(desc)+'</small></span></button>';
 const icon=d=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>';
 const teamIcon=icon('<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 5a3 3 0 0 1 0 6m0 3a5 5 0 0 1 4 5v2"/>');
 const calendarIcon=icon('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h8"/>');
 const gridIcon=icon('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>');
 const plusIcon=icon('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8m-4-4h8"/>');
 const searchIcon=icon('<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>');
 const inviteIcon=icon('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>');
 const pitchIcon=icon('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M3 8h4v8H3m18-8h-4v8h4"/><circle cx="12" cy="12" r="3"/>');
 const waiting=state.myMemberships.filter(m=>m.status==='PENDING').length;
 const current=cid&&mine()?club():null;
 const statusTitle=current?(privateSetupActive()?'Klub dalam persiapan':'Klub aktif'):waiting?'Pengajuan sedang diperiksa':'Belum memiliki klub aktif';
 const statusDetail=current?current.name+' · '+(privateSetupActive()?'Menunggu verifikasi':roles[mine().role]||mine().role):waiting?waiting+' pengajuan menunggu persetujuan. Buka Tim untuk memeriksa status.':'Mulai dengan membuat tim, mencari klub atau menggunakan kode undangan.';
 const context='<section class="gb-home-status" aria-label="Status aktivitas"><div class="gb-home-status-icon" aria-hidden="true">'+teamIcon+'</div><div class="gb-home-status-copy"><h2>'+E(statusTitle)+'</h2><p>'+E(statusDetail)+'</p></div>'+(waiting&&!current?btn('Lihat status','gotoTeam','',true):'')+'</section>';
 if(starterWorkspace())return dashboardIdentity()+starterCommandCenter()+(adminWorkspaceLink()?card('Ruang kerja platform',adminWorkspaceLink()):'');
 return (dashboardActiveClub()?dashboardActivity():clubSwitcher()+context)+dashboardIdentity()+creatorShortcuts()+
 '<section class="gb-workspace-launcher" aria-label="Modul GASBOLA"><div class="gb-section-head"><h2>Akses cepat</h2></div><div class="gb-module-grid">'+
 (clubAdminAllowed()?module('Buka ruang pengurus','cmsOpen','Operasional klub',gridIcon,true):'')+
 (can('OWNER')&&!privateSetupActive()?module('Buat promosi klub','recruitment','Materi rekrutmen',inviteIcon):'')+
 (canCreateClub()&&!canStartCreator()?module('Buat tim','request','Ajukan klub baru',plusIcon,true):'')+
 module('Cari tim','directory','Jelajahi klub',searchIcon)+
 module('Kode undangan','joinCode','Gabung melalui kode',inviteIcon)+
 (feature('openMabar')?module('Cari jadwal main','guestBrowse','Temukan open mabar',calendarIcon):'')+
 (feature('sparring')&&cid&&!privateSetupActive()?module('Cari lawan','sparring','Sparring antarklub',teamIcon):'')+
 module('Papan taktik','tacticalBoard','Strategi & formasi',pitchIcon)+
 '</div></section>'+
 (dashboardActiveClub()?'':nextClubTask())+
 (adminWorkspaceLink()?card('Ruang kerja platform',empty('Anda memiliki akses Super Admin. Di ruang pemain, hak akses tetap mengikuti keanggotaan klub.')+adminWorkspaceLink()):'')+
 (!originalMode&&state.platform&&!feature('platformConsole')?card('Pengelola platform',empty(pending?pending+' pengajuan perlu diperiksa.':'Tidak ada pengajuan menunggu.')+btn('Verifikasi klub & pengurus','review','',true)):'')
}
let clubSection='overview',memberFilter='ALL',memberSearch='',cycleSelection='',seasonSelection='',dueFilter='ALL';
function resetClubUI(){statClub='';scheduleSection='active';scheduleCompetition='';matchdayFocus='';matchdayPanel='auto';clubSection='overview';memberFilter='ALL';memberSearch='';cycleSelection='';seasonSelection='';dueFilter='ALL'}
function clubSwitcher(){const options=state.myMemberships.filter(workspaceMembership);return options.length>1?'<label>Klub aktif<select id="activeClub">'+options.map(m=>'<option value="'+E(m.clubId)+'" '+(m.clubId===cid?'selected':'')+'>'+E(state.clubs.find(c=>c.id===m.clubId).name+' · '+(roles[m.role]||m.role))+'</option>').join('')+'</select></label>':''}
function tabButtons(opts,active,action){return '<div class="subtabs" role="group" aria-label="Bagian klub">'+opts.map(([v,l])=>'<button type="button" data-a="'+action+'" data-id="'+v+'" aria-pressed="'+(v===active)+'">'+E(l)+'</button>').join('')+'</div>'}
function clubAdminAllowed(){return !!cid&&can('OWNER','MATCH_ADMIN','TREASURER')}
function cmsPublished(){if(!feature('dynamicCms'))return '';return (state.content?.docs||[]).filter(d=>d.clubId===cid&&d.published).map(d=>'<section class="cms-published"><h3>'+E(d.published.title)+'</h3>'+(d.published.assetId?'<div data-cms-asset="'+E(d.published.assetId)+'"></div>':'')+'<p>'+E(d.published.body)+'</p></section>').join('')}
function hydrateCms(){const current=state;for(const t of $('screen').querySelectorAll('[data-cms-asset]'))api('cms.asset.get',{id:t.dataset.cmsAsset}).then(r=>{if(state===current&&t.isConnected)window.GBCmsUI.image(t,r.jpeg)}).catch(()=>{})}
function clubCms(studioText){if(!feature('dynamicCms')||!can('OWNER'))throw Error('FORBIDDEN');const scope=cid;configPanel('Konten & aset klub','<div id="clubCmsRoot"></div>');const root=$('clubCmsRoot');root.dataset.scope=scope;window.GBCmsUI.render(root,{scope,studioText,content:state.content,draftOnly:privateSetupActive(),readAsset:id=>api('cms.asset.get',{id}),alive:()=>!!state&&cid===scope&&can('OWNER')&&root.isConnected&&$('dialog').open,write:async(action,p)=>{if(cid!==scope||!can('OWNER'))return false;const ok=await mutate(action,p);if(ok&&root.isConnected&&$('dialog').open&&cid===scope&&can('OWNER'))clubCms();return ok}})}
function settingsDefaults(){return club()?.settings||{memberCap:100,admission:'OPEN',rules:'',agendaCap:28,waitlistEnabled:true,playerFee:0,goalkeeperFee:0,seasonCap:28,teams:2,duration:15,cycleFee:0,gkFree:false}}
function settingsSelect(label,name,value,options){return select(label,name,[...options.filter(x=>x[0]===String(value)),...options.filter(x=>x[0]!==String(value))])}
function clubSettingsEditor(){if(!feature('clubSettings')||!can('OWNER'))throw Error('FORBIDDEN');const q=settingsDefaults(),n=(label,name,min,max)=>field(label,name,q[name],'number','min="'+min+'" max="'+max+'" step="1"'),bool=(label,name)=>settingsSelect(label,name,q[name],[['true','Ya'],['false','Tidak']]);configForm('Pengaturan klub',empty('Perubahan berlaku untuk pengajuan dan kegiatan baru. Jadwal, season, hasil, iuran dan kas yang sudah tercatat tidak berubah.')+'<fieldset class="gb-config-section"><legend>01 · Keanggotaan</legend>'+(originalMode?empty('Kapasitas roster tidak diubah di sini. Atur kebijakan undangan melalui menu Pendaftaran anggota.'):n('Kapasitas anggota','memberCap',Math.max(1,approved().length),100)+settingsSelect('Pendaftaran','admission',q.admission,[['OPEN','Terbuka · tetap perlu persetujuan'],['INVITE','Hanya undangan'],['CLOSED','Tutup pengajuan baru']]))+'<label>Aturan klub<textarea name="rules" maxlength="1500" rows="5">'+E(q.rules)+'</textarea></label></fieldset><fieldset class="gb-config-section"><legend>02 · Jadwal & biaya</legend>'+n('Kuota hadir bawaan','agendaCap',2,100)+bool('Daftar tunggu otomatis','waitlistEnabled')+n('Biaya pemain (Rp)','playerFee',0,10000000)+n('Biaya kiper (Rp)','goalkeeperFee',0,10000000)+'</fieldset><fieldset class="gb-config-section"><legend>03 · Kompetisi & iuran</legend>'+n('Kuota season bawaan','seasonCap',2,100)+n('Jumlah tim bawaan','teams',2,8)+n('Menit per laga','duration',5,180)+n('Iuran bawaan (Rp)','cycleFee',0,10000000)+bool('Kiper bebas iuran','gkFree')+'</fieldset>',(p,_,r)=>mutate('club.settings',{settings:{...p,...Object.fromEntries((originalMode?['agendaCap','playerFee','goalkeeperFee','seasonCap','teams','duration','cycleFee']:['memberCap','agendaCap','playerFee','goalkeeperFee','seasonCap','teams','duration','cycleFee']).map(k=>[k,Number(p[k])])),waitlistEnabled:p.waitlistEnabled==='true',gkFree:p.gkFree==='true'}},r))}
function inviteAction(){return privateSetupActive()||club()?.settings?.admission==='CLOSED'||originalMode&&(!feature('originalInvite')||!can('OWNER'))?'':btn('Undang anggota','shareInvite','',true)}
function roleRequests(){if(!feature('lifecycleCrud')||!can('OWNER'))return '';const rows=state.requests.filter(r=>r.clubId===cid&&r.status==='PENDING');return rows.length?card('Pengajuan pengurus menunggu',pageList(rows.map(r=>row(r.memberName,roles[r.role]||r.role,btn('Batalkan pengajuan peran','withdrawRole',r.id))))):''}
function clubReadiness(){if(!clubAdminAllowed())return '';const match=can('OWNER','MATCH_ADMIN'),finance=can('OWNER','TREASURER'),n=approved().length,qs=scoped('seasons'),ds=scoped('days').filter(d=>!d.archivedAt&&d.status!=='CANCELLED'&&d.date>=today()),cs=scoped('comps'),active=cs.reduce((n,c)=>n+c.fixtures.filter(f=>f.status==='SCHEDULED').length,0),done=cs.reduce((n,c)=>n+c.fixtures.filter(f=>f.status==='FINISHED').length,0);const row=(title,desc,button)=>'<div class="readiness-row"><div><strong>'+E(title)+'</strong><p>'+E(desc)+'</p></div>'+button+'</div>';return card('Pusat operasional klub','<div class="club-readiness">'+(match?row('Anggota & skuad',n+' anggota aktif'+(n<2?' · tambah anggota sebelum membagi tim.':' · kelola peserta sesuai agenda.'),btn('Buka anggota','clubSection','members'))+row('Season & liga',qs.length+' season · '+qs.filter(q=>q.open).length+' pendaftaran terbuka.',btn('Buka season','cmsLeague'))+row('Agenda & absensi',ds.length+' agenda mendatang'+(!ds.length?' · buat jadwal lalu minta pemain konfirmasi hadir.':'.'),btn('Buka agenda klub','gotoSchedule'))+row('Spin, formasi & pertandingan',active+' laga terjadwal · '+done+' selesai. '+(!active?'Siapkan peserta, susun tim dan tetapkan laga untuk membuka timer dan pencatatan skor.':'Kelola susunan, timer, skor dan hasil dari jadwal.'),btn('Pusat pertandingan','gotoSchedule'))+row('Riwayat & statistik',done?'Hasil tersedia dari pertandingan selesai.':'Belum ada hasil; statistik akan terisi setelah laga selesai.',btn('Buka riwayat laga','historyFromHub')):'')+(finance?row('Kas & iuran',scoped('cycles').length+' periode iuran · kelola pembayaran dan pengeluaran.',btn('Buka pembukuan','clubSection','finance')):'')+'</div>')}
function ownerSetup(){if(!can('OWNER'))return '';const c=club(),cfg=settingsDefaults(),n=approved().length,days=scoped('days').filter(d=>!d.archivedAt&&d.status==='OPEN'&&d.date>=today()),qs=scoped('seasons').filter(q=>q.open&&q.end>=today());const item=(title,desc,actions)=>'<section class="setup-step"><h3>'+E(title)+'</h3><p>'+E(desc)+'</p><div class="actions">'+actions+'</div></section>';return '<section class="owner-setup"><h2>Siapkan klub sebelum rekrutmen</h2><p>Mulai dengan identitas dan program yang menarik. Tidak perlu menunggu anggota tambahan untuk mengatur klub, membuat rencana atau menyiapkan promosi.</p>'+item('1. Identitas & tampilan','Tentukan nama, homebase, logo, jersey, deskripsi dan media sosial.',btn('Atur identitas','editClub','',true)+(feature('media')?btn('Unggah logo klub','clubLogo'):'')+(feature('socialProfiles')?btn('Atur sosial klub','clubSocial'):'')+(feature('dynamicCms')?btn('Atur halaman & konten','clubCms'):'')+btn('Pratinjau halaman klub','previewClubSetup'))+item('2. Kebijakan & biaya','Atur kapasitas, aturan, kuota, biaya kegiatan, durasi, dan iuran bawaan.',(feature('clubSettings')?btn('Konfigurasi awal klub','clubSettings','',true):'')+btn('Atur periode iuran','cycle')+(feature('creatorDrafts')?btn('Bisnis klub','businessCenter')+btn('Atur statistik karier','careerDefaults'):'') )+item('3. Rencana kegiatan & liga',days.length+' agenda mendatang · '+qs.length+' season terbuka. Rencana dapat disimpan sebelum pemain mendaftar.',btn('Rencanakan agenda','chooseScheduleMode','',true)+btn(qs.length?'Kelola rencana liga':'Rencanakan liga',qs.length?'cmsLeague':'newLeague')+btn('Simulasi formasi','tacticalBoard'))+item('4. Promosi & rekrutmen',(cfg.admission==='CLOSED'?'Pendaftaran ditutup. Ubah kebijakan sebelum mengundang.':n>=cfg.memberCap?'Kapasitas anggota penuh.':'Siapkan promosi berdasarkan program klub. Pengajuan tetap melalui persetujuan pengurus.'),(routeAllowed('creative')?btn('Buka media & promosi','creatorRoute','creative',true):btn('Buka promosi','recruitment','',true))+(cfg.admission!=='CLOSED'&&n<cfg.memberCap?btn('Kirim undangan pribadi','shareInvite'):'')+btn('Periksa calon anggota','clubSection','members'))+'</section>'}
function recruitmentPanel(){if(!can('OWNER'))throw Error('FORBIDDEN');const m=GBRecruit.snapshot(state,cid,today()),scope=cid,snapshot=state;configPanel('Materi rekrutmen klub','<section class="gb-caption-composer">'+empty('Pilih informasi yang ingin Anda publikasikan. Tidak ada data pemain, transaksi kas atau kode undangan pribadi di caption publik.')+select('Rencana season','recruitSeason',[['','Tidak disertakan'],...m.seasons.map(q=>[q.id,q.name])])+select('Agenda','recruitDay',[['','Tidak disertakan'],...m.days.map(d=>[d.id,d.date+' · '+d.time+' · '+d.venue])])+'<label class="check"><input type="checkbox" id="recruitIdentity" checked> Sertakan deskripsi klub</label><div id="gbRecruitCaptionTools"></div><div id="gbRecruitAITools"></div><label>Caption<textarea id="recruitCaption" rows="12" maxlength="6000"></textarea></label><div id="recruitTargets"></div></section>');const root=$('recruitTargets'),season=$('body').querySelector('[name=recruitSeason]'),day=$('body').querySelector('[name=recruitDay]');const active=()=>root.isConnected&&$('dialog').open&&!leaving&&!busy&&state===snapshot&&cid===scope&&can('OWNER');const editor=$('recruitCaption');let generated='';const source=()=>GBRecruit.caption(m,{seasonId:season.value,dayId:day.value,identity:$('recruitIdentity').checked});const refresh=()=>{if(!active())return;const text=GBShare.protectedCaption(editor.value,m.demo);if(!text){root.textContent='Isi caption untuk membagikan.';return}GBShare.mount(root,{title:'Rekrutmen '+m.club.name,text,privateInvite:m.demo,active})};function draw(){const variants={editorial:()=>GBShare.protectedCaption(GBShare.editorialCaption('recruitment',source()),m.demo),compact:()=>GBShare.protectedCaption(GBShare.editorialCaption('recruitment',source(),'compact'),m.demo)};generated=variants.editorial();editor.value=generated;GBShare.captionTools($('gbRecruitCaptionTools'),editor,{variants,active,onChange:()=>{generated=editor.value;refresh()}});refresh()}function changeSource(){if(editor.value!==generated&&!confirm('Ganti caption dengan informasi pilihan terbaru?'))return;draw()}season.onchange=day.onchange=$('recruitIdentity').onchange=changeSource;editor.oninput=refresh;draw();const brief=GBRecruit.aiBrief(m);if(brief)attachAIProduction($('gbRecruitAITools'),'recruitment.caption',()=>({...brief}),{caption:editor},active,refresh)}
function recruitPoster(){if(!can('OWNER'))throw Error('FORBIDDEN');const m=GBRecruit.snapshot(state,cid,today()),c=m.club,q=m.seasons[0],d=m.days[0],open=c.admission==='OPEN'&&m.available>0;configPanel('Poster rekrutmen','<p>Pratinjau materi promosi. Rencana kegiatan bukan hasil resmi. Gunakan caption rekrutmen untuk tautan pendaftaran.</p><div id="editionImage"></div>');imageEditor($('editionImage'),{kind:'club',name:c.name,scope:sport[c.sport],city:c.city,kicker:open?'REKRUTMEN PEMAIN':c.admission==='INVITE'&&m.available>0?'KEANGGOTAAN UNDANGAN':'PROFIL KLUB',lines:[['Keanggotaan',open?m.available+' slot tersedia':c.admission==='INVITE'&&m.available>0?'Hubungi pengurus':'Pendaftaran belum tersedia','Homebase: '+c.venue],['Program klub',q?q.name:d?d.date+' · '+d.time+' WIB':'Program sedang disiapkan','Rencana, bukan hasil pertandingan']]},cid)}
function clubAdminHub(){
 if(!clubAdminAllowed())return '';
 const c=club(),owner=can('OWNER'),match=can('OWNER','MATCH_ADMIN'),moneyRole=can('OWNER','TREASURER'),pending=members().filter(m=>m.status==='PENDING').length,dues=scoped('dues').filter(d=>!d.paid&&d.amount>0),upcoming=scoped('days').filter(d=>d.date>=today()&&d.status==='OPEN').length;
 const group=(title,desc,actions)=>'<section class="cms-group"><h3>'+E(title)+'</h3><p>'+E(desc)+'</p><div class="actions">'+actions+'</div></section>';
 return '<section class="cms-workspace"><div class="cms-heading"><p class="football-heading">RUANG KERJA KLUB</p><h2>Kelola klub</h2><p>'+E(c.name)+' · '+E(roles[mine().role])+'</p></div><div class="cms-metrics">'+(match?'<div><strong>'+pending+'</strong><small>Pengajuan anggota</small></div><div><strong>'+upcoming+'</strong><small>Agenda terbuka</small></div>':'')+(moneyRole?'<div><strong>'+dues.length+'</strong><small>Iuran belum lunas</small></div>':'')+'</div>'+
 clubReadiness()+(owner?'<details class="gb-task-details gb-owner-setup-details"'+(approved().length<2?' open':'')+'><summary>Persiapan dan pengembangan klub</summary>'+ownerSetup()+'</details>':'')+(match&&approved().length<2?'<div class="workflow-note"><strong>Persiapan pertandingan</strong><p>Semua konfigurasi dan rencana dapat disiapkan sekarang. Undian resmi membutuhkan peserta nyata sesuai jumlah tim.</p></div>':'')+(owner?group('Identitas klub','Nama, kota, lapangan, deskripsi, jersey dan logo.',btn('Edit klub','editClub')+(feature('media')?btn('Ubah logo','clubLogo'):'')+(feature('socialProfiles')?btn('Atur media sosial','clubSocial'):'')+inviteAction()):'')+
 (match?group('Anggota & pengurus',owner?'Kelola keanggotaan, nomor punggung dan ajukan peran pengurus.':'Periksa pengajuan anggota dan skuad klub.',btn('Kelola anggota','clubSection','members',true)+(!owner?inviteAction():'')):'')+roleRequests()+
 (match?group('Jadwal & pertandingan','Kelola absensi, skuad, formasi, skor, hasil dan Open Mabar.',btn('Buat jadwal','chooseScheduleMode','',true)+btn('Kelola jadwal','gotoSchedule')+(feature('sparring')?btn('Sparring','sparring'):'')+btn('Papan taktik','tacticalBoard')):'')+
 (match?group('Liga & season','Atur periode, pendaftaran, kuota dan pertandingan.',btn('Kelola season','clubSection','season',true)+btn('Lihat liga','cmsLeague')):'')+
 (moneyRole?group('Kas & iuran','Catat iuran, penerimaan dan pengeluaran serta koreksi transaksi.',btn('Kelola keuangan','clubSection','finance',true)):'')+
 (owner&&feature('clubSettings')?group('Pengaturan klub','Kapasitas, aturan, pendaftaran, kuota dan nilai bawaan kegiatan.',btn('Edit pengaturan','clubSettings','',true)+(c.settings?.admission!=='CLOSED'?btn('Ganti kode undangan','rotateInvite'):'') ):'')+group('Media & promosi klub','Buat materi rekrutmen, poster dan buletin dari data klub.',(owner?btn('Buat materi rekrutmen','recruitment','',true)+btn('Poster rekrutmen','recruitPoster'):'')+btn('Buletin klub','clubBulletin')+btn('Poster pemain','clubPoster')+(owner&&feature('dynamicCms')?btn('Konten & aset klub','clubCms','',true):''))+
 '</section>';
}
function clubGalleryAvailable(){return originalMode&&!state?.demo&&dashboardActiveClub()&&window.GASBOLA_SUPABASE_PREVIEW?.originalClubGalleryCandidate===true&&typeof window.GasbolaOriginalEntry?.clubGallery==='function'}
function clubGalleryPanel(){
 if(!clubGalleryAvailable())throw Error('FORBIDDEN');
 const scope=cid,snapshot=state,epoch=mediaEpoch,uid=state.profile?.uid;
 openPanel('Galeri klub','<section id="gbGallery"><p role="status">Memuat galeri…</p></section>',true);
 const host=$('gbGallery'),alive=()=>host.isConnected&&$('dialog').open&&!leaving&&cid===scope&&state===snapshot&&state.profile?.uid===uid&&mediaEpoch===epoch&&clubGalleryAvailable();
 let working=false;
 const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
 const call=input=>{if(!alive()||input.op!=='LIST'&&(!dashboardWritable()||!can('OWNER')))throw Error('FORBIDDEN');return window.GasbolaOriginalEntry.clubGallery({clubId:scope,...input})};
 const run=async(input)=>{if(!alive()||working)return;working=true;host.querySelectorAll('button,input').forEach(e=>e.disabled=true);try{const d=await call(input);if(alive())draw(d)}catch{if(alive()){host.replaceChildren(node('p','Data belum terkonfirmasi. Muat ulang galeri sebelum melakukan perubahan lain.'));const b=node('button','Muat ulang');b.type='button';b.onclick=()=>run({op:'LIST'});host.append(b)}}finally{working=false}};
 function draw(d){
  host.replaceChildren(node('p',d.owner?'Foto baru privat. Publikasi memerlukan izin per foto dan profil klub yang terbuka.':'Foto yang telah disetujui untuk publikasi.'));
  if(d.showcase&&window.GASBOLA_SUPABASE_PREVIEW?.originalPublicClubCandidate===true){const link=node('a','Lihat halaman publik klub');link.href='club.html?club='+encodeURIComponent(scope);link.target='_blank';link.rel='noopener noreferrer';host.append(link)}
  if(!d.rows.length)host.append(node('p','Belum ada foto yang tersedia.'));
  if(d.owner&&dashboardWritable()&&can('OWNER')&&d.rows.length<12){
   const form=node('form'),caption=node('input'),file=node('input'),submit=node('button','Simpan foto privat');caption.placeholder='Keterangan foto (opsional)';caption.setAttribute('aria-label','Keterangan foto');caption.maxLength=160;file.type='file';file.accept='image/jpeg,image/png,image/webp';file.required=true;file.setAttribute('aria-label','Pilih foto galeri');submit.type='submit';form.append(caption,file,submit);
   form.onsubmit=async e=>{e.preventDefault();if(!alive()||working||!file.files[0])return;working=true;submit.disabled=true;try{const f=file.files[0];if(f.size>10000000||!['image/jpeg','image/png','image/webp'].includes(f.type))throw Error('INVALID_MEDIA');const image=await createImageBitmap(f);let jpeg;try{if(image.width*image.height>24000000)throw Error('INVALID_MEDIA');const scale=Math.min(1,640/Math.max(image.width,image.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);for(const q of [.78,.6,.4,.25]){jpeg=canvas.toDataURL('image/jpeg',q).split(',')[1];if(jpeg&&atob(jpeg).length<=100000)break}}finally{image.close()}if(!jpeg||atob(jpeg).length>100000)throw Error('INVALID_MEDIA');if(!alive())return;working=false;await run({op:'ADD',id:crypto.randomUUID(),revision:0,caption:caption.value.trim(),jpeg})}catch{if(alive())notice('Foto belum dapat disiapkan. Gunakan gambar JPEG, PNG atau WebP.')}finally{working=false;if(submit.isConnected)submit.disabled=false}};
   host.append(form);
  }
  const grid=node('div');grid.className='gb-club-overview-grid';
  for(const x of d.rows){const card=node('article');card.className='card';const img=node('img');img.src='data:image/jpeg;base64,'+x.jpeg;img.alt=x.caption||'Foto klub';img.loading='lazy';img.style.cssText='width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:12px';card.append(img,node('p',x.caption),node('small',x.published?'Dipublikasikan':'Privat'));
   if(d.owner&&dashboardWritable()&&can('OWNER')){const b=node('button',x.published?'Tarik publikasi':'Setujui publikasi');b.type='button';b.disabled=!x.published;b.onclick=()=>{if(!alive()||working||b.disabled)return;if(confirm(x.published?'Tarik foto dari publikasi?':'Publikasikan foto ini? Pastikan Anda memiliki izin dari semua pihak yang tampil.'))run({op:x.published?'WITHDRAW':'PUBLISH',id:x.id,revision:x.revision})};card.append(b);if(!x.published&&d.showcase)img.decode().then(()=>{if(alive()&&b.isConnected&&!working)b.disabled=false}).catch(()=>{if(alive()&&b.isConnected)b.title='Foto tidak dapat dibaca. Hapus dan unggah ulang.'});if(!x.published){const del=node('button','Hapus foto');del.type='button';del.onclick=()=>{if(confirm('Hapus foto privat ini?'))run({op:'DELETE',id:x.id,revision:x.revision})};card.append(del)}}grid.append(card)
  }host.append(grid);
 }run({op:'LIST'});
}
function clubCoverAvailable(){return originalMode&&feature('clubCover')&&dashboardActiveClub()&&typeof window.GasbolaOriginalEntry?.cover==='function'}
function clubCoverEditable(){return clubCoverAvailable()&&dashboardWritable()&&can('OWNER')}
function clubProfileHeader(c,s){
 const owner=can('OWNER'),writable=dashboardWritable(),verified=c.status==='APPROVED',priv=privateSetupActive(),jerseyEdit=verified&&owner&&originalMode&&feature('jerseyAssets')&&!state.demo;
 const crest=feature('media')?avatar('CLUB',cid,c.name):'<span class="avatar">'+E(String(c.name||'GB').slice(0,2).toUpperCase())+'</span>';
 const controls=owner&&writable?btn('Edit data klub','editClub'):(owner?'<button type="button" disabled title="Penyimpanan identitas belum aktif">Edit data klub</button>':'');
 const logo=owner&&feature('media')&&writable?btn('Ubah logo','clubLogo')+(canSetClubGallery()?btn(c.publicShowcase?'Profil publik · Jadikan privat':'Tampilkan di beranda','setClubGallery',cid):''):'';
 const options=state.myMemberships.filter(workspaceMembership),switchable=options.length>1;
 const picker=switchable?'<select id="activeClub" aria-label="Ganti klub">'+options.map(m=>'<option value="'+E(m.clubId)+'" '+(m.clubId===cid?'selected':'')+'>'+E(state.clubs.find(x=>x.id===m.clubId).name+' · '+(roles[m.role]||m.role))+'</option>').join('')+'</select>':'';
 const coverColor=/^#[0-9a-f]{6}$/i.test(c.jerseyPrimary||'')?c.jerseyPrimary:'#175b37';
 const arrow=switchable?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>':'';
 return '<section class="gb-club-profile gb-club-hub" aria-label="Identitas klub"><div class="gb-club-hero"><div class="gb-club-cover" style="--club-cover-color:'+coverColor+'"'+(clubCoverAvailable()?' data-club-cover="true"':'')+'><img hidden alt="" decoding="async"><span class="gb-cover-status" role="status">'+(clubCoverAvailable()?'Memeriksa sampul klub…':'Belum ada sampul klub')+'</span></div><div class="gb-club-emblem">'+crest+'</div><div class="gb-club-switch-row"><div class="gb-club-switch-card'+(switchable?' is-switchable':'')+'"><div class="gb-club-identity-copy">'+(switchable?'<small>Ganti klub</small>':'')+'<h1>'+E(c.name)+'</h1></div>'+arrow+picker+'</div></div></div><div class="gb-club-hub-body"><div class="gb-club-hub-heading"><span class="gb-club-verification">'+(verified?'✓ Terverifikasi':E(status[c.status]||c.status||'Belum terverifikasi'))+(state.demo?' · DEMO':'')+'</span><div class="gb-club-id">'+btn('Salin ID','copyTeamId',c.id)+'</div></div><div class="gb-club-stats">'+[['Anggota',approved().length],['Kompetisi',s?.competitions??0],['Laga selesai',s?.finished??0]].map(([k,v],i)=>'<div>'+[dashboardIcon('team'),'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M8 3h8v5a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4M12 12v6m-5 3h10"/></svg>','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m12 8 4 3-1.5 4h-5L8 11l4-3Zm0-5v5m9 4-5-1m1 8-2.5-4M7 19l2.5-4M3 12l5-1"/></svg>'][i]+'<strong>'+E(v)+'</strong><span>'+E(k)+'</span></div>').join('')+'</div><div class="gb-club-primary-actions">'+(verified?btn('Bagikan profil klub','shareClub','',true):'<button type="button" disabled title="Publikasi tersedia setelah verifikasi">Bagikan profil klub</button>')+controls+'</div><div class="gb-club-service"></div><div class="gb-club-secondary-actions">'+logo+(clubCoverEditable()?btn('Ubah banner','clubCoverEditor'):'')+btn(jerseyEdit?'Kelola jersey':'Lihat jersey','viewClubJerseys')+(clubGalleryAvailable()?btn('Galeri klub','clubGallery'):'')+(clubCreativeAllowed()?btn('Desain banner klub','creativeDesignStudio','cover'):'')+(priv?'<button type="button" disabled title="Publikasi tersedia setelah verifikasi">Poster klub</button><button type="button" disabled title="Publikasi tersedia setelah verifikasi">Buka buletin klub</button>':btn('Poster klub','clubIdentityPoster')+btn('Buka buletin klub','clubBulletin'))+'</div>'+(owner&&!writable&&!originalMode?'<p class="gb-club-readonly">Edit profil belum tersedia.</p>':'')+'<div class="gb-club-detail-card"><dl><div><dt>Olahraga &amp; kota</dt><dd>'+E([sport[c.sport],c.city].filter(Boolean).join(' · ')||'Belum diatur')+'</dd></div><div><dt>Homebase</dt><dd>'+E(c.venue||'Belum diatur')+'</dd></div><div><dt>Peran Anda</dt><dd>'+E(roles[mine().role]||mine().role)+'</dd></div></dl></div></div></section>'
}
function clubRecordedResults(){
 const result=[];
 for(const c of scoped('comps'))for(const f of c.fixtures||[]){if(f.status!=='FINISHED')continue;const h=c.teams.find(t=>t.id===f.home),a=c.teams.find(t=>t.id===f.away);if(!h||!a)continue;result.push({name:c.name,home:h.label,away:a.label,score:score(f),date:f.date||'',time:f.time||''})}
 for(const d of scoped('days'))if(d.externalResult){result.push({name:'Sparring',home:club().name,away:d.external?.opponent||'Lawan',score:d.externalResult.scoreFor+' : '+d.externalResult.scoreAgainst,date:d.date||'',time:d.time||''})}
 return result.sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
}
function clubRecentActivity(){
 const result=clubRecordedResults(),first=[...result].reverse().find(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.date));
 const journey=first?'<div class="gb-club-result-meta gb-club-milestone" data-club-milestone="first-recorded"><strong>Laga selesai pertama yang tercatat</strong><span>'+E(first.date+' · '+first.name)+'</span></div>':'<p class="gb-club-empty">Jejak pertandingan dibangun dari hasil yang benar-benar tercatat.</p>';
 return '<section class="gb-club-activity"><div class="gb-club-section-head"><h2>Aktivitas terkini</h2>'+btn('Buletin','clubBulletin')+'</div>'+journey+(result.length?'<ul>'+result.slice(0,3).map(m=>'<li><div class="gb-club-result-meta"><strong>'+E(m.name)+'</strong><span>'+E([m.date,m.time?m.time+' WIB':''].filter(Boolean).join(' · '))+'</span></div><div class="gb-club-result-score"><span>'+E(m.home)+'</span><b>'+E(m.score)+'</b><span>'+E(m.away)+'</span></div><small>Hasil pertandingan selesai</small></li>').join('')+'</ul>':'<p class="gb-club-empty">Belum ada hasil pertandingan selesai. Aktivitas akan muncul di sini setelah hasil tercatat.</p>')+'</section>'
}

function team(){if(!cid&&canonicalStarterWorkspace())return startCreatorPage()+card('Keanggotaan saya',membershipCards());if(!cid)return '<h1>Tim</h1>'+card('Klub saya',membershipCards())+card('Gabung atau buat klub',empty('Buat klub sendiri atau gabung klub yang sudah terdaftar.')+'<div class="actions">'+(canCreateClub()?btn('Buat tim','request'):'')+btn('Cari tim','directory')+btn('Kode undangan','joinCode')+'</div>'+clubPicker());
 const c=club(),priv=privateSetupActive(),sections=[['overview','Ringkasan'],['memberships','Keanggotaan saya'],...(clubAdminAllowed()?[['manage','Kelola klub']]:[]),['members','Anggota'],['season','Member season ini'],...(!priv&&revenueCatalog()?[['catalog','Katalog anggota']]:[]),['finance','Kas & iuran']],s=GBCareer.clubSummary(state,cid);if(!sections.some(([id])=>id===clubSection))clubSection='overview';
 const identity=clubProfileHeader(c,s);
 const pendingPanels={overview:()=>'<section class="gb-club-more" aria-label="Informasi dan fasilitas klub"><h2>Informasi klub</h2><div class="gb-club-overview-grid">'+clubOverviewPanel('bio','Biodata & media sosial','Identitas dan kontak',footballBio([['Kota',c.city],['Cabang olahraga',sport[c.sport]],['Homebase',c.venue]])+socialPanel(c.social,can('OWNER'),'club'))+clubOverviewPanel('jerseys','Jersey klub','Jersey utama dan cadangan','<section id="gbClubJerseys">'+jerseyCards(c)+'</section>')+clubOverviewPanel('squad','Komposisi skuad','Belum membuka rekrutmen',squadComposition())+clubOverviewPanel('schedule','Jadwal terdekat','Rencana kegiatan',btn('Lihat jadwal','gotoSchedule'))+'</div></section>',manage:privateCreatorManage,members:()=>card('Anggota klub',empty('Undangan dan rekrutmen tersedia setelah verifikasi.')+btn('Atur kebijakan anggota','clubSettings')),season:()=>seasonCards(),finance:()=>card('Kas & iuran',empty('Transaksi belum tersedia sebelum klub disetujui.')+btn('Konfigurasi iuran & biaya','clubSettings')),memberships:()=>card('Klub saya',membershipCards())};
 return '<div class="gb-club-page" data-club-profile="'+E(cid)+'">'+identity+'<div class="gb-club-subtabs">'+tabButtons(sections,clubSection,'clubSection')+'</div>'+(priv?(pendingPanels[clubSection]||pendingPanels.overview)():({overview:clubOverview,manage:clubAdminAllowed()?clubAdminHub:clubOverview,members:memberPanel,season:seasonPanel,catalog:revenueMemberCard,finance,memberships:()=>card('Klub saya',membershipCards())+card('Gabung klub lain',clubPicker())}[clubSection]||clubOverview)())+'</div>'
}
const squadPositions=[['GK','Kiper'],['DF','Bertahan'],['MF','Tengah'],['FW','Depan']];
function squadPortrait(m){
 if(feature('media')&&!m.playerOnly&&m.id===mine()?.id)return avatar('PROFILE','',m.name);
 if(feature('media')&&feature('clubMemberPhoto')&&!m.playerOnly&&m.photoVisible===true)return avatar('MEMBER_PROFILE',m.id,m.name);
 const initials=String(m.name||'GB').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();
 return '<span class="avatar gb-squad-placeholder" aria-hidden="true">'+E(initials)+'</span>'
}
function hydrateSquadPortraits(root=document){
 if(!feature('media')||!feature('clubMemberPhoto')||leaving)return;
 const epoch=mediaEpoch,scope=cid;
 for(const el of root.querySelectorAll('[data-media-kind="MEMBER_PROFILE"]')){
  if(el.closest('[hidden],details:not([open])')||el.dataset.portraitRequested)continue;
  const id=el.dataset.mediaId;if(!approved().some(m=>m.id===id&&m.photoVisible===true&&!m.playerOnly))continue;
  el.dataset.portraitRequested='1';
  api('media.get',{kind:'MEMBER_PROFILE',subject:id}).then(x=>{if(epoch===mediaEpoch&&scope===cid&&!leaving&&approved().some(m=>m.id===id&&m.photoVisible===true&&!m.playerOnly))applyAvatar(el,x.jpeg)}).catch(()=>{});
 }
}
function squadPhotoSettings(){
 const own=mine(),scope=cid;if(!feature('clubMemberPhoto')||!own||own.status!=='APPROVED'||privateSetupActive())throw Error('FORBIDDEN');
 modal('Foto saya di skuad',empty('Jika diaktifkan, anggota aktif klub ini dapat melihat foto profil Anda. Tidak dipublikasikan ke luar klub. Anda dapat menonaktifkan kembali kapan saja.')+ '<label class="check"><input type="checkbox" name="visible" '+(own.photoVisible===true?'checked':'')+'> Tampilkan foto saya di komposisi skuad</label>',(p,_,r)=>cid===scope?mutate('member.photoVisibility',{clubId:scope,memberId:own.id,visible:p.visible==='on'},r):false);
}
function squadPlayerCard(m){
 const pos=squadPositions.find(x=>x[0]===m.position)?.[1]||'Belum diatur',number=m.jersey!=null?'#'+E(m.jersey):E(m.position||'—');
 return '<button type="button" class="gb-squad-photo-card" data-squad-member="'+E(m.id)+'" data-squad-role="'+E(m.position||'UNSET')+'" data-a="memberProfile" data-id="'+E(m.id)+'" aria-label="'+E('Profil pemain: '+m.name+' · '+pos)+'"><span class="gb-squad-photo">'+squadPortrait(m)+'</span><span class="gb-squad-number">'+number+'</span><span class="gb-squad-name">'+E(m.name)+'</span></button>'
}
function squadEmptySlot(label='Slot kosong'){
 return '<div class="gb-squad-vacant" aria-label="'+E(label)+'"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/></svg><span>'+E(label)+'</span></div>'
}
function squadComposition(){
 const roster=approved().slice().sort((a,b)=>a.name.localeCompare(b.name,'id')||String(a.id).localeCompare(String(b.id))),used=new Set();
 const lines=[['GK','Kiper',1],['FW','Depan',3],['MF','Tengah',3],['DF','Bertahan',4]];
 const pitch='<svg class="gb-squad-pitch-lines" viewBox="0 0 320 400" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#e4f4dc" stroke-width="1.1" opacity=".58"><rect x="8" y="11" width="304" height="378" rx="1"/><path d="M8 200H312M75 11V72H245V11M117 11V33H203V11M75 389V328H245V389M117 389V367H203V389M143 11V2H177V11M143 389V398H177V389"/><circle cx="160" cy="200" r="38"/><circle cx="160" cy="200" r="1.8" fill="#e4f4dc"/><circle cx="160" cy="53" r="1.8" fill="#e4f4dc"/><circle cx="160" cy="347" r="1.8" fill="#e4f4dc"/><path d="M127 72Q160 106 193 72M127 328Q160 294 193 328M8 21Q18 21 18 11M302 11Q302 21 312 21M8 379Q18 379 18 389M302 389Q302 379 312 379"/></g></svg>';
 const rows=lines.map(([key,label,limit])=>{const players=roster.filter(m=>m.position===key).slice(0,limit);players.forEach(m=>used.add(m.id));return '<div class="gb-squad-pitch-row gb-squad-row-'+key.toLowerCase()+'" data-squad-group="'+key+'" role="group" aria-label="'+E(label)+'">'+players.map(squadPlayerCard).join('')+Array.from({length:limit-players.length},()=>squadEmptySlot(key)).join('')+'</div>'}).join('');
 const reserve=roster.filter(m=>!used.has(m.id)),vacant=Math.max(0,4-reserve.length);
 return footballSection('Komposisi skuad','<div class="gb-squad-composition gb-squad-pitch-view"><p class="gb-squad-note">Peta skuad · pratinjau posisi, bukan susunan pertandingan resmi.</p><div class="gb-squad-pitch" aria-label="Komposisi skuad dalam lapangan portrait">'+pitch+rows+'</div><section class="gb-squad-reserve" aria-label="Pemain cadangan"><h3>Pemain Cadangan <small>'+reserve.length+'</small></h3><div class="gb-squad-reserve-grid">'+reserve.map(squadPlayerCard).join('')+Array.from({length:vacant},()=>squadEmptySlot()).join('')+'</div></section><p class="gb-squad-note">'+(roster.length?'Ketuk pemain untuk melihat profil.':'Belum ada pemain aktif. Slot kosong bukan pemain fiktif.')+'</p>'+btn(can('OWNER','MATCH_ADMIN')?'Kelola anggota':'Lihat anggota','clubSection','members')+'</div>')
}
function squadProfileAttributes(perf,position){
 const attrs=GBCareer.attributes(perf),order=position==='GK'?['SAVE','WIN','MOTM','AST','GOL','G+A']:position==='DF'?['WIN','MOTM','SAVE','AST','GOL','G+A']:position==='MF'?['AST','G+A','WIN','MOTM','GOL','SAVE']:['GOL','G+A','AST','MOTM','WIN','SAVE'];
 const sorted=order.map(key=>attrs.find(x=>x.short===key)).filter(Boolean);
 return '<p class="gb-squad-note">Persentase laga dengan kontribusi tercatat, bukan rating kemampuan.</p><div class="demo-skill-list">'+sorted.map(x=>'<div><span>'+E(x.label)+'</span><strong>'+E(x.value===null?'—':x.value+'%')+'</strong>'+(x.value===null?'<small data-no-data>Belum ada data</small>':'<progress aria-label="'+E(x.label)+'" value="'+E(x.value)+'" max="100"></progress>')+'</div>').join('')+'</div>'
}
function jerseyCards(c){
 const demo=state.demo===true,available=originalMode&&!demo&&feature('jerseyAssets')&&dashboardActiveClub(),edit=available&&can('OWNER');
 const shirt='<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="m19 8 8-4 5 5 5-5 8 4 14 13-10 10-7-7v35H22V24l-7 7L5 21Z"/><path d="m27 4 5 10 5-10"/></svg>';
 return '<div class="gb-jersey-grid">'+[['primary','Jersey utama',c.jerseyPrimary],['secondary','Jersey cadangan',c.jerseySecondary]].map(([slot,label,color])=>'<article class="gb-jersey-card" data-jersey-slot="'+slot+'"><div class="gb-jersey-art"><div class="gb-jersey-placeholder" '+(demo?'hidden':'')+'>'+shirt+'</div><img alt="'+E(label)+(demo?' — desain contoh':'')+'" '+(demo?'src="assets/demo/jersey-'+slot+'.webp" width="200" height="250"':'hidden')+'></div><h3>'+E(label)+'</h3>'+'<div class="gb-jersey-color"><span style="background:'+(/^#[0-9a-f]{6}$/i.test(color||'')?color:'#dfe8df')+'"></span><small>'+(/^#[0-9a-f]{6}$/i.test(color||'')?'Warna klub':'Warna belum diatur')+'</small></div>'+'<p class="gb-jersey-status" role="status">'+(available?'Memeriksa aset…':demo?'Desain contoh · DEMO':'Aset belum tersedia')+'</p>'+(edit?'<input type="file" class="gb-jersey-file" accept="image/jpeg,image/png,image/webp" hidden><div class="gb-jersey-actions"><button type="button" data-jersey-upload disabled>Unggah jersey</button><button type="button" data-jersey-delete hidden>Hapus</button></div>':'')+(available?'<button type="button" data-jersey-retry hidden>Muat ulang aset</button>':'')+'</article>').join('')+'</div>';
}
async function prepareJerseyImage(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>5*1024*1024)throw Error('Pilih PNG, JPG atau WebP maksimal 5 MB.');
 const url=URL.createObjectURL(file);
 try{const image=new Image();image.src=url;await image.decode();const w=image.naturalWidth,h=image.naturalHeight;if(!w||!h||w*h>20000000)throw Error('Resolusi gambar terlalu besar.');const scale=Math.min(1,1024/Math.max(w,h)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);for(const quality of [.92,.82,.72,.6]){const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));if(blob?.type==='image/webp'&&blob.size>=20&&blob.size<=1572864)return blob}throw Error('Gambar tidak dapat diproses. Pilih aset lain.')}finally{URL.revokeObjectURL(url)}
}
function hydrateJerseys(){
 if(!originalMode||!feature('jerseyAssets')||!dashboardActiveClub()||leaving)return;
 const scope=cid,epoch=mediaEpoch,bridge=window.GasbolaOriginalEntry;
 for(const card of $('screen').querySelectorAll('[data-jersey-slot]')){
  if(card.dataset.ready||card.closest('details:not([open])'))continue;card.dataset.ready='1';
  const slot=card.dataset.jerseySlot,img=card.querySelector('img'),placeholder=card.querySelector('.gb-jersey-placeholder'),status=card.querySelector('.gb-jersey-status'),file=card.querySelector('.gb-jersey-file'),upload=card.querySelector('[data-jersey-upload]'),remove=card.querySelector('[data-jersey-delete]'),retry=card.querySelector('[data-jersey-retry]');
  let working=false;
  const alive=()=>card.isConnected&&!leaving&&scope===cid&&epoch===mediaEpoch;
  function lock(on){working=on;if(upload)upload.disabled=on;if(remove)remove.disabled=on;if(retry)retry.disabled=on}
  async function display(blob,message){if(!alive())return;if(blob){const url=URL.createObjectURL(blob);try{const test=new Image();test.src=url;await test.decode();if(!alive())return;img.src=url;await img.decode();if(!alive())return;img.hidden=false;placeholder.hidden=true}finally{URL.revokeObjectURL(url)}}else{img.hidden=true;img.removeAttribute('src');placeholder.hidden=false}if(!alive())return;status.textContent=message||(blob?'Aset tersimpan':'Belum ada aset');if(upload)upload.textContent=blob?'Ganti aset':'Unggah jersey';if(remove)remove.hidden=!blob;retry.hidden=true}
  async function refresh(){if(working||!alive())return;lock(true);status.textContent='Memeriksa aset…';try{await display(await bridge.jersey(scope,slot,'read'))}catch{if(alive()){status.textContent='Aset belum dapat dimuat.';retry.hidden=false;if(remove)remove.hidden=true}}finally{if(alive())lock(false)}}
  retry.onclick=refresh;
  if(upload&&file){upload.onclick=()=>{if(!working&&alive())file.click()};file.onchange=async()=>{const chosen=file.files?.[0];file.value='';if(!chosen||working||!alive())return;lock(true);status.textContent='Menyiapkan gambar…';try{const blob=await prepareJerseyImage(chosen);if(!alive())return;status.textContent='Mengunggah jersey…';const saved=await bridge.jersey(scope,slot,'save',blob);if(!saved)throw Error('MEDIA_SAVE_NOT_VERIFIED');await display(saved,'Aset tersimpan')}catch(e){if(alive()){status.textContent=/^[A-Z_]+$/.test(e.message)?'Upload belum terkonfirmasi. Muat ulang aset sebelum mencoba lagi.':e.message;retry.hidden=false}}finally{if(alive())lock(false)}}}
  if(remove)remove.onclick=async()=>{if(working||!alive()||!confirm('Hapus aset jersey ini? Warna jersey klub tetap tersimpan.'))return;lock(true);status.textContent='Menghapus aset…';try{await bridge.jersey(scope,slot,'remove');await display(null,'Belum ada aset')}catch{if(alive()){status.textContent='Penghapusan belum terkonfirmasi. Muat ulang aset.';retry.hidden=false}}finally{if(alive())lock(false)}};
  refresh();
 }
}

document.addEventListener('toggle',e=>{if(!e.target.matches?.('.gb-club-overview-panel[open]')||!state||leaving)return;if(e.target.dataset.clubPanel==='jerseys')hydrateJerseys();if(e.target.dataset.clubPanel==='squad')hydrateSquadPortraits(e.target)},true);

async function displayClubCover(img,blob,alive){
 if(!alive())return;
 const message=img.parentElement.querySelector('.gb-cover-status');
 if(!blob){
  img.hidden=true;
  img.removeAttribute('src');
  img.alt='';
  if(message)message.textContent='Belum ada sampul klub';
  return;
 }
 const url=URL.createObjectURL(blob);
 try{
  const probe=new Image();
  probe.src=url;
  await probe.decode();
  if(!alive())return;
  img.src=url;
  await img.decode();
  if(!alive())return;
  img.alt='Banner klub';
  img.hidden=false;
  if(message)message.textContent='';
 }finally{URL.revokeObjectURL(url)}
}
function hydrateClubCover(){
 if(!clubCoverAvailable()||leaving)return;
 const root=$('screen').querySelector('[data-club-cover]'),scope=cid,epoch=mediaEpoch,snapshot=state;
 if(!root||root.dataset.ready)return;
 root.dataset.ready='true';
 const alive=()=>root.isConnected&&!leaving&&cid===scope&&mediaEpoch===epoch&&state===snapshot&&root.dataset.ready==='true';
 window.GasbolaOriginalEntry.cover(scope,'read')
  .then(blob=>displayClubCover(root.querySelector('img'),blob,alive))
  .catch(()=>{if(alive())root.querySelector('.gb-cover-status').textContent='Sampul belum dapat dimuat.'});
}
function clubCoverEditor(){
 if(!clubCoverEditable())throw Error('FORBIDDEN');
 const scope=cid,epoch=mediaEpoch,snapshot=state;
 configPanel('Banner klub','<section><p>Banner ini privat untuk anggota klub. Gunakan gambar lebar; foto ditampilkan dengan pemotongan responsif.</p><div class="gb-club-cover"><img id="gbCoverPreview" hidden alt="" decoding="async"></div><p id="gbCoverStatus" role="status">Memeriksa banner tersimpan…</p><input id="gbCoverFile" type="file" accept="image/jpeg,image/png,image/webp" hidden><div class="actions"><button type="button" id="gbCoverUpload" disabled>Unggah banner</button><button type="button" id="gbCoverRemove" hidden>Hapus banner</button><button type="button" id="gbCoverRetry" hidden>Muat ulang</button></div></section>');
 const preview=$('gbCoverPreview'),status=$('gbCoverStatus'),file=$('gbCoverFile'),upload=$('gbCoverUpload'),remove=$('gbCoverRemove'),retry=$('gbCoverRetry');
 const alive=()=>preview.isConnected&&$('dialog').open&&!leaving&&cid===scope&&mediaEpoch===epoch&&state===snapshot&&clubCoverEditable();
 const bridge=window.GasbolaOriginalEntry;let working=false,known=false,exists=false;
 const lock=on=>{working=on;upload.disabled=on||!known;remove.disabled=on||!known;retry.disabled=on};
 async function show(blob){await displayClubCover(preview,blob,alive);if(!alive())return;known=true;exists=!!blob;status.textContent=blob?'Banner tersimpan':'Belum ada banner khusus';upload.textContent=blob?'Ganti banner':'Unggah banner';remove.hidden=!blob;retry.hidden=true;
 const header=$('screen').querySelector('[data-club-cover]');if(header){header.dataset.ready='updated';await displayClubCover(header.querySelector('img'),blob,alive)}}
 async function refresh(){if(working||!alive())return;known=false;lock(true);try{await show(await bridge.cover(scope,'read'))}catch{if(alive()){status.textContent='Banner belum dapat dimuat. Coba muat ulang.';retry.hidden=false}}finally{if(alive())lock(false)}}
 retry.onclick=refresh;upload.onclick=()=>{if(alive()&&!working&&known)file.click()};
 file.onchange=async()=>{const chosen=file.files?.[0];file.value='';if(!chosen||!alive()||working||!known||exists&&!confirm('Ganti banner klub yang tersimpan?'))return;known=false;lock(true);status.textContent='Menyiapkan gambar…';try{const blob=await prepareJerseyImage(chosen);if(!alive())return;status.textContent='Menyimpan banner…';const saved=await bridge.cover(scope,'save',blob);if(!saved)throw Error('MEDIA_SAVE_NOT_VERIFIED');await show(saved)}catch{if(alive()){status.textContent='Banner belum terkonfirmasi tersimpan. Muat ulang sebelum mencoba lagi.';retry.hidden=false}}finally{if(alive())lock(false)}};
 remove.onclick=async()=>{if(!alive()||working||!known||!exists||!confirm('Hapus banner khusus klub ini?'))return;known=false;lock(true);try{await bridge.cover(scope,'remove');await show(null)}catch{if(alive()){status.textContent='Penghapusan belum terkonfirmasi. Muat ulang banner.';retry.hidden=false}}finally{if(alive())lock(false)}};
 refresh();
}

function clubOverviewPanel(id,title,subtitle,content){
 return '<details name="gb-club-profile-details" class="gb-club-overview-panel" data-club-panel="'+E(id)+'"><summary><span class="gb-club-panel-copy"><strong>'+E(title)+'</strong><small>'+E(subtitle)+'</small></span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><div class="gb-club-panel-content">'+content+'</div></details>'
}
function clubOverview(){
 const c=club(),pending=members().filter(m=>m.status==='PENDING').length,upcoming=dashboardNextAgenda(),unpaid=scoped('dues').filter(d=>d.memberId===mine().id&&!d.paid&&d.amount>0).reduce((n,d)=>n+dueRemaining(d),0);
 const panel=clubOverviewPanel;
 const info=canonicalCommerceLink()+footballBio([['Kota',c.city],['Cabang olahraga',sport[c.sport]],['Homebase',c.venue],['Pendaftaran',c.settings?.admission==='CLOSED'?'Ditutup':c.settings?.admission==='INVITE'?'Undangan':c.settings?.admission==='OPEN'?'Terbuka':'Belum tercatat']])+(c.caption?empty(c.caption):'')+(c.settings?.rules?footballSection('Aturan klub','<p style="white-space:pre-wrap">'+E(c.settings.rules)+'</p>'):'')+socialPanel(c.social,can('OWNER'),'club');
 const jersey='<section id="gbClubJerseys" class="gb-club-jerseys" aria-label="Jersey klub">'+jerseyCards(c)+'</section>';
 const identity=mine().status==='APPROVED'?panel('identity','Identitas saya','Posisi, nomor punggung dan poster',footballBio([['Posisi',mine().position],['Nomor punggung',mine().jersey?'#'+mine().jersey:'Belum diatur']])+'<div class="actions">'+(feature('clubPlayerIdentity')?btn('Identitas di klub','memberIdentity',c.id+'|'+mine().id):'')+(feature('clubMemberPhoto')?btn('Privasi foto skuad','squadPhotoSettings'):'')+btn('Poster pemain','clubPoster')+'</div>'):'';
 const manage=can('OWNER')?panel('manage','Pengelolaan klub','Ruang pengurus dan rekrutmen',btn('Buka ruang pengurus','cmsOpen','',true)+btn('Materi rekrutmen','recruitment')):'';
 const schedule=panel('schedule','Jadwal terdekat',upcoming?[upcoming.date,upcoming.time+' WIB'].join(' · '):'Belum ada jadwal berikutnya',upcoming?empty(upcoming.date+' · '+upcoming.time+' WIB · '+upcoming.venue)+btn('Lihat jadwal','gotoSchedule'):empty('Belum ada jadwal berikutnya.')+(can('OWNER','MATCH_ADMIN')?btn('Buat jadwal','chooseScheduleMode','',true):''));
 const admin=panel('admin','Administrasi klub','Keanggotaan dan iuran',footballBio([...(clubAdminAllowed()?[['Pengajuan anggota',pending]]:[]),['Iuran saya',money(unpaid)]])+'<div class="actions">'+(!can('OWNER')?inviteAction():'')+btn('Kas & iuran klub','clubSection','finance')+'</div>');
 const published=cmsPublished(),news=(state.content?.docs||[]).filter(d=>d.clubId===cid&&d.published);
 return clubRecentActivity()+GBProPerformance.clubHtml(state,cid)+'<section class="gb-club-more" aria-label="Informasi dan fasilitas klub"><h2>Informasi klub</h2><div class="gb-club-overview-grid">'+panel('bio','Biodata & media sosial','Identitas, peraturan dan kontak',info)+panel('jerseys','Jersey klub','Jersey utama dan cadangan',jersey)+panel('squad','Komposisi skuad',approved().length+' pemain aktif',squadComposition())+schedule+identity+manage+admin+(published?panel('published','Pengumuman klub',String(news[0]?.published?.title||'Informasi terbaru'),published):'')+'</div></section>'
}
function memberActionMenu(actions){return actions?'<details class="gb-member-action-menu" style="position:relative;flex:0 0 auto;margin-left:auto"><summary aria-label="Tindakan pemain" style="list-style:none;cursor:pointer;min-width:44px;min-height:44px;display:grid;place-items:center;font-size:24px">⋮</summary><div class="card" style="position:absolute;right:0;top:100%;z-index:30;width:max-content;max-width:240px;display:grid;gap:6px;padding:8px;margin:0">'+actions+'</div></details>':''}
document.addEventListener('click',e=>{const current=e.target.closest('.gb-member-action-menu');document.querySelectorAll('.gb-member-action-menu[open]').forEach(d=>{if(d!==current||e.target.closest('[data-a]'))d.open=false})},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const d=document.activeElement?.closest('.gb-member-action-menu[open]');if(d){d.open=false;d.querySelector('summary').focus()}}});
function memberRows(){const q=memberSearch.trim().toLocaleLowerCase('id-ID');return pageList(members().filter(m=>(memberFilter==='ALL'||m.status===memberFilter)&&(!q||[m.name,m.position,m.jersey,roles[m.role]].some(v=>String(v??'').toLocaleLowerCase('id-ID').includes(q)))).sort((a,b)=>Number(b.status==='PENDING')-Number(a.status==='PENDING')||a.name.localeCompare(b.name,'id')).map(m=>row(m.name,(m.playerOnly?'Pemain tanpa akun':roles[m.role]||m.role)+' · '+m.position+(m.jersey?' · #'+m.jersey:'')+' · '+(status[m.status]||m.status),memberActionMenu((m.status==='APPROVED'?btn('Profil pemain','memberProfile',m.id):'')+(feature('clubPlayerIdentity')&&can('OWNER')&&['PENDING','APPROVED'].includes(m.status)?btn('Edit pemain','memberIdentity',m.clubId+'|'+m.id):'')+(m.status==='PENDING'&&can('OWNER','MATCH_ADMIN')?btn('Terima','acceptMember',m.id,true)+btn('Tolak','rejectMember',m.id):m.status==='APPROVED'&&!m.playerOnly&&m.role!=='OWNER'&&can('OWNER')?btn('Atur peran','role',m.id)+(feature('clubOps')?btn('Nonaktifkan','memberOff',m.id):''):m.status==='INACTIVE'&&!m.playerOnly&&can('OWNER')&&feature('clubOps')?btn('Aktifkan','memberOn',m.id):'')+(m.playerOnly&&rosterLifecycleAllowed()?(m.status==='APPROVED'?btn('Perbaiki nama','rosterRename',m.id)+btn('Hapus pemain','rosterOff',m.id):m.status==='INACTIVE'?btn('Aktifkan kembali','rosterOn',m.id):''):'')))))||empty('Tidak ada anggota yang sesuai.')}
function memberPanel(){const active=members().filter(m=>m.status==='APPROVED').length,pending=members().filter(m=>m.status==='PENDING').length;const recruitment=can('OWNER')&&!privateSetupActive()&&club()?.status==='APPROVED'?(()=>{const m=GBRecruit.snapshot(state,cid,today()),summary=GBRecruit.admissionSummary(m);return '<div class="gb-task-guide"><strong>'+E(summary.label)+'</strong><p>'+E(summary.description)+'</p><div class="actions">'+(feature('clubSettings')?btn('Atur penerimaan','clubSettings'):'')+btn('Materi rekrutmen','recruitment')+btn('Poster rekrutmen','recruitPoster')+'</div></div>'})():'';return card('Anggota klub','<div class="gb-task-guide"><strong>'+E(pending?pending+' pengajuan perlu diperiksa':active+' anggota aktif')+'</strong><p>'+E(pending?'Periksa pengajuan terlebih dahulu atau cari pemain yang sudah terdaftar.':'Cari pemain untuk membuka profil atau mengelola keanggotaannya.')+'</p></div>' +recruitment+inviteAction()+(directRosterAllowed()?'<div class="actions">'+btn('Tambah pemain tanpa akun','rosterDirectAdd','',true)+'</div>':'')+'<label>Cari anggota<input id="memberSearch" type="search" value="'+E(memberSearch)+'" placeholder="Nama, posisi, nomor punggung"></label>'+tabButtons([['ALL','Semua'],['PENDING','Pengajuan'],['APPROVED','Aktif'],['INACTIVE','Nonaktif'],['REJECTED','Ditolak']],memberFilter,'memberFilter')+'<div id="memberRows">'+memberRows()+'</div>')}
function seasonEditable(q){return !q.archivedAt&&!q.cancelledAt&&feature('seasonManagement')&&can('OWNER','MATCH_ADMIN')&&today()<=q.end&&!scoped('comps').some(c=>c.seasonId===q.id)}
function rosterScopeEnabled(){return feature('persistentClubRosterCreate')&&Array.isArray(state?.features?.persistentClubRosterClubIds)&&state.features.persistentClubRosterClubIds.includes(cid)}
function directRosterAllowed(){return originalMode&&dashboardWritable()&&rosterScopeEnabled()&&!privateSetupActive()&&club()?.status==='APPROVED'&&can('OWNER','MATCH_ADMIN')}
function rosterNameKey(name){return String(name||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('id-ID')}
function rosterExactMatches(name){const key=rosterNameKey(name);return key?members().filter(m=>rosterNameKey(m.playerName||m.name)===key):[]}
function rosterConfirmNewIdentity(name){return !rosterExactMatches(name).length||confirm('Nama ini sudah ada pada roster klub. Tambah identitas baru hanya jika benar-benar orang berbeda. Lanjutkan?')}
function rosterDirectAdd(){if(!directRosterAllowed())throw Error('FORBIDDEN');const scope=cid,matching=rosterExactMatches;configForm('Tambah pemain tanpa akun',empty('Simpan pemain langsung ke roster klub. Pemain bisa dipilih pada agenda dan liga berikutnya tanpa membuat akun atau menandai hadir sekarang.')+field('Nama pemain','name','','text','minlength="1" maxlength="60"')+settingsSelect('Posisi awal','position','FW',positions)+'<div id="gbRosterNameMatches" aria-live="polite"></div>',async(p,_,r)=>{if(cid!==scope||!directRosterAllowed())throw Error('FORBIDDEN');const name=String(p.name||'').trim().replace(/\s+/g,' ');if(!name||name.length>60)throw Error('INVALID_INPUT');if(!rosterConfirmNewIdentity(name))return false;const ok=await mutate('roster.add',{name,position:p.position},r);if(ok&&cid===scope){memberSearch=name;memberFilter='ALL';render()}return ok});const form=$('form'),input=form.elements.name,save=form.querySelector('[type=submit]');const update=()=>{const name=input.value.trim(),same=name?matching(name):[];save.disabled=!name;$('gbRosterNameMatches').innerHTML=same.length?'<p>Nama yang sama sudah terdaftar. Gunakan pemain lama jika orangnya sama. Pemain nonaktif dapat dipulihkan oleh Owner.</p>'+same.map(m=>row(m.name,(status[m.status]||m.status)+' · '+m.position)).join(''):''};input.addEventListener('input',update);update()}
function rosterLifecycleAllowed(){return feature('persistentClubRosterLifecycle')&&rosterScopeEnabled()&&can('OWNER')}
function rosterRename(id){const m=members().find(x=>x.id===id&&x.playerOnly&&x.status==='APPROVED');if(!m||!rosterLifecycleAllowed())throw Error('FORBIDDEN');const scope=cid;modal('Perbaiki nama pemain',empty('Kode pemain dan seluruh riwayat pertandingan tetap sama.')+field('Nama pemain','name',m.playerName,'text','minlength="1" maxlength="60"'),(p,_,r)=>cid===scope&&rosterLifecycleAllowed()?mutate('roster.rename',{memberId:id,name:p.name},r):false)}
function rosterStatus(id,active){const m=members().find(x=>x.id===id&&x.playerOnly&&x.status===(active?'INACTIVE':'APPROVED'));if(!m||!rosterLifecycleAllowed())throw Error('FORBIDDEN');const scope=cid;modal(active?'Aktifkan kembali pemain':'Hapus pemain',empty(active?'Pemain kembali tersedia untuk jadwal baru. Riwayat lama tetap tersimpan.':'Pemain dihapus dari daftar aktif, bukan dari riwayat klub. Pemain tidak lagi dipilih untuk jadwal baru. Kehadiran mendatang yang masih terbuka dan peserta liga yang belum dijadwalkan akan dibatalkan. Riwayat hasil tetap tersimpan.')+field('Alasan','reason',active?'Aktif kembali':'Tidak aktif lagi','text','minlength="3" maxlength="180"'),(p,_,r)=>cid===scope&&rosterLifecycleAllowed()?mutate('roster.status',{memberId:id,active,reason:p.reason},r):false)}
function rosterSeasonAllowed(q){return feature('persistentClubRoster')&&q?.clubId===cid&&dashboardWritable()&&seasonEditable(q)&&!privateSetupActive()}
function seasonRosterCapacityBlock(q,position){
 if(q.entries.length>=q.cap)return 'Kuota peserta penuh.';
 if(q.goalkeeperCap!=null){const gk=q.entries.filter(e=>e.position==='GK').length;if(position==='GK'?gk>=q.goalkeeperCap:q.entries.length-gk>=q.cap-q.goalkeeperCap)return 'Kuota posisi penuh.'}
 return '';
}
function seasonRosterMemberBlock(q,m){
 if(m.status!=='APPROVED')return 'Nonaktif';
 if(q.entries.some(e=>e.memberId===m.id))return 'Sudah terdaftar';
 if((q.absences||[]).some(e=>e.memberId===m.id))return 'Berhalangan';
 return seasonRosterCapacityBlock(q,m.position);
}
function rosterSeasonPanel(id){
 const q=find('seasons',id),scope=cid;if(!rosterSeasonAllowed(q))throw Error('FORBIDDEN');const create=rosterScopeEnabled();
 modal('Isi peserta liga',empty('Cari pemain klub atau tambahkan pemain baru tanpa akun.')+field('Cari atau masukkan nama','name','','text','minlength="1" maxlength="60"')+'<div id="rosterSeasonMatches" aria-live="polite"></div>'+(create?select('Posisi pemain baru','position',positions):''),async(p,_,r)=>{
  const current=find('seasons',id);if(cid!==scope||!rosterSeasonAllowed(current)||!rosterScopeEnabled())throw Error('FORBIDDEN');
  const name=String(p.name||'').trim().replace(/\s+/g,' ');if(!name||name.length>60)throw Error('INVALID_INPUT');if(!positions.some(x=>x[0]===p.position))throw Error('INVALID_INPUT');
  const blocked=seasonRosterCapacityBlock(current,p.position);if(blocked)throw Error(blocked);if(!rosterConfirmNewIdentity(name))return false;
  if(await mutate('roster.add',{name,position:p.position,seasonId:id},r)&&cid===scope)rosterSeasonPanel(id);return false;
 });
 const form=$('form'),input=form.elements.name,save=form.querySelector('button[type=submit]');if(create)form.elements.position.value='FW';save.hidden=!create;save.textContent='Tambah pemain baru ke liga';
 const update=()=>{
  const term=rosterNameKey(input.value),current=find('seasons',id);if(cid!==scope||!rosterSeasonAllowed(current)){save.disabled=true;$('rosterSeasonMatches').textContent='Daftar peserta berubah. Buka ulang formulir.';return}
  const blocked=create?seasonRosterCapacityBlock(current,form.elements.position.value):'';save.disabled=!term||!create||!!blocked;
  const inactive=term?rosterExactMatches(input.value).filter(m=>m.status==='INACTIVE'):[],ms=approved().filter(m=>!term||rosterNameKey(m.name).includes(term)||rosterNameKey(m.playerName).includes(term));
  $('rosterSeasonMatches').innerHTML=(blocked?empty(blocked):'')+(inactive.length?empty('Nama pemain nonaktif juga ditemukan. Owner dapat memulihkannya dari roster klub.')+inactive.map(m=>row(m.name,'Nonaktif · '+m.position)).join(''):'')+(ms.length?pageList(ms.map(m=>{const reason=seasonRosterMemberBlock(current,m);return row(m.name,m.position+(reason?' · '+reason:''),reason?'':btn('Pilih pemain','rosterSeasonSelect',id+'|'+m.id,true))})):empty('Tidak ada pemain aktif yang cocok.'));
 };
 input.addEventListener('input',update);if(create)form.elements.position.addEventListener('change',update);update();
}
function bulkRosterNames(raw,existing){
 const names=String(raw||'').split(/\r?\n/).map(n=>n.trim().replace(/\s+/g,' ')).filter(Boolean),key=n=>n.normalize('NFKC').toLocaleLowerCase('id-ID'),seen=new Set(existing.map(key));
 if(names.length>40)throw Error('Maksimal 40 nama baru sekaligus.');
 for(const n of names){if(n.length>60||/[\u0000-\u001f\u007f]/.test(n))throw Error('Nama harus 1–60 karakter.');if(seen.has(key(n)))throw Error('Nama sudah ada atau berulang: '+n+'. Pilih pemain klub yang sudah terdaftar dari daftar.');seen.add(key(n))}
 return names;
}
function bulkRosterEligible(kind,q){
 return originalMode&&dashboardWritable()&&!!q&&q.clubId===cid&&(kind==='S'?rosterSeasonAllowed(q):kind==='D'&&rosterAttendanceAllowed(q));
}
function bulkRosterCandidates(kind,q){
 return approved().filter(m=>kind==='S'?!q.entries.some(e=>e.memberId===m.id)&&!(q.absences||[]).some(e=>e.memberId===m.id):!state.attendance.some(a=>a.clubId===cid&&a.dayId===q.id&&a.memberId===m.id&&['PRESENT','WAITING'].includes(a.status)));
}
function bulkRosterPanel(id){
 const [kind,uid]=id.split('|'),scope=cid,lookup=()=>find(kind==='S'?'seasons':'days',uid),q=lookup();
 if(!bulkRosterEligible(kind,q))throw Error('FORBIDDEN');
 const create=rosterScopeEnabled(),candidates=bulkRosterCandidates(kind,q);
 const rows=candidates.map(m=>'<label class="check"><input type="checkbox" name="existing" value="'+E(m.id)+'">'+E(m.name+' · '+m.position)+'</label>').join('');
 openPanel('Isi pemain sekaligus','<form id="gbBulkRoster"><p>Pilih pemain klub yang sudah ada. '+(create?'Tambahkan nama pemain nyata lainnya, satu nama per baris. Pemain baru akan masuk ke daftar pemain klub. Akun tidak diperlukan.':'')+'</p>'+(rows?'<h3>Pemain klub</h3><label class="check"><input id="gbBulkAll" type="checkbox">Pilih semua pemain tersedia</label><div class="gb-bulk-roster-list">'+rows+'</div>':empty('Tidak ada pemain klub yang tersedia untuk ditambahkan.'))+(create?'<h3>Pemain baru</h3><label>Nama pemain<textarea name="names" rows="6" maxlength="2600" placeholder="Satu nama per baris"></textarea></label>'+settingsSelect('Posisi awal pemain baru','position','FW',positions):'')+'<p class="muted">Setiap pemain disimpan secara berurutan. Jika ada kegagalan, proses berhenti; pemain yang sudah tersimpan tetap aman.</p><p id="gbBulkStatus" role="status" aria-live="polite"></p><button type="submit" class="primary full">Simpan pemain terpilih</button></form>');
 const form=$('gbBulkRoster'),all=$('gbBulkAll'),status=$('gbBulkStatus'),button=form.querySelector('[type=submit]');
 if(all)all.onchange=()=>form.querySelectorAll('[name=existing]').forEach(el=>el.checked=all.checked);
 let submitted=false;
 form.onsubmit=async e=>{
  e.preventDefault();if(submitted||busy)return;
  let jobs;try{
   const current=lookup();if(cid!==scope||!bulkRosterEligible(kind,current))throw Error('FORBIDDEN');
   const fd=new FormData(form),ids=[...new Set(fd.getAll('existing'))],allowed=new Set(bulkRosterCandidates(kind,current).map(m=>m.id)),names=bulkRosterNames(fd.get('names'),members().map(m=>m.playerName||m.name));
   if(ids.some(mid=>!allowed.has(mid))||names.length&&(!create||!rosterScopeEnabled()))throw Error('Daftar pemain berubah. Buka ulang formulir.');
   if(ids.length+names.length===0)throw Error('Pilih atau masukkan minimal satu pemain.');
   if(ids.length+names.length>100)throw Error('Maksimal 100 pemain per pengisian.');
   if(kind==='S'&&current.entries.length+ids.length+names.length>current.cap)throw Error('Jumlah pemain melebihi kuota liga.');
   const position=String(fd.get('position')||'FW');if(names.length&&!positions.some(p=>p[0]===position))throw Error('Posisi tidak valid.');
   jobs=[...ids.map(memberId=>({action:kind==='S'?'season.add':'day.adminRsvp',payload:kind==='S'?{seasonId:uid,memberId,reason:'Dipilih pengurus liga'}:{dayId:uid,memberId,status:'PRESENT',reason:'Kehadiran dipilih pengurus'},label:mname(memberId)})),...names.map(name=>({action:'roster.add',payload:{name,position,...(kind==='S'?{seasonId:uid}:{dayId:uid})},label:name}))];
  }catch(err){status.textContent=err.message;return}
  submitted=true;form.querySelectorAll('input,textarea,select,button').forEach(el=>el.disabled=true);
  let done=0;for(const job of jobs){
   if(!form.isConnected||!$('dialog').open||cid!==scope||leaving||!bulkRosterEligible(kind,lookup())||(job.action==='roster.add'&&!rosterScopeEnabled()))break;
   status.textContent='Menyimpan '+(done+1)+' dari '+jobs.length+' pemain…';
   if(!await mutate(job.action,{...job.payload,clubId:scope}))break;
   done++;
  }
  if(!form.isConnected)return;
  status.textContent=done===jobs.length?done+' pemain berhasil disimpan. Tutup untuk melanjutkan persiapan pertandingan.':done+' dari '+jobs.length+' pemain tersimpan. Proses dihentikan. Tutup, segarkan data, lalu pilih hanya pemain yang belum tersimpan; jangan ulangi seluruh daftar.';
  button.type='button';button.disabled=false;button.textContent=done===jobs.length?'Selesai':'Tutup & periksa daftar';button.onclick=()=>{if(!busy)$('dialog').close()};
 };
}
function rosterSeasonSelect(id){const [qid,mid]=id.split('|'),q=find('seasons',qid),m=approved().find(m=>m.id===mid);if(!rosterSeasonAllowed(q)||!m)throw Error('FORBIDDEN');const blocked=seasonRosterMemberBlock(q,m);if(blocked)throw Error(blocked);const scope=cid;mutate('season.add',{seasonId:qid,memberId:mid,reason:'Dipilih pengurus liga'}).then(ok=>{if(ok&&cid===scope)rosterSeasonPanel(qid)})}
function seasonAdminRows(q){const edit=seasonEditable(q),abs=q.absences||[];return (edit?btn('Tambah member season','seasonAdd',q.id,true)+(rosterSeasonAllowed(q)?btn('Isi peserta liga','rosterSeason',q.id,true):''):'')+pageList(q.entries.map(x=>row(mname(x.memberId),'Peserta '+x.order+' · '+(x.position||'')+(edit?' · Terdaftar':''),edit?btn('Berhalangan / ganti','seasonAbsent',q.id+'|'+x.memberId):'')))+(abs.length?'<h3>Member berhalangan</h3>'+pageList(abs.map(x=>row(mname(x.memberId),(x.reason||'Berhalangan hadir')+(x.replacementId?' · Pengganti: '+mname(x.replacementId):' · Belum ada pengganti'),edit&&!x.replacementId?btn('Pilih pengganti','seasonReplace',q.id+'|'+x.memberId)+btn('Pulihkan slot','seasonRestore',q.id+'|'+x.memberId):''))):'')+(feature('seasonManagement')&&!edit&&can('OWNER','MATCH_ADMIN')?empty('Susunan season terkunci setelah pertandingan disusun. Gunakan Pemain per laga di halaman Jadwal.')+(feature('fixtureReserves')?btn('Kelola laga season','cmsLeague'):''):'')}
function seasonEdit(id,mode){const [qid,mid]=id.split('|'),q=find('seasons',qid);if(!q||q.clubId!==cid||!seasonEditable(q))throw Error('SCHEDULE_LOCKED');const candidates=approved().filter(m=>m.id!==mid&&!q.entries.some(e=>e.memberId===m.id)&&!(q.absences||[]).some(e=>e.memberId===m.id)).map(m=>[m.id,m.name+' · '+m.position]);const reason=field('Alasan','reason','','text','minlength="3" maxlength="180"');if((mode==='seasonAdd'||mode==='seasonReplace')&&!candidates.length){openPanel('Member season',empty('Tidak ada anggota aktif yang memenuhi daftar calon pengganti.'));return}const isAdd=mode==='seasonAdd',isRestore=mode==='seasonRestore',isAbsent=mode==='seasonAbsent';modal(isAdd?'Tambah member season':isRestore?'Pulihkan member season':isAbsent?'Member berhalangan':'Pilih pengganti',empty((mid?mname(mid)+' · ':'')+'Perubahan hanya sebelum pertandingan disusun. Kuota season dan posisi tetap diperiksa.')+(isRestore?'':select(isAdd?'Anggota':'Pengganti',isAdd?'memberId':'replacementId',isAbsent?[['','Belum ada pengganti'],...candidates]:candidates))+reason,(p,_,r)=>mutate(({seasonAdd:'season.add',seasonAbsent:'season.absence',seasonReplace:'season.replace',seasonRestore:'season.restore'})[mode],{seasonId:qid,memberId:isAdd?p.memberId:mid,...(p.replacementId?{replacementId:p.replacementId}:{}),reason:p.reason},r))}
function seasonPanel(){const qs=scoped('seasons').filter(q=>!q.archivedAt&&!q.cancelledAt).slice().sort((a,b)=>b.start.localeCompare(a.start)),q=qs.find(x=>x.id===seasonSelection)||qs.find(x=>x.open&&x.end>=today())||qs[0];return card('Member season ini',can('OWNER','MATCH_ADMIN')&&(!qs.some(q=>q.open)||feature('creatorDrafts'))?btn('Buat season','newSeason','',true):'')+(q?card('Pilih periode','<label>Season<select id="seasonSelect">'+qs.map(x=>'<option value="'+E(x.id)+'" '+(x.id===q.id?'selected':'')+'>'+E(x.name+' · '+x.start)+'</option>').join('')+'</select></label>'+empty(q.start+' — '+q.end+' · '+q.entries.length+'/'+q.cap+' peserta')+empty(seasonLifecycleStatus(q))+(q.entries.some(x=>x.memberId===mine().id)?'<span class="chip">Terdaftar</span>':canEnrollSeason(q)?btn('Daftar season','joinSeason',q.id,true):empty(seasonBlock(q)))+(feature('seasonAdmission')?seasonAdmission(q):can('OWNER','MATCH_ADMIN')&&q.open?btn('Tutup pendaftaran','closeSeason',q.id):'')+seasonLifecycleActions(q)+seasonAdminRows(q)+(!scoped('comps').some(c=>c.seasonId===q.id)?preparationPreview(q,true):'')):card('Belum ada season',empty('Season membantu mengatur peserta dan liga dalam satu periode.')))}
function selectedCycle(){const cs=scoped('cycles').slice().sort((a,b)=>b.start.localeCompare(a.start));return cs.find(x=>x.id===cycleSelection)||cs[0]}
function financeWritable(){return can('OWNER','TREASURER')&&(!originalMode||dashboardWritable()&&feature('originalFinance'))}
function financeGuard(scope,actor){if(!financeWritable()||cid!==scope||state.profile?.uid!==actor)throw Error('FORBIDDEN')}
function financeDate(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v}
function financeCyclePayload(p,cycles){const fee=Number(p.fee);if(!financeDate(p.start)||!financeDate(p.end)||p.start>p.end||cycles.some(c=>c.start<=p.end&&p.start<=c.end))throw Error('CYCLE_INVALID_OR_OVERLAP');if(String(p.fee??'').trim()===''||!Number.isInteger(fee)||fee<0||fee>10000000||!['true','false'].includes(p.gkFree))throw Error('INVALID_INPUT');return {start:p.start,end:p.end,fee,gkFree:p.gkFree==='true'}}
function financeCashPayload(p,balance,isIncome){const amount=Number(p.amount),title=String(p.title??'').trim();if(String(p.amount??'').trim()===''||!Number.isInteger(amount)||amount<1||amount>10000000||title.length<1||title.length>180)throw Error('INVALID_INPUT');if(!isIncome&&(!Number.isFinite(balance)||amount>balance))throw Error('INSUFFICIENT_CASH');return {amount,title}}
function financeReason(v){const reason=String(v??'').trim();if(reason.length<3||reason.length>160)throw Error('INVALID_REASON');return reason}
function financeBalance(){return cashMovementSummary(scoped('cash'),null,true).balance}
function financeTarget(key,id,cycle){const item=scoped(key).find(x=>x.id===id);if(!item||(cycle!==undefined&&item.cycleId!==cycle))throw Error('FORBIDDEN');return item}
// Shared read-only projection. Journal movements include reversal entries; never add invoices or business plans to cash.
function cashMovementSummary(cash,totals,manager,cycleId=null){
 const aggregate=Array.isArray(totals)&&!manager,rows=(aggregate?totals:cash).filter(x=>cycleId===null||x.cycleId===cycleId);
 const income=rows.reduce((n,x)=>n+(aggregate?Number(x.income):x.type==='IN'?Number(x.amount):0),0);
 const expense=rows.reduce((n,x)=>n+(aggregate?Number(x.expense):x.type==='OUT'?Number(x.amount):0),0);
 return {income,expense,balance:income-expense};
}
function dueRemaining(d){return d.paid?0:Number(d.amount)-Number(d.paidAmount??0)}
function unpaidAmountSummary(rows,predicate){
 const open=rows.filter(predicate);return {count:open.length,amount:open.reduce((n,x)=>n+dueRemaining(x),0)};
}
function sportsCashHistory(cycles,cash,totals,manager){
 if(!manager||!cycles.length)return '';
 const entries=cycles.slice(0,6).reverse().map(q=>({label:q.start+' — '+q.end,...cashMovementSummary(cash,totals,manager,q.id)}));
 if(!entries.every(x=>Number.isFinite(x.income)&&Number.isFinite(x.expense)))return '';
 const max=Math.max(1,...entries.flatMap(x=>[Math.abs(x.income),Math.abs(x.expense)])),positive=entries.every(x=>x.income>=0&&x.expense>=0);
 return '<section class="gb-sports-only gb-sports-cash-history card" aria-label="Mutasi kas per periode"><h2>Tren keuangan per periode</h2><p>Hingga enam periode terakhir. Mutasi jurnal tercatat, termasuk koreksi; bukan proyeksi revenue.</p><div class="gb-sports-cash-periods">'+entries.map(x=>'<article><strong>'+E(x.label)+'</strong><div class="gb-sports-cash-line"><span>Masuk</span>'+(positive?'<span class="gb-sports-track" aria-hidden="true"><i style="width:'+Math.round(x.income/max*100)+'%"></i></span>':'')+'<b>'+E(money(x.income))+'</b></div><div class="gb-sports-cash-line out"><span>Keluar</span>'+(positive?'<span class="gb-sports-track" aria-hidden="true"><i style="width:'+Math.round(x.expense/max*100)+'%"></i></span>':'')+'<b>'+E(money(x.expense))+'</b></div></article>').join('')+'</div></section>';
}
function businessFinanceReportAvailable(){return !!(canonicalCommerceAvailable()&&can('OWNER','TREASURER'))}
function businessFinanceReportPanel(){
 if(!businessFinanceReportAvailable())throw Error('FORBIDDEN');
 const scope=cid,uid=state.profile.uid,role=mine().role;
 openPanel('Rekonsiliasi keuangan','<div id="gbBusinessFinanceReport"></div>',true);
 const root=$('gbBusinessFinanceReport'),current=()=>root.isConnected&&$('dialog').open&&cid===scope&&state?.profile?.uid===uid&&mine()?.role===role&&businessFinanceReportAvailable();
 let ticket=0;
 const el=(tag,value,parent=root)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;parent.append(n);return n};
 const button=(label,action,parent=root)=>{const b=el('button',label,parent);b.type='button';b.onclick=()=>{if(current())action()};return b};
 const reasons={UNATTRIBUTED:'Belum teratribusi',UNKNOWN_ORDER:'Referensi tidak ditemukan',CANCELLED_ORDER:'Pesanan dibatalkan',FREE_ORDER:'Pesanan gratis',ALREADY_SETTLED:'Sudah memiliki penerimaan',DUPLICATE_REFERENCE:'Referensi ganda',RECEIPT_MISMATCH:'Nominal atau waktu tidak sesuai',LINK_REQUIRED:'Siap dikaitkan'};
 async function load(offset){
  if(!current())return;const seq=++ticket;root.replaceChildren();el('p','Memuat rekonsiliasi…');
  let d;try{d=await window.GasbolaOriginalEntry.commerce({op:'REPORT',clubId:scope,offset})}catch{if(current()&&seq===ticket){root.replaceChildren();el('p','Laporan belum dapat diakses. Periksa hak akses atau coba kembali.');button('Coba lagi',()=>load(offset))}return}
  if(!current()||seq!==ticket)return;
  root.replaceChildren();const l=d.ledger,ex=d.exceptions;
  el('p','Seluruh periode · satu jurnal kas. Tagihan dan pesanan bukan kas masuk.');
  const report=el('section');report.className='card';el('h3','Ringkasan keuangan',report);
  for(const [label,value] of [['Saldo kas',l.cash_balance],['Kas masuk bruto',l.cash_in],['Kas keluar bruto',l.cash_out],['Penerimaan iuran',l.membership_receipts],['Penerimaan Commerce',l.commerce_receipts],['Penerimaan belum teratribusi',l.unattributed_receipts],['Pengeluaran bersih',l.net_expense],['Iuran belum lunas',l.open_dues_value]])el('p',label+': '+money(value),report);
  el('p',l.reconciled?'Rekap jurnal konsisten.':'Selisih rekonsiliasi perlu diperiksa.',report);
  el('p','Koreksi jurnal: '+l.correction_count+' · '+l.open_dues_count+' tagihan iuran belum lunas.',report);
  const evidence=el('section');evidence.className='card';el('h3','Sumber pendapatan & bukti transaksi',evidence);
  el('p','Iuran dan Commerce: penerimaan dikaitkan dengan jurnal kas. Sponsor, liga dan turnamen: belum memiliki kaitan penerimaan yang terverifikasi; pencatatan manual tetap masuk jurnal tanpa atribusi kategori.',evidence);
  const ev=d.attribution.externalEvents;
  el('h4','Open Mabar · catatan eksternal',evidence);
  for(const [label,key] of [['Pembayaran diverifikasi manual','verified'],['Refund tercatat','refund'],['Penerimaan terlambat','late_received'],['Refund penerimaan terlambat','late_refund']])el('p',label+': '+ev[key+'_count']+' catatan · '+money(ev[key+'_value']),evidence);
  el('p','Catatan eksternal tidak ditambahkan ke saldo kas. Nilai penawaran, pendaftaran dan proposal bukan penerimaan. Tidak ada konfirmasi bank otomatis.',evidence);
  const review=el('section');review.className='card';el('h3','Penerimaan perlu ditinjau',review);
  el('p',ex.receipt_count+' penerimaan · '+money(ex.receipt_value)+' · '+ex.link_required_count+' siap dikaitkan · '+ex.receipt_review_count+' perlu pemeriksaan.',review);
  el('p',ex.fulfilled_unpaid_count+' pesanan terpenuhi belum lunas ('+money(ex.fulfilled_unpaid_value)+') · '+ex.paid_unfulfilled_count+' lunas belum terpenuhi.',review);
  if(!ex.receipts.length)el('p','Tidak ada penerimaan pada halaman ini.',review);
  for(const e of ex.receipts){const row=el('section',undefined,review);el('strong',e.title,row);el('p',money(e.amount_idr)+' · '+reasons[e.reason],row);el('p',new Date(e.recorded_at).toLocaleDateString('id-ID')+' · Jurnal '+e.id,row)}
  el('p','Pemeriksaan seluruh penerimaan. Koreksi melalui kas existing; kaitkan pesanan melalui katalog jika diizinkan. Jangan mencatat ulang kas.',review);
  const nav=el('div');nav.className='actions';if(offset>0)button('Sebelumnya',()=>load(Math.max(0,offset-50)),nav);if(ex.more_receipts)button('Berikutnya',()=>load(offset+50),nav);button('Muat ulang',()=>load(0),nav);
 }
 load(0);
}
function finance() {
  const manager = can('OWNER', 'TREASURER'), writable=financeWritable();
  const cycles = scoped('cycles').slice().sort((a,b) => b.start.localeCompare(a.start));
  const period = selectedCycle();
  const cash = scoped('cash');
  const ledger = cash.filter(entry => entry.cycleId === period?.id);
  const dues = scoped('dues').filter(due => due.cycleId === period?.id && (manager || due.memberId === mine().id));
  const totals=Array.isArray(state.cashTotals)?scoped('cashTotals'):null;
  const {income,expense}=cashMovementSummary(cash,totals,manager,period?.id??null),{balance}=cashMovementSummary(cash,totals,manager);
  const outstanding=unpaidAmountSummary(dues,x=>!x.paid&&x.amount>0);
  const controls = writable ? '<div class="gb-task-guide"><strong>'+E(period?'Kelola iuran dan kas periode ini':'Mulai dengan membuat periode iuran')+'</strong><p>'+E(period?'Catat tagihan dan mutasi kas, lalu periksa riwayat kas.':'Tentukan periode agar tagihan anggota dan kas dapat dicatat.')+'</p></div><div class="actions">' + btn('Periode iuran','cycle','',true) +
    (period ? (originalMode?btn('Catat pemasukan','income',period.id):'')+btn('Catat pengeluaran','expense',period.id) : '') + (feature('creatorDrafts')?btn('Bisnis klub','businessCenter'):'') + '</div>' : '';
  const selector = period ? '<label>Periode iuran<select id="cycleSelect">' + cycles.map(c =>
    '<option value="' + E(c.id) + '" ' + (c.id === period.id ? 'selected' : '') + '>' + E(c.start + ' — ' + c.end) +
    '</option>').join('') + '</select></label><div class="money-grid">' +
    [['Masuk',income],['Keluar',expense]].map(([label,value]) =>
      '<div><small>' + label + ' periode ini</small><strong>' + money(value) + '</strong></div>').join('') + '</div>' :
    empty('Belum ada periode iuran.');
  const dueSummary=period?'<p>'+E((manager?'Tagihan iuran periode ini':'Iuran saya belum lunas')+': '+money(outstanding.amount)+' · '+outstanding.count+' tagihan. Tidak termasuk saldo kas.')+'</p>':'';
  const overview = card('Kas & iuran','<div class="gb-finance-overview"><div class="gb-finance-balance"><p>Saldo kas seluruh periode</p><h2 class="cash-total">' +
    money(balance) + '</h2></div><div class="gb-finance-period">'+selector+dueSummary+'</div><div class="gb-finance-actions">'+controls+(businessFinanceReportAvailable()?btn('Rekonsiliasi keuangan','businessFinanceReportOpen',''):'')+(manager&&!writable?empty('Pembukuan dalam mode lihat. Penyimpanan belum diaktifkan.'): '')+'</div></div>' + empty('Kas masuk dan keluar adalah mutasi jurnal tercatat, termasuk koreksi.'));
  if (!period) return overview;
  const dueLabel = d => d.amount === 0 ? 'Gratis' : d.paid ? 'Lunas' : d.paidAmount ? 'Dibayar '+money(d.paidAmount)+' · Sisa '+money(dueRemaining(d)) : 'Belum lunas';
  if (!manager) {
    return overview + card('Iuran saya', pageList(dues.map(d => row(dueLabel(d), money(d.amount), ''))) ||
      empty('Belum ada iuran untuk Anda pada periode ini.'));
  }
  const visible = dues.filter(d => dueFilter === 'ALL' || (dueFilter === 'PAID' ? d.paid && d.amount > 0 :
    dueFilter === 'FREE' ? d.amount === 0 : !d.paid && d.amount > 0));
  const corrected=new Set(ledger.filter(e=>e.reversalOf).map(e=>e.reversalOf));
  const partialDues=new Set(),dueAmounts=new Map(dues.map(d=>[d.id,d.amount]));
  for(const entry of ledger)if(entry.entryKind==='DUES_PAYMENT'&&!corrected.has(entry.id)&&entry.amount<dueAmounts.get(entry.dueId))partialDues.add(entry.dueId);
  const bills = visible.map(d => row(mname(d.memberId), money(d.amount) + ' · ' + dueLabel(d),
    writable&&!d.paid && d.amount > 0 ? btn(originalMode?'Catat pembayaran':'Lunas','pay',d.id) :
      writable&&!partialDues.has(d.id)&&d.paid && d.amount > 0 && feature('clubOps') ? btn('Koreksi','reverseDue',d.id) : ''));
  const missing = writable ? approved().filter(m => !m.playerOnly && !dues.some(d => d.memberId === m.id))
    .map(m => row(m.name, 'Belum ada tagihan', btn('Tambah tagihan','addDue',m.id))) : [];
  return overview + sportsCashHistory(cycles,cash,totals,manager) + card('Daftar iuran', tabButtons([['ALL','Semua'],['UNPAID','Belum lunas'],['PAID','Lunas'],
    ['FREE','Gratis']],dueFilter,'dueFilter') + (pageList(bills.concat(dueFilter==='ALL'?missing:[])) || empty('Tidak ada tagihan yang sesuai.'))) +
    card('Riwayat kas periode ini', pageList(ledger.slice().reverse().map(entry => row(entry.title+(entry.memberId?' · '+mname(entry.memberId):''),
      (entry.type === 'IN' ? '+' : '−') + money(entry.amount) + (entry.at ? ' · ' + entry.at.slice(0,10) : ''),
      originalMode && writable && feature('clubOps') && entry.entryKind==='DUES_PAYMENT' && partialDues.has(entry.dueId) && !corrected.has(entry.id) ? btn('Koreksi setoran','reverseInstallment',entry.id) :
      writable && feature('clubOps') && !entry.dueId && !entry.reversalOf && !cash.some(r => r.reversalOf === entry.id) &&
      (entry.type==='OUT'&&(!entry.entryKind||entry.entryKind==='EXPENSE')||originalMode&&entry.type==='IN'&&entry.entryKind==='MANUAL_INCOME') ? btn('Koreksi',entry.type==='IN'?'reverseIncome':'reverseExpense',entry.id) : ''))) ||
      empty('Belum ada transaksi.'));
}
// Administrative configuration is a dedicated, non-modal work surface; reuse existing server contracts.
const adminSections=[['integrationControlOpen','Integrasi & provider'],['aiGatewayOpen','Setup AI'],['aiMediaControl','Gambar & video'],['aiCreditOpen','Kredit promosi'],['aiBillingOpen','Catatan biaya']];
const adminTaskNames={"club.announcement":"Pengumuman klub","identity.bio":"Biodata klub","identity.playerBio":"Biodata pemain","identity.brandGuide":"Panduan identitas merek","recruitment.caption":"Caption rekrutmen","recruitment.onboarding":"Panduan anggota baru","agenda.mabar":"Publikasi Open Mabar","agenda.training":"Rencana latihan","competition.preview":"Preview pertandingan","competition.report":"Laporan pertandingan","competition.tactics":"Strategi pertandingan","finance.summary":"Ringkasan keuangan","media.caption":"Caption publikasi","media.bulletin":"Buletin klub","media.calendar":"Kalender konten","sponsor.proposal":"Proposal sponsor","sponsor.contract":"Draf kontrak sponsor","sponsor.outreach":"Penawaran sponsor","sponsor.deliveryReport":"Laporan pemenuhan sponsor","membership.offer":"Informasi membership","merchandise.listing":"Deskripsi merchandise","academy.program":"Program akademi","venue.offer":"Penawaran lapangan","development.plan":"Rencana pengembangan klub","report.narrative":"Narasi laporan faktual","identity.photo":"Foto identitas","identity.logo":"Desain logo","identity.jersey":"Desain jersey","recruitment.poster":"Poster rekrutmen","media.poster":"Poster publikasi","merchandise.photo":"Foto merchandise","media.video":"Video publikasi"};
const adminTaskName=id=>adminTaskNames[id]||id;
function adminNav(active){return '<nav class="gb-admin-tabs" aria-label="Modul pengaturan platform"><span class="gb-admin-nav-caption">PENGATURAN PLATFORM</span>'+adminSections.filter(([id])=>id==='integrationControlOpen'?feature('integrationControl'):aiControlAllowed()).map(([id,label])=>'<button type="button" data-a="'+id+'" aria-current="'+(id===active?'page':'false')+'">'+E(label)+'</button>').join('')+'</nav>'}
function adminGuard(){if(!canonicalPlatformAllowed()||leaving)throw Error('FORBIDDEN')}
function adminPanel(active,title,html){adminGuard();configPanel(title,(tab==='platform'&&$('gbPlatformControl')?'':adminNav(active))+'<section class="gb-admin-main">'+html+'</section>');const d=$('dialog');d.classList.add('gb-admin-config');d.querySelector('.gb-config-brand span').textContent='PLATFORM CONTROL';$('close').setAttribute('aria-label','Kembali ke pengelola platform');$('close').textContent='←';dockAdmin(active);}
function adminList(items,make){return '<div class="gb-admin-search"><label>Cari skill atau provider<input type="search" data-admin-search placeholder="Ketik nama atau kode"></label><p data-admin-results role="status">'+items.length+' hasil</p></div><div class="gb-admin-list">'+items.map(x=>'<div data-admin-row data-admin-query="'+E((adminTaskName(x.task||x.label||'')+' '+(x.task||x.id||'')).toLowerCase())+'">'+make(x)+'</div>').join('')+'</div>'}
function adminForm(active,title,html,fn){
 adminGuard();const day=aiBillingSnapshot?.d.dayUtc;
 const refresh=()=>({integrationControlOpen:integrationControlPanel,aiGatewayOpen:aiGatewayPanel,aiCreditOpen:aiCreditPanel,aiBillingOpen:()=>aiBillingPanel(day),aiMediaControl:aiMediaControlPanel}[active])();
 configForm(title,html,async(v,fd,req)=>{const form=$('form'),scope=state,ok=await fn(v,fd,req);if(!ok)return false;if(form.isConnected&&state===scope&&canonicalPlatformAllowed()&&!leaving){form.dataset.adminDirty='false';try{await refresh()}catch{if(canonicalPlatformAllowed())adminPanel(active,title,empty('Perubahan tersimpan. Muat ulang modul untuk memeriksa data terbaru.')+btn('Muat ulang',active));}return false}return true});
 const d=$('dialog');d.classList.add('gb-admin-config');d.querySelector('.gb-config-brand span').textContent='PLATFORM CONTROL';$('close').setAttribute('aria-label','Kembali ke pengelola platform');$('close').textContent='←';const rail=$('body').querySelector('.gb-config-rail');if(rail)rail.remove();const form=$('form');form.dataset.adminDirty='false';form.addEventListener('input',()=>{form.dataset.adminDirty='true'});if(tab!=='platform'||!$('gbPlatformControl'))form.before(document.createRange().createContextualFragment(adminNav(active)));const main=document.createElement('section');main.className='gb-admin-main';form.before(main);main.append(form);dockAdmin(active);$('gbConfigCancel').onclick=()=>{if(busy||!adminCanLeave())return;form.dataset.adminDirty='false';refresh().catch(e=>{if(canonicalPlatformAllowed())adminPanel(active,title,empty('Pengaturan belum dapat dimuat kembali.')+btn('Muat ulang',active));notice(error(e))})};
}
function adminCanLeave(){return !$('dialog').open||!$('body').querySelector('form[data-admin-dirty=true]')||confirm('Perubahan pengaturan belum disimpan. Tinggalkan formulir?')}

function adminSearch(e){if(!e.target.matches('[data-admin-search]'))return;const host=e.target.closest('#body'),q=e.target.value.trim().toLowerCase();if(!host)return;let visible=0;for(const row of host.querySelectorAll('[data-admin-row]')){row.hidden=!row.dataset.adminQuery.includes(q);if(!row.hidden)visible++}host.querySelector('[data-admin-results]').textContent=visible+' hasil'}
let integrationPolicySnapshot=null;
async function integrationControlPanel(){
 if(!originalMode||!feature('integrationControl'))throw Error('FORBIDDEN');
 const scope=state;integrationPolicySnapshot=null;adminPanel('integrationControlOpen','Pusat integrasi',empty('Memuat pengaturan layanan…'));const marker=document.createElement('span');$('body').append(marker);
 try{
  const data=await window.GasbolaOriginalEntry.integrationControl();if(state!==scope||!canonicalPlatformAllowed()||!$('dialog').open||!marker.isConnected)return;
  integrationPolicySnapshot={state:scope,data};
  const providers=data.providers.filter(x=>!['TEXT','IMAGE','VIDEO'].includes(x.capability)||x.id==='AIPORT_TEXT'),ai=providers.find(x=>x.id==='AIPORT_TEXT'),other=providers.filter(x=>x.id!=='AIPORT_TEXT');
  const guide='<section class="gb-admin-intro"><h3>Kelola layanan GASBOLA</h3><p>Mulai dari satu tempat. Anda tidak perlu memahami API, server, atau kode untuk menyiapkan layanan.</p><div class="gb-admin-status-grid"><div><small>AIport</small><strong>Provider utama</strong><small>Koneksi akun belum diverifikasi di sini</small></div><div><small>Eksekusi integrasi</small><strong>'+E(data.executionEnabled?'Aktif':'Nonaktif')+'</strong></div><div><small>Pembayaran</small><strong>'+E(data.paymentEnabled?'Aktif':'Nonaktif')+'</strong></div></div></section>';
  const steps='<div class="gb-admin-guide">'+[
   ['1','Siapkan AI','Pilih konfigurasi rekomendasi, pahami batas biaya, dan simpan pengaturan ketika akun siap.',aiControlAllowed()?btn('Buka Setup AI','aiGatewayOpen','',true):empty('Setup AI belum tersedia.')],
   ['2','Gambar & video','Atur kemampuan visual yang didukung. Model yang belum tersedia tidak boleh dijanjikan kepada pengguna.',aiControlAllowed()?btn('Atur gambar & video','aiMediaControl'):''],
   ['3','Kredit dan biaya','Lihat harga kredit promosi dan catatan pemakaian. Belum ada penjualan atau pembayaran otomatis.',aiControlAllowed()?btn('Kredit promosi','aiCreditOpen')+btn('Catatan biaya','aiBillingOpen'):''],
   ['4','Siap go-live','Pasang API key secara privat di Supabase pada tahap akhir, periksa koneksi, lalu lakukan uji berbiaya hanya setelah persetujuan.','']
  ].map(([n,title,desc,actions])=>'<article class="gb-admin-guide-step"><span class="gb-admin-step-no" aria-hidden="true">'+n+'</span><div><h3>'+E(title)+'</h3><p>'+E(desc)+'</p>'+actions+'</div></article>').join('')+'</div>';
  const advanced='<details class="gb-admin-advanced"><summary>Pengaturan teknis provider (opsional)</summary>'+empty('Ini adalah rancangan batas integrasi, bukan konfigurasi model produksi. Untuk AI gunakan Setup AI sebagai pintu utama.')+(ai?row('AIport', (ai.modelId||'Model belum dipilih')+' · '+money(ai.dailyBudgetIdr)+' batas rancangan',btn('Edit kebijakan integrasi','integrationControlEdit',ai.id)):'')+(other.length?adminList(other,x=>row(x.label,x.capability+' · '+x.dailyCalls+' panggilan/hari · '+money(x.dailyBudgetIdr)+' batas rancangan',btn('Edit kebijakan','integrationControlEdit',x.id))):empty('Tidak ada integrasi lain.'))+'</details>';
  adminPanel('integrationControlOpen','Pusat integrasi',guide+steps+advanced+btn('Segarkan status','integrationControlOpen'));
 }catch{if(state===scope&&canonicalPlatformAllowed()&&marker.isConnected)adminPanel('integrationControlOpen','Pusat integrasi',empty('Pengaturan layanan belum dapat dimuat. Tidak ada perubahan yang dilakukan.')+btn('Coba lagi','integrationControlOpen','',true))}
}
function integrationControlEdit(id){
 if(!originalMode||!feature('integrationControl'))throw Error('FORBIDDEN');
 const x=integrationPolicySnapshot?.state===state?integrationPolicySnapshot.data.providers.find(p=>p.id===id):null;if(!x)throw Error('FORBIDDEN');
 const scope=state,ai=['TEXT','IMAGE','VIDEO'].includes(x.capability);if(ai&&x.id!=='AIPORT_TEXT')throw Error('FORBIDDEN');
 adminForm('integrationControlOpen','Kebijakan '+x.label,empty('Rancangan saja. Tidak mengaktifkan provider atau biaya.')+(ai?field('ID model (bukan API key)','model',x.modelId,'text','maxlength="100"'):'')+field('Batas panggilan per hari','calls',x.dailyCalls,'number','min="0" max="100"')+field('Batas rancangan biaya per hari (Rp)','budget',x.dailyBudgetIdr,'number','min="0" max="1000000"'),async(v,_,request)=>{
  if(busy||state!==scope||!state.platform)return false;busy=true;try{await window.GasbolaOriginalEntry.integrationControl({provider:x.id,revision:x.revision,request,model:ai?v.model:'',calls:Number(v.calls),budget:Number(v.budget)});integrationPolicySnapshot=null;notice('Rancangan kebijakan tersimpan. Buka kembali Pusat integrasi untuk melihat versi terbaru.');return true}catch(e){notice(error(e));return false}finally{busy=false}
 });
}
let aiControlSnapshot=null;
function aiProductionLink(task=''){return aiControlAllowed()?btn('Hasilkan dengan AI','aiProductionOpen',task,true):''}
function attachAIProduction(container,task,initial,targets,active,refresh=()=>{}){
 if(!aiControlAllowed()||!container)return;
 const placeholder=container.querySelector('.gb-caption-ai');if(placeholder)placeholder.remove();
 const launch=document.createElement('button');launch.type='button';launch.className='primary';launch.textContent='Hasilkan dengan AI';container.append(launch);
 launch.onclick=async()=>{
  if(!active()||!aiControlAllowed()||launch.disabled)return;
  launch.disabled=true;
  const host=document.createElement('section');host.className='gb-ai-context';const parent=container.closest('.gb-caption-composer')||container.parentElement;
  const captured=Object.fromEntries(Object.entries(targets).map(([k,t])=>[k,t.value]));
  const oldHidden=parent.hidden;parent.after(host);parent.hidden=true;
  const current=()=>host.isConnected&&active()&&aiControlAllowed();
  const back=()=>{if(host.isConnected){host.remove();parent.hidden=oldHidden;launch.disabled=false}};
  try{
   const catalog=await window.GasbolaOriginalEntry.aiProduction({op:'catalog'});if(!current())return back();
   window.GBAIProduction.mount({root:host,catalog,task,clubId:cid||null,current,invoke:b=>window.GasbolaOriginalEntry.aiProduction(b),profileName:state.profile.name||'',clubName:cid?club()?.name||'':'',initial:initial(),onBack:back,onApply:values=>{
    if(!current())return false;
    const entries=Object.entries(values).filter(([k])=>Object.hasOwn(targets,k));
    if(!entries.length||entries.some(([k,v])=>typeof v!=='string'||targets[k].maxLength>=0&&v.length>targets[k].maxLength))return false;
    if(entries.some(([k])=>targets[k].value!==captured[k]))return false;
    if(!confirm('Gunakan hasil AI untuk mengganti isian terkait? Periksa kembali sebelum menyimpan atau membagikan.'))return true;
    for(const [k,v] of entries){targets[k].value=v;targets[k].dispatchEvent(new Event('input',{bubbles:true}))}
    back();refresh();return true;
   }});
  }catch{back();notice('Produksi AI belum tersedia. Editor manual tetap dapat digunakan.')}
 };
}
async function aiProductionPanel(task=''){
 if(!aiControlAllowed())throw Error('FORBIDDEN');
 const captionTrial=task==='bw-caption-trial';
 if(captionTrial){if(!cid||!can('OWNER'))throw Error('FORBIDDEN');task='media.caption'}
 const snapshot=state,scope=cid,uid=state.profile.uid,epoch=mediaEpoch,context=aiDesignContext();
 configPanel('Produksi AI','<div id="gbAIWork">Memuat daftar pekerjaan…</div><div id="gbAIArtboard" hidden></div>');
 const host=$('gbAIWork'),art=$('gbAIArtboard');
 const current=()=>state===snapshot&&cid===scope&&state?.profile.uid===uid&&mediaEpoch===epoch&&aiControlAllowed()&&!leaving&&$('dialog').open&&host.isConnected&&$('title').textContent==='Produksi AI';
 let canvas=null;
 const design=()=>{if(!current())throw Error('Workspace berubah.');if(!canvas){art.hidden=false;canvas=GBCreativeStudio.mount(art,{context,active:current})}return canvas};
 try{const payload=await window.GasbolaOriginalEntry.aiProduction({op:'catalog'});if(!current())return;
  window.GBAIProduction.mount({root:host,catalog:payload,task,captionTrial,clubId:scope||null,current,invoke:body=>window.GasbolaOriginalEntry.aiProduction(body),profileName:context.player||'',clubName:context.club||'',onText:(key,value)=>design().insertText(key,value),onImage:file=>design().insertImage(file)});
 }catch{if(current())host.textContent='Ruang AI belum dapat dimuat. Editor manual tetap tersedia.'}
}

function aiControlAllowed(){return !!(originalMode&&feature('aiGatewayControl'))}
async function aiGatewayPanel(checked=false){
 if(!aiControlAllowed())throw Error('FORBIDDEN');const scope=state;aiControlSnapshot=null;adminPanel('aiGatewayOpen','Mesin produksi AI',empty('Memuat kebijakan…'));const marker=document.createElement('span');$('body').append(marker);const d=await window.GasbolaOriginalEntry.aiGatewayControl();if(state!==scope||!aiControlAllowed()||!marker.isConnected||!$('dialog').open)return;
 let catalog=null,checkFailed=false;
 if(checked){try{catalog=await window.GasbolaOriginalEntry.aiProviderCheck()}catch{checkFailed=true}if(state!==scope||!aiControlAllowed()||!marker.isConnected||!$('dialog').open)return}
 aiControlSnapshot={state:scope,data:d,catalog};const g=d.policy;
 const eligible=d.routes.filter(x=>x.state==='TEXT_PILOT_CANDIDATE'),configured=eligible.filter(x=>g.provider&&x.provider===g.provider&&x.model&&x.estimatedIdr>0&&x.maxTokens>0),pending=d.routes.filter(x=>x.state!=='TEXT_PILOT_CANDIDATE');
 const providerNames={AIPORT_TEXT:'AIport',GEMINI_TEXT:'Gemini',DEEPSEEK_TEXT:'DeepSeek',CLAUDE_TEXT:'Claude'};
 const readyPolicy=!!(g.provider&&g.dailyBudgetIdr>0&&g.maxEstimatedIdr>0&&g.userDailyCalls>0);
 const setup='<section class="gb-admin-intro"><h3>Mulai dari pengaturan dasar</h3><p>Gunakan rekomendasi GASBOLA terlebih dahulu. API key dipasang paling akhir menjelang go-live. Anda tidak perlu mengisi setiap model dan biaya satu per satu. Menyimpan pengaturan tidak mengaktifkan produksi atau pembayaran.</p><div class="gb-admin-status-grid"><div><small>Penyedia</small><strong>'+E(providerNames[g.provider]||'AIport · belum dikonfigurasi')+'</strong></div><div><small>Produksi AI</small><strong>'+E(g.enabled?'Aktif menurut kebijakan server':'Nonaktif')+'</strong></div><div><small>Konfigurasi teks</small><strong>'+configured.length+' / '+eligible.length+'</strong><small>Model dan estimasi tersedia, bukan bukti produksi berhasil</small></div></div></section>';
 const steps='<details class="gb-admin-advanced gb-admin-manual"><summary>Atur manual (opsional)</summary>'+card('1. Pilih penyedia & batas biaya',empty(readyPolicy?'Kebijakan dasar sudah tercatat.':'Tentukan penyedia AI, batas estimasi harian, batas per permintaan dan kuota pengguna.')+row('Batas estimasi harian',money(g.dailyBudgetIdr))+row('Kuota pengguna',g.userDailyCalls+' panggilan per hari')+(g.enabled?btn('Nonaktifkan produksi','aiGatewayDisable'):btn('Edit pengaturan dasar','aiGatewayGlobal','',true)))+
 card('2. Periksa koneksi AIport',empty(catalog?'Katalog teks terverifikasi: '+catalog.models.length+' model. Ini bukan pengujian produksi atau saldo.':checkFailed?'Katalog belum dapat diperiksa. Periksa pemasangan gateway dan secret di Supabase.':'API key disimpan di server melalui Supabase Edge Function Secrets, bukan pada formulir atau repository. Pemeriksaan katalog tidak menjalankan produksi.')+btn('Periksa koneksi & model','aiGatewayProviderCheck','',true))+
 card('3. Pilih kemampuan yang akan digunakan',empty('Konfigurasi '+configured.length+' dari '+eligible.length+' kemampuan teks tercatat. Tidak semua kemampuan wajib dikonfigurasi. Pengaturan model dan estimasi saat ini masih disimpan per kemampuan.')+'<details class="gb-admin-advanced"><summary>Pengaturan lanjutan · Model dan biaya per kemampuan ('+eligible.length+')</summary>'+adminList(eligible,x=>row(adminTaskName(x.task),(x.model||'Model belum dipilih')+' · '+(x.estimatedIdr===null?'Estimasi belum diisi':money(x.estimatedIdr))+(x.provider&&x.provider!==g.provider?' · Penyedia berbeda dari kebijakan pusat':''),!g.enabled&&g.provider?btn('Edit model & biaya','aiGatewayTask',x.task):''))+'</details><details class="gb-admin-advanced"><summary>Kemampuan lain ('+pending.length+')</summary>'+empty('Belum tersedia melalui jalur teks ini. Gambar dan video yang didukung diatur pada menu Gambar & video. Kemampuan yang belum terhubung tidak dapat diaktifkan dari daftar ini.')+pageList(pending.map(x=>row(adminTaskName(x.task),x.capability==='TEXT'?'Belum terhubung ke produksi teks':x.capability==='IMAGE'?'Gambar · periksa pengaturan multimedia':'Video · periksa pengaturan multimedia')) )+'</details>')+
 card('4. Uji & pantau',empty('Pengujian produksi dapat memakai biaya provider. Jalankan hanya setelah konfigurasi siap dan konfirmasi biaya. Kredit promosi bukan uang atau saldo AIport.')+ (g.enabled?aiProductionLink():empty('Pengujian generasi belum tersedia selama produksi nonaktif.'))+btn('Pengaturan gambar & video','aiMediaControl')+btn('Kredit promosi','aiCreditOpen')+btn('Catatan biaya','aiBillingOpen'))+'</details>';
 const readiness=card('Peta kesiapan kemampuan AI',row('Teks berbasis brief pengguna',configured.length+' / '+eligible.length+' dikonfigurasi')+row('Teks berbasis data canonical',pending.filter(x=>x.capability==='TEXT').length+' menunggu adapter dan penerimaan')+row('Gambar & video',pending.filter(x=>x.capability!=='TEXT').length+' perlu pemeriksaan jalur media')+empty('Skill terdaftar bukan berarti siap produksi. Katalog model bukan bukti tarif, saldo atau kualitas hasil. Kredit promosi bukan pembayaran.')+btn('Uji konteks data · tanpa biaya','aiCanonicalPreviewOpen','',true)+btn('Kredit promosi','aiCreditOpen')+btn('Gambar & video','aiMediaControl')+btn('Catatan biaya','aiBillingOpen'));
 const presetEnabled=window.GASBOLA_SUPABASE_PREVIEW?.originalAIDefaultSetupCandidate===true;
 const preset=card('Rekomendasi GASBOLA · AIport V2',empty('Satu provider untuk seluruh AI. Preset awal 8 Desember 2026: 14 kemampuan teks, 4 gambar yang didukung adapter existing, dan 18 harga kredit. Produksi tetap nonaktif. API key dan konfigurasi production dipasang menjelang go-live.')+row('Batas biaya harian','Rp50.000 (media bagian dari batas ini: Rp30.000)')+row('Kuota','5 panggilan per pengguna/hari · 30 panggilan provider/hari')+row('Teks standard','1 kredit · referensi Rp500')+row('Teks profesional','4 kredit · referensi Rp2.000')+row('Gambar premium · GPT Image 2','8 kredit · referensi Rp4.000')+row('Gambar standard · Nano Banana 2.1','4 kredit · Rp2.000 · menunggu integrasi')+row('Video ekonomis · MiniMax H3 480p 4 detik','11 kredit · Rp5.500 · menunggu integrasi')+row('Video standard · MiniMax H3 720p 4 detik','13 kredit · Rp6.500 · menunggu integrasi')+empty('Rp500/kredit adalah referensi komersial, bukan saldo uang. Kredit promosi existing noncash. Markup 200% atas cadangan biaya; tarif harus diperiksa kembali sebelum aktivasi. Seedance tidak dimasukkan ke preset.')+(!presetEnabled?empty('Penyimpanan otomatis preset menunggu pemasangan backend dan kesiapan go-live.'):g.revision!==0?empty('Pengaturan sudah pernah disimpan. Preset tidak menimpa perubahan existing.'):!catalog?btn('Periksa koneksi sebelum menyimpan','aiGatewayProviderCheck'):catalog.models.includes('gemini-3.1-flash-lite')&&catalog.models.includes('gemini-3.7-flash')?btn('Simpan konfigurasi rekomendasi','aiDefaultSetupApply','',true):empty('Model rekomendasi belum tersedia dalam katalog akun. Tidak dapat menyimpan preset.')));
 const trial=card('Uji caption BangunWeb',row('Model','deepseek-v4.1-flash')+row('Batas uji','1 pengiriman · estimasi Rp10')+
  empty(g.enabled?'Kebijakan uji terbuka untuk satu pemilik. Periksa estimasi untuk mengecek akses dan konfigurasi.':'Uji ditutup. Periksa pekerjaan sebelumnya di riwayat Studio.')+
  (g.enabled?((cid&&can('OWNER')?btn('Uji caption BangunWeb','aiProductionOpen','bw-caption-trial',true):empty('Buka klub yang Anda miliki untuk menguji.'))+btn('Nonaktifkan produksi','aiGatewayDisable')):'')+
  btn('Catatan biaya','aiBillingOpen')+btn('Kembali ke pusat integrasi','integrationControlOpen'));
 adminPanel('aiGatewayOpen','Mesin produksi AI',(g.provider==='BANGUNWEB_TEXT'?trial:setup+readiness+preset+card('Koneksi & kesiapan go-live',empty(catalog?'Katalog teks berhasil diperiksa. Harga dan model media masih perlu diverifikasi.':checkFailed?'Koneksi belum terverifikasi. Tidak ada generasi AI yang dijalankan.':'Belum diperiksa. Lewati dahulu sampai tahap pemasangan API key.')+btn('Periksa koneksi & model','aiGatewayProviderCheck')+btn('Kembali ke pusat integrasi','integrationControlOpen'))+steps)+'<div id="gbBwAdminCheck"></div>'+btn('Segarkan status','aiGatewayOpen'));
 const bw=$('gbBwAdminCheck');
 if(bw)window.GBAIProduction?.mountBangunWeb?.({root:bw,services:window.GBCreativeServices?.services,invoke:body=>window.GasbolaOriginalEntry.aiProduction(body),
   current:()=>state===scope&&!leaving&&aiControlAllowed()&&$('dialog').open&&bw.isConnected});
}
async function aiCanonicalPreviewPanel(){
 adminGuard();if(!aiControlAllowed())throw Error('FORBIDDEN');
 const scope=state,active=()=>state===scope&&!leaving&&aiControlAllowed()&&$('dialog').open&&$('gbCanonicalContextRoot')?.isConnected;
 adminPanel('aiGatewayOpen','Uji konteks data AI',empty('Pratinjau data resmi tanpa generasi, biaya, kredit atau penyimpanan.')+'<div id="gbCanonicalContextRoot" role="status">Memuat kesiapan gateway…</div>'+btn('Kembali ke mesin produksi','aiGatewayOpen'));
 const root=$('gbCanonicalContextRoot');let readiness;
 try{readiness=await window.GasbolaOriginalEntry.aiProduction({op:'contextReadiness'})}catch{if(active()&&$('gbCanonicalContextRoot')===root)root.textContent='Kesiapan gateway belum terverifikasi. Tidak ada produksi yang dijalankan.';return}
 if(!active()||$('gbCanonicalContextRoot')!==root)return;
 const tasks=readiness.previewTasks,ms=scope.myMemberships.filter(m=>m.status==='APPROVED'&&m.clubStatus==='APPROVED'&&['OWNER','MATCH_ADMIN','TREASURER'].includes(m.role));
 if(!tasks.length||!ms.length){root.textContent='Belum ada klub dengan hak akses yang sesuai. Gunakan akun nyata yang memiliki izin pengelolaan klub.';return}
 root.innerHTML=select('Klub','ctxClub',ms.map(m=>[m.clubId,m.clubName]))+ '<div id="gbCanonicalContextChoices"></div><button type="button" class="primary" id="gbCanonicalContextRun">Periksa data</button><pre id="gbCanonicalContextOutput" style="white-space:pre-wrap;overflow-wrap:anywhere" aria-live="polite"></pre>';
 const get=name=>root.querySelector('[name="'+name+'"]'),choices=$('gbCanonicalContextChoices'),out=$('gbCanonicalContextOutput'),run=$('gbCanonicalContextRun');
 const taskOptions=()=>tasks.filter(t=>{const m=ms.find(x=>x.clubId===get('ctxClub').value);return t==='finance.summary'?['OWNER','TREASURER'].includes(m?.role):['OWNER','MATCH_ADMIN'].includes(m?.role)});
 const fixtureOptions=(clubId,task)=>scope.comps.filter(c=>c.clubId===clubId).flatMap(c=>c.fixtures.filter(f=>f.status===(task==='competition.preview'?'SCHEDULED':'FINISHED')).map(f=>[f.id,c.name+' · '+(f.date||'')+' · '+(c.teams.find(t=>t.id===f.home)?.label||'Tim')+' vs '+(c.teams.find(t=>t.id===f.away)?.label||'Tim')]));
 function records(){
  out.textContent='';const task=get('ctxTask')?.value,clubId=get('ctxClub').value,slot=$('gbCanonicalContextRecord');if(!slot)return;
  const opts=task==='agenda.mabar'?scope.days.filter(d=>d.clubId===clubId&&d.status==='OPEN'&&d.openGuest&&!d.archivedAt).map(d=>[d.id,(d.date||'')+' · '+d.venue]):task==='finance.summary'?null:fixtureOptions(clubId,task);
  slot.innerHTML=opts===null?'':opts.length?select(task==='agenda.mabar'?'Agenda':'Pertandingan','ctxRecord',opts):empty('Belum ada data yang sesuai untuk kemampuan ini.');
  run.disabled=!task||opts!==null&&!opts.length;
 }
 function refresh(){const opts=taskOptions();choices.innerHTML=opts.length?select('Kemampuan','ctxTask',opts.map(t=>[t,adminTaskName(t)]))+'<div id="gbCanonicalContextRecord"></div>':empty('Tidak ada kemampuan sesuai peran ini.');run.disabled=!opts.length;if(opts.length){get('ctxTask').onchange=records;records()}else out.textContent=''}
 get('ctxClub').onchange=refresh;refresh();
 run.onclick=async()=>{if(!active()||$('gbCanonicalContextRoot')!==root||run.disabled)return;
  const task=get('ctxTask')?.value,clubId=get('ctxClub').value,record=get('ctxRecord')?.value,body={op:'contextPreview',task,clubId,...(task==='finance.summary'?{}:task==='agenda.mabar'?{agendaId:record}:{fixtureId:record})};
  run.disabled=true;out.textContent='Memeriksa data…';for(const el of root.querySelectorAll('select'))el.disabled=true;
  try{const d=await window.GasbolaOriginalEntry.aiProduction(body);if(active()&&$('gbCanonicalContextRoot')===root)out.textContent='Data sumber berhasil dibaca. Belum merupakan hasil AI.\n\n'+Object.entries(d.input).map(([k,v])=>k+': '+v).join('\n\n')}
  catch{if(active()&&$('gbCanonicalContextRoot')===root)out.textContent='Data belum memenuhi syarat atau akses berubah. Periksa jadwal, status final, peran dan kesiapan gateway. Tidak ada biaya atau generasi.'}
  finally{if(active()&&$('gbCanonicalContextRoot')===root){for(const el of root.querySelectorAll('select'))el.disabled=false;run.disabled=false}}
 };
}
let aiPresetAttempt=null;
async function applyAIDefaultSetup(){
 adminGuard();const snap=aiControlSnapshot;if(!aiControlAllowed()||window.GASBOLA_SUPABASE_PREVIEW?.originalAIDefaultSetupCandidate!==true||snap?.state!==state||snap.data.policy.enabled||snap.data.policy.revision!==0||!snap.catalog?.models.includes('gemini-3.1-flash-lite')||!snap.catalog?.models.includes('gemini-3.7-flash')||busy)throw Error('FORBIDDEN');
 if(!confirm('Simpan 39 pengaturan rekomendasi AIport? Produksi AI, kredit dan pembayaran tetap nonaktif. Tarif perlu diperiksa ulang sebelum aktivasi.'))return;
 if(!aiPresetAttempt||aiPresetAttempt.scope!==state)aiPresetAttempt={scope:state,request:crypto.randomUUID()};const scope=state;
 busy=true;try{await window.GasbolaOriginalEntry.aiDefaultSetup(aiPresetAttempt.request);if(state!==scope||leaving)return;aiPresetAttempt=null;notice('Konfigurasi rekomendasi tersimpan. Produksi tetap nonaktif.');await aiGatewayPanel()}catch(err){notice('Penyimpanan belum terkonfirmasi. Segarkan status sebelum mengulang. '+error(err))}finally{busy=false}
}
function aiGatewayEdit(kind,id=''){
 if(!aiControlAllowed()||aiControlSnapshot?.state!==state)throw Error('FORBIDDEN');const scope=state,d=aiControlSnapshot.data,g=d.policy,x=d.routes.find(y=>y.task===id);
 if(kind!=='DISABLE'&&g.enabled||kind==='TASK'&&(!x||x.state!=='TEXT_PILOT_CANDIDATE'||!g.provider))throw Error('FORBIDDEN');
 const num=(label,name,value,min,max)=>field(label,name,value,'number','required min="'+min+'" max="'+max+'" step="1"');
 const models=g.provider==='AIPORT_TEXT'?aiControlSnapshot.catalog?.models:null;
 const modelField=kind==='TASK'&&models?settingsSelect('Model AIport','model',models.includes(x.model)?x.model:'',[['','Pilih model'],...models.map(m=>[m,m])]):kind==='TASK'?field('ID model (bukan API key)','model',x.model||'','text','required maxlength="100"'):'';
 const content=kind==='GLOBAL'?settingsSelect('Provider AI fase awal','provider','AIPORT_TEXT',[['AIPORT_TEXT','AIport']])+num('Batas estimasi harian (Rp)','dailyBudgetIdr',g.dailyBudgetIdr||'',1,1000000)+num('Batas estimasi per panggilan (Rp)','maxEstimatedIdr',g.maxEstimatedIdr||'',1,1000000)+num('Panggilan per pengguna/hari','userDailyCalls',g.userDailyCalls||'',1,20)+num('Batas token keluaran','maxTokens',g.maxTokens,64,2048):kind==='TASK'?modelField+num('Estimasi per panggilan (Rp)','estimatedIdr',x.estimatedIdr||'',1,g.maxEstimatedIdr)+num('Batas token keluaran','maxTokens',x.maxTokens||g.maxTokens,64,g.maxTokens):empty('Hentikan penerimaan pekerjaan AI baru. Riwayat yang telah tercatat tidak dihapus.');
 adminForm('aiGatewayOpen',kind==='GLOBAL'?'Kebijakan pusat AI':kind==='TASK'?'Model & biaya · '+adminTaskName(x.task):'Nonaktifkan mesin AI',empty('Rancangan kebijakan. Menyimpan tidak mengaktifkan biaya.')+content,async(v,_,request)=>{
  if(busy||state!==scope||!aiControlAllowed())return false;
  const change={kind};if(kind==='GLOBAL'){change.provider='AIPORT_TEXT';for(const k of ['dailyBudgetIdr','maxEstimatedIdr','userDailyCalls','maxTokens'])change[k]=/^[0-9]+$/.test(v[k])?Number(v[k]):NaN}
  if(kind==='TASK'){if(models&&!models.includes(v.model)){notice('Pilih model AIport yang tersedia.');return false}change.task=x.task;change.model=v.model;for(const k of ['estimatedIdr','maxTokens'])change[k]=/^[0-9]+$/.test(v[k])?Number(v[k]):NaN}
  busy=true;try{await window.GasbolaOriginalEntry.aiGatewayControl({request,revision:g.revision,change});aiControlSnapshot=null;notice('Kebijakan tersimpan. Buka kembali Mesin produksi AI.');return true}catch(err){notice(error(err));return false}finally{busy=false}
 });
}



let aiCreditSnapshot=null;
async function aiCreditPanel(){
 if(!aiControlAllowed())throw Error('FORBIDDEN');const scope=state;aiCreditSnapshot=null;
 adminPanel('aiCreditOpen','Kredit promosi AI',empty('Memuat jurnal…'));const marker=document.createElement('span');$('body').append(marker);
 const d=await window.GasbolaOriginalEntry.aiProduction({op:'creditRead'});
 if(state!==scope||!aiControlAllowed()||!$('dialog').open||!marker.isConnected)return;
 const integer=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000000;
 const allowed=['club.announcement','identity.bio','identity.playerBio','identity.brandGuide','recruitment.caption','recruitment.onboarding','agenda.training','competition.tactics','media.caption','media.calendar','sponsor.proposal','sponsor.contract','sponsor.outreach','development.plan','identity.logo','identity.jersey','recruitment.poster','media.poster','media.video'];
 if(!integer(d?.revision)||typeof d.globalEnabled!=='boolean'||!Array.isArray(d.prices)||d.prices.length!==allowed.length||new Set(d.prices.map(x=>x.task)).size!==allowed.length||d.prices.some(x=>!allowed.includes(x.task)||!(x.units===null||integer(x.units)&&x.units>=1&&x.units<=100000)))throw Error('INVALID_WORKSPACE_RESPONSE');
 if(d?.contract!=='GASBOLA_PROMO_CREDIT_V1'||d.cashValue!==false||d.paymentsEnabled!==false||typeof d.enabled!=='boolean'||!['available','held','spent'].every(k=>integer(d[k]))||!Array.isArray(d.events)||d.events.length>40||d.events.some(e=>!['PROMOTION','TEXT','MEDIA'].includes(e.modality)||!['GRANT','HOLD','CAPTURE','RELEASE'].includes(e.kind)||!integer(e.units)||!e.units||! /^[a-f0-9-]{36}$/.test(e.requestId)||!Number.isFinite(Date.parse(e.createdAt))))throw Error('INVALID_WORKSPACE_RESPONSE');
 aiCreditSnapshot={scope,d};const editable=!d.enabled&&!d.globalEnabled;
 adminPanel('aiCreditOpen','Kredit promosi AI',card('Saldo uji internal',empty((d.enabled?'Kebijakan kredit uji aktif.':'Kebijakan kredit uji nonaktif.')+' Unit promosi bukan uang, tidak dapat ditransfer atau dicairkan. Pembayaran pelanggan tidak tersedia.')+row('Tersedia',d.available+' kredit')+row('Dicadangkan',d.held+' kredit')+row('Terpakai',d.spent+' kredit')+(editable?btn('Alokasikan kredit uji sendiri','aiCreditGrant'):'')+empty('Alokasi uji maksimal 1.000 per tindakan, 10.000 per hari UTC. Tidak berlaku untuk pengguna lain.'))+
 card('Harga kredit per skill',adminList(d.prices,x=>row(adminTaskName(x.task),x.units===null?'Belum ditetapkan':x.units+' kredit',editable?btn('Edit harga kredit','aiCreditPrice',x.task):''))+empty('Rancangan harga noncash. Menyimpan tidak mengaktifkan produksi atau pembayaran.'))+
 card('Jurnal terbaru',pageList(d.events.map(e=>row(({GRANT:'Pemberian',HOLD:'Cadangan',CAPTURE:'Pemakaian',RELEASE:'Pengembalian'})[e.kind]+' · '+e.modality,e.units+' kredit · '+new Date(e.createdAt).toLocaleString('id-ID'))))||empty('Belum ada jurnal kredit.'))+(window.GASBOLA_SUPABASE_PREVIEW?.originalAIEntitlementAdminCandidate===true?btn('Hak akses AI pelanggan','aiEntitlementAdminOpen'):'')+btn('Kembali','aiGatewayOpen'));
}


function aiEntitlementAdminPanel(){
 if(!aiControlAllowed()||window.GASBOLA_SUPABASE_PREVIEW?.originalAIEntitlementAdminCandidate!==true)throw Error('FORBIDDEN');
 const scope=state,actor=state.profile.uid,showCredit=window.GASBOLA_SUPABASE_PREVIEW.originalAICustomerCreditAdminCandidate===true&&typeof window.GBCustomerCredit?.mount==='function';
 adminPanel('aiCreditOpen','Hak akses AI pelanggan','<section id="gbEntitlementAdmin"></section>');
 const host=$('gbEntitlementAdmin'),current=()=>host.isConnected&&$('dialog').open&&state===scope&&state.profile.uid===actor&&aiControlAllowed()&&!leaving&&window.GASBOLA_SUPABASE_PREVIEW?.originalAIEntitlementAdminCandidate===true;
 const el=(tag,t,parent=host)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;parent.append(n);return n};
 const invoke=body=>{if(!current())throw Error('WORKSPACE_CHANGED');if(['customerCreditAdminRead','customerCreditAdminGrant'].includes(body.op)&&window.GASBOLA_SUPABASE_PREVIEW?.originalAICustomerCreditAdminCandidate!==true)throw Error('FORBIDDEN');return window.GasbolaOriginalEntry.aiProduction(body)};
 const need=v=>{if(!v)throw Error('INVALID_WORKSPACE_RESPONSE')},uid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x),num=x=>Number.isSafeInteger(x)&&x>=0;
 const tasks=['identity.bio','identity.playerBio','identity.brandGuide','recruitment.onboarding','agenda.training','sponsor.proposal','sponsor.outreach','media.caption','development.plan'];
 const multimedia=['identity.logo','media.video','identity.photo'];
 el('p','Kelola hak per akun dan layanan. Perubahan hak tidak menambah kredit atau menjalankan AI.');
 const l=el('label','Cari nama profil (minimal 2 karakter)'),query=el('input',undefined,l);query.maxLength=80;query.type='search';
 const search=el('button','Cari akun');search.type='button';const msg=el('p');msg.setAttribute('role','status');const results=el('section'),detail=el('section');let busy=false;
 const lookup=el('div','');lookup.className='gb-entitlement-lookup';host.prepend(lookup);lookup.append(host.querySelector('p'),l,search);
 results.className='gb-entitlement-results';detail.className='gb-entitlement-detail';
 query.oninput=()=>{if(!busy){results.replaceChildren();detail.replaceChildren();msg.textContent=''}};
 query.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search.click()}};
 const run=async fn=>{if(!current()||busy)return;busy=true;const controls=[...host.querySelectorAll('button,input,select,textarea')].map(n=>[n,n.disabled]);for(const [n] of controls)n.disabled=true;try{await fn()}catch{if(current())msg.textContent='Permintaan belum terverifikasi. Muat ulang data sebelum perubahan berikutnya.'}finally{busy=false;if(current())for(const [n,old] of controls)if(n.isConnected)n.disabled=old}};
 const open=async account=>{detail.replaceChildren();const d=await invoke({op:'entitlementAdminRead',search:null,target:account.id});if(!current())return;
  need(d?.contract==='GASBOLA_AI_ENTITLEMENT_ADMIN_V1'&&d.actor===actor&&d.account?.id===account.id&&typeof d.account.name==='string'&&typeof d.policyEnabled==='boolean'&&d.paymentsEnabled===false&&['available','held','spent'].every(k=>num(d[k]))&&Array.isArray(d.skills)&&[tasks.length,tasks.length+2,tasks.length+multimedia.length].includes(d.skills.length)&&tasks.every(t=>d.skills.some(s=>s.task===t))&&(d.skills.length===tasks.length||['identity.logo','media.video'].every(t=>d.skills.some(s=>s.task===t)))&&new Set(d.skills.map(s=>s.task)).size===d.skills.length&&d.skills.every(s=>[...tasks,...multimedia].includes(s.task)&&typeof s.enabled==='boolean'&&num(s.revision)&&(s.creditUnits===null||num(s.creditUnits)&&s.creditUnits>0)));
  results.replaceChildren();msg.textContent='';
  el('h3',d.account.name+' · '+account.id.slice(-8),detail);
  const balance=el('p','',detail),updateBalance=b=>{balance.textContent='Kredit tersedia '+b.available+' · tertahan '+b.held+' · terpakai '+b.spent};
  updateBalance(d);
  if(showCredit){
   const root=el('section','',detail);root.className='gb-customer-credit';
   window.GBCustomerCredit.mount({root,actor,account:d.account,current,invoke,run,updateBalance});
  }
  el('h4','Hak akses layanan',detail);
  el('p',d.policyEnabled?'Kebijakan akses global aktif. Produksi diatur terpisah.':'Kebijakan akses global nonaktif.',detail);
  const label=el('label','Pilih layanan',detail),select=el('select',undefined,label);for(const s of d.skills){const o=el('option',adminTaskName(s.task)+' · '+(s.enabled?'Diizinkan':'Ditutup'),select);o.value=s.task}
  const info=el('p',undefined,detail),whyLabel=el('label','Alasan perubahan (3–240 karakter)',detail),why=el('textarea',undefined,whyLabel);why.maxLength=240;
  const consentLabel=el('label','',detail),consent=el('input',undefined,consentLabel);consent.type='checkbox';consentLabel.append('Saya menyetujui perubahan hak akun ini.');
  const save=el('button','Simpan perubahan hak',detail);save.type='button';save.disabled=true;
  const refresh=()=>{const s=d.skills.find(x=>x.task===select.value);info.textContent=(s.enabled?'Cabut hak akses':'Berikan hak akses')+' · '+(s.creditUnits===null?'Harga belum ditetapkan':s.creditUnits+' kredit');consent.checked=false;save.disabled=true};select.onchange=refresh;why.oninput=()=>{consent.checked=false;save.disabled=true};consent.onchange=()=>{save.disabled=!consent.checked||why.value.trim().length<3};refresh();
  save.onclick=()=>{if(!current()||busy||!consent.checked||save.disabled||!save.isConnected)return;const s=d.skills.find(x=>x.task===select.value),reason=why.value.trim(),requestId=crypto.randomUUID();run(async()=>{
   const x=await invoke({op:'entitlementAdminSave',requestId,target:account.id,task:s.task,revision:s.revision,enabled:!s.enabled,reason});if(!current())return;need(x?.contract==='GASBOLA_AI_ENTITLEMENT_CHANGE_V1'&&x.target===account.id&&x.task===s.task&&x.requestId===requestId&&x.revision===s.revision+1&&x.enabled===!s.enabled&&x.paymentsEnabled===false);await open(account);if(current())msg.textContent='Hak akses diperbarui dan dicatat. Tidak ada perubahan kredit.';
  })};
 };
 search.onclick=()=>run(async()=>{detail.replaceChildren();results.replaceChildren();const q=query.value.trim();need(q.length>=2&&q.length<=80);const d=await invoke({op:'entitlementAdminRead',search:q,target:null});if(!current())return;need(d?.contract==='GASBOLA_AI_ENTITLEMENT_SEARCH_V1'&&d.actor===actor&&typeof d.policyEnabled==='boolean'&&Array.isArray(d.accounts)&&d.accounts.length<=20&&d.accounts.every(x=>uid(x.id)&&x.id!==actor&&typeof x.name==='string'&&x.name.length<=160));for(const account of d.accounts){const b=el('button',account.name+' · '+account.id.slice(-8),results);b.type='button';b.onclick=()=>run(()=>open(account))}msg.textContent=d.accounts.length?d.accounts.length+' akun ditemukan. Pilih akun yang benar.':'Akun tidak ditemukan.'});
}

function aiCreditEdit(kind,id=''){
 const snap=aiCreditSnapshot;if(!snap||snap.scope!==state||!aiControlAllowed()||snap.d.enabled||snap.d.globalEnabled)throw Error('FORBIDDEN');
 const x=snap.d.prices.find(p=>p.task===id),grant=kind==='CREDIT_GRANT';
 if(!grant&&(kind!=='CREDIT_PRICE'||!x))throw Error('FORBIDDEN');
 const max=grant?1000:100000;
 adminForm('aiCreditOpen',grant?'Alokasi kredit uji sendiri':'Harga kredit · '+adminTaskName(id),empty(grant?'Kredit promosi noncash hanya untuk akun Super Admin ini. Tidak menambah saldo rupiah AIport.':'Harga akan diperiksa ulang sebelum setiap reservasi. Tidak mengaktifkan produksi.')+field('Jumlah kredit','units',grant?'':x.units||'','number','required min="1" max="'+max+'" step="1"'),async(v,_,request)=>{
  if(busy||state!==snap.scope||!aiControlAllowed())return false;
  const n=/^[0-9]+$/.test(v.units)?Number(v.units):NaN;
  if(!Number.isSafeInteger(n)||n<1||n>max){notice('Periksa jumlah kredit.');return false}
  if(!confirm(grant?'Catat alokasi '+n+' kredit promosi untuk akun sendiri?':'Simpan rancangan '+n+' kredit untuk '+id+'?'))return false;
  busy=true;try{await window.GasbolaOriginalEntry.aiGatewayControl({request,revision:snap.d.revision,change:grant?{kind,units:n}:{kind,task:id,units:n}});aiCreditSnapshot=null;notice('Rancangan tercatat. Buka kembali jurnal kredit.');return true}catch(e){notice(error(e));return false}finally{busy=false}
 });
}

let aiBillingSnapshot=null;
async function aiBillingPanel(day=new Date().toISOString().slice(0,10)){
 if(!aiControlAllowed())throw Error('FORBIDDEN');const scope=state;aiBillingSnapshot=null;
 adminPanel('aiBillingOpen','Rekonsiliasi biaya AI',empty('Memuat catatan…'));const marker=document.createElement('span');$('body').append(marker);
 const d=await window.GasbolaOriginalEntry.aiProduction({op:'billingRead',dayUtc:day});
 if(state!==scope||!aiControlAllowed()||!$('dialog').open||!marker.isConnected)return;
 const validReceipt=x=>typeof x==='string'&&/^(chatcmpl_|job_)[A-Za-z0-9_-]{1,120}$/.test(x),validAmount=x=>typeof x==='string'&&/^\d{1,10}(\.\d{1,4})?$/.test(x);
 if(d?.contract!=='GASBOLA_AI_BILLING_V1'||d.dayUtc!==day||d.actualBillingVerified!==false||!Array.isArray(d.jobs)||d.jobs.length>40||d.jobs.some(x=>!['TEXT','MEDIA'].includes(x.modality)||! /^[a-f0-9-]{36}$/.test(x.requestId)||typeof x.task!=='string'||x.task.length>100||!['RESERVED','RUNNING','SUCCEEDED','UNKNOWN','SUBMITTING','PENDING','PROCESSING','IMPORTING','PROVIDER_FAILED','IMPORTED','CANCELLED'].includes(x.state)||!Number.isSafeInteger(x.estimatedIdr)||x.estimatedIdr<1||!(x.providerReceipt===null||validReceipt(x.providerReceipt))||!(x.operatorAmountIdr===null||validAmount(x.operatorAmountIdr))||!(x.statementRef===null||typeof x.statementRef==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{2,79}$/.test(x.statementRef))))throw Error('INVALID_WORKSPACE_RESPONSE');
 aiBillingSnapshot={scope,d};
 adminPanel('aiBillingOpen','Rekonsiliasi biaya AI',card('Tanggal pekerjaan (UTC)',field('Tanggal','billingDay',day,'date')+btn('Muat tanggal','aiBillingDate')+empty('Maksimal 40 pekerjaan akun ini per tanggal, sampai 90 hari. Cocokkan ID provider dengan bukti transaksi AIport. Catatan manual bukan invoice terverifikasi.'))+
 card('Bukti biaya per pekerjaan',pageList(d.jobs.map(x=>row(x.task+' · '+x.modality,'Estimasi '+money(x.estimatedIdr)+' · '+x.state+' · '+(x.operatorAmountIdr!==null?'Catatan operator Rp'+x.operatorAmountIdr+' · '+x.statementRef:x.providerReceipt||'Tidak ada receipt terverifikasi'),x.operatorAmountIdr===null&&x.providerReceipt&&['SUCCEEDED','IMPORTED','PROVIDER_FAILED'].includes(x.state)?btn('Catat bukti','aiBillingRecord',x.modality+'|'+x.requestId):'')))||empty('Belum ada pekerjaan pada tanggal ini.'))+btn('Kembali','aiGatewayOpen'));
}
function aiBillingRecord(value){
 const snap=aiBillingSnapshot;if(!snap||snap.scope!==state||!aiControlAllowed())throw Error('FORBIDDEN');const [modality,requestId]=value.split('|'),x=snap.d.jobs.find(j=>j.modality===modality&&j.requestId===requestId);
 if(!x?.providerReceipt||x.operatorAmountIdr!==null||!['SUCCEEDED','IMPORTED','PROVIDER_FAILED'].includes(x.state))throw Error('FORBIDDEN');
 adminForm('aiBillingOpen','Catat bukti biaya',empty('ID provider: '+x.providerReceipt+'. Cocokkan dengan rincian transaksi AIport. Catatan tidak dapat ditimpa; tidak memotong kredit pengguna.')+field('Referensi transaksi unik (bukan API key)','statement','','text','required minlength="3" maxlength="80"')+field('Biaya IDR persis pada bukti (maks. 4 desimal, gunakan titik)','amount','','text','required maxlength="15"'),async(v)=>{
  if(busy||state!==snap.scope||!aiControlAllowed())return false;
  const statementRef=v.statement.trim(),amountIdr=v.amount.trim();
  if(!/^[A-Za-z0-9][A-Za-z0-9._:-]{2,79}$/.test(statementRef)||/^(sk-|AIza|sb_|eyJ|aip_)/i.test(statementRef)||!/^(0|[1-9][0-9]{0,9})(\.[0-9]{1,4})?$/.test(amountIdr)||Number(amountIdr)>1000000000){notice('Periksa referensi dan nominal IDR.');return false}
  if(!confirm('Saya telah mencocokkan ID provider, referensi transaksi dan biaya ini dengan bukti AIport. Simpan catatan yang tidak dapat ditimpa?'))return false;
  busy=true;try{const d=await window.GasbolaOriginalEntry.aiProduction({op:'billingRecord',modality,requestId,receipt:x.providerReceipt,statementRef,amountIdr,confirmed:true});if(d?.operatorRecorded!==true||d.actualBillingVerified!==false||d.requestId!==requestId)throw Error('INVALID_RESPONSE');aiBillingSnapshot=null;notice('Bukti manual tercatat. Buka kembali rekonsiliasi.');return true}catch(e){notice(error(e));return false}finally{busy=false}
 });
}

let aiMediaSnapshot=null;
async function aiMediaControlPanel(){
 if(!aiControlAllowed())throw Error('FORBIDDEN');const scope=state;aiMediaSnapshot=null;
 adminPanel('aiMediaControl','Kontrol multimedia',empty('Memuat kebijakan…'));const panel=$('body'),marker=document.createElement('span');panel.append(marker);
 const d=await window.GasbolaOriginalEntry.aiProduction({op:'mediaControl'});
 if(state!==scope||!aiControlAllowed()||!$('dialog').open||!marker.isConnected)return;
 const validInt=x=>Number.isSafeInteger(x)&&x>=0,allowed=['identity.logo','identity.jersey','recruitment.poster','media.poster','media.video'],all=[...allowed,'identity.photo','merchandise.photo'];
 if(d?.contract!=='GASBOLA_MEDIA_CONTROL_V1'||d.actualBillingVerified!==false||!validInt(d.revision)||!validInt(d.globalBudgetIdr)||!validInt(d.maxEstimatedIdr)||!validInt(d.mediaBudgetIdr)||typeof d.globalEnabled!=='boolean'||typeof d.mediaEnabled!=='boolean'||!Array.isArray(d.routes)||d.routes.length!==7||new Set(d.routes.map(x=>x.task)).size!==7||d.routes.some(x=>!all.includes(x.task)||x.configurable!==allowed.includes(x.task)||!(x.estimatedIdr===null||validInt(x.estimatedIdr))||!(x.model===null||['gpt-image-2','gpt-image-2-img2img','seedance-2.0-fast'].includes(x.model))||!(x.resolution===null||['1k','720p'].includes(x.resolution)))||!d.usage||!['textEstimatedIdr','mediaEstimatedIdr','textCalls','mediaCalls','unresolvedCalls'].every(k=>validInt(d.usage[k])))throw Error('INVALID_WORKSPACE_RESPONSE');
 aiMediaSnapshot={scope,d};const editable=!d.globalEnabled&&!d.mediaEnabled&&d.provider==='AIPORT_TEXT';
 adminPanel('aiMediaControl','Kontrol multimedia',card('Anggaran dan model',empty('Rancangan media. '+(d.mediaEnabled?'Kebijakan media aktif.':'Kebijakan media nonaktif.')+' Aktivasi memerlukan persetujuan terpisah.')+row('Batas global',money(d.globalBudgetIdr))+row('Batas multimedia',money(d.mediaBudgetIdr),editable?btn('Atur','aiMediaGlobal'):'')+btn('Nonaktifkan seluruh produksi AI','aiMediaDisable'))+
 card('Pemakaian hari ini (UTC)',row('Estimasi teks',money(d.usage.textEstimatedIdr)+' · '+d.usage.textCalls+' pekerjaan')+row('Estimasi multimedia',money(d.usage.mediaEstimatedIdr)+' · '+d.usage.mediaCalls+' pekerjaan')+row('Belum tuntas / tidak pasti',String(d.usage.unresolvedCalls))+empty('Jumlah cadangan estimasi, bukan saldo, tagihan atau rekonsiliasi aktual.'))+
 card('Model dan estimasi per skill',adminList(d.routes,x=>row(adminTaskName(x.task),x.configurable?(x.model||'Belum dikonfigurasi')+' · '+(x.estimatedIdr===null?'—':money(x.estimatedIdr)):'Menunggu izin referensi',editable&&x.configurable&&d.mediaBudgetIdr>0?btn('Edit estimasi','aiMediaTask',x.task):'')))+btn('Kembali','aiGatewayOpen'));
}
function aiMediaEdit(kind,id=''){
 const snap=aiMediaSnapshot;if(!snap||snap.scope!==state||!aiControlAllowed())throw Error('FORBIDDEN');const {scope,d}=snap,x=d.routes.find(z=>z.task===id);
 if(kind!=='MEDIA_DISABLE'&&(d.globalEnabled||d.mediaEnabled||d.provider!=='AIPORT_TEXT'||kind==='MEDIA_TASK'&&!x?.configurable))throw Error('FORBIDDEN');
 const max=kind==='MEDIA_GLOBAL'?d.globalBudgetIdr:Math.min(d.maxEstimatedIdr,d.mediaBudgetIdr);
 const content=kind==='MEDIA_DISABLE'?empty('Hentikan penerimaan pekerjaan teks dan multimedia baru; simpan riwayat produksi.'):empty(kind==='MEDIA_TASK'?'Model ditetapkan server untuk pilot. Masukkan estimasi berdasarkan harga provider yang telah diperiksa.':'Anggaran multimedia merupakan bagian dari batas pusat, bukan tambahan.')+field('Estimasi rupiah','amount',(kind==='MEDIA_GLOBAL'?d.mediaBudgetIdr:x.estimatedIdr)||'','number','required min="1" max="'+max+'" step="1"');
 adminForm('aiMediaControl',kind==='MEDIA_DISABLE'?'Nonaktifkan AI':kind==='MEDIA_GLOBAL'?'Anggaran multimedia':'Estimasi · '+adminTaskName(id),content,async(v,_,request)=>{
  if(busy||state!==scope||!aiControlAllowed())return false;
  const change={kind};if(kind!=='MEDIA_DISABLE'){const n=/^[0-9]+$/.test(v.amount)?Number(v.amount):NaN;if(!Number.isSafeInteger(n)||n<1||n>max)return false;if(kind==='MEDIA_GLOBAL')change.dailyBudgetIdr=n;else Object.assign(change,{task:id,estimatedIdr:n})}
  busy=true;try{await window.GasbolaOriginalEntry.aiGatewayControl({request,revision:d.revision,change});aiMediaSnapshot=null;notice('Kebijakan tersimpan. Buka kembali kontrol multimedia.');return true}catch(e){notice(error(e));return false}finally{busy=false}
 });
}

function platformContent(includeIntegration=true,scope='all'){if(!state.platform||state.demo===true)throw Error('FORBIDDEN');const x=state.platformSummary,canReview=!originalMode||feature('originalOnboarding')&&dashboardWritable(),review=(yes,no,id)=>canReview?'<div class="actions">'+btn('Setujui',yes,id,true)+btn('Tolak',no,id)+'</div>':empty('Perubahan tidak tersedia dalam mode lihat.');const manage=originalMode&&feature('originalPlatformClubManagement')?card('Kelola klub',pageList((state.adminClubs||[]).map(c=>row(c.name,c.city+' · '+(status[c.status]||c.status),'<div class="actions">'+(['PENDING','APPROVED','SUSPENDED'].includes(c.status)?btn('Edit','originalPlatformEdit',c.id):'')+(['APPROVED','SUSPENDED'].includes(c.status)?btn(c.status==='APPROVED'?'Tangguhkan':'Aktifkan kembali','originalPlatformStatus',c.id):'')+'</div>')))||empty('Belum ada klub.')):'';const visibleClubs=()=>{const records=new Map();for(const c of state.directory||[])records.set(c.id,{...c,scope:'Direktori publik'});for(const c of state.clubs||[])if(c.demo!==true)records.set(c.id,{...c,scope:'Klub akun ini'});for(const c of state.reviewClubs||[])records.set(c.id,{...c,scope:'Menunggu verifikasi'});return card('Klub yang tersedia',empty('Daftar terbatas dari direktori dan pengajuan yang sudah tersedia. Ini bukan seluruh registri platform.')+(pageList([...records.values()].map(c=>row(c.name,[c.city,sport[c.sport]||c.sport,c.scope].filter(Boolean).join(' · '))))||empty('Belum ada klub pada cakupan data ini.'))+btn('Tinjau pengajuan','platformVerification','',true))};if(scope==='manage')return manage||empty('Pengelolaan status klub belum tersedia.');if(scope==='clubs')return (x?card('Daftar klub',pageList(x.clubs.map(c=>row(c.name,c.city+' · '+(status[c.status]||c.status)+' · '+c.memberCount+' anggota · '+c.matchCount+' laga'+(c.ownerName?' · Owner: '+c.ownerName:''))))||empty('Belum ada klub.')):visibleClubs())+manage;return (includeIntegration&&originalMode&&feature('integrationControl')?card('Pusat integrasi',empty('Kelola rancangan provider dan batas biaya tanpa membuka layanan.')+btn('Buka pusat integrasi','integrationControlOpen','',true)):'')+(x?'<div class="metrics">'+[['Klub aktif',x.counts.activeClubs],['Pengajuan klub',x.counts.pendingClubs],['Keanggotaan',x.counts.approvedMemberships]].map(([k,v])=>'<div class="metric"><b>'+v+'</b><small>'+k+'</small></div>').join(''):'')+card('Pengajuan klub',pageList(state.reviewClubs.map(c=>row(c.name,c.city+' · '+sport[c.sport],review('clubApprove','clubReject',c.id))))||empty('Tidak ada pengajuan.'))+card('Pengajuan pengurus',pageList((x?x.roleQueue:state.requests.filter(r=>r.status==='PENDING')).map(r=>row(r.memberName,(roles[r.role]||r.role)+(r.clubName?' · '+r.clubName:''),review('roleApprove','roleReject',r.id))))||empty('Tidak ada pengajuan.'))+(scope==='verification'?'':(x?card('Daftar klub',pageList(x.clubs.map(c=>row(c.name,c.city+' · '+(status[c.status]||c.status)+' · '+c.memberCount+' anggota · '+c.matchCount+' laga'+(c.ownerName?' · Owner: '+c.ownerName:''))))||empty('Belum ada klub.')):'')+manage)}
function platformPage(){if(!canonicalPlatformAllowed())throw Error('FORBIDDEN');const connected=window.GASBOLA_SUPABASE_PREVIEW?.originalPlatformConsoleCandidate===true&&dashboardWritable(),x=state.platformSummary;const tools='<section class="gb-platform-tools" aria-label="Pengaturan platform">'+(feature('integrationControl')?btn('Integrasi & provider','integrationControlOpen','',true):'')+(aiControlAllowed()?btn('Kontrol AI & biaya','aiGatewayOpen')+btn('Jurnal kredit AI','aiCreditOpen')+btn('Rekonsiliasi biaya AI','aiBillingOpen'):'')+'</section>';const overview='<div class="gb-platform-metrics">'+[['Klub aktif',x?.counts?.activeClubs],['Pengajuan klub',x?.counts?.pendingClubs],['Keanggotaan',x?.counts?.approvedMemberships]].map(([label,v])=>'<div><strong>'+E(v??'—')+'</strong><span>'+E(label)+'</span></div>').join('')+'</div><p class="gb-platform-hint">Tinjau pengajuan dan kelola layanan platform melalui menu di samping.</p>';return '<h1>Pengelola GASBOLA</h1><p class="muted">Administrasi platform · Super Admin</p><div id="gbPlatformControl">'+(!connected?'<section data-platform-local="overview">'+overview+'</section><section data-platform-local="clubs">'+platformContent(false,'clubs')+'</section>':'')+'<section data-platform-local="club-actions">'+platformContent(false,'manage')+'</section><section data-platform-local="verification">'+platformContent(false,'verification')+'</section><section data-platform-local="services">'+tools+'</section></div>'}
function platformPanel(){if(originalMode){if(!canonicalPlatformAllowed())throw Error('FORBIDDEN');change('platform');return}openPanel('Pengelola GASBOLA',platformContent())}

function score(f){let a=0,b=0;for(const e of f.events){if(!['GOAL','OWN_GOAL'].includes(e.kind))continue;if(e.kind==='GOAL'?e.teamId===f.home:e.teamId===f.away)a++;else b++}return a+' : '+b}
function participants(c,f){return GBCompetition.participants(c,f).map(m=>[m.id,c.teams.find(t=>t.id===m.teamId).label+' · '+m.name])}
function competitionScope(c){
  if(originalMode&&feature('canonicalSquadLogos'))return 'C|'+c.id;
  return c.seasonId?'S|'+c.seasonId:c.dayId?'D|'+c.dayId:'C|'+c.id;
}
function squadName(team,scope){
  const subject=scope+'|'+team.id,{source}=squadSource(subject);
  const hasLogo=feature('canonicalSquadLogos')||feature('squadLogos')&&source?.squadLogos?.[team.id];
  const attributes=hasLogo?' data-media-kind="SQUAD" data-media-id="'+E(subject)+'"':'';
  const color=/^#[a-f0-9]{6}$/i.test(team.color)?team.color:'#69746c';
  return '<span class="gb-squad-name"><span aria-hidden="true" class="gb-squad-badge" style="--squad-color:'+color+'"'+attributes+'>'+E(team.label.trim().split(/\s+/).map(w=>w[0]).slice(0,2).join(''))+'</span>'+E(team.label)+'</span>';
}
function logoControls(teams,scope){
  if(!feature('squadLogos')||!can('OWNER','MATCH_ADMIN'))return '';
  if(originalMode){const [kind,uid]=scope.split('|'),q=find(({S:'seasons',D:'days',C:'comps'})[kind],uid);if(!feature('canonicalSquadLogos')||!dashboardWritable()||!q||q.clubId!==cid||(kind==='C'?(!q.fixtures.length||!q.fixtures.every(f=>fixtureEditable(f,q))):kind==='S'?!seasonEditable(q):q.status!=='OPEN'||!agendaCanDraw(q)))return ''}
  return '<details class="gb-squad-controls"><summary>Logo tim</summary><div class="actions">'+teams.map(t=>btn('Logo '+t.label,'squadLogo',scope+'|'+t.id)).join('')+'</div></details>';
}
// Sporting rank follows the existing shared-place rule, not the SQL display row number.
function sportingRankedRows(rows){
 const hasResults=rows.some(r=>r.main>0);let previous=null,rank=0;
 return rows.map((r,i)=>{const key=[r.points,r.gf-r.ga,r.gf].join('|');if(key!==previous)rank=i+1;previous=key;return {...r,sportingRank:hasResults?rank:null};});
}
function standingsTable(rows,teams,scope,compact=false){
  const ranked=sportingRankedRows(rows),note='Peringkat bersama bila poin, selisih gol dan gol memasukkan sama.'+(!ranked.some(r=>r.main>0)?' Belum ada laga final; peringkat belum terbentuk.':'');
  if(compact){return '<div class="gb-standings gb-matchday-standings" role="region" aria-label="Klasemen lengkap" tabindex="0"><table><thead><tr>'+['#','Tim','Main','M','S','K','GM–GK','SG','Poin'].map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+ranked.map(r=>'<tr><td>'+E(r.sportingRank??'–')+'</td><th scope="row">'+squadName(teams.find(t=>t.id===r.id),scope)+'</th>'+[r.main,r.win,r.draw,r.loss,r.gf+'–'+r.ga,r.gf-r.ga,r.points].map(n=>'<td>'+E(n)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><small class="muted">Menang 3 · Seri 1 · Kalah 0 · GM/GK: gol memasukkan/kemasukan. '+E(note)+'</small>'}
  const cols=[['Main','Bermain'],['M','Menang'],['S','Seri'],['K','Kalah'],['GM','Gol memasukkan'],['GK','Gol kemasukan'],['SG','Selisih gol'],['Poin','Poin']];
  const head=cols.map(([short,full])=>'<th scope="col"><abbr title="'+full+'">'+short+'</abbr></th>').join('');
  return '<div class="gb-standings" role="region" aria-label="Klasemen lengkap" tabindex="0"><table><thead><tr><th scope="col">#</th><th scope="col">Tim</th>'+head+'</tr></thead><tbody>'+
    ranked.map(r=>'<tr><td>'+E(r.sportingRank??'–')+'</td><th scope="row">'+squadName(teams.find(t=>t.id===r.id),scope)+'</th>'+
      [r.main,r.win,r.draw,r.loss,r.gf,r.ga,r.gf-r.ga,r.points].map(n=>'<td>'+E(n)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
    '<small class="muted">GM gol memasukkan · GK gol kemasukan · SG selisih gol. '+E(note)+'</small>';
}
function disciplinePolicyEditable(c){return originalMode&&feature('canonicalDisciplinePolicy')&&dashboardWritable()&&can('OWNER')&&c?.clubId===cid&&c.fixtures.length>0&&c.fixtures.every(f=>fixtureEditable(f,c))}
function disciplinePolicySummary(c){
 if(!c.disciplinePolicy&&!disciplinePolicyEditable(c))return '';
 const p=c.disciplinePolicy;
 return '<div class="gb-discipline-summary">'+empty(p?'Regulasi kartu aktif · '+(p.secondYellow?'Kuning kedua = pengusiran':'Kuning kedua tidak otomatis mengusir')+' · Merah '+p.redBan+' laga skors'+(p.yellowLimit?' · '+p.yellowLimit+' kuning = '+p.yellowBan+' laga skors':' · tanpa akumulasi kuning'):'Regulasi kartu: pencatatan saja (sanksi otomatis nonaktif).')+(disciplinePolicyEditable(c)?btn('Atur regulasi kartu','disciplinePolicy',c.id):'')+'</div>';
}
function disciplinePolicyPanel(id){
 const c=find('comps',id);if(!disciplinePolicyEditable(c))throw Error('SCHEDULE_LOCKED');
 const p=c.disciplinePolicy||{secondYellow:true,redBan:1,yellowLimit:0,yellowBan:0};
 modal('Regulasi kartu',empty('Aturan opsional, hanya untuk kompetisi ini. Kartu tidak mengubah skor atau poin klasemen. Jika skorsing diaktifkan, laga dijalankan sesuai urutan jadwal dan koreksi dimulai dari laga terakhir. Akumulasi direset pada kompetisi baru; sanksi bersamaan memakai jumlah laga terbesar.')+settingsSelect('Mode','enabled',!!c.disciplinePolicy,[['false','Pencatatan kartu saja'],['true','Regulasi otomatis']])+settingsSelect('Kuning kedua dalam satu laga','secondYellow',p.secondYellow,[['true','Pengusiran'],['false','Catatan saja']])+field('Skors akibat merah / pengusiran','redBan',p.redBan,'number','min="0" max="5" step="1"')+field('Ambang akumulasi kartu kuning (0 = nonaktif)','yellowLimit',p.yellowLimit,'number','min="0" max="10" step="1"')+field('Jumlah laga skors akumulasi','yellowBan',p.yellowBan,'number','min="0" max="5" step="1"'),(v,_,r)=>{
  if(!disciplinePolicyEditable(find('comps',id)))throw Error('SCHEDULE_LOCKED');
  const policy=v.enabled==='true'?{secondYellow:v.secondYellow==='true',redBan:Number(v.redBan),yellowLimit:Number(v.yellowLimit),yellowBan:Number(v.yellowBan)}:null;
  if(policy&&(!Number.isInteger(policy.redBan)||policy.redBan<0||policy.redBan>5||!Number.isInteger(policy.yellowLimit)||!Number.isInteger(policy.yellowBan)||!(policy.yellowLimit===0?policy.yellowBan===0:policy.yellowLimit>=2&&policy.yellowLimit<=10&&policy.yellowBan>=1&&policy.yellowBan<=5)))throw Error('INVALID_DISCIPLINE_POLICY');
  return mutate('competition.disciplinePolicy',{compId:id,policy},r);
 });
}
function disciplineFixtureNotice(c,f){
 const ids=f.suspended||[];if(!ids.length)return '';
 const ps=GBCompetition.participants(c,f);
 return empty('Skorsing laga ini: '+ids.map(id=>ps.find(p=>p.id===id)?.name||mname(id)).join(', ')+'. Pemain tersebut tidak dapat dicatat bermain.');
}
function tables(c,compact=false){
  const pool=new Map();
  for(const f of c.fixtures.filter(f=>f.status==='FINISHED')){
    for(const p of GBCompetition.participants(c,f))pool.set(p.id,p.name);
  }
  const players=Array.from(pool,([id,name])=>({name,...GBCompetition.stats([c],id)}));
  const metrics=[['main','Penampilan pemain (top 10)'],['goals','Top gol'],['assists','Top assist'],['ownGoals','Gol bunuh diri'],['saves','Top save'],['motm','MOTM laga']];
  if(feature('keeperCleanSheets'))metrics.push(['cleanSheets','Clean sheet kiper']);
  if(feature('canonicalDiscipline')||players.some(p=>p.yellowCards||p.redCards||p.fouls))metrics.push(['yellowCards','Kartu kuning'],['redCards','Kartu merah langsung'],['fouls','Pelanggaran']);if(c.disciplinePolicy)metrics.push(['secondYellowDismissals','Pengusiran kuning kedua']);
  return '<details open class="gb-match-standings" data-gb-results="'+E(c.id)+'"><summary>Klasemen & statistik</summary>'+empty('Klasemen resmi · '+c.fixtures.filter(f=>f.status==='FINISHED').length+' dari '+c.fixtures.length+' laga selesai. Skor sementara belum dihitung.')+standingsTable(GBCompetition.standings(c),c.teams,competitionScope(c),compact)+
    '<details><summary>Statistik pemain</summary>'+(!c.fixtures.some(f=>f.status==='FINISHED')?empty('Belum ada pertandingan final untuk statistik pemain.'):'')+metrics.map(([key,label])=>'<h3>'+label+'</h3>'+
      (players.filter(p=>p[key]>0).sort((a,b)=>b[key]-a[key]).slice(0,10).map(p=>row(p.name,String(p[key]))).join('')||empty('Belum ada catatan.'))).join('')+'</details></details>';
}
function sessionAwardEligible(c,fs){const eligible=new Map();for(const f of fs)for(const p of GBCompetition.participants(c,f))if(f.played.includes(p.id))eligible.set(p.id,p.name);return eligible}
function sessionAwards(c,inline=false){
  if(!feature('sessionMotm'))return '';
  const rows=[...new Set(c.fixtures.map(f=>f.date))].sort().reverse().filter(date=>c.fixtures.filter(f=>f.date===date).every(f=>f.status==='FINISHED')).map(date=>{
    const fs=c.fixtures.filter(f=>f.date===date),id=c.sessionMotm?.[date],players=fs.flatMap(f=>GBCompetition.participants(c,f));
    const winner=players.find(p=>p.id===id);
    const label=new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
    return '<div class="gb-award-row"><div><strong><time datetime="'+E(date)+'">'+E(label)+'</time></strong><p>'+E(winner?.name||'Belum dipilih')+'</p></div>'+(can('OWNER','MATCH_ADMIN')?(inline?'<form class="gb-session-award-form" data-session-award="'+E(c.id+'|'+date)+'">'+'<label>Pilih pemain MOTM<select name="memberId" required>'+[['','Pilih pemain'],...sessionAwardEligible(c,fs)].map(([v,label])=>'<option value="'+E(v)+'"'+(id===v?' selected':'')+'>'+E(label)+'</option>').join('')+'</select></label>'+'<button type="submit" class="primary"'+(dashboardWritable()&&sessionAwardEligible(c,fs).size?'':' disabled')+'>Simpan</button></form>':btn(winner?'Ganti MOTM sesi':'Pilih MOTM sesi','sessionAward',c.id+'|'+date)):'')+'</div>';
  });
  return rows.length?'<section class="gb-session-awards" aria-label="MOTM sesi"><h3>MOTM sesi <small>'+rows.length+' sesi</small></h3>'+pageList(rows,3)+'</section>':'';
}
document.addEventListener('submit',async e=>{const form=e.target.closest?.('form[data-session-award]');if(!form)return;e.preventDefault();if(busy||!dashboardWritable()||!feature('sessionMotm')||!can('OWNER','MATCH_ADMIN'))return;const [id,date]=form.dataset.sessionAward.split('|'),c=scoped('comps').find(c=>c.id===id&&c.dayId===matchdayFocus),fs=c?.fixtures.filter(f=>f.date===date),memberId=form.elements.memberId.value;if(!fs?.length||fs.some(f=>f.status!=='FINISHED')||!sessionAwardEligible(c,fs).has(memberId)){notice('Pilih pemain yang benar-benar bermain pada sesi ini.');return}const b=form.querySelector('button[type=submit]');b.disabled=true;try{await mutate('match.sessionMotm',{compId:id,date,memberId})}finally{if(b.isConnected)b.disabled=false}});
function chooseSessionAward(value){
  const [id,date]=value.split('|'),c=find('comps',id),fixtures=c?.fixtures.filter(f=>f.date===date);
  if(!feature('sessionMotm')||c?.clubId!==cid||!can('OWNER','MATCH_ADMIN')||!fixtures?.length||fixtures.some(f=>f.status!=='FINISHED'))throw Error('FORBIDDEN');
  const eligible=sessionAwardEligible(c,fixtures);
  modal('MOTM sesi · '+date,select('Pemain terbaik sesi','memberId',[['','Pilih pemain'],...eligible]),(p,_,r)=>mutate('match.sessionMotm',{compId:id,date,memberId:p.memberId},r));
  $('form').elements.memberId.required=true;$('form').elements.memberId.value=c.sessionMotm?.[date]||'';
}
// Finalization uses only recorded appearances when starters were locked.
function matchFinalizationSelection(c,f,played,required,locked){
 const pool=GBCompetition.participants(c,f).filter(p=>!(f.suspended||[]).includes(p.id)),chosen=new Set(played),players=pool.filter(p=>chosen.has(p.id));
 const reason=locked&&(chosen.size!==required.size||[...required].some(id=>!chosen.has(id)))?'STARTING_LINEUP_PLAYED_MISMATCH':played.length!==chosen.size||players.length!==chosen.size||![f.home,f.away].every(t=>players.some(p=>p.teamId===t))?'INVALID_PLAYED':[...required].some(id=>!chosen.has(id))?'EVENT_OR_MOTM_NOT_PLAYED':'';
 return {players,keepers:GBCompetition.eligibleKeepers(c,f,players.map(p=>p.id)),reason};
}
function finishMatchPanel(id){
 const [compId,fixtureId]=id.split('|'),[c,f]=getFixture(id),scope=cid,epoch=state.rev;
 if(!can('OWNER','MATCH_ADMIN')||!dashboardWritable()||f.status!=='SCHEDULED')throw Error('FORBIDDEN');
 const ps=participants(c,f).filter(([id])=>!(f.suspended||[]).includes(id)),benchCardsAllowed=feature('canonicalLiveSubstitution'),liveLineup=lockedLineupState(c,f),required=liveLineup?liveLineup.appeared:requiredPlayedEventIds(f,benchCardsAllowed);
 if(f.startingLineup&&!liveLineup)throw Error('STARTING_LINEUP_KICKOFF_REQUIRED');
 const roster=liveLineup?ps.filter(([v])=>required.has(v)).map(([v,t])=>'<p class="muted">✓ '+E(t)+'</p><input type="hidden" name="played" value="'+E(v)+'">').join(''):ps.map(([v,t])=>'<label class="check"><input type="checkbox" name="played" value="'+E(v)+'"'+(required.has(v)?' checked':'')+'>'+E(t)+'</label>').join('');
 modal('Selesaikan laga','<p>'+ (liveLineup?'Pemain aktual mengikuti starter dan riwayat pergantian. Koreksi aktivitas laga bila daftar ini tidak sesuai.':'Konfirmasi pemain yang benar-benar bermain. Pemain dengan aktivitas wajib sudah dicentang; lengkapi pemain lain yang bermain.')+(benchCardsAllowed?' Kartu saja tidak membuktikan pemain turun ke lapangan.':'')+'</p>'+roster+'<p id="gbFinishSelection" role="status" class="muted"></p>'+select('MOTM','motm',[['','Tidak ditentukan'],...ps])+keeperFields(c,f)+careerCountingFields(f.careerCounting),(p,fd,r)=>{
  if(cid!==scope||state.rev!==epoch||!can('OWNER','MATCH_ADMIN')||!dashboardWritable())throw Error('STALE');
  const played=fd.getAll('played'),selection=matchFinalizationSelection(c,f,played,required,!!liveLineup),keepers=[p['keeper'+f.home],p['keeper'+f.away]].filter(Boolean);
  if(selection.reason)throw Error(selection.reason);
  if(p.motm&&!selection.players.some(m=>m.id===p.motm))throw Error('EVENT_OR_MOTM_NOT_PLAYED');
  if(!GBCompetition.validCleanSheets(c,f,played,keepers))throw Error('INVALID_CLEAN_SHEET');
  return mutate('match.finish',{compId,fixtureId,played,motm:p.motm||'',...(feature('keeperCleanSheets')?{cleanSheets:keepers}:{}),...careerCountingPayload(p)},r);
 });
 const form=$('form'),refresh=()=>{
  const selection=matchFinalizationSelection(c,f,new FormData(form).getAll('played'),required,!!liveLineup),allowed=new Set(selection.players.map(p=>p.id));
  const options=(el,placeholder,rows)=>{if(!el)return;const previous=el.value;el.innerHTML='<option value="">'+E(placeholder)+'</option>'+rows.map(([v,t])=>'<option value="'+E(v)+'">'+E(t)+'</option>').join('');if(rows.some(([v])=>v===previous))el.value=previous;el.disabled=!rows.length;};
  options(form.elements.motm,'Tidak ditentukan',ps.filter(([v])=>allowed.has(v)));for(const team of [f.home,f.away])options(form.elements['keeper'+team],'Tidak ditetapkan',selection.keepers.filter(p=>p.teamId===team).map(p=>[p.id,p.name]));
  $('gbFinishSelection').textContent=selection.reason==='INVALID_PLAYED'?'Konfirmasi pemain aktual dari kedua tim.':selection.reason?'Periksa pemain wajib dan histori pertandingan.':selection.players.length+' pemain dikonfirmasi bermain.';
 };
 form.addEventListener('change',e=>{if(e.target.name==='played')refresh()});refresh();
}
function keeperFields(c,f){
  if(!feature('keeperCleanSheets'))return '';
  const eligible=GBCompetition.eligibleKeepers(c,f,GBCompetition.participants(c,f).filter(p=>!(f.suspended||[]).includes(p.id)).map(p=>p.id));
  return [f.home,f.away].map(team=>{
    const choices=eligible.filter(p=>p.teamId===team);if(!choices.length)return '';
    return select('Kiper clean sheet · '+c.teams.find(t=>t.id===team).label,'keeper'+team,[['','Tidak ditetapkan'],...choices.map(p=>[p.id,p.name])]);
  }).join('');
}
function matchTeamEvents(c,f,admin){
 const ps=GBCompetition.participants(c,f);
 const groups=[f.home,f.away].map(teamId=>{
  const t=c.teams.find(t=>t.id===teamId),events=f.events.filter(e=>ps.some(p=>p.id===e.memberId&&p.teamId===teamId));
  return '<section class="gb-match-team-events"><h4>'+squadName(t,competitionScope(c))+'</h4>'+ (events.length?events.map(e=>matchEventRow(c,f,e,admin)).join(''):empty('Belum ada aktivitas.'))+'</section>';
 });
 const other=f.events.filter(e=>!ps.some(p=>p.id===e.memberId&&[f.home,f.away].includes(p.teamId)));
 return '<div class="gb-match-event-groups" aria-label="Aktivitas per tim">'+groups.join('')+(other.length?'<section><h4>Aktivitas lain</h4>'+other.map(e=>matchEventRow(c,f,e,admin)).join('')+'</section>':'')+'</div>';
}
function matchActionIcon(label,action,id,kind){
 const path=kind==='edit'?'<path d="m15 5 4 4M4 20l4-1 12-12-4-4L4 15z"/>':'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>';
 return '<button type="button" class="gb-match-icon '+(kind==='edit'?'':'gb-match-danger')+'" data-a="'+E(action)+'" data-id="'+E(id)+'" aria-label="'+E(label)+'" title="'+E(label)+'"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg></button>'
}
function matchEventRow(c,f,e,admin){
  const ps=GBCompetition.participants(c,f),name=id=>ps.find(p=>p.id===id)?.name||mname(id);
  const title=c.disciplinePolicy&&GBCompetition.discipline(c,f).secondYellowEvents.has(e.id)?'🟨🟥 Kuning kedua · diusir':(({GOAL:'Gol',OWN_GOAL:'Gol bunuh diri',SAVE:'Penyelamatan',YELLOW_CARD:'🟨 Kartu kuning',RED_CARD:'🟥 Kartu merah',FOUL:'Pelanggaran',ASSIST:'Assist',SUBSTITUTION:'Pergantian pemain',DISMISSAL_REPLACEMENT:'Pengganti setelah pengusiran'})[e.kind]||e.kind);
  const id=c.id+'|'+f.id+'|'+e.id;
  return '<div class="row gb-match-event-row"><div><strong>'+E(title+(e.minute==null?'':' · '+e.minute+'′'))+'</strong><p>'+E((e.kind==='DISMISSAL_REPLACEMENT'?'Diusir: ':e.kind==='SUBSTITUTION'?'Keluar: ':'')+name(e.memberId))+'</p>'+(e.incomingId?'<p>Masuk: '+E(name(e.incomingId))+'</p>':'')+ (e.assistId?'<p class="gb-event-assist">Assist: '+E(name(e.assistId))+'</p>':'')+(e.note?'<p class="gb-event-note">'+E(e.note)+'</p>':'')+'</div>'+(admin&&dashboardWritable()&&f.status==='SCHEDULED'&&(e.kind!=='SUBSTITUTION'||feature('canonicalLiveSubstitution'))?'<div class="gb-match-event-tools">'+(feature('officialEventEdit')&&(e.kind!=='SUBSTITUTION'||feature('canonicalLiveSubstitution'))?matchActionIcon('Edit aktivitas',e.kind==='DISMISSAL_REPLACEMENT'?'editDismissalReplacement':e.kind==='SUBSTITUTION'?'editSubstitution':'editEvent',id,'edit'):'')+matchActionIcon('Batalkan','void',id,'delete')+'</div>':'')+'</div>';
}
const formatLabels={FRIENDLY:'Laga persahabatan',TROFEO:'Trofeo • 3 tim',FOURFEO:'Fourfeo • 4 tim',TOURNAMENT:'Turnamen internal • round robin',LEAGUE_TABLE:'Liga penuh'};
function competitionResult(c){if(!c.format||!window.GBCompetition)return '';const r=GBCompetition.result(c);let line=r.done+'/'+r.total+' laga selesai';if(r.status==='CHAMPION')line='Juara: '+r.leaders[0].label;else if(r.status==='TIED')line='Peringkat pertama bersama: '+r.leaders.map(x=>x.label).join(', ')+' (belum ada juara tunggal)';return '<div class="competition-result"><strong>'+E(formatLabels[c.format]||c.format)+'</strong><p>'+E(line)+'</p><p class="muted">'+(c.format==='FRIENDLY'?'Tidak menggunakan klasemen juara.':'Poin 3/1/0 · selisih gol · gol memasukkan')+'</p></div>'}
function shareCompetition(id){const c=find('comps',id);if(!c||c.clubId!==cid||!window.GBCompetition)throw Error('NOT_FOUND');const r=GBCompetition.result(c),lines=[club().name,c.name,formatLabels[c.format]||'Pertandingan internal',r.done+'/'+r.total+' laga selesai'];if(r.status==='CHAMPION')lines.push('Juara: '+r.leaders[0].label);if(r.status==='TIED')lines.push('Peringkat pertama bersama: '+r.leaders.map(x=>x.label).join(', '));if(c.format!=='FRIENDLY'){for(const t of sportingRankedRows(GBCompetition.standings(c))){lines.push((t.sportingRank??'–')+'. '+t.label+' | '+t.main+' main | '+t.points+' poin | SG '+(t.gf-t.ga))}}for(const f of c.fixtures.filter(x=>x.status==='FINISHED'))lines.push(c.teams.find(t=>t.id===f.home).label+' '+score(f)+' '+c.teams.find(t=>t.id===f.away).label);shareText('Bagikan rekap kompetisi',lines.join('\n'))}


const plusDate=(d,n)=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
function defaultAgendaDate(){const time=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());return time>='19:00'?plusDate(today(),1):today()}
function admissionFields(q={},fallbackEnd){return field('Pendaftaran dibuka','registrationStart',q.registrationStart||today(),'date')+field('Pendaftaran ditutup','registrationEnd',q.registrationEnd||fallbackEnd||q.end||today(),'date')+'<label>Kuota kiper (opsional)<input type="number" name="goalkeeperCap" min="0" max="99" placeholder="Kosong = tanpa pembagian kuota" value="'+E(q.goalkeeperCap??'')+'"></label>'+empty('Jika kuota kiper diisi, sisa kuota otomatis menjadi kuota pemain nonkiper. Contoh 28 peserta: 4 kiper dan 24 pemain. Posisi dicatat saat mendaftar liga.')}
function admissionPayload(v){return {registrationStart:v.registrationStart,registrationEnd:v.registrationEnd,goalkeeperCap:v.goalkeeperCap===''?null:Number(v.goalkeeperCap)}}
function seasonAdmission(q){const registered=q.entries.some(e=>e.memberId===mine().id),locked=scoped('comps').some(c=>c.seasonId===q.id),windowOpen=q.open&&today()>=(q.registrationStart||'0000-00-00')&&today()<=(q.registrationEnd||q.end),gk=q.entries.filter(e=>e.position==='GK').length;let h=q.registrationStart?empty('Pendaftaran: '+q.registrationStart+' — '+q.registrationEnd):'';if(q.goalkeeperCap!=null)h+=empty('Kiper '+gk+'/'+q.goalkeeperCap+' · Pemain '+(q.entries.length-gk)+'/'+(q.cap-q.goalkeeperCap));if(locked)return h+empty('Peserta terkunci karena pertandingan telah disusun.');if(!feature('seasonAdmission'))return h;h+='<div class="actions">'+(registered&&q.open&&today()<=(q.registrationEnd||q.end)?btn('Batal daftar liga','leaveSeason',q.id):'')+(can('OWNER','MATCH_ADMIN')?(!q.entries.length?btn('Atur pendaftaran','editAdmission',q.id):'')+(q.open?btn('Tutup pendaftaran','closeSeason',q.id):!privateSetupActive()&&today()<=(q.registrationEnd||q.end)?btn('Buka pendaftaran','reopenSeason',q.id):''):'')+'</div>';return h+(!registered&&q.open&&!windowOpen?empty('Pendaftaran belum dibuka atau sudah melewati batas waktu.'):'')}
function seasonBlock(q){if(privateSetupActive())return 'Pendaftaran tersedia setelah klub disetujui.';if(q.archivedAt||q.cancelledAt)return 'Season dibatalkan atau diarsipkan.';const m=mine();if(!m)return 'Keanggotaan klub belum aktif.';if(scoped('comps').some(c=>c.seasonId===q.id))return 'Pertandingan sudah disusun.';if((q.absences||[]).some(e=>e.memberId===m.id))return 'Anda berhalangan; hubungi pengurus untuk pemulihan slot.';if(!q.open)return 'Pendaftaran ditutup.';if(today()<(q.registrationStart||'0000-00-00'))return 'Pendaftaran belum dibuka.';if(today()>(q.registrationEnd||q.end))return 'Periode pendaftaran berakhir.';if(q.entries.length>=q.cap)return 'Kuota peserta penuh.';if(q.goalkeeperCap!=null){const gk=q.entries.filter(e=>e.position==='GK').length;if(m.position==='GK'?gk>=q.goalkeeperCap:q.entries.length-gk>=q.cap-q.goalkeeperCap)return 'Kuota posisi Anda penuh.'}return ''}
function canEnrollSeason(q){return !seasonBlock(q)}

function playingFormats(){const all=[['5','5 vs 5 · Futsal / 5-a-side'],['6','6 vs 6 · Mini Soccer'],['7','7 vs 7 · Mini Soccer'],['8','8 vs 8 · Mini Soccer'],['9','9 vs 9 · Small-sided'],['10','10 vs 10 · Format fleksibel'],['11','11 vs 11 · Sepak Bola']];return feature('expandedPlayingFormats')?all:all.filter(([n])=>['5','7','8','11'].includes(n))}
function scheduleHeading(k,title,desc){return '<section class="gb-form-heading"><small>'+E(k)+'</small><h3>'+E(title)+'</h3><p>'+E(desc)+'</p></section>'}
function initialPreparation(p,config){if(!feature('competitionPreparation')||!config.agendaPlan||!p.playersPerTeam)return {};return {preparation:{...prepDefaults({preparation:{playersPerTeam:Number(p.playersPerTeam),teams:[]}},config.agendaPlan),playersPerTeam:Number(p.playersPerTeam)}}}
function externalAgendaEditor(id=''){if(!feature('externalAgenda')||!can('OWNER','MATCH_ADMIN'))throw Error('FORBIDDEN');const old=id?find('days',id):null;if(id&&(!old||old.clubId!==cid||!old.external))throw Error('FORBIDDEN');const format=old?.external.playersPerTeam||currentClubFormat(),d=old||settingsDefaults();configForm(old?'Edit jadwal lawan tim lain':'Buat jadwal pertandingan baru',scheduleHeading('JADWAL & KUOTA RSVP','Lawan Tim Lain','Catat pertandingan melawan tim luar; pendaftaran hadir hanya untuk pemain klub Anda.')+(!old?'<div class="gb-mode-grid">'+btn('Internal Game','newDay')+btn('Lawan Tim Lain','externalDay','',true)+'</div>':'')+'<label>Nama tim lawan<input name="opponent" list="opponentClubs" maxlength="80" required value="'+E(old?.external.opponent||'')+'" placeholder="Ketik nama tim lawan"></label><datalist id="opponentClubs">'+(state.directory||[]).filter(c=>c.id!==cid).map(c=>'<option value="'+E(c.name)+'"></option>').join('')+'</datalist>'+(can('OWNER')&&feature('sparring')?btn('Cari lawan sparring','sparring'):'')+settingsSelect('Format pertandingan','playersPerTeam',format,playingFormats())+field('Batas kuota pemain klub','capacity',old?.capacity??format*2,'number','min="2" max="100"')+field('Lokasi lapangan / stadion','venue',old?.venue||club().venue)+field('Tanggal','date',old?.date||defaultAgendaDate(),'date')+field('Jam','time',old?.time||'19:00','time')+agendaSettings({...d,external:true})+empty('Jadwal dan RSVP tersimpan. Nama lawan bukan persetujuan sparring resmi. '+(feature('externalResults')?'Hasil dapat dicatat mulai tanggal pertandingan.':'Pencatatan skor tim luar belum tersedia.')+''),async(p,_,r)=>{const before=new Set(scoped('days').map(x=>x.id)),scope=cid;const {opponent,playersPerTeam,...rest}=p;const config=agendaPayload(p);const ok=await mutate(old?'day.edit':'day.create',{...rest,capacity:Number(p.capacity),...config,agendaPlan:null,external:{opponent,playersPerTeam:Number(playersPerTeam)},...(old?{dayId:id}:{})},r);if(ok&&cid===scope&&!old){const added=scoped('days').filter(x=>!before.has(x.id));if(added.length===1){matchdayFocus=added[0].id;matchdayPanel='auto';scheduleSection='active';scheduleCompetition='';change('schedule')}}return ok})}
function agendaPlayingFields(d=null){return settingsSelect('Format pertandingan','playersPerTeam',d?.preparation?.playersPerTeam||currentClubFormat(),playingFormats())+empty(feature('competitionPreparation')?'Format disimpan bersama rencana kegiatan. Kuota dapat mencakup cadangan.':'Format adalah panduan pengisian kuota; penyimpanan format memerlukan backend baru.')}
function bindPlayingFormat(){const f=$('form'),x=f?.elements;if(!x?.playersPerTeam||!x.capacity)return;const update=()=>{const mode=x.agendaFormat?.value,n=mode&&mode!=='DEFER'?Number(x.agendaTeams.value):2,slots=Number(x.playersPerTeam.value)*n;if($('playingTarget'))$('playingTarget').textContent='Target pemain inti: '+slots+' ('+n+' tim × '+x.playersPerTeam.value+'). Kuota dapat diubah.'};x.playersPerTeam.addEventListener('change',()=>{if(feature('competitionPreparation')&&x.agendaFormat?.value==='DEFER'){x.agendaFormat.value='FLEX';x.agendaFormat.dispatchEvent(new Event('input'));}const mode=x.agendaFormat?.value,n=mode&&mode!=='DEFER'?Number(x.agendaTeams.value):2;if(!$('playingTarget')?.hasAttribute('data-preserve-capacity')){x.capacity.value=Number(x.playersPerTeam.value)*n;x.capacity.dispatchEvent(new Event('input'))}update()});x.agendaTeams?.addEventListener('input',update);x.agendaFormat?.addEventListener('input',update);update()}
function officialElapsedMinute(c,f){const k=f.clock,total=c.duration*60000;if(!k||!Number.isFinite(k.left)||!Number.isFinite(k.end)||!k.end&&k.left===total)return '';return String(Math.min(c.duration,Math.max(0,Math.floor((total-remaining(k))/60000))))}
// Locked fixtures have an explicit initial state; legacy fixtures remain unknown.
function lockedLineupState(c,f){
 if(!f.startingLineup||!f.lineupLockedAt)return null;
 const l=f.startingLineup,active=new Set([...l.home,...l.away]),appeared=new Set(active),dismissed=new Set(),vacancies=new Set(),yellow=new Map(),counts={[f.home]:0,[f.away]:0};
 for(const e of f.events||[]){
  if(e.kind==='SUBSTITUTION'){active.delete(e.memberId);active.add(e.incomingId);appeared.add(e.incomingId);counts[e.teamId]=(counts[e.teamId]||0)+1}
  else if(e.kind==='DISMISSAL_REPLACEMENT'){vacancies.delete(e.memberId);active.add(e.incomingId);appeared.add(e.incomingId)}
  else if(c.disciplinePolicy&&['YELLOW_CARD','RED_CARD'].includes(e.kind)){
   if(e.kind==='YELLOW_CARD')yellow.set(e.memberId,(yellow.get(e.memberId)||0)+1);
   if(e.kind==='RED_CARD'||c.disciplinePolicy.secondYellow&&yellow.get(e.memberId)>=2){if(active.has(e.memberId))vacancies.add(e.memberId);active.delete(e.memberId);dismissed.add(e.memberId)}
  }
 }
 return {active,appeared,dismissed,counts,vacancies};
}
// Only recorded activity, never an inferred starting lineup or exact occupancy.
function recordedPlayingState(f){
 const active=new Set(),out=new Set();
 for(const e of f.events||[]){
  if(['SUBSTITUTION','DISMISSAL_REPLACEMENT'].includes(e.kind)&&e.memberId&&e.incomingId){active.delete(e.memberId);out.add(e.memberId);out.delete(e.incomingId);active.add(e.incomingId)}
  else if(['GOAL','OWN_GOAL','SAVE','ASSIST'].includes(e.kind)){if(e.memberId&&!out.has(e.memberId))active.add(e.memberId);if(e.assistId&&!out.has(e.assistId))active.add(e.assistId)}
 }
 return {active,out};
}
function requiredPlayedEventIds(f,benchCardsAllowed=false){
 const ids=new Set();
 for(const e of f.events||[]){
  if(e.memberId&&(!benchCardsAllowed||!['YELLOW_CARD','RED_CARD'].includes(e.kind)))ids.add(e.memberId);
  if(e.assistId)ids.add(e.assistId);
  if(e.incomingId)ids.add(e.incomingId);
 }
 return ids;
}
function substitutionPanel(id,editing=false,replacement=false){
 const [compId,fixtureId,eventId]=id.split('|'),[c,f]=getFixture(compId+'|'+fixtureId),kind=replacement?'DISMISSAL_REPLACEMENT':'SUBSTITUTION',old=editing?f.events.find(e=>e.id===eventId&&e.kind===kind):null;
 if(!originalMode||!feature('canonicalLiveSubstitution')||!dashboardWritable()||!can('OWNER','MATCH_ADMIN')||f.status!=='SCHEDULED'||(editing?!old:!f.lineupLockedAt&&officialElapsedMinute(c,f)===''))throw Error('FORBIDDEN');
 const scope=cid,epoch=state.rev,ps=GBCompetition.participants(c,f).filter(p=>!(f.suspended||[]).includes(p.id)),label=p=>c.teams.find(t=>t.id===p.teamId).label+' · '+p.name;
 const recorded=recordedPlayingState(f),locked=lockedLineupState(c,f),dismissed=GBCompetition.discipline(c,f).dismissed;
 if(replacement&&(!feature('canonicalDismissalReplacement')||!locked||f.startingLineup.dismissalReplacement!==true||!c.disciplinePolicy))throw Error('DISMISSAL_REPLACEMENT_NOT_ALLOWED');
 const permitted=editing?ps.filter(p=>p.teamId===old.teamId):ps.filter(p=>!dismissed.has(p.id));
 const outgoing=replacement?(editing?permitted:ps.filter(p=>locked.vacancies.has(p.id))):permitted.filter(p=>editing||(locked?locked.active.has(p.id)&&(f.startingLineup.limit===null||locked.counts[p.teamId]<f.startingLineup.limit):!recorded.out.has(p.id)));
 const incomingPool=permitted.filter(p=>editing||(locked?!locked.active.has(p.id)&&(f.startingLineup.reentry||!locked.appeared.has(p.id)):!recorded.active.has(p.id)));
 const options=[['','Pilih pemain'],...outgoing.map(p=>[p.id,label(p)])];
 modal(replacement?(editing?'Koreksi penggantian setelah pengusiran':'Pengganti setelah pengusiran'):(editing?'Koreksi pergantian':'Catat pergantian pemain'),empty(replacement?'Catat hanya setelah petugas pertandingan mengizinkan pemain pengganti masuk. Pemain yang diusir tidak boleh masuk kembali. Ini bukan penghitungan otomatis waktu hukuman.':locked?'Pilih pemain aktif dan penggantinya sesuai aturan laga. Pergantian tidak mengubah skor atau assist.':'Pilih pemain keluar dan masuk dari tim yang sama. Pilihan mengikuti histori tercatat, bukan daftar starter pasti. Pergantian tidak mengubah skor atau assist.')+select('Pemain keluar','outgoing',options)+select('Pemain masuk','incoming',[['','Pilih pemain']])+field('Menit pergantian','minute',old?.minute??(officialElapsedMinute(c,f)||'0'),'number','min="0" max="'+c.duration+'" step="1" required')+field(replacement?'Dasar izin petugas (wajib)':'Catatan (opsional)','note',old?.note||'','text',replacement?'required minlength="3" maxlength="180"':'maxlength="180"'),(p,_,r)=>{
  if(cid!==scope||state.rev!==epoch||!dashboardWritable()||!feature('canonicalLiveSubstitution')||!can('OWNER','MATCH_ADMIN'))throw Error('STALE');
  const out=outgoing.find(x=>x.id===p.outgoing),incoming=incomingPool.find(x=>x.id===p.incoming),minute=Number(p.minute);
  if(replacement&&String(p.note||'').trim().length<3)throw Error('INVALID_DISMISSAL_REPLACEMENT');if(!out||!incoming||out.id===incoming.id||out.teamId!==incoming.teamId||p.minute===''||!Number.isInteger(minute)||minute<0||minute>c.duration)throw Error('INVALID_INPUT');
  return mutate(editing?'match.edit':'match.event',{compId,fixtureId,...(editing?{eventId:old.id,expected:old}:{}),event:{kind,memberId:out.id,incomingId:incoming.id,assistId:'',minute,note:p.note}},r);
 });
 const form=$('form'),out=form.elements.outgoing,inc=form.elements.incoming;
 const update=()=>{const t=outgoing.find(p=>p.id===out.value),previous=inc.value;inc.innerHTML='<option value="">Pilih pemain</option>'+incomingPool.filter(p=>t&&p.teamId===t.teamId&&p.id!==t.id).map(p=>'<option value="'+E(p.id)+'">'+E(p.name)+'</option>').join('');if([...inc.options].some(o=>o.value===previous))inc.value=previous};
 out.required=true;inc.required=true;out.onchange=update;if(old)out.value=old.memberId;update();if(old)inc.value=old.incomingId;
}
// Match activity choices and submit share the existing sporting eligibility rules.
// Historic edits retain their original scope; the server validates the event sequence.
function matchActivityEligibility(c,f,kind,editing=false){
 const scoring=['GOAL','OWN_GOAL','SAVE'].includes(kind),live=!editing&&(scoring||kind==='FOUL')?lockedLineupState(c,f):null,off=!editing&&scoring&&feature('canonicalLiveSubstitution')?recordedPlayingState(f).out:null,dismissed=!editing&&scoring&&c.disciplinePolicy?GBCompetition.discipline(c,f).dismissed:null,suspended=new Set(f.suspended||[]);
 return id=>suspended.has(id)?'PLAYER_SUSPENDED':live&&!live.active.has(id)?'PLAYER_NOT_ACTIVE':off?.has(id)?'PLAYER_SUBSTITUTED_OUT':dismissed?.has(id)?'PLAYER_DISMISSED':'';
}
function matchActivity(id,editing=false){if(!can('OWNER','MATCH_ADMIN')||!dashboardWritable())throw Error('FORBIDDEN');const [compId,fixtureId,target]=id.split('|'),[c,f]=getFixture(compId+'|'+fixtureId),old=editing?f.events.find(e=>e.id===target):null,teamId=editing?old?.teamId:target;if(editing&&(!feature('officialEventEdit')||!old))throw Error('FORBIDDEN');const scope=cid,epoch=state.rev;if(f.status!=='SCHEDULED'||teamId&&![f.home,f.away].includes(teamId))throw Error('INVALID_STATE');if(f.startingLineup&&!f.lineupLockedAt)throw Error('STARTING_LINEUP_KICKOFF_REQUIRED');const ps=GBCompetition.participants(c,f),team=teamId?c.teams.find(t=>t.id===teamId):null,available=(team?ps.filter(m=>m.teamId===teamId):ps).filter(m=>!(f.suspended||[]).includes(m.id)),options=available.map(m=>[m.id,team?m.name:c.teams.find(t=>t.id===m.teamId).label+' · '+m.name]);modal((editing?'Edit aktivitas resmi':'Catat Skor / Aktivitas')+(team?' — '+team.label:''),scheduleHeading('AKTIVITAS LAGA',c.teams.find(t=>t.id===f.home).label+' vs '+c.teams.find(t=>t.id===f.away).label,team?'Pencatatan untuk '+team.label:'Pilih pemain dari kedua tim.')+'<fieldset class="gb-activity"><legend>Jenis aktivitas</legend>'+[['GOAL','Gol (+1)'],['OWN_GOAL','Bunuh diri (+1 untuk lawan)'],['SAVE','Save (0)'],...(feature('canonicalDiscipline')?[['YELLOW_CARD','🟨 Kartu kuning (0)'],['RED_CARD','🟥 Kartu merah (0)'],['FOUL','Pelanggaran (0)']]:[])].map(([v,l],i)=>'<label><input type="radio" name="kind" value="'+v+'" '+(!i?'checked':'')+'><span>'+l+'</span></label>').join('')+'</fieldset><div id="actorField">'+select('Pencetak gol','memberId',[['','Pilih pemain / kiper'],...options])+'</div><div id="assistField">'+select('Pemberi assist (opsional)','assistId',[['','Tanpa assist']])+'</div><div class="gb-event-meta"><label>Menit (opsional)<input name="minute" type="number" min="0" max="'+c.duration+'" placeholder="Timer belum dimulai"></label><label>Catatan (opsional)<input name="note" maxlength="180" placeholder="Penalti / free kick"></label></div>',(p,_,r)=>{if(cid!==scope||state.rev!==epoch||!can('OWNER','MATCH_ADMIN')||!dashboardWritable()||!available.some(m=>m.id===p.memberId))throw Error('STALE');const actor=available.find(m=>m.id===p.memberId);const eligibility=matchActivityEligibility(c,f,p.kind,editing),reason=eligibility(p.memberId)||(p.kind==='GOAL'&&p.assistId?eligibility(p.assistId):'');if(reason)throw Error(reason);if(p.kind==='GOAL'&&p.assistId&&!ps.some(m=>m.id===p.assistId&&m.id!==actor.id&&m.teamId===actor.teamId&&!(f.suspended||[]).includes(m.id)))throw Error('INVALID_INPUT');return mutate(editing?'match.edit':'match.event',{compId,fixtureId,...(editing?{eventId:old.id,expected:old}:{}),event:{kind:p.kind,memberId:p.memberId,assistId:p.kind==='GOAL'?p.assistId||'':'',minute:p.minute===''?null:Number(p.minute),note:p.note}},r)});const form=$('form'),x=form.elements;form.classList.add('gb-reference-event-form');const color=/^#[0-9a-f]{6}$/i.test(team?.color||'')?team.color:'#20513e',rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255),lum=rgb.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);$('dialog').style.setProperty('--gb-event-team',color);$('dialog').style.setProperty('--gb-event-on-team',lum>.179?'#000':'#fff');x.memberId.required=true;if(!editing)x.minute.value=officialElapsedMinute(c,f);const save=form.querySelector('button[type=submit]');const footer=document.createElement('div');footer.className='gb-modal-actions';const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Batal';cancel.onclick=()=>$('dialog').close();save.before(footer);footer.append(cancel,save);const update=()=>{const kind=x.kind.value,eligibility=matchActivityEligibility(c,f,kind,editing);{const selected=x.memberId.value,choices=available.filter(m=>!eligibility(m.id));x.memberId.innerHTML='<option value="">Pilih pemain / kiper</option>'+choices.map(m=>'<option value="'+E(m.id)+'">'+E(team?m.name:c.teams.find(t=>t.id===m.teamId).label+' · '+m.name)+'</option>').join('');if(choices.some(m=>m.id===selected))x.memberId.value=selected;}const actor=available.find(m=>m.id===x.memberId.value),previous=x.assistId.value,assists=kind==='GOAL'&&actor?ps.filter(m=>m.teamId===actor.teamId&&m.id!==actor.id&&!eligibility(m.id)):[];x.assistId.innerHTML='<option value="">Tanpa assist</option>'+assists.map(m=>'<option value="'+E(m.id)+'">'+E(m.name)+'</option>').join('');if(assists.some(m=>m.id===previous))x.assistId.value=previous;$('assistField').hidden=kind!=='GOAL';x.assistId.disabled=kind!=='GOAL';$('actorField').querySelector('label').firstChild.textContent=kind==='GOAL'?'Pencetak gol':kind==='OWN_GOAL'?'Pemain bunuh diri':kind==='SAVE'?'Pemain penyelamat':kind==='YELLOW_CARD'||kind==='RED_CARD'?'Pemain penerima kartu':kind==='FOUL'?'Pemain yang melakukan pelanggaran':'Pemain yang dicatat';save.textContent=editing?'Simpan perubahan':kind==='GOAL'?'Simpan Gol':kind==='OWN_GOAL'?'Simpan Gol Bunuh Diri':kind==='SAVE'?'Simpan Save':'Simpan aktivitas'};if(old){x.kind.value=old.kind;x.memberId.value=old.memberId;x.minute.value=old.minute??'';x.note.value=old.note||''}form.addEventListener('change',update);update();if(old&&old.assistId)x.assistId.value=old.assistId}
function prepSource(id){const [kind,uid]=id.split('|'),isSeason=kind==='S',q=find(isSeason?'seasons':'days',uid);if(!q||q.clubId!==cid||!['S','D'].includes(kind))throw Error('FORBIDDEN');const p=isSeason?q.leaguePlan:q.agendaPlan;if(!p)throw Error('NOT_FOUND');return {q,p,isSeason,id}}
function confirmDraftLogoReduction(q,n){
 const removed=Object.keys(q?.squadLogos||{}).filter(k=>/^T[1-8]$/.test(k)&&Number(k.slice(1))>n);
 return !removed.length||confirm('Perubahan ini akan menghapus '+removed.length+' logo dari slot tim yang tidak lagi digunakan. Lanjutkan?');
}
function prepDefaults(q,p){const names=['Tim Merah','Tim Biru','Tim Kuning','Tim Hijau','Tim Ungu','Tim Oranye','Tim Hitam','Tim Abu-abu'],colors=['#db3030','#2864d8','#d9a500','#14804b','#9b4ccd','#e77925','#333333','#888888'];return {playersPerTeam:q.preparation?.playersPerTeam||currentClubFormat(),teams:Array.from({length:p.n},(_,i)=>q.preparation?.teams[i]||{label:names[i],color:colors[i]})}}
function fixtureScoreboard(home,away,scope,value,key=''){return '<strong class="gb-fixture-score"'+(key?' data-gb-score-key="'+E(key)+'"':'')+'>'+squadName(home,scope)+' <span class="score">'+E(value)+'</span> '+squadName(away,scope)+'</strong>'}
function fixtureFormationAllowed(c,f){return originalMode&&feature('canonicalFixtureFormation')&&dashboardWritable()&&can('OWNER','MATCH_ADMIN')&&c?.clubId===cid&&fixtureEditable(f,c)&&Array.isArray(f.fixtureLineup)}
function eligibleFixtureFormationRows(f,teamId){return (f.fixtureLineup||[]).filter(p=>p.teamId===teamId&&!(f.formationEligibleOnly===true&&(f.suspended||[]).includes(p.id)))}
function fixtureStartersAllowed(c,f){return originalMode&&feature('canonicalStartingLineup')&&dashboardWritable()&&can('OWNER','MATCH_ADMIN')&&c?.clubId===cid&&fixtureEditable(f,c)&&!f.lineupLockedAt&&Array.isArray(f.fixtureLineup)}
function fixtureStartersPanel(id){
 const [c,f]=getFixture(id);if(!fixtureStartersAllowed(c,f))throw Error('FORBIDDEN');
 const scope=cid,epoch=state.rev,old=f.startingLineup,eligible=f.fixtureLineup.filter(p=>!(f.suspended||[]).includes(p.id)),home=eligible.filter(p=>p.teamId===f.home),away=eligible.filter(p=>p.teamId===f.away),max=Math.min(11,home.length,away.length);
 if(max<1)throw Error('INVALID_STARTING_LINEUP');
 const picks=(rows,key,selected)=>'<fieldset><legend>'+E(c.teams.find(t=>t.id===rows[0].teamId).label)+'</legend>'+rows.map(p=>'<label class="check"><input type="checkbox" name="'+key+'" value="'+E(p.id)+'"'+(selected.includes(p.id)?' checked':'')+'>'+E(p.name)+' · '+E(p.position)+'</label>').join('')+'</fieldset>';
 modal('Atur starter · Laga #'+fixtureOrder(c,f),empty('Pilih sendiri pemain inti kedua tim. Pemain lain menjadi cadangan. Susunan terkunci saat kickoff.')+field('Jumlah starter per tim','size',old?.size??Math.min(max,c.playersPerTeam||max),'number','min="1" max="'+max+'" required')+picks(home,'homeStarters',old?.home||[])+picks(away,'awayStarters',old?.away||[])+field('Batas pergantian per tim (kosong = bebas)','limit',old?.limit??'','number','min="0" max="100" step="1"')+select('Pemain boleh masuk kembali','reentry',[['true','Ya'],['false','Tidak']],String(old?.reentry??true))+(feature('canonicalDismissalReplacement')&&c.disciplinePolicy?select('Penggantian setelah pengusiran','dismissalReplacement',[['false','Tidak diizinkan'],['true','Dengan izin petugas pertandingan']],String(old?.dismissalReplacement??false))+empty('Petugas pertandingan menentukan waktu dan kondisi yang sah. Pemain yang diusir tidak boleh kembali.'):empty(c.disciplinePolicy?'Pengusiran mengurangi jumlah pemain aktif; pengganti setelah kartu merah belum didukung.':'Aturan kartu masih pencatatan saja. Aktifkan regulasi disiplin kompetisi bila diperlukan.')),(p,fd,r)=>{
  if(cid!==scope||state.rev!==epoch||!fixtureStartersAllowed(c,f))throw Error('STALE');
  const size=Number(p.size),hs=fd.getAll('homeStarters'),as=fd.getAll('awayStarters'),limit=p.limit===''?null:Number(p.limit);
  if(!Number.isInteger(size)||size<1||size>max||hs.length!==size||as.length!==size||new Set(hs).size!==size||new Set(as).size!==size||hs.some(id=>!home.some(x=>x.id===id))||as.some(id=>!away.some(x=>x.id===id))||limit!==null&&(!Number.isInteger(limit)||limit<0||limit>100))throw Error('INVALID_STARTING_LINEUP');
  return mutate('match.starters',{compId:c.id,fixtureId:f.id,lineup:{size,home:hs,away:as,limit,reentry:p.reentry==='true',...(feature('canonicalDismissalReplacement')&&c.disciplinePolicy?{dismissalReplacement:p.dismissalReplacement==='true'}:{})}},r);
 });
}
function fixtureLineupPanel(id){
 const [c,f]=getFixture(id),rows=f.fixtureLineup;if(!Array.isArray(rows))throw Error('NOT_FOUND');
 const editable=fixtureFormationAllowed(c,f),locked=lockedLineupState(c,f),starters=new Set(f.startingLineup?[...f.startingLineup.home,...f.startingLineup.away]:[]);
 openPanel('Susunan pemain · Laga #'+fixtureOrder(c,f),empty(f.status==='FINISHED'?'Daftar peserta dan pemain yang dikonfirmasi bermain. Formasi lama yang tidak pernah disimpan tidak direka ulang.':'Susunan pemain resmi untuk laga ini.')+(fixtureStartersAllowed(c,f)?btn(f.startingLineup?'Ubah starter':'Atur starter','fixtureStarters',id,true):'')+(f.lineupLockedAt?empty('Starter terkunci saat kickoff. Status aktif mengikuti histori resmi.'):f.startingLineup?empty('Batalkan susunan starter terlebih dahulu jika ingin mengubah peserta laga.')+(fixtureStartersAllowed(c,f)?btn('Batalkan susunan starter','clearFixtureStarters',id):''):'')+[f.home,f.away].map(tid=>{
  const team=c.teams.find(t=>t.id===tid),ps=rows.filter(p=>p.teamId===tid),eligible=eligibleFixtureFormationRows(f,tid),saved=eligible.length>0&&eligible.every(p=>Number.isInteger(p.x)&&Number.isInteger(p.y));
  return '<h3>'+E(team.label)+'</h3>'+empty(saved?'Formasi laga tersimpan':'Formasi laga belum disimpan')+pageList(ps.map(p=>row(p.name,p.position+((f.suspended||[]).includes(p.id)?' · Skorsing':f.status==='FINISHED'?(p.played?' · Bermain':' · Tidak bermain'):locked?(locked.dismissed.has(p.id)?' · Diusir':locked.active.has(p.id)?' · Aktif':locked.appeared.has(p.id)?' · Keluar':' · Cadangan'):f.startingLineup?(starters.has(p.id)?' · Starter':' · Cadangan'):''))))+(eligible.length&&(saved||editable)?btn(editable?'Atur formasi '+team.label:'Lihat formasi '+team.label,'fixturePitch',id+'|'+tid,true):'');
 }).join('')+(reserveEditable(c,f)?btn('Pengganti sebelum laga','reservePanel',id):''));
}
function fixturePitchPanel(id){
 const [compId,fixtureId,teamId]=id.split('|'),[c,f]=getFixture(compId+'|'+fixtureId),t=c.teams.find(t=>t.id===teamId),rows=eligibleFixtureFormationRows(f,teamId);
 if(!t||![f.home,f.away].includes(teamId)||!rows.length)throw Error('NOT_FOUND');
 const editable=fixtureFormationAllowed(c,f),saved=rows.every(p=>Number.isInteger(p.x)&&Number.isInteger(p.y));
 if(!editable&&!saved)throw Error('NOT_FOUND');
 const scope=cid,actor=state.profile?.uid,epoch=state.rev;
 const points=(saved?rows:arrange({...t,players:rows})).map(p=>({...p,x:Math.max(5,Math.min(95,Math.round(p.x))),y:Math.max(5,Math.min(95,Math.round(p.y)))}));let selected=null;
 const col=/^#[0-9a-f]{6}$/i.test(t.color)?t.color:'#145b37';
 openPanel('Formasi '+t.label+' · Laga #'+fixtureOrder(c,f),empty(editable?'Pilih pemain lalu sentuh posisi di lapangan. Simpan hanya untuk pertandingan ini.':'Formasi persiapan yang disimpan untuk laga ini; bukan bukti seluruh pemain berada di lapangan sepanjang pertandingan.')+((f.formationEligibleOnly===true&&(f.suspended||[]).length)?empty('Pemain diskors tidak ditempatkan di lapangan. Lihat daftar susunan untuk status peserta.'):'')+'<div id="gbFixturePitch" class="pitch"><svg viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#ffffffbc" stroke-width=".5"><rect x="5" y="5" width="90" height="130"/><path d="M5 70H95"/><circle cx="50" cy="70" r="12"/></g></svg>'+points.map((p,i)=>'<button type="button" class="pitch-player" data-player="'+i+'" style="left:'+p.x+'%;top:'+p.y+'%;--jersey:'+col+'" aria-label="'+E(p.name)+'"'+(editable?'':' disabled')+'><b>'+E(p.position)+'</b><small>'+E(p.name)+'</small></button>').join('')+'</div><div class="actions">'+btn('Kembali ke susunan','fixtureLineup',compId+'|'+fixtureId)+(editable?'<button type="button" id="gbSaveFixturePitch" class="primary">Simpan formasi laga</button>':'')+'</div>');
 if(!editable)return;
 const pitch=$('gbFixturePitch'),save=$('gbSaveFixturePitch');
 pitch.onclick=e=>{const b=e.target.closest('[data-player]');if(b){selected=Number(b.dataset.player);for(const x of pitch.querySelectorAll('[data-player]'))x.classList.toggle('selected',x===b);return}if(selected===null)return;const r=pitch.getBoundingClientRect(),p=points[selected];p.x=Math.max(5,Math.min(95,Math.round((e.clientX-r.left)/r.width*100)));p.y=Math.max(5,Math.min(95,Math.round((e.clientY-r.top)/r.height*100)));const el=pitch.querySelector('[data-player="'+selected+'"]');el.style.left=p.x+'%';el.style.top=p.y+'%';el.classList.remove('selected');selected=null};
 save.onclick=async()=>{if(busy||!save.isConnected)return;const [cc,ff]=getFixture(compId+'|'+fixtureId);if(cid!==scope||state.profile?.uid!==actor||state.rev!==epoch||!fixtureFormationAllowed(cc,ff)){notice('Data berubah. Buka ulang formasi laga.');return}save.disabled=true;try{if(await mutate('match.formation',{compId,fixtureId,teamId,points:points.map(p=>({id:p.id,x:p.x,y:p.y}))})&&cid===scope&&save.isConnected)fixtureLineupPanel(compId+'|'+fixtureId)}finally{if(save.isConnected)save.disabled=false}};
}
function fixtureOptions(c,f,admin){
 const key=c.id+'|'+f.id,eligible=admin&&f.status==='SCHEDULED',items=[];
 if(eligible&&feature('fixtureEditing')&&fixtureEditable(f,c))items.push(['Ubah tanggal & jam','editFixture']);
 if(eligible&&feature('matchdayV2')&&fixtureEditable(f,c))items.push(['Ubah urutan','swapFixture']);
 if(eligible&&reserveEditable(c,f))items.push(['Pemain per laga','reservePanel']);
 if(fixtureRemovable(c,f))items.push(['Hapus laga','removeFixture']);
 if(admin&&feature('clubOps')&&can('OWNER')&&f.status==='FINISHED')items.push(['Koreksi hasil','reopenMatch']);
 if(!items.length||!dashboardWritable())return '';
 return '<details class="gb-match-options" data-fixture-options="'+E(key)+'"><summary aria-label="Opsi laga" title="Opsi laga"><span aria-hidden="true">⋮</span></summary><div class="gb-match-option-list">'+items.map(([label,action])=>dashboardWritable()?btn(label,action,key):'<button type="button" disabled title="Penyimpanan belum aktif">'+E(label)+'</button>').join('')+'</div></details>';
}
function fixtureOrder(c,f){return c.fixtures.slice().sort((a,b)=>chronological(a,b)||(a.number??0)-(b.number??0)||a.id.localeCompare(b.id)).findIndex(x=>x.id===f.id)+1}
function manualSeasonAllowed(q){return originalMode&&feature('canonicalManualSeasonFixtures')&&dashboardWritable()&&!privateSetupActive()&&can('OWNER','MATCH_ADMIN')&&(q.leaguePlan?seasonEditable(q):!!q.agendaPlan&&q.status==='OPEN'&&agendaCanDraw(q))}
function manualSeasonDays(matches,q){
 const p=q.leaguePlan,rows=matches.slice().sort(chronological),days=[];if(!rows.length||rows.length>120)throw Error('Jumlah laga harus 1–120.');
 let last=null,end=-1;
 for(const m of rows){if(!/^T[1-8]$/.test(m.home)||!/^T[1-8]$/.test(m.away)||m.home===m.away||Number(m.home.slice(1))>p.n||Number(m.away.slice(1))>p.n||m.date<q.start||m.date>q.end||m.date<today()||!/^([01]\d|2[0-3]):[0-5]\d$/.test(m.time))throw Error('Periksa tim, tanggal dan jam pertandingan.');
  const [h,minute]=m.time.split(':').map(Number),start=h*60+minute;if(m.date!==last){last=m.date;end=-1;days.push({date:m.date,time:m.time,matches:[]})}
  if(start<end||start+p.duration>1440)throw Error('Jadwal bertabrakan atau melewati tengah malam.');end=start+p.duration;days.at(-1).matches.push([Number(m.home.slice(1)),Number(m.away.slice(1)),m.time]);
 }if(days.length>31)throw Error('Maksimal 31 hari pertandingan.');return days;
}
function manualSeasonFixtureEditor(id,op='EDIT'){
 const [kind,uid,idx]=id.split('|'),isSeason=kind==='S',q=scoped(isSeason?'seasons':'days').find(x=>x.id===uid);if(!['S','D'].includes(kind)||!q||!manualSeasonAllowed(q))throw Error('FORBIDDEN');
 const p=isSeason?q.leaguePlan:q.agendaPlan,teams=prepDefaults(q,p).teams.map((t,i)=>['T'+(i+1),t.label]),rows=draftFixtures(q,p,isSeason,prepDefaults(q,p).teams.map((t,i)=>({...t,id:'T'+(i+1)}))).slice().sort(chronological),i=Number(idx),old=rows[i],scope=cid,epoch=state.rev;
 const valid=()=>cid===scope&&state.rev===epoch&&manualSeasonAllowed(q),send=(next,r)=>{if(!valid())throw Error('STALE');const days=manualSeasonDays(next,isSeason?q:{start:q.date,end:q.date,leaguePlan:p});if(isSeason)return mutate('season.fixturePlan',{seasonId:uid,count:next.length,days},r);if(days[0].time<q.time)throw Error('Jam laga tidak boleh sebelum jam mulai agenda.');return mutate('day.fixturePlan',{dayId:uid,count:next.length,matches:days[0].matches,...(!q.preparation?{preparation:prepDefaults(q,p)}:{})},r)};
 if(op==='RESET'){if(!(isSeason?p.days.some(d=>Array.isArray(d.matches)):Array.isArray(q.preparation?.matches)))throw Error('INVALID_STATE');modal('Kembali ke kalender otomatis',empty('Susunan laga manual diganti jadwal otomatis. Nama tim, formasi dan peserta tetap tersimpan.'),(v,_,r)=>{if(!valid())throw Error('STALE');if(!isSeason)return mutate('day.fixturePlan',{dayId:uid,count:p.count,resetMatches:true},r);return mutate('season.fixturePlan',{seasonId:uid,count:p.count,days:p.days.map((d,i)=>({date:d.date,time:d.time,...(i===0?{resetMatches:true}:{})}))},r)});return}
 if(op==='ADD'&&(p.format||rows.length>=120))throw Error('FORMAT_INVALID');if(op!=='ADD'&&(!Number.isInteger(i)||!old))throw Error('NOT_FOUND');
 if(op==='REMOVE'){if(p.format||rows.length<2)throw Error('FORMAT_INVALID');modal('Hapus rencana laga',empty('Laga #'+(i+1)+' akan dihapus. Belum ada skor atau aktivitas resmi.'),(v,_,r)=>send(rows.filter((x,j)=>j!==i),r));deleteConfirm();return}
 if(op==='SWAP'){if(rows.length<2)throw Error('INVALID_STATE');configForm('Tukar urutan laga #'+(i+1),select('Tukar dengan','other',rows.flatMap((m,j)=>j===i?[]:[[String(j),'Laga #'+(j+1)+' · '+m.date+' '+m.time]])),(v,_,r)=>{const j=Number(v.other);if(!Number.isInteger(j)||j===i||!rows[j])throw Error('INVALID_INPUT');const next=rows.map(x=>({...x}));[next[i].date,next[j].date]=[next[j].date,next[i].date];[next[i].time,next[j].time]=[next[j].time,next[i].time];return send(next,r)});return}
 const slot=op==='ADD'?nextDraftFixtureSlot(q,p,isSeason,rows):null,m=op==='ADD'?{home:teams[0][0],away:teams[1][0],date:slot?.date||(isSeason?[today(),q.start,rows.at(-1)?.date||q.start].sort().at(-1):q.date),time:slot?.time||''}:old;
 configForm(op==='ADD'?'Tambah rencana laga':'Edit rencana laga #'+(i+1),empty(p.format?'Format resmi menjaga pasangan tim. Gunakan tukar urutan untuk mengganti urutan pertandingan.':'Atur pasangan tim dan waktu sebelum undian.')+(op==='ADD'&&!slot?empty('Tidak ada usulan jam setelah laga terakhir. Pilih slot kosong yang tidak bertabrakan dan masih berada dalam periode kegiatan.'):'')+(p.format?row(teams.find(t=>t[0]===m.home)[1]+' vs '+teams.find(t=>t[0]===m.away)[1],'Pasangan tetap'):settingsSelect('Tim pertama','home',m.home,teams)+settingsSelect('Tim kedua','away',m.away,teams))+(isSeason?field('Tanggal','date',m.date,'date'):empty('Tanggal agenda: '+q.date))+field('Jam','time',m.time,'time'),(v,_,r)=>{const row={home:p.format?m.home:v.home,away:p.format?m.away:v.away,date:isSeason?v.date:q.date,time:v.time};return send(op==='ADD'?[...rows,row]:rows.map((x,j)=>i===j?row:x),r)});
}
function plannedFixtureCard(q,isSeason,teams,scope,f,i,editable,prep){
 const home=teams.find(t=>t.id===f.home),away=teams.find(t=>t.id===f.away);
 const admin=editable&&can('OWNER','MATCH_ADMIN')&&dashboardWritable();
 const actionId=(isSeason?'S|':'D|')+q.id,plan=isSeason?q.leaguePlan:q.agendaPlan,canEdit=admin&&!!plan&&manualSeasonAllowed(q);
 const steps=prep?[['Pemain',prep.count+'/'+prep.need,prep.missing?'todo':'done'],['Tim',prep.stale?'simpan ulang':prep.prepared?'siap':'belum dibagi',prep.prepared&&!prep.stale?'done':'todo'],['Jadwal','siap','done']]:[];
 const openStep=steps.findIndex(x=>x[2]!=='done');
 const progress=steps.length?'<ul class="gb-plan-progress" aria-label="Kelengkapan laga">'+steps.map((x,xi)=>'<li data-state="'+x[2]+'"'+(xi===openStep?' aria-current="step"':'')+'><span>'+E(x[0])+'</span><strong>'+E(x[1])+'</strong></li>').join('')+'</ul>':'';
 const note=prep?(prep.stale?'Jumlah tim berubah. Buka Siapkan laga untuk menyimpan ulang susunan tim.':prep.missing?'Skor belum bisa dicatat. Butuh '+prep.missing+' pemain lagi ('+prep.count+' dari '+prep.need+'). Buka Siapkan laga untuk membagi '+prep.need+' tim.':'Semua siap. Buka Siapkan laga untuk membagi tim dan membuka pencatatan skor.'):'Tentukan pemain & tim untuk membuka pencatatan skor.';
 return '<article class="gb-match-card gb-official-match prep-fixture"><div><div class="gb-match-card-head"><strong>LAGA #'+(i+1)+'</strong><span class="gb-match-status">Rencana</span>'+(admin?'<details class="gb-match-options"><summary aria-label="Opsi rencana laga">⋮</summary><div class="gb-match-option-list">'+btn('Atur kalender & format',isSeason?'editLeague':'editDay',q.id)+(canEdit?btn('Edit laga','manualSeasonFixture',actionId+'|'+i) +(plan.count>1?btn('Tukar urutan','manualSeasonSwap',actionId+'|'+i):'')+(!plan.format&&plan.count>1?trashButton('Hapus laga','manualSeasonRemove',actionId+'|'+i):''):'')+'</div></details>':'')+'</div><p class="gb-fixture-date">'+E(f.date+' · '+f.time+' WIB'+(Number.isSafeInteger(plan?.duration)?' · '+plan.duration+' menit':''))+'</p><div class="gb-fixture-score gb-reference-score"><div class="gb-match-side">'+squadName(home,scope)+'</div><span class="score">– : –</span><div class="gb-match-side">'+squadName(away,scope)+'</div></div>'+(admin?'<div class="gb-plan-card-actions">'+(canEdit?btn('Edit laga','manualSeasonFixture',actionId+'|'+i):'')+btn('Siapkan laga','prepareMatchFromCard',actionId,true)+'</div>':'')+progress+'<p class="gb-match-state">'+E(note)+'</p></div></article>';
}
function prepareMatchFromCard(id){planWizardPanel(id)}
function finishSessionPanel(id){
 const c=scoped('comps').find(x=>x.id===id);if(!c||!can('OWNER','MATCH_ADMIN')||!dashboardWritable())throw Error('FORBIDDEN');
 const dates=[...new Set(c.fixtures.map(f=>f.date))].sort(),first=dates.find(date=>c.fixtures.some(f=>f.date===date&&f.status==='SCHEDULED'))||dates.at(-1);
 if(!dates.length)throw Error('NOT_FOUND');
 openPanel('Selesaikan sesi',empty('Pilih hari pertandingan. Konfirmasi hasil dan pemain yang benar-benar bermain pada setiap laga; tidak ada finalisasi otomatis.')+settingsSelect('Hari pertandingan','sessionDate',first,dates.map(d=>[d,d]))+'<div id="gbFinishSessionList"></div>');
 const sel=$('body').querySelector('[name=sessionDate]'),root=$('gbFinishSessionList');
 const paint=()=>{const fs=c.fixtures.filter(f=>f.date===sel.value).slice().sort(chronological),remaining=fs.filter(f=>f.status==='SCHEDULED');root.innerHTML=empty((fs.length-remaining.length)+' dari '+fs.length+' laga selesai pada sesi ini.')+(remaining.length?pageList(remaining.map(f=>row('Laga #'+fixtureOrder(c,f)+' · '+f.time,c.teams.find(t=>t.id===f.home).label+' '+score(f)+' '+c.teams.find(t=>t.id===f.away).label,btn('Selesaikan laga','finish',c.id+'|'+f.id,true)))):empty('Seluruh laga sesi ini selesai. Klasemen resmi tersedia.'))};
 sel.onchange=paint;paint();
}
function inlineFixtureClock(c,f,admin){
 if(!feature('sharedClock')||f.status!=='SCHEDULED')return '';
 const k=f.clock||{left:c.duration*60000,end:0},id=c.id+'|'+f.id,running=!!k.end&&remaining(k)>0,writable=admin&&dashboardWritable();
 return '<div class="gb-inline-match-clock"><strong data-inline-fixture-clock="'+E(id)+'" aria-label="Sisa waktu pertandingan">'+E(clockText(remaining(k)))+'</strong>'+(writable?'<div class="actions">'+(running?btn('Jeda','clockPause',id):remaining(k)>0?btn('Mulai timer','clockStart',id,true):'')+btn('Reset timer','clockReset',id)+'</div>':'')+'</div>';
}
let inlineClockTick=null;
function bindInlineFixtureClocks(){
 clearInterval(inlineClockTick);inlineClockTick=null;
 if(tab!=='schedule'||!$('screen').querySelector('[data-inline-fixture-clock]'))return;
 const paint=()=>{if(leaving||tab!=='schedule'){clearInterval(inlineClockTick);inlineClockTick=null;return}for(const el of $('screen').querySelectorAll('[data-inline-fixture-clock]')){const [cid2,fid]=el.dataset.inlineFixtureClock.split('|'),c=scoped('comps').find(c=>c.id===cid2),f=c?.fixtures.find(f=>f.id===fid);if(!f||f.status!=='SCHEDULED')continue;const k=f.clock||{left:c.duration*60000,end:0};el.textContent=clockText(remaining(k));}};
 paint();inlineClockTick=setInterval(paint,1000);
}
function matchCardActions(c,f,admin){
 const id=c.id+'|'+f.id,live=f.status==='SCHEDULED',writable=admin&&dashboardWritable();
 if(live&&writable&&f.startingLineup&&!f.lineupLockedAt)return '<p class="muted" role="status">Starter siap. Mulai pertandingan untuk mengunci susunan.</p><div class="actions gb-match-secondary gb-match-toolbar">'+btn('Susunan pemain','fixtureLineup',id)+btn('Mulai pertandingan','clockStart',id,true)+btn('Bagikan jadwal','shareMatch',id)+'</div>';
 if(live&&writable)return '<div class="actions gb-match-secondary gb-match-toolbar">'+btn('Timer','clock',id)+btn('Catat aktivitas','event',id)+(feature('canonicalLiveSubstitution')&&(f.lineupLockedAt||f.clock&&(f.clock.end>0||f.clock.left<c.duration*60000))?btn('Pergantian pemain','substitution',id):'')+(feature('canonicalDismissalReplacement')&&f.startingLineup?.dismissalReplacement===true&&lockedLineupState(c,f)?.vacancies.size?btn('Pengganti setelah pengusiran','dismissalReplacement',id):'')+btn('Bagikan skor','shareMatch',id)+btn('Selesaikan','finish',id,true)+'</div>';
 const explanation=live&&admin&&!writable?'<p class="muted" role="status">'+(state?.demo===true?'Cuan Hoki adalah klub contoh hanya-baca. Gunakan klub reguler dengan peran Owner atau Admin Pertandingan untuk mengatur laga dan mencatat kartu.':'Ruang kerja hanya-baca. Masuk melalui ruang kerja aktif untuk mengelola laga.')+'</p>':'';
 return explanation+'<div class="actions gb-match-toolbar gb-match-result-actions">'+(feature('sharedClock')&&live?btn('Lihat timer','clock',id):'')+btn('Bagikan skor','shareMatch',id)+'</div>';
}
function officialFixtureScoreboard(c,f,admin){
 const key=c.id+'|'+f.id,scope=competitionScope(c),live=f.status==='SCHEDULED',writable=dashboardWritable(),side=team=>{const label='+ Gol '+team.label,active=f.lineupLockedAt&&live?lockedLineupState(c,f):null,count=active?(f.fixtureLineup||[]).filter(p=>p.teamId===team.id&&active.active.has(p.id)).length:null;return '<div class="gb-match-side">'+squadName(team,scope)+(count===null?'':'<small class="muted">'+E(count+' pemain aktif')+'</small>')+(admin&&live&&writable&&(!f.startingLineup||f.lineupLockedAt)?'<button type="button" data-a="eventTeam" data-id="'+E(key+'|'+team.id)+'" aria-label="'+E(feature('canonicalDiscipline')?'Catat aktivitas '+team.label:label)+'">'+(feature('canonicalDiscipline')?'+ Gol / Aktivitas':'+ Gol')+'</button>':'')+'</div>'};
 return '<div class="gb-fixture-score gb-reference-score" data-gb-score-key="'+E(key)+'">'+side(c.teams.find(t=>t.id===f.home))+'<span class="score">'+E(score(f))+'</span>'+side(c.teams.find(t=>t.id===f.away))+'</div>';
}
function draftFixtures(q,p,isSeason,teams){if(!isSeason&&Array.isArray(q.preparation?.matches))return q.preparation.matches.map((m,i)=>({date:q.date,time:m[2],home:'T'+m[0],away:'T'+m[1],id:'P'+(i+1)}));if(isSeason&&p.days?.some(d=>Array.isArray(d.matches)))return p.days.flatMap(d=>d.matches.map(m=>({date:d.date,time:m[2],home:'T'+m[0],away:'T'+m[1]}))).sort(chronological).map((m,i)=>({...m,id:'P'+(i+1)}));return GBCompetition.build({id:'preview',clubId:cid,name:isSeason?q.name:'Rencana kegiatan',venue:isSeason?p.venue:q.venue,kind:isSeason?'LEAGUE':'SINGLE',teams:teams.map(t=>({...t,players:[{id:'preview-'+t.id,name:'Slot',position:'FW'}]})),days:isSeason?p.days:[{date:q.date,time:q.time}],count:p.count,duration:p.duration,...(p.format?{format:p.format,legs:p.legs}:{})}).fixtures}
function matchPlanReadiness(q,isSeason){
 const p=isSeason?q.leaguePlan:q.agendaPlan;
 const count=isSeason?approved().filter(m=>q.entries.some(e=>e.memberId===m.id)).length:approved().filter(m=>state.attendance.some(a=>a.clubId===cid&&a.dayId===q.id&&a.memberId===m.id&&a.status==='PRESENT')).length+dayGuests(q.id).length;
 return {count,missing:Math.max(0,p.n-count),stale:!!q.preparation&&q.preparation.teams.length!==p.n,overLimit:count>100};
}
function planChecklist(q,isSeason){
 const p=isSeason?q.leaguePlan:q.agendaPlan;if(!p||!Number.isSafeInteger(p.n))return null;
 const count=isSeason?approved().filter(m=>q.entries.some(e=>e.memberId===m.id)).length:approved().filter(m=>state.attendance.some(a=>a.clubId===cid&&a.dayId===q.id&&a.memberId===m.id&&a.status==='PRESENT')).length+dayGuests(q.id).length;
 return {count,need:p.n,missing:Math.max(0,p.n-count),stale:!!q.preparation&&q.preparation.teams.length!==p.n,prepared:!!q.preparation&&q.preparation.teams.length===p.n};
}
// Wizard "Siapkan laga": satu aksi utama per langkah, bahasa sehari-hari, tanpa jalan buntu.
// Lapisan ini memakai aksi yang sudah ada (roster, plan.configure, publishLeague, newComp) tanpa mengubah alurnya.
const planWizardKeys=['players','teams','schedule','save'];
function planWizardIndex(key){const i=planWizardKeys.indexOf(key);return i<0?0:i}
function planWizardState(c,isSeason,q,p){
 return [
  {key:'players',label:'Pemain',value:c.count+' dari '+c.need,state:c.missing>0?'todo':'done',help:c.missing>0?('Baru ada '+c.count+' pemain. Butuh '+c.need+' pemain untuk '+c.need+' tim, jadi kurang '+c.missing+' lagi.'):('Sudah ada '+c.count+' pemain dan cukup untuk '+c.need+' tim.')},
  {key:'teams',label:'Tim',value:c.stale?'perlu disimpan ulang':c.prepared?'sudah disimpan':'belum disimpan',state:c.stale?'stale':c.prepared?'done':'todo',help:c.stale?('Jumlah tim sekarang '+p.n+'. Nama dan warna tim perlu disimpan ulang.'):('Nama dan warna '+p.n+' tim belum disimpan.')},
  {key:'schedule',label:'Jadwal',value:isSeason?((p.days?.length||0)+' hari'):(q.date+' · '+q.time),state:'done',help:isSeason?('Laga dimainkan pada '+(p.days?.length||0)+' hari, '+p.duration+' menit per laga.'):('Laga dimainkan '+q.date+' pukul '+q.time+' WIB di '+(q.venue||'-')+'.')},
  {key:'save',label:'Simpan',value:c.missing>0?'menunggu pemain':c.stale?'menunggu susunan tim':'siap dibuka',state:(!c.missing&&!c.stale)?'ready':'todo',help:''}
 ];
}
function planWizardOpenIndex(steps){const i=steps.findIndex(s=>s.state!=='done'&&s.state!=='ready');return i<0?steps.length-1:i}
function planWizardProgress(steps,open){return '<p class="gb-plan-wizard-progress" role="status"><strong>Langkah '+(open+1)+' dari '+steps.length+'</strong> · '+E(steps[open].label)+'</p>'}
function planWizardPane(open,index,title,desc,body){return '<div class="gb-plan-wizard-pane" data-step="'+index+'"'+(index===open?'':' hidden')+'><h4 class="gb-plan-wizard-title">'+E(title)+'</h4><p class="gb-plan-wizard-desc">'+E(desc)+'</p>'+body+'</div>'}
function planWizardBack(id,open){return open>0?btn('‹ Kembali','planWizardGo',id+'|'+(open-1)):''}
function planWizardMore(html){return html?'<div class="gb-plan-wizard-more">'+html+'</div>':''}
function planWizardHtml(id,steps,open,panes){
 return '<section class="gb-plan-wizard" data-gb-plan-wizard="'+E(id)+'" data-plan-step="'+open+'">'
  +planWizardProgress(steps,open)
  +'<ol class="gb-plan-wizard-steps" aria-label="Langkah menyiapkan laga">'
  +steps.map((s,i)=>'<li data-state="'+E(s.state)+'"'+(i===open?' aria-current="step"':'')+'><button type="button" data-a="planWizardGo" data-id="'+E(id+'|'+i)+'" aria-label="Langkah '+(i+1)+' dari '+steps.length+' · '+E(s.label)+': '+E(s.value)+'"><span class="gb-plan-wizard-index">'+(i+1)+'</span><span class="gb-plan-wizard-name">'+E(s.label)+'</span><strong>'+E(s.value)+'</strong></button></li>').join('')
  +'</ol>'+panes.join('')+'</section>';
}
function planWizardPlayersPane(id,isSeason,q,c,open){
 const add=isSeason?(rosterSeasonAllowed(q)?btn('Isi peserta liga','rosterSeason',q.id,true):btn('Tambah pemain','seasonAdd',q.id,true)):(rosterCanAdd(q)?btn('Tambah pemain','rosterAdd',q.id,true):btn('Isi daftar hadir','attendance',q.id,true));
 const primary=c.missing>0?add:btn('Lanjut ke langkah 2 · Tim','planWizardGo',id+'|1',true);
 const more=(originalMode&&(isSeason?rosterSeasonAllowed(q):rosterAttendanceAllowed(q))?btn('Isi banyak pemain sekaligus','bulkRoster',id):'')+(isSeason?btn('Undang anggota','shareInvite'):btn('Bagikan jadwal','shareAgenda',q.id))+planWizardBack(id,open);
 return planWizardPane(open,0,c.missing>0?'Tambahkan pemain yang akan bermain':'Pemain sudah cukup',c.missing>0?('Butuh '+c.need+' pemain untuk '+c.need+' tim. Baru ada '+c.count+', jadi kurang '+c.missing+' lagi. Tekan tombol di bawah untuk menambah pemain.'):('Sudah ada '+c.count+' pemain dan cukup untuk '+c.need+' tim. Lanjutkan ke langkah berikutnya.'),'<div class="gb-plan-wizard-actions">'+primary+'</div>'+planWizardMore(more));
}
function planWizardTeamsPane(id,isSeason,q,p,m,c,open){
 const hasDraft=Object.keys(q.draftFormations||{}).length>0;
 const rows=m.teams.map((t,i)=>'<div class="gb-plan-wizard-team" data-team-index="'+i+'"><label>Nama tim '+(i+1)+'<input name="label'+i+'" value="'+E(t.label)+'" maxlength="40"></label><label class="gb-plan-wizard-color">Warna tim '+(i+1)+'<input name="color'+i+'" type="color" value="'+E(t.color)+'"></label></div>').join('');
 const body='<form id="gbPlanTeamForm" class="gb-plan-wizard-form" novalidate><label class="gb-plan-wizard-size">Pemain per tim<select name="playersPerTeam">'+playingFormats().map(x=>'<option value="'+E(x[0])+'"'+(Number(x[0])===Number(m.playersPerTeam)?' selected':'')+'>'+E(x[1])+'</option>').join('')+'</select></label><div class="gb-plan-wizard-teams">'+rows+'</div>'+(hasDraft?'<p class="gb-plan-wizard-note">'+E('Formasi rencana masih tersimpan. Nama dan warna tim tetap bisa diubah sekarang. Untuk mengubah jumlah pemain per tim, hapus dulu formasi rencana pada tim tersebut.')+'</p>':'')+'<p id="gbPlanTeamError" class="gb-plan-wizard-error" role="alert" hidden></p><div class="gb-plan-wizard-actions"><button type="submit" class="primary">Simpan susunan tim</button></div></form>'+planWizardMore(btn('Atur jumlah tim & lapangan',isSeason?'editLeague':'editDay',q.id)+planWizardBack(id,open));
 return planWizardPane(open,1,'Periksa nama dan warna tim','Kami sudah mengisi nama dan warna tim yang biasa dipakai. Ubah kalau perlu, lalu simpan. Jumlah tim saat ini '+p.n+'.',body);
}
function planWizardSchedulePane(id,isSeason,q,p,open){
 const first=isSeason?(p.days?.[0]||null):null;
 const desc=isSeason?('Laga dimainkan pada '+(p.days?.length||0)+' hari · '+p.count+' laga · '+p.duration+' menit per laga.'+(first?(' Hari pertama '+first.date+' pukul '+first.time+' WIB.'):'')):('Laga dimainkan '+q.date+' pukul '+q.time+' WIB di '+(q.venue||'-')+'. '+p.duration+' menit per laga.');
 return planWizardPane(open,2,'Periksa jadwal laga',desc,'<div class="gb-plan-wizard-actions">'+btn('Lanjut ke langkah 4 · Simpan','planWizardGo',id+'|3',true)+'</div>'+planWizardMore(btn('Ubah tanggal & jam',isSeason?'editLeague':'editDay',q.id)+planWizardBack(id,open)));
}
function planWizardSavePane(id,isSeason,q,c,steps,open){
 const ready=!c.missing&&!c.stale,missing=steps.filter(s=>s.key!=='save'&&s.state!=='done');
 const primary=ready?btn(isSeason?'Mulai liga sekarang':'Bagi tim & mulai laga',isSeason?'publishLeague':(originalMode?'publishAgendaPlan':'newComp'),q.id,true):btn('Perbaiki langkah '+(planWizardIndex(missing[0].key)+1)+' · '+missing[0].label,'planWizardGo',id+'|'+planWizardIndex(missing[0].key),true);
 const list=ready?'':'<ul class="gb-plan-wizard-missing">'+missing.map(s=>'<li><strong>'+E(s.label)+'</strong><span>'+E(s.help||s.value)+'</span></li>').join('')+'</ul>';
 return planWizardPane(open,3,ready?'Simpan dan buka pencatatan skor':'Sebentar, masih ada yang kurang',ready?('Sudah siap: '+c.count+' pemain dan '+c.need+' tim. Tekan tombol di bawah untuk membagi tim dan membuka pencatatan skor.'):'Lengkapi dulu hal berikut, lalu kembali ke langkah ini. Isian yang sudah ada tidak hilang.', '<div class="gb-plan-wizard-actions">'+primary+'</div>'+list+planWizardMore(planWizardBack(id,open)));
}
function planWizardPanel(id,step){
 const [kind,uid]=id.split('|'),isSeason=kind==='S',q=scoped(isSeason?'seasons':'days').find(x=>x.id===uid);
 if(!['S','D'].includes(kind)||!q||!can('OWNER','MATCH_ADMIN')||!dashboardWritable()||privateSetupActive()||(isSeason?!seasonEditable(q):!agendaCanDraw(q)))throw Error('SCHEDULE_LOCKED');
 const p=isSeason?q.leaguePlan:q.agendaPlan;if(!p||!Number.isSafeInteger(p.n))throw Error('INVALID_STATE');
 const c=planChecklist(q,isSeason);if(!c)throw Error('INVALID_STATE');
 const m=prepDefaults(q,p),steps=planWizardState(c,isSeason,q,p),open=Number.isInteger(step)&&step>=0&&step<steps.length?step:planWizardOpenIndex(steps);
 openPanel('Siapkan laga',scheduleHeading(isSeason?'SIAPKAN LIGA':'SIAPKAN LAGA',isSeason?q.name:(q.venue||'Jadwal main'),'Empat langkah singkat. Sebagian isian sudah kami siapkan, Anda tinggal periksa lalu lanjut.')+planWizardHtml(id,steps,open,[planWizardPlayersPane(id,isSeason,q,c,open),planWizardTeamsPane(id,isSeason,q,p,m,c,open),planWizardSchedulePane(id,isSeason,q,p,open),planWizardSavePane(id,isSeason,q,c,steps,open)]));
 planWizardBindTeams(id,isSeason);
}
function planWizardBindTeams(id,isSeason){
 const form=$('gbPlanTeamForm');if(!form)return;
 const errEl=$('gbPlanTeamError'),fail=m=>{if(errEl&&errEl.isConnected){errEl.textContent=m;errEl.hidden=false;errEl.scrollIntoView?.({block:'nearest'})}};
 form.onsubmit=async e=>{
  e.preventDefault();if(busy)return;
  const [kind,uid]=id.split('|'),q=scoped(isSeason?'seasons':'days').find(x=>x.id===uid);
  if(!q)return;
  const p=isSeason?q.leaguePlan:q.agendaPlan;if(!p)return;
  if(errEl){errEl.hidden=true;errEl.textContent=''}
  const fd=new FormData(form),size=Number(fd.get('playersPerTeam')),teams=Array.from(form.querySelectorAll('[data-team-index]')).map(r=>({label:String(fd.get('label'+r.dataset.teamIndex)||'').trim(),color:String(fd.get('color'+r.dataset.teamIndex)||'')}));
  if(!Number.isInteger(size)||size<3||size>11)return fail('Pilih jumlah pemain per tim antara 3 sampai 11 orang.');
  if(teams.some(t=>t.label.length<2))return fail('Nama tim minimal 2 huruf. Isi semua nama tim.');
  if(new Set(teams.map(t=>t.label.toLowerCase())).size!==teams.length)return fail('Ada nama tim yang sama. Ubah nama yang kembar.');
  if(teams.some(t=>!/^#[0-9a-f]{6}$/i.test(t.color)))return fail('Warna tim tidak dikenali. Pilih warna lain.');
  const m=prepDefaults(q,p);
  if(Object.keys(q.draftFormations||{}).length&&size!==Number(m.playersPerTeam))return fail('Formasi rencana masih tersimpan. Hapus dulu formasi rencana, lalu ubah jumlah pemain per tim. Nama dan warna tim tetap bisa diubah sekarang.');
  const ok=await mutate('plan.configure',{...(isSeason?{seasonId:uid}:{dayId:uid}),preparation:{playersPerTeam:size,teams}});
  if(ok&&$('dialog').open)planWizardPanel(id,3);
 };
}
function matchdayTeamPrep(d,admin){
 const c=planChecklist(d,false),writable=admin&&agendaCanDraw(d)&&dashboardWritable();
 if(!c||(!c.missing&&!c.stale))return card('Tim & Jersey',empty(d.external?'Susunan tim eksternal mengikuti daftar hadir.':'Tim belum dibagi.')+(admin&&agendaCanDraw(d)?(writable?btn('Bagi tim & susun laga','newComp',d.id,true):'<button type="button" disabled title="Penyimpanan belum aktif">Bagi tim & susun laga</button>'):''));
 return card('Tim & Jersey',empty(c.stale?'Jumlah tim berubah. Buka Siapkan laga lalu simpan susunan tim sebelum tim dibagi.':'Kurang '+c.missing+' pemain lagi sebelum tim bisa dibagi. Buka Siapkan laga untuk menambah pemain, lalu simpan susunan tim.')+(writable?btn('Siapkan laga','prepareMatchFromCard','D|'+d.id,true)+btn('Bagi tim & susun laga','newComp',d.id):''));
}
function plannedMatchEntry(q,isSeason,editable){
 if(!can('OWNER','MATCH_ADMIN')||!editable||!dashboardWritable())return '';
 if(privateSetupActive())return empty('Aktifkan klub melalui verifikasi sebelum mencatat hasil resmi.');
 const p=isSeason?q.leaguePlan:q.agendaPlan,scope=(isSeason?'S|':'D|')+q.id;
 const {count,missing,stale,overLimit}=matchPlanReadiness(q,isSeason);
 const canAdd=isSeason&&seasonEditable(q)&&approved().some(m=>!q.entries.some(e=>e.memberId===m.id)&&!(q.absences||[]).some(e=>e.memberId===m.id));
 const roster=isSeason?(rosterSeasonAllowed(q)?btn('Isi peserta liga','rosterSeason',q.id,missing>0):'')+(canAdd&&!rosterSeasonAllowed(q)?btn('Tambah member season','seasonAdd',q.id):''):(rosterCanAdd(q)?btn('Tambah pemain klub','rosterAdd',q.id,missing>0):'')+btn('Daftar hadir','attendance',q.id,missing>0&&!rosterCanAdd(q));
 const ready=!stale&&!missing&&!overLimit;const bulk=originalMode&&(isSeason?rosterSeasonAllowed(q):rosterAttendanceAllowed(q))?btn('Isi pemain sekaligus','bulkRoster',scope,missing>0):'';
 return '<section class="gb-plan-entry"><h4>Mulai pertandingan resmi</h4><p>'+E(count+' peserta siap · minimum untuk membagi tim: '+p.n+' untuk '+p.n+' tim')+'</p>'+empty(stale?'Jumlah tim berubah. Simpan ulang konfigurasi skuad.':missing?'Tambahkan '+missing+' peserta lagi. Setelah tim ditetapkan, tombol gol tersedia langsung pada setiap laga.':overLimit?'Maksimal 100 peserta dalam satu kompetisi. Kurangi daftar peserta.':'Peserta cukup. Tetapkan skuad untuk membuka skor dan pencatatan aktivitas langsung.')+'<div class="gb-command-actions">'+(feature('manualSquads')?btn('Atur pemain per tim','squadPlanMenu',scope):'')+bulk+roster+(feature('competitionPreparation')?btn('Konfigurasi skuad & format','prepareCompetition',scope,stale):'')+(missing?(isSeason?btn('Undang anggota','shareInvite'):btn('Bagikan jadwal','shareAgenda',q.id)):'')+(ready?btn(isSeason?'Aktifkan pertandingan':'Bagi tim & buka laga',isSeason?'publishLeague':originalMode?'publishAgendaPlan':'newComp',q.id,true):'')+'</div></section>';
}
function openOfficialCompetition(id){
 const c=scoped('comps').find(x=>x.id===id);if(!c||privateSetupActive())throw Error('FORBIDDEN');
 matchdayFocus=c.dayId||'';matchdayPanel='scores';scheduleSection=c.dayId?'active':'league';scheduleCompetition=c.id;if($('dialog').open)$('dialog').close();change('schedule');
 const panel=Array.from($('screen').querySelectorAll('[data-gb-results]')).find(x=>x.dataset.gbResults===c.id);
 if(panel)(panel.closest('.card')||panel).scrollIntoView({block:'start'});
}
function purgeRetiredMatchSimulation(){try{for(let i=sessionStorage.length-1;i>=0;i--){const k=sessionStorage.key(i);if(k?.startsWith('gb.beta.match.v1.'))sessionStorage.removeItem(k)}}catch{}}
purgeRetiredMatchSimulation();
function preparationPreview(q,isSeason){const p=isSeason?q.leaguePlan:q.agendaPlan;if(!p)return '';const m=prepDefaults(q,p),ready=!!q.preparation&&q.preparation.teams.length===p.n,stale=!!q.preparation&&!ready;let fixtures;try{fixtures=draftFixtures(q,p,isSeason,m.teams.map((t,i)=>({...t,id:'T'+(i+1)}))).slice().sort(chronological)}catch{return empty('Periksa kembali konfigurasi kalender rencana.')}
const teams=m.teams.map((t,i)=>({...t,id:'T'+(i+1)})),scope=(isSeason?'S|':'D|')+q.id;
const quota=isSeason?q.cap:q.capacity??100,slots=m.playersPerTeam*p.n,admin=can('OWNER','MATCH_ADMIN'),editable=isSeason?q.end>=today()&&!q.archivedAt&&!q.cancelledAt:q.status==='OPEN'&&q.date>=today()&&!q.archivedAt;
return '<section class="competition-preparation"><h3>Persiapan kompetisi</h3><p class="muted">RENCANA · belum ada undian, skor, statistik atau hasil resmi</p>'+empty((ready?'Konfigurasi tersimpan · ':stale?'Jumlah tim berubah; simpan ulang konfigurasi skuad · ':'Pratinjau awal · ')+m.playersPerTeam+' vs '+m.playersPerTeam+' · '+p.n+' tim · target '+slots+' pemain inti · kuota '+quota)+(slots!==quota?empty('Target formasi berbeda dari kuota pendaftaran. Sesuaikan kuota atau format bila diperlukan.'):'')+(admin&&editable?logoControls(teams,scope):'')+(feature('creatorDrafts')&&admin&&editable&&ready?'<details class="gb-draft-formations"><summary>Formasi rencana</summary>'+teams.map(t=>row(t.label,q.draftFormations?.[t.id]?'Formasi tersimpan':'Belum disimpan',btn('Atur formasi '+t.label,'draftFormation',scope+'|'+t.id)+(originalMode&&dashboardWritable()&&q.draftFormations?.[t.id]?trashButton('Hapus formasi '+t.label,'draftFormationClear',scope+'|'+t.id):''))).join('')+'</details>':'')+plannedMatchEntry(q,isSeason,editable)+'<details open class="gb-competition-panel"><summary>'+'Klasemen awal (belum bermain)'+'</summary>'+standingsTable(GBCompetition.standings({teams,fixtures:[]}),teams,scope)+'</details><details open class="gb-competition-panel"><summary>Rencana jadwal ('+fixtures.length+' laga)</summary>'+(manualSeasonAllowed(q)?'<div class="actions">'+(!p.format&&fixtures.length<120?btn('Tambah laga','manualSeasonAdd',scope,true):'')+((isSeason?p.days.some(d=>Array.isArray(d.matches)):Array.isArray(q.preparation?.matches))?btn('Kembali ke otomatis','manualSeasonReset',scope):'')+'</div>':'')+(isSeason&&admin&&editable&&feature('seasonLifecycle')?'<div class="gb-plan-trash">'+trashButton('Hapus jadwal liga','seasonClearPlan',q.id)+'</div>':'')+pageList(fixtures.map((f,i)=>plannedFixtureCard(q,isSeason,teams,scope,f,i,editable,planChecklist(q,isSeason))))+'</details>'+(admin&&editable&&dashboardWritable()&&!feature('competitionPreparation')?empty('Penyimpanan konfigurasi skuad memerlukan pembaruan backend. Pratinjau tersedia sekarang.'):'')+'</section>'}
function draftFormationClear(id){const [kind,uid,teamId]=id.split('|'),{q,isSeason}=prepSource(kind+'|'+uid);if(!originalMode||!feature('creatorDrafts')||!dashboardWritable()||!can('OWNER','MATCH_ADMIN')||!q.draftFormations?.[teamId]||!/^T[1-8]$/.test(teamId)||(isSeason?!seasonEditable(q):q.status!=='OPEN'||!agendaCanDraw(q)))throw Error('FORBIDDEN');const scope=cid,epoch=state.rev;modal('Hapus formasi rencana',empty('Hanya formasi pada slot '+teamId+' yang dihapus. Tim, pemain, kalender dan riwayat tetap utuh.')+field('Alasan','reason','Penyesuaian konfigurasi tim','text','minlength="3" maxlength="180"'),(v,_,r)=>{if(cid!==scope||state.rev!==epoch)throw Error('STALE');return mutate('plan.formationClear',{...(isSeason?{seasonId:uid}:{dayId:uid}),teamId,reason:v.reason},r)});deleteConfirm()}
function draftFormationEditor(id){
 if(!feature('creatorDrafts')||!can('OWNER','MATCH_ADMIN'))throw Error('FORBIDDEN');
 const [kind,uid,teamId]=id.split('|'),{q,p,isSeason}=prepSource(kind+'|'+uid),m=q.preparation;
 if(!m||m.teams.length!==p.n||!/^T[1-8]$/.test(teamId)||Number(teamId.slice(1))>p.n)throw Error('INVALID_STATE');
 const n=m.playersPerTeam,team=m.teams[Number(teamId.slice(1))-1],layouts=({5:[[1,2,1],[2,2]],6:[[2,2,1],[1,2,2]],7:[[2,3,1],[3,2,1]],8:[[3,3,1],[2,3,2]],9:[[3,3,2],[4,3,1]],10:[[3,4,2],[4,3,2]],11:[[4,3,3],[4,4,2],[3,5,2]]})[n];
 function generate(lines){const ps=[{x:50,y:90}];lines.forEach((k,i)=>{for(let j=0;j<k;j++)ps.push({x:Math.round(10+(j+1)*80/(k+1)),y:Math.round(73-i*48/Math.max(1,lines.length-1))})});return ps}
 let points=(q.draftFormations?.[teamId]||generate(layouts[0])).map(p=>({...p})),selected=0;
 configForm('Formasi rencana — '+team.label,scheduleHeading('GAME PLAN',team.label+' · '+n+' pemain','Pilih formasi, lalu sentuh pemain dan posisi tujuan.')+empty('Slot 1 untuk kiper. Pilih template atau susun posisi sendiri. Tidak ada pemain fiktif; formasi tersimpan pada rencana ini. Saat undian, formasi diterapkan jika jumlah anggota skuad tepat sesuai format.')+'<label>Template<select id="gbDraftTemplate"><option value="">Custom / tersimpan</option>'+layouts.map((l,i)=>'<option value="'+i+'">'+l.join('-')+'</option>').join('')+'</select></label><div id="gbDraftPitch" class="gb-draft-pitch" aria-label="Lapangan formasi"><svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><g fill="none" stroke="#ffffffb8" stroke-width=".6"><rect x="5" y="5" width="90" height="90"/><path d="M5 50H95"/><ellipse cx="50" cy="50" rx="12" ry="8"/><rect x="27" y="5" width="46" height="14"/><rect x="27" y="81" width="46" height="14"/></g></svg><div id="gbDraftMarkers"></div></div><p id="gbDraftHint" role="status"></p><div class="gb-draft-coords"><label>Posisi horizontal<input id="gbDraftX" type="number" min="5" max="95" step="1" required></label><label>Posisi vertikal<input id="gbDraftY" type="number" min="5" max="95" step="1" required></label></div>',(_,__,r)=>mutate('plan.formation',{...(isSeason?{seasonId:q.id}:{dayId:q.id}),teamId,points},r));
 const pitch=$('gbDraftPitch'),markers=$('gbDraftMarkers'),x=$('gbDraftX'),y=$('gbDraftY');
 function paint(){markers.innerHTML=points.map((p,i)=>'<button type="button" data-slot="'+i+'" aria-label="Slot '+(i+1)+(i===0?' kiper':'')+'" aria-pressed="'+(i===selected)+'" style="left:'+p.x+'%;top:'+p.y+'%">'+(i===0?'GK':i+1)+'</button>').join('');x.value=points[selected].x;y.value=points[selected].y;$('gbDraftHint').textContent='Slot '+(selected+1)+' dipilih. Sentuh posisi tujuan atau ubah koordinat.'}
 function move(nx,ny){if(!Number.isFinite(nx)||!Number.isFinite(ny))return;points[selected]={x:Math.max(5,Math.min(95,Math.round(nx))),y:Math.max(5,Math.min(95,Math.round(ny)))};$('gbDraftTemplate').value='';paint()}
 pitch.onclick=e=>{const b=e.target.closest('[data-slot]');if(b){selected=Number(b.dataset.slot);paint();return}const rect=pitch.getBoundingClientRect();move((e.clientX-rect.left)/rect.width*100,(e.clientY-rect.top)/rect.height*100)};
 x.onchange=y.onchange=()=>move(Number(x.value),Number(y.value));$('gbDraftTemplate').onchange=e=>{if(e.target.value!==''){points=generate(layouts[Number(e.target.value)]);paint()}};
 pitch.onkeydown=e=>{const b=e.target.closest('[data-slot]'),delta={ArrowLeft:[-2,0],ArrowRight:[2,0],ArrowUp:[0,-2],ArrowDown:[0,2]}[e.key];if(!b||!delta)return;e.preventDefault();selected=Number(b.dataset.slot);move(points[selected].x+delta[0],points[selected].y+delta[1]);markers.querySelector('[data-slot="'+selected+'"]')?.focus()};
 paint();
}
const businessCategories=[['MEMBERSHIP','Membership / iuran'],['MABAR','Open Mabar'],['SEASON','Liga / season'],['TOURNAMENT','Turnamen'],['SPONSOR','Sponsor'],['MERCHANDISE','Merchandise'],['ACADEMY','Akademi'],['VENUE','Sewa lapangan']];
function businessCenter(){if(!routeAllowed('business'))throw Error('FORBIDDEN');change('business')}
const businessGuides={
 MEMBERSHIP:['Program anggota','Iuran rutin, fasilitas dan keanggotaan.','Tagihan iuran dibuat melalui Kas & iuran.'],
 MABAR:['Open Mabar','Kegiatan main bersama dengan kuota dan biaya.','Atur agenda dan kuota tamu dari jadwal. Biaya agenda bukan tagihan otomatis.'],
 SEASON:['Liga / season','Program kompetisi untuk anggota.','Buat liga dan atur peserta melalui Kompetisi.'],
 TOURNAMENT:['Turnamen','Kegiatan kompetisi dengan beberapa tim.','Atur format turnamen melalui Kompetisi. Tiket belum diterbitkan.'],
 SPONSOR:['Sponsor','Paket eksposur dan kerja sama klub.','Siapkan penawaran dan materi promosi. Kontrak dan invoice sponsor belum tersedia.'],
 MERCHANDISE:['Merchandise','Jersey, aksesori dan produk klub.','Siapkan nama produk dan harga. Stok, pesanan dan pengiriman belum tersedia.'],
 ACADEMY:['Akademi','Program latihan atau pembinaan pemain.','Siapkan program dan jadwal. Pendaftaran kelas dan invoice belum tersedia.'],
 VENUE:['Sewa lapangan','Program penggunaan atau kerja sama venue.','Siapkan penawaran. Pemesanan slot dan konfirmasi venue belum tersedia.']
};
function currentBusinessDraft(){return club().businessDraft||{payment:'UNDECIDED',offers:[]}}
function businessContext(){if(!routeAllowed('business')||!cid)throw Error('FORBIDDEN');return currentBusinessDraft()}
function businessDraftWritable(){return can('OWNER')&&(!originalMode||feature('canonicalBusinessDraftWrite')&&club()?.status==='APPROVED'&&Number.isSafeInteger(club()?.businessDraftRevision))}
function businessWriteGuard(scope,before){if(!businessDraftWritable())throw Error('MIGRATION_READ_ONLY');if(cid!==scope||!routeAllowed('business')||!can('OWNER')||JSON.stringify(currentBusinessDraft())!==before)throw Error('STALE')}
function membershipDueSummary(dues){
 const paid=dues.filter(d=>d.paid===true&&d.amount>0),unpaid=dues.filter(d=>d.paid===false&&d.amount>0),free=dues.filter(d=>d.amount===0);
 const sum=rows=>rows.reduce((n,d)=>n+d.amount,0);
 return {paid:paid.length,paidAmount:sum(paid)+unpaid.reduce((n,d)=>n+(d.paidAmount||0),0),unpaid:unpaid.length,unpaidAmount:sum(unpaid)-unpaid.reduce((n,d)=>n+(d.paidAmount||0),0),free:free.length};
}
function businessOperations(category){
 const priv=privateSetupActive(),owner=can('OWNER'),finance=can('OWNER','TREASURER');
 if(category==='MEMBERSHIP')return finance?(priv?btn('Atur iuran klub','creatorRoute','finance'):(financeWritable()?btn('Buat periode iuran','cycle','',true):empty('Pembukuan dalam mode lihat. Penyimpanan belum diaktifkan.'))+btn('Lihat kas & iuran','businessFinance')):'';
 if(category==='MABAR'||category==='ACADEMY')return owner?btn('Buat jadwal','chooseScheduleMode','',true)+btn('Lihat jadwal','gotoSchedule'):'';
 if(category==='SEASON'||category==='TOURNAMENT')return owner?btn('Buka kompetisi','creatorRoute','league',true):'';
 if(owner&&routeAllowed('creative'))return btn('Siapkan materi promosi','creatorRoute','creative');
 return '';
}
const businessOutputs={
 MEMBERSHIP:['Tagihan iuran dan undangan anggota','Atur program','Buat periode iuran','Kelola tagihan & penerimaan'],
 MABAR:['Agenda Open Mabar dan daftar pendaftar','Atur jadwal','Buka slot tamu','Bagikan agenda & kelola peserta'],
 SEASON:['Jadwal liga, klasemen dan hasil pertandingan','Siapkan format liga','Daftarkan peserta','Jalankan pertandingan & bagikan hasil'],
 TOURNAMENT:['Jadwal turnamen dan hasil resmi','Siapkan format','Daftarkan peserta','Jalankan pertandingan & bagikan hasil'],
 SPONSOR:['Draf proposal kerja sama (.txt)','Siapkan paket sponsor','Periksa proposal','Unduh proposal untuk negosiasi'],
 MERCHANDISE:['Draf katalog produk (.txt)','Siapkan nama & harga','Periksa katalog','Unduh draf katalog'],
 ACADEMY:['Draf program latihan (.txt)','Siapkan program','Atur jadwal latihan','Unduh draf program'],
 VENUE:['Draf penawaran venue (.txt)','Siapkan penawaran','Periksa ketersediaan dengan pengelola','Unduh draf penawaran']
};
function businessStep(n,title,detail,actions=''){return '<section class="gb-business-step"><span class="gb-business-step-no" aria-hidden="true">'+n+'</span><div><h3>'+E(title)+'</h3><p>'+E(detail)+'</p>'+(actions?'<div class="gb-business-step-actions">'+actions+'</div>':'')+'</div></section>'}
function businessOutputText(category){
 const d=businessContext(),o=d.offers.find(x=>x.category===category),g=businessGuides[category];
 if(!can('OWNER')||!o||!g)throw Error('FORBIDDEN');
 const prefix=state.demo===true?'[DEMO — DATA FIKTIF]':'DRAF INTERNAL — BELUM MENJADI PENAWARAN AKTIF';
 const specific=category==='SPONSOR'?['Ruang lingkup: dibahas bersama calon mitra.','Hak dan kewajiban: belum disepakati.','Masa kerja sama: belum disepakati.','Langkah selanjutnya: review dan negosiasi oleh pengurus.']:category==='MERCHANDISE'?['Spesifikasi, stok dan pengiriman: belum dikonfirmasi.']:category==='ACADEMY'?['Jadwal, pelatih, kuota dan pendaftaran: perlu dikonfirmasi.']:category==='VENUE'?['Slot, durasi, lokasi dan persetujuan pengelola: perlu dikonfirmasi.']:['Jadwal, peserta, kuota dan ketentuan: mengacu pada modul operasional klub.'];
 return [prefix,club().name,category==='SPONSOR'?'PROPOSAL KERJA SAMA':g[0].toUpperCase(),'Judul: '+o.title,'Nilai rencana: '+money(o.price),...specific,'Belum menerima pesanan atau pembayaran otomatis.'].join('\n');
}
function businessExport(category){
 const content=businessOutputText(category),blob=new Blob([content],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='gasbola-'+category.toLowerCase()+'-draft.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function businessCompetitionMatches(c,category,scope){
 if(!c||!scope||c.clubId!==scope||!Array.isArray(c.fixtures))return false;
 if(category==='SEASON')return !!c.seasonId||c.format==='LEAGUE_TABLE';
 if(category==='TOURNAMENT')return ['TROFEO','FOURFEO','TOURNAMENT'].includes(c.format);
 return false;
}
function businessCompetitionProgress(c){
 const done=c.fixtures.filter(f=>f.status==='FINISHED').length,total=c.fixtures.length;
 return {done,total,label:!total?'Belum ada laga':done===total?'Seluruh laga selesai':done?'Kompetisi berlangsung':'Belum ada hasil resmi'};
}
function businessCompetitionOutput(category){
 const comps=scoped('comps').filter(c=>businessCompetitionMatches(c,category,cid));
 const periods=category==='SEASON'?scoped('seasons'):[];
 const seasonRows=category==='SEASON'?card('Periode season',periods.length?pageList(periods.map(q=>row(q.name,q.start+' — '+q.end+' · '+seasonLifecycleStatus(q),''))):empty('Belum ada periode season.')):'';
 const navigation=businessOperations(category)+(!can('OWNER')&&routeAllowed('schedule')?btn('Lihat jadwal','gotoSchedule'):'');
 return navigation+seasonRows+card('Kompetisi tercatat',comps.length?pageList(comps.map(c=>{const p=businessCompetitionProgress(c);return row(c.name,(formatLabels[c.format]||'Format fleksibel')+' · '+p.done+'/'+p.total+' laga selesai · '+p.label,p.done?btn(p.done===p.total?'Bagikan hasil':'Bagikan rekap sementara','businessShareResult',c.id):'')})):empty('Belum ada kompetisi sesuai kategori.'))+empty('Kompetisi dalam season dapat juga termasuk turnamen. Ini referensi kegiatan yang sama, bukan transaksi terpisah. Biaya dan penerimaan kas hanya dicatat melalui pembukuan.');
}
function businessLiveOutput(category){
 if(privateSetupActive())return empty('Operasional tersedia setelah verifikasi klub. Draf tetap dapat diperiksa dan diunduh.');
 if(category==='MEMBERSHIP'){
  const cycles=scoped('cycles'),dues=scoped('dues'),summary=membershipDueSummary(dues);
  return '<p>'+E(cycles.length+' periode iuran · '+dues.length+' tagihan · '+summary.unpaid+' belum lunas')+'</p>'+empty('Seluruh periode yang tersedia: '+summary.paid+' lunas ('+money(summary.paidAmount)+') · '+summary.unpaid+' belum lunas ('+money(summary.unpaidAmount)+') · '+summary.free+' gratis.')+empty('Nilai tagihan bukan saldo kas. Penerimaan dan koreksi mengacu pada jurnal kas.')+businessOperations(category)+(can('OWNER')&&club().inviteCode&&club().settings?.admission!=='CLOSED'&&state.demo!==true?btn('Bagikan undangan anggota','shareInvite'):'');
 }
 if(category==='MABAR'){
  if(!feature('openMabar'))return empty('Pendaftaran tamu belum tersedia pada backend ini.');
  const days=scoped('days').filter(revenueMabarEligible).sort(chronological),hidden=originalMode&&club()?.publicShowcase!==true;
  return (can('OWNER')&&dashboardWritable()?btn('Buat jadwal','chooseScheduleMode','',true):'')+(hidden?empty('Profil klub privat. Publikasi memerlukan izin Owner; penawaran tidak ditampilkan di direktori.'): '')+(days.length?pageList(days.map(d=>row(d.date+' · '+d.time+' WIB',d.venue+' · '+(hidden?'Tidak ditampilkan di direktori':d.openGuest?'Pendaftaran terbuka':'Belum membuka pendaftaran'),revenueMabarActions(d)))):empty('Belum ada agenda yang dapat dibuka untuk tamu.'));
 }
 if(category==='SEASON'||category==='TOURNAMENT')return businessCompetitionOutput(category);
 if(category==='ACADEMY')return businessOperations(category);
 return '';
}
function businessShareMabar(id){
 const d=find('days',id);if(!feature('openMabar')||!revenueMabarEligible(d)||!can('OWNER','MATCH_ADMIN')||!dashboardWritable()||privateSetupActive()||!d.openGuest||originalMode&&club()?.publicShowcase!==true)throw Error('FORBIDDEN');
 const publication=GBShare.mabarPublication({name:club().name,day:d,demo:state.demo===true,destination:new URL('app.html',location.href).href.split(/[?#]/)[0]});
 shareText('Bagikan Open Mabar',publication.text,false,[],publication.facts);
}
function sponsorImportAllowed(target,current){return !current.busy&&!current.pending&&target.id===current.id&&target.rev===current.rev&&target.epoch===current.epoch}
function sponsorProposal(){
 if(!routeAllowed('business')||!can('OWNER')||!cid)throw Error('FORBIDDEN');
 const scope=cid,uid=state.profile.uid,context={clubId:scope,clubName:club().name,city:club().city||'',sport:sport[club().sport]||'',demo:state.demo===true};
 const cloud=(state.documentClubIds||[]).includes(scope)&&!context.demo;let documentId=crypto.randomUUID(),documentRev=0,pending=null,cloudBusy=false;const offer=businessContext().offers.find(x=>x.category==='SPONSOR'),initial={title:offer?.title||'Proposal kerja sama '+club().name,value:offer?.price??0};
 const html='<section class="gb-business-flow"><header class="gb-business-output"><small>SPONSORSHIP / MANUAL</small><h2>Proposal kerja sama</h2><p>Isi paket sponsorship, tinjau, simpan file yang bisa diedit ulang, lalu cetak atau simpan PDF.</p></header><form id="gbSponsorForm" class="gb-sponsor-form">'+GBSponsorProposal.fields.map(f=>'<label>'+E(f.label)+(f.required?' *':'')+'<textarea name="'+f.key+'" rows="'+(f.max>200?4:2)+'" maxlength="'+f.max+'" '+(f.required?'required minlength="2"':'')+'>'+E(initial[f.key]||'')+'</textarea></label>').join('')+field('Nilai penawaran (Rp)','value',initial.value,'number','min="0" max="100000000" step="1"')+'<p class="gb-business-limit">Manual gratis. Kontak hanya dicantumkan jika boleh dibagikan. Dokumen bukan kontrak atau bukti pembayaran.</p><div class="gb-config-actions"><button type="button" id="gbSponsorSave">Simpan draf (.json)</button><button type="submit" class="primary">Tinjau proposal</button></div><label>Buka draf yang tersimpan<input id="gbSponsorImport" type="file" accept=".json,application/json"></label><p class="gb-business-limit">'+(cloud?'Simpan dokumen privat ke klub atau ekspor file perangkat.':'Draf disimpan sebagai file perangkat; sinkronisasi klub belum aktif.')+'</p>'+(cloud?'<section><h3>Dokumen klub</h3><p id="gbDocumentVersion">Draf baru</p><label>Dokumen tersimpan<select id="gbDocumentPick"><option value="">Pilih dokumen</option></select></label><label>Revisi<select id="gbDocumentRevision"><option value="">Pilih revisi</option></select></label><button type="button" id="gbDocumentOpen">Buka revisi</button><button type="button" id="gbDocumentNew">Draf baru</button><button type="button" id="gbDocumentSave">Simpan ke klub</button><p id="gbDocumentStatus" role="status"></p></section>':'')+'<p id="gbSponsorStatus" role="status"></p></form><section id="gbSponsorReview" hidden></section></section>';
 configPanel('Penyusun proposal sponsor',html);
 const form=$('gbSponsorForm'),review=$('gbSponsorReview'),status=$('gbSponsorStatus');
 const current=()=>form.isConnected&&$('dialog').open&&cid===scope&&state?.profile.uid===uid&&(state.demo===true)===context.demo&&can('OWNER')&&routeAllowed('business');
 const aiTools=document.createElement('div');form.prepend(aiTools);
 attachAIProduction(aiTools,'sponsor.proposal',()=>({clubProfile:[context.clubName,context.sport,context.city].join(' / '),partner:form.elements.partner.value,purpose:form.elements.purpose.value,benefits:form.elements.benefits.value,deliverables:form.elements.deliverables.value,duration:form.elements.duration.value,value:form.elements.value.value,terms:form.elements.terms.value}),{purpose:form.elements.purpose,benefits:form.elements.benefits,deliverables:form.elements.deliverables,terms:form.elements.terms},current);
 const read=()=>{if(!current())throw Error('FORBIDDEN');const p=Object.fromEntries(new FormData(form));if(String(p.value).trim()==='')throw Error('INVALID_INPUT');return {...p,value:Number(p.value)}};
 const download=(content,name,type)=>{if(!current())throw Error('FORBIDDEN');const u=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)};
 const cloudCurrent=()=>current()&&cloud&&(state.documentClubIds||[]).includes(scope);const report=e=>{if(current())status.textContent=e.message==='FORBIDDEN'?'Draf tidak sesuai dengan klub atau sesi ini.':'Periksa kelengkapan, format dan batas isian.'};
 $('gbSponsorSave').onclick=()=>{try{download(GBSponsorProposal.serialize(context,read()),'gasbola-proposal-draft.json','application/json');status.textContent='File draf disiapkan untuk diunduh.'}catch(e){report(e)}};
 $('gbSponsorImport').onchange=async e=>{const file=e.target.files?.[0];if(!file||!current())return;try{if(file.size>32768)throw Error('INVALID_INPUT');const values=GBSponsorProposal.parse(await file.text(),context);if(!current())return;if(!confirm('Buka draf ini dan ganti isian editor saat ini?'))return;for(const [k,v] of Object.entries(values))form.elements[k].value=v;review.hidden=true;form.hidden=false;status.textContent='Draf dibuka. Periksa dan tinjau ulang.'}catch(e){report(e)}finally{e.target.value=''}};

 if(cloud){
  const pick=$('gbDocumentPick'),revision=$('gbDocumentRevision'),open=$('gbDocumentOpen'),fresh=$('gbDocumentNew'),saveCloud=$('gbDocumentSave'),msg=$('gbDocumentStatus'),version=$('gbDocumentVersion');
  let records=[],quotePending=null;
  const quoteButton=document.createElement('button');quoteButton.type='button';quoteButton.textContent='Periksa estimasi kredit AI';quoteButton.hidden=!aiPrepAvailable('quote');msg.before(quoteButton);
  const quoteStatus=document.createElement('p');quoteStatus.setAttribute('role','status');msg.before(quoteStatus);
  quoteButton.onclick=async()=>{if(!cloudCurrent()||!aiPrepAvailable('quote')||cloudBusy||pending||!documentRev)return;const saved=records.find(r=>r.id===documentId&&r.rev===documentRev);if(!saved){quoteStatus.textContent='Simpan dan buka versi terbaru terlebih dahulu.';return}try{const data=GBSponsorProposal.validate(read());if(JSON.stringify(data)!==JSON.stringify(GBSponsorProposal.validate(saved.versions.at(-1).data))){quoteStatus.textContent='Simpan perubahan proposal sebelum memeriksa estimasi.';return}}catch{quoteStatus.textContent='Periksa isian proposal.';return}const target={clubId:scope,documentId,documentRev};if(!quotePending||quotePending.documentId!==documentId||quotePending.documentRev!==documentRev)quotePending={...target,requestId:crypto.randomUUID()};setBusy(true);quoteStatus.textContent='Memeriksa estimasi…';try{const result=await api('ai.quote',quotePending);if(!cloudCurrent()||documentId!==target.documentId||documentRev!==target.documentRev)return;const q=result.quote;quoteStatus.textContent='Estimasi '+q.amount+' kredit · '+q.connector+' · berlaku hingga '+new Date(q.expiresAt).toLocaleTimeString('id-ID')+'. Belum ada kredit dipotong. AI belum aktif.';quotePending=null}catch(e){if(!cloudCurrent())return;if(['STALE','QUOTE_EXPIRED','CONNECTOR_NOT_READY','REQUEST_CONFLICT','QUOTE_CAPACITY','FORBIDDEN'].includes(e.message))quotePending=null;quoteStatus.textContent=e.message==='CONNECTOR_NOT_READY'?'Provider belum dikonfigurasi. Proposal manual tetap gratis.':e.message==='QUOTE_CAPACITY'?'Kapasitas estimasi pilot tercapai. Gunakan proposal manual.':'Estimasi belum tersedia. Proposal manual tetap gratis.'}finally{if(cloudCurrent())setBusy(false)}};
  const versionLabel=()=>{version.textContent=documentRev?'Versi '+documentRev:'Draf baru';quoteStatus.textContent='';quotePending=null};
  const setBusy=on=>{cloudBusy=on;for(const el of [pick,revision,open,fresh,saveCloud,quoteButton])el.disabled=on};
  const fill=v=>{for(const f of GBSponsorProposal.fields)form.elements[f.key].value=v[f.key]||'';form.elements.value.value=v.value;review.hidden=true;form.hidden=false};
  const revisions=()=>{revision.replaceChildren(new Option('Pilih revisi',''));const d=records.find(r=>r.id===pick.value);if(d){for(const v of d.versions.slice().reverse())revision.add(new Option('Versi '+v.rev+' · '+v.at.slice(0,10),String(v.rev)));revision.value=String(d.rev)}};pick.onchange=revisions;const refresh=async()=>{const r=await api('document.list',{clubId:scope});if(!cloudCurrent())return;records=r.documents;pick.replaceChildren(new Option('Pilih dokumen',''));for(const d of records){const v=d.versions.at(-1);pick.add(new Option((v.data.title||'Tanpa judul')+' · v'+d.rev,d.id))}if(records.some(r=>r.id===documentId))pick.value=documentId;revisions()};
  open.onclick=()=>{if(!cloudCurrent()||cloudBusy||pending)return;const d=records.find(r=>r.id===pick.value),v=d?.versions.find(x=>String(x.rev)===revision.value);if(!d||!v||!confirm(v.rev===d.rev?'Buka versi terbaru dan ganti isian editor?':'Buka revisi lama? Jika disimpan, perubahan akan menjadi revisi baru, bukan menghapus histori.'))return;documentId=d.id;documentRev=d.rev;fill(v.data);versionLabel();msg.textContent=v.rev===d.rev?'Dokumen dibuka.':'Revisi '+v.rev+' dibuka. Penyimpanan berikutnya membuat versi '+(d.rev+1)+'.'};
  fresh.onclick=()=>{if(!cloudCurrent()||cloudBusy||pending||!confirm('Mulai draf baru? Simpan perubahan penting terlebih dahulu.'))return;documentId=crypto.randomUUID();documentRev=0;fill(GBSponsorProposal.validate(initial));pick.value='';revisions();versionLabel();msg.textContent='Draf baru.'};
  saveCloud.onclick=async()=>{if(!cloudCurrent()||cloudBusy)return;try{const data=GBSponsorProposal.validate(read());if(pending&&JSON.stringify(pending.data)!==JSON.stringify(data)){msg.textContent='Hasil penyimpanan sebelumnya belum pasti. Buka kembali editor dan periksa versi tersimpan.';return}
   if(!pending)pending={clubId:scope,id:documentId,expectedRev:documentRev,requestId:crypto.randomUUID(),data};
   setBusy(true);const r=await api('document.save',pending);if(!cloudCurrent())return;documentRev=r.rev;pending=null;versionLabel();msg.textContent='Versi tersimpan di klub.';try{await refresh()}catch{if(cloudCurrent())msg.textContent='Versi tersimpan. Buka kembali editor untuk memperbarui daftar.'}
  }catch(e){if(!cloudCurrent())return;if(['STALE','FORBIDDEN','INVALID_INPUT','DOCUMENT_CAPACITY','REQUEST_CONFLICT','DOCUMENT_INTEGRITY'].includes(e.message))pending=null;msg.textContent=e.message==='STALE'?'Versi telah berubah di perangkat lain. Simpan isian sebagai file lokal jika perlu, lalu buka versi terbaru.':e.message==='DOCUMENT_CAPACITY'?'Kapasitas dokumen pilot tercapai. Ekspor draf ke perangkat.':'Belum dapat memastikan penyimpanan. Periksa koneksi dan ulangi isian yang sama.';if(e.message==='STALE'){try{await refresh()}catch{if(cloudCurrent())msg.textContent='Versi telah berubah. Ekspor isian bila perlu, lalu buka kembali editor.'}}}finally{if(cloudCurrent())setBusy(false)}};
  setBusy(true);refresh().catch(()=>{if(cloudCurrent())msg.textContent='Daftar dokumen belum dapat dibuka.'}).finally(()=>{if(cloudCurrent())setBusy(false)});
 }
 form.onsubmit=e=>{e.preventDefault();if(!current()||!form.reportValidity())return;try{
  const doc=GBSponsorProposal.document(context,read());
  review.replaceChildren();const article=document.createElement('article');article.className='gb-sponsor-preview';
  const add=(tag,value,parent=article)=>{const el=document.createElement(tag);el.textContent=value;parent.append(el);return el};
  add('small',doc.mark);add('h2',doc.title);add('p',doc.club);
  for(const [label,value] of doc.sections){add('h3',label);add('p',value)}
  review.append(article);const controls=document.createElement('div');controls.className='gb-config-actions';
  const button=(label,fn,primary=false)=>{const el=document.createElement('button');el.type='button';el.textContent=label;if(primary)el.className='primary';el.onclick=fn;controls.append(el)};
  button('Edit kembali',()=>{if(!current())return;review.hidden=true;form.hidden=false;form.elements.title.focus()});
  button('Cetak / simpan PDF',()=>{if(!current())return;const w=window.open('','_blank');if(!w){notice('Izinkan jendela baru untuk mencetak proposal.');return}w.opener=null;const d=w.document;d.title='Proposal sponsor';d.documentElement.lang='id';const meta=d.createElement('meta');meta.name='viewport';meta.content='width=device-width,initial-scale=1';d.head.append(meta);const style=d.createElement('style');style.textContent='@page{size:A4;margin:18mm}body{font:11pt/1.55 system-ui,sans-serif;color:#17251e;background:#fff;max-width:760px;margin:24px auto;padding:16px}h1,h2,h3{line-height:1.25}h2{font-size:22pt;color:#164637;border-bottom:2px solid #164637;padding-bottom:12px}h3{font-size:13pt;margin:20px 0 4px;break-after:avoid}p{white-space:pre-wrap;overflow-wrap:anywhere;margin:0 0 8px}small{font-weight:bold;color:#333}button{padding:12px;margin-bottom:20px} @media print{body{margin:0;padding:0;max-width:none}button{display:none}}';d.head.append(style);const print=d.createElement('button');print.textContent='Cetak atau Simpan sebagai PDF';print.onclick=()=>w.print();d.body.append(print,d.importNode(article,true));print.focus() },true);
  review.append(controls);form.hidden=true;review.hidden=false;review.scrollIntoView({block:'start'});
 }catch(e){report(e)}};
}
const commercialFormFields={MEMBERSHIP:[['benefits','Manfaat program'],['period','Periode program'],['eligibility','Persyaratan'],['registration','Cara pengajuan']],MERCHANDISE:[['specs','Spesifikasi produk'],['stockRecorded','Jumlah fisik tercatat (bukan stok tersedia)'],['orderMethod','Cara menghubungi pengurus']],ACADEMY:[['audience','Peserta sasaran'],['objective','Tujuan program'],['schedule','Rencana jadwal'],['coach','Pelatih'],['registration','Cara pendaftaran']],VENUE:[['venue','Nama lapangan'],['facilities','Fasilitas'],['plannedSlots','Rencana slot (bukan ketersediaan)'],['bookingMethod','Cara meminta konfirmasi']],SPONSOR:[['period','Periode kerja sama'],['agreedDeliverables','Kewajiban yang dicatat'],['evidenceReferences','Referensi bukti internal (belum terverifikasi)'],['gaps','Kekurangan atau tindak lanjut']]};
function commercialDetailsPayload(fields,p){
 return Object.fromEntries(fields.map(([k])=>{const value=String(p[k]??'').trim();if(k!=='stockRecorded')return [k,value];if(!/^\d+$/.test(value)||!Number.isSafeInteger(Number(value))||Number(value)>999999)throw Error('INVALID_INPUT');return [k,Number(value)]}));
}
async function commercialDetailsPanel(category){
 if(!originalMode||state.demo===true||!businessDraftWritable()||!Object.hasOwn(commercialFormFields,category))throw Error('FORBIDDEN');
 const offer=currentBusinessDraft().offers.find(x=>x.category===category),scope=cid,before=JSON.stringify(currentBusinessDraft()),actor=state.profile.uid;
 if(!offer||club().businessDraftRevision<1)throw Error('STALE');
 const baseRevision=club().businessDraftRevision;
 const current=()=>!leaving&&cid===scope&&state?.profile?.uid===actor&&businessDraftWritable()&&club()?.businessDraftRevision===baseRevision&&JSON.stringify(currentBusinessDraft())===before;
 configPanel('Detail '+businessGuides[category][0],empty('Memuat detail program…')+'<span id="gbCommercialLoading"></span>');const marker=$('gbCommercialLoading');
 let d;try{d=await window.GasbolaOriginalEntry.commercialDetails({op:'READ',clubId:scope})}catch(e){if(current()&&marker.isConnected)configPanel('Detail program',empty('Detail belum dapat dibaca. Segarkan workspace sebelum mencoba kembali.')+btn('Kembali','businessOffer',category));return}
 if(!current()||!marker.isConnected||!$('dialog').open)return;
 const rec=d.records[category],stale=rec&&rec.baseRevision!==d.baseRevision,fields=commercialFormFields[category];
 configForm('Detail '+businessGuides[category][0],row(offer.title,money(offer.price)+' · Harga rencana')+empty('Catatan privat pengurus. Tidak mengaktifkan penjualan, pembayaran, ketersediaan, atau pemenuhan sponsor.')+(stale?empty('Rencana dasar berubah. Tinjau dan konfirmasi ulang detail lama sebelum menyimpan.'):'')+fields.map(([k,label])=>field(label,k,rec?.details?.[k]??'',k==='stockRecorded'?'number':'text',k==='stockRecorded'?'min="0" max="999999" step="1"':'maxlength="'+(k==='period'?160:800)+'"')).join(''),async p=>{
  if(!current())throw Error('STALE');if(busy) return false;
  const details=commercialDetailsPayload(fields,p);
  busy=true;try{await window.GasbolaOriginalEntry.commercialDetails({op:'SAVE',clubId:scope,baseRevision:d.baseRevision,revision:d.revision,category,details});if(current())notice('Detail program tersimpan dan diverifikasi. Tetap berupa draf.');return true}catch(e){notice(e.message==='STALE'?'Data berubah. Tutup dan buka ulang detail program.':'Penyimpanan belum terkonfirmasi. Buka ulang detail untuk memeriksa hasil, jangan ulangi secara buta.');return false}finally{busy=false}
 });
}
function businessOfferPanel(category){
 const d=businessContext(),g=businessGuides[category],output=businessOutputs[category];if(!g||!output||!businessCategories.some(([k])=>k===category))throw Error('INVALID_INPUT');
 const o=d.offers.find(x=>x.category===category),owner=can('OWNER'),operational=['MEMBERSHIP','MABAR','SEASON','TOURNAMENT','ACADEMY'].includes(category),live=businessLiveOutput(category);
 const info=o?o.title+' · '+money(o.price)+' · Draf tersimpan':'Belum ada draf penawaran.';
 const catalogCategory=['MERCHANDISE','ACADEMY','VENUE'].includes(category),catalog=revenueCatalog(),catalogOffers=catalog?.records?.offers.filter(x=>x.category===category)||[];
 const work=catalogCategory&&canonicalCommerceAvailable()?canonicalCommerceLink():catalogCategory&&catalog?.manage?'<section class="gb-business-output"><h3>Produk dan layanan nyata</h3>'+empty(businessWorkStatus(category).detail)+(owner?btn('Buat produk / layanan','revenueOfferCategory',category,true):'')+(catalogOffers.length?pageList(catalogOffers.map(x=>row(x.title,money(x.unitPrice)+' · '+(x.status==='ACTIVE'?'Terbit untuk anggota':x.status==='DRAFT'?'Draf':'Arsip'),owner&&x.status!=='ARCHIVED'?btn('Edit produk','revenueOfferEdit',x.id)+(x.status==='DRAFT'?btn('Terbitkan','revenuePublish',x.id,true):''):''))):'') +btn('Lihat pesanan & invoice','creatorRoute','business')+'</section>':catalogCategory?empty(originalMode?'Katalog transaksi belum tersedia. Gunakan rencana dan detail program privat.':'Katalog internal belum dibuka untuk klub ini. Draf manual tetap tersedia.'):'';
 const edit=owner&&businessDraftWritable()?btn(o?'Edit penawaran':'Siapkan penawaran','businessOfferEdit',category,true)+(o?trashButton('Hapus rencana','businessOfferRemove',category):''):'';
 const details=originalMode&&state.demo!==true&&owner&&o&&businessDraftWritable()&&club().businessDraftRevision>0&&Object.hasOwn(commercialFormFields,category)?btn('Lengkapi detail program','commercialDetailsOpen',category,true):'';
 const preview=owner&&o?btn('Pratinjau penawaran','businessOfferPreview',category)+btn('Unduh draf','businessExport',category,true):empty('Simpan penawaran terlebih dahulu untuk menghasilkan draf.');
 const second=operational?businessStep(2,output[2],category==='MABAR'?'Pilih agenda dan buka slot agar tampil pada daftar Open Mabar.':category==='MEMBERSHIP'?'Periode iuran menghasilkan tagihan melalui modul kas, bukan harga rencana.':'Gunakan modul operasional. Tidak ada hasil resmi sebelum kegiatan berlangsung.',live):businessStep(2,output[2],g[2],owner&&o?btn('Pratinjau penawaran','businessOfferPreview',category):'');
 const third=businessStep(3,output[3],operational?'Output mengikuti data aktual pada modul operasional. Draf teks tersedia terpisah.':'File dapat ditinjau dan dibagikan sendiri. Belum ada publikasi, kontrak atau pesanan otomatis.',preview);
 configPanel(g[0],'<section class="gb-business-flow"><header class="gb-business-output"><small>OUTPUT</small><h2>'+E(category==='SPONSOR'?'Proposal kerja sama siap ditinjau dan dicetak':output[0])+'</h2><p>'+E(g[1])+'</p></header>'+(category==='SPONSOR'&&owner?btn('Buka penyusun proposal','sponsorProposal','',true):'')+work+businessStep(1,output[1],info,edit+details)+second+third+'<p class="gb-business-limit">Pembayaran online belum aktif. Harga rencana bukan penerimaan kas.</p></section>');
}
function businessOfferEdit(category){if(!businessDraftWritable())throw Error('MIGRATION_READ_ONLY');
 const d=businessContext();if(!can('OWNER')||!businessCategories.some(([k])=>k===category))throw Error('FORBIDDEN');
 const o=d.offers.find(x=>x.category===category),scope=cid,before=JSON.stringify(d);
 configForm('Siapkan '+businessGuides[category][0],empty(businessGuides[category][2])+field('Nama penawaran','offerTitle',o?.title||businessGuides[category][0],'text','minlength="2" maxlength="80"')+field('Harga rencana (Rp)','offerPrice',o?.price??0,'number','min="0" max="10000000" step="1"')+empty('Disimpan privat untuk pengurus. Belum menjadi tagihan atau publikasi.'),async(p,_,r)=>{businessWriteGuard(scope,before);const offers=businessCategories.flatMap(([key])=>key===category?[{category,title:p.offerTitle,price:Number(p.offerPrice)}]:d.offers.filter(x=>x.category===key));return mutate('club.businessDraft',{draft:{payment:d.payment,offers}},r)});
}
function businessOfferRemove(category){if(!businessDraftWritable())throw Error('MIGRATION_READ_ONLY');
 const d=businessContext();if(!can('OWNER')||!d.offers.some(x=>x.category===category))throw Error('FORBIDDEN');const scope=cid,before=JSON.stringify(d);
 if(!confirm('Hapus rencana penawaran ini? Kas, tagihan dan riwayat pertandingan tidak berubah.'))return;
 businessWriteGuard(scope,before);mutate('club.businessDraft',{draft:{payment:d.payment,offers:d.offers.filter(x=>x.category!==category)}}).then(ok=>{if(ok&&$('dialog').open)$('dialog').close()});
}
function businessOfferPreview(category){
 const sample=businessOutputText(category);
 configPanel('Pratinjau penawaran',empty('Periksa draf sebelum digunakan. Belum menjadi publikasi atau transaksi aktif.')+'<textarea readonly rows="10" aria-label="Teks pratinjau">'+E(sample)+'</textarea>'+btn('Unduh draf','businessExport',category,true)+btn('Kembali ke program','businessOffer',category));
}
function businessPaymentPlan(){if(!businessDraftWritable())throw Error('MIGRATION_READ_ONLY');
 const d=businessContext();if(!can('OWNER'))throw Error('FORBIDDEN');const scope=cid,before=JSON.stringify(d);
 configForm('Metode penerimaan klub',empty('Pilih rencana metode penerimaan. Tidak mendaftarkan merchant atau mengaktifkan pembayaran.')+settingsSelect('Metode penerimaan','payment',d.payment,[['UNDECIDED','Belum dipilih'],['DANA','DANA Bisnis'],['EXISTING_QRIS','QRIS usaha yang sudah dimiliki'],['TRANSFER','Transfer langsung']]),async(p,_,r)=>{businessWriteGuard(scope,before);return mutate('club.businessDraft',{draft:{payment:p.payment,offers:d.offers}},r)});
}
function canonicalCommerceAvailable(){return !!(originalMode&&state?.demo!==true&&dashboardWritable()&&cid&&club()?.status==='APPROVED'&&mine()?.status==='APPROVED'&&window.GASBOLA_SUPABASE_PREVIEW?.originalCommerceCandidate===true&&typeof window.GasbolaOriginalEntry?.commerce==='function')}
function canonicalCommerceLink(){return canonicalCommerceAvailable()?btn('Katalog & pesanan','canonicalCommerceOpen','',true):''}
function canonicalCommerceOrderLabel(q){const payment=q.status==='CANCELLED'?'Dibatalkan':q.status==='NO_PAYMENT_REQUIRED'?'Gratis':q.invoice_status==='PAID'?'Penerimaan tercatat':q.settlement_state==='REVERSED'?'Penerimaan dikoreksi · belum lunas':'Belum lunas';return payment+(q.fulfilled_at?' · pemenuhan tercatat':q.status==='CANCELLED'?'':' · permohonan tercatat')}
function canonicalCommerceSettlementActions(q,role,manage){
 const finance=manage===true&&['OWNER','TREASURER'].includes(role)&&q.status!=='CANCELLED';
 return {link:finance&&q.amount>0&&q.settlement_state!=='RECORDED',fulfill:finance&&!q.fulfilled_at&&(q.amount===0||q.settlement_state==='RECORDED')};
}
async function canonicalCommercePanel(){
 if(!canonicalCommerceAvailable())throw Error('FORBIDDEN');
 const scope=cid,uid=state.profile.uid,role=mine().role;let offerOffset=0,orderOffset=0,working=false,view=null;
 configPanel('Katalog & pesanan', '<section id="gbCanonicalCommerce" class="gb-business-flow"><p role="status">Memuat katalog…</p></section>');
 const root=$('gbCanonicalCommerce'),current=()=>root.isConnected&&$('dialog').open&&!leaving&&cid===scope&&state?.profile?.uid===uid&&mine()?.role===role&&canonicalCommerceAvailable();
 const api=input=>{if(!current())throw Error('WORKSPACE_CHANGED');return window.GasbolaOriginalEntry.commerce({clubId:scope,...input})};
 const el=(tag,text,parent=root)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;parent.append(e);return e};
 const button=(parent,label,action,primary=false)=>{const b=el('button',label,parent);b.type='button';if(primary)b.className='primary';b.onclick=()=>{if(current()&&!working)Promise.resolve().then(action).catch(()=>{if(current())notice('Operasi belum dapat diselesaikan. Periksa kembali katalog.')})};return b};
 const status=text=>{const n=root.querySelector('[role=status]');if(n)n.textContent=text};
 const categories={MERCHANDISE:'Merchandise',ACADEMY:'Akademi',VENUE:'Lapangan'};
 const offerStatus={DRAFT:'Draf',ACTIVE:'Terbit untuk anggota',ARCHIVED:'Arsip'};
 function input(parent,label,name,value,type='text',min,max){const l=el('label',label,parent),e=el('input',undefined,l);e.name=name;e.type=type;e.value=value;e.required=true;if(type==='number'){e.min=min;e.max=max;e.step=1}else{e.minLength=min;e.maxLength=max}return e}
 function formScreen(title,build,submit){
  root.replaceChildren();el('h3',title);el('p','Periksa data sebelum menyimpan. Tidak ada pembayaran otomatis.');
  const f=el('form');build(f);
  const controls=el('div',undefined,f);controls.className='gb-config-actions';button(controls,'Kembali',refresh);
  const save=el('button','Simpan',controls);save.type='submit';save.className='primary';
  const msg=el('p','',f);msg.setAttribute('role','status');
  f.onsubmit=e=>{e.preventDefault();if(!current()||working||!f.reportValidity())return;try{submit(Object.fromEntries(new FormData(f))).catch(()=>{if(current())status('Penyimpanan belum terkonfirmasi. Buka kembali katalog untuk memeriksa permintaan yang sama.')})}catch{status('Periksa isian.')}}
 }
 const numeric=(s,min,max)=>{if(!/^\d+$/.test(s)||Number(s)<min||Number(s)>max)throw Error('INVALID_INPUT');return Number(s)};
 async function command(action,target,expected,payload){
  if(!current()||working)return;
  working=true;status('Memeriksa penyimpanan…');
  try{await api({op:'COMMAND',requestId:crypto.randomUUID(),action,target,expected,payload});if(current())notice('Perubahan tercatat.')}
  catch{if(current())notice('Hasil penyimpanan perlu diperiksa. Jangan membuat permintaan baru.')}
  finally{working=false;if(current())await refresh()}
 }
 function edit(o){
  if(role!=='OWNER'||o&&o.status!=='DRAFT')return;
  formScreen(o?'Edit draf':'Buat penawaran',f=>{
   const l=el('label','Kategori',f),s=el('select',undefined,l);s.name='category';
   for(const [key,label] of Object.entries(categories)){const op=el('option',label,s);op.value=key;op.selected=(o?.category||'MERCHANDISE')===key}
   input(f,'Nama produk / layanan','title',o?.title||'','text',2,80);input(f,'Harga per unit (Rp)','price',o?.unit_price??0,'number',0,10000000);input(f,'Jumlah unit / kuota','capacity',o?.capacity??1,'number',1,10000);
  },p=>command(o?'EDIT':'CREATE',o?.id??null,o?.revision??0,{category:p.category,title:p.title.trim(),unitPrice:numeric(p.price,0,10000000),capacity:numeric(p.capacity,1,10000)}));
 }
 function order(o){if(o.status!=='ACTIVE'||o.remaining<1)return;formScreen('Ajukan pesanan',f=>{el('p',o.title+' · '+money(o.unit_price)+' / unit',f);el('p',o.category==='VENUE'?'Permohonan layanan, bukan reservasi jam lapangan terkonfirmasi.':o.category==='ACADEMY'?'Permohonan pendaftaran, belum bukti mengikuti program.':'Pesanan belum berarti barang sudah dikirim.',f);input(f,'Jumlah','quantity',1,'number',1,o.remaining)},p=>command('ORDER',o.id,o.revision,{quantity:numeric(p.quantity,1,o.remaining),expectedUnitPrice:o.unit_price}))}
 function cancel(q){formScreen('Batalkan permohonan',f=>{el('p',q.offer_title,f);input(f,'Alasan pembatalan','reason','','text',3,180)},p=>command('CANCEL',q.id,q.revision,{reason:p.reason.trim()}))}
 function linkReceipt(q){
  if(!canonicalCommerceSettlementActions(q,role,view?.manage).link)return;
  if(q.receipt_state!=='ELIGIBLE'){
   root.replaceChildren();el('h3','Rekonsiliasi penerimaan');el('p',q.offer_title+' · '+money(q.amount));
   if(q.receipt_state==='REVIEW'){
    el('p','Jurnal memiliki penerimaan terkait yang tidak memenuhi syarat pengaitan. Periksa nominal, referensi, waktu, atau penerimaan ganda di Keuangan. Jangan mencatat pemasukan baru.');
   }else if(q.receipt_state==='NONE'){
    el('p','Server tidak menemukan penerimaan aktif dengan referensi pesanan ini. Periksa bukti penerimaan dan jurnal; hanya catat uang yang benar-benar sudah diterima dan belum pernah dicatat.');
    const reference=el('input');reference.readOnly=true;reference.value='Commerce '+q.id;reference.setAttribute('aria-label','Referensi sumber pemasukan');
    el('p','Gunakan referensi di atas sebagai sumber pemasukan di Keuangan, dengan nominal sesuai tagihan. Buka kembali katalog setelah pencatatan.');
   }else el('p','Status penerimaan belum dapat digunakan. Segarkan katalog.');
   button(root,'Kembali',refresh);return
  }
  formScreen('Hubungkan penerimaan kas',f=>{el('p',q.offer_title+' · '+money(q.amount),f);el('p','Referensi jurnal: '+q.receipt_entry_id,f);el('p','Server menemukan tepat satu penerimaan yang memenuhi syarat. Periksa jurnal sebelum mengaitkan; tidak ada uang masuk tambahan.',f);const l=el('label',' Saya telah memeriksa penerimaan ini',f),check=el('input',undefined,l);check.type='checkbox';check.required=true},()=>command('LINK_RECEIPT',q.id,q.revision,{entryId:q.receipt_entry_id}));
 }
 function fulfill(q){
  if(!canonicalCommerceSettlementActions(q,role,view?.manage).fulfill)return;
  formScreen('Catat pemenuhan',f=>{el('p',q.offer_title+' × '+q.quantity,f);el('p','Catat hanya jika produk atau layanan benar-benar telah diberikan. Ini bukan pencatatan pembayaran.',f);input(f,'Catatan pemenuhan','note','','text',3,180)},p=>command('FULFILL',q.id,q.revision,{note:p.note.trim()}));
 }
 function invoice(q){root.replaceChildren();el('h3','Tagihan internal');el('p',q.invoice_status==='CANCELLED'?'DIBATALKAN':q.invoice_status==='PAID'?'PENERIMAAN TERCATAT':'BELUM LUNAS');el('p',q.offer_title+' × '+q.quantity);el('p',money(q.amount));el('p','Referensi pesanan: '+q.id);el('p','Bukan bukti pembayaran.');button(root,'Kembali',refresh)}
 async function receiptHistory(offset=0){
  if(!current()||working)return;
  working=true;root.replaceChildren();el('p','Memuat riwayat permintaan…');
  try{
   const d=await api({op:'RECEIPTS',offset});if(!current())return;
   root.replaceChildren();el('h3','Riwayat permintaan saya');el('p','Gunakan riwayat server untuk memeriksa permintaan yang sudah tercatat atau dihentikan, termasuk setelah berpindah perangkat. Ini bukan bukti pembayaran atau status pesanan terbaru.');
   const actions={CREATE:'Buat penawaran',EDIT:'Edit penawaran',PUBLISH:'Terbitkan',ARCHIVE:'Arsipkan',ORDER:'Ajukan pesanan',CANCEL:'Batalkan pesanan',LINK_RECEIPT:'Hubungkan penerimaan',FULFILL:'Catat pemenuhan'};
   if(!d.rows.length)el('p','Belum ada permintaan selesai pada halaman ini.');
   for(const x of d.rows){const row=el('section');row.className='card';el('strong',actions[x.action]||'Permintaan dihentikan',row);el('p',new Date(x.requested_at).toLocaleString('id-ID')+' · '+(x.state==='COMMITTED'?'Tercatat di server':'Dihentikan'),row);if(x.amount!==null)el('p','Nominal transaksi: '+money(x.amount),row);if(x.target_id)el('p','Referensi hasil: '+x.target_id,row);el('p','Referensi permintaan: '+x.request_id,row)}
   if(offset>0)button(root,'Sebelumnya',()=>receiptHistory(Math.max(0,offset-50)));if(d.more)button(root,'Berikutnya',()=>receiptHistory(offset+50));button(root,'Kembali ke katalog',refresh);
  }catch{if(current()){root.replaceChildren();el('p','Riwayat belum dapat diverifikasi.');button(root,'Coba lagi',()=>receiptHistory(offset));button(root,'Kembali',refresh)}}finally{working=false}
 }
 async function refresh(){
  if(!current()||working)return;
  working=true;root.replaceChildren();const msg=el('p','Memuat katalog…');msg.setAttribute('role','status');
  try{
   const pending=await api({op:'PENDING'});if(!current())return;
   if(pending){
    msg.textContent='Ada permintaan yang belum terkonfirmasi. Periksa server sebelum mengulangi atau membatalkannya.';
    const recover=async op=>{working=true;try{const result=await api({op});if(!current())return;
     if(result.state==='ABSENT'||result.state==='PENDING'){msg.textContent=result.state==='PENDING'?'Permintaan sudah disimpan di server, tetapi belum dieksekusi. Ulangi permintaan yang sama atau hentikan dengan aman.':'Belum ada catatan server. Permintaan mungkin masih dalam perjalanan; pilih ulangi permintaan yang sama atau hentikan dengan aman.';return}
     notice(result.state==='ABANDONED'?'Permintaan dihentikan. Permintaan terlambat tidak dapat dieksekusi.':'Permintaan terkonfirmasi di server.');
    }catch{if(current())notice('Status belum dapat diverifikasi. Jangan membuat permintaan baru.')}finally{working=false}};
    button(root,'Periksa status server',async()=>{await recover('CHECK');if(current()){const p=await api({op:'PENDING'});if(!p)await refresh()}},true);
    button(root,'Hentikan permintaan tertunda',async()=>{if(!confirm('Hentikan hanya jika belum tersimpan? Transaksi yang sudah tercatat tidak akan dibatalkan.'))return;await recover('ABANDON');if(current())await refresh()});
    button(root,'Ulangi permintaan yang sama',async()=>{if(!confirm('Lanjutkan permintaan yang sama? Ini dapat menyelesaikan transaksi yang belum tersimpan.'))return;working=true;try{await api({op:'RETRY'});if(current())notice('Permintaan terkonfirmasi.')}catch{if(current())notice('Status masih belum pasti. Periksa status atau hentikan permintaan tertunda.')}finally{working=false;if(current())await refresh()}});return
   }
   view=await api({op:'READ',offerOffset,orderOffset});if(!current())return;
   msg.textContent='Katalog internal anggota. Tagihan bukan pembayaran atau bukti pemenuhan.';
   if(view.manage){
    const ledger=view.ledger,financial=el('section');financial.className='card';el('h3','Rekonsiliasi keuangan klub',financial);
    el('p','Seluruh periode jurnal canonical. Kas masuk/keluar termasuk koreksi; penerimaan bersih mengecualikan transaksi yang dikoreksi.',financial);
    for(const [label,value] of [['Kas masuk tercatat',ledger.cash_in],['Kas keluar tercatat',ledger.cash_out],['Saldo kas',ledger.cash_balance],['Penerimaan bersih iuran',ledger.membership_receipts],['Penerimaan bersih Commerce',ledger.commerce_receipts],['Penerimaan manual belum teratribusi',ledger.unattributed_receipts],['Total penerimaan bersih',ledger.net_receipts],['Pengeluaran bersih',ledger.net_expense],['Tagihan iuran terbuka',ledger.open_dues_value]])el('p',label+': '+money(value),financial);
    el('p',ledger.open_dues_count+' tagihan iuran terbuka · '+ledger.correction_count+' koreksi jurnal.',financial);
    el('p',ledger.reconciled?'Saldo dan atribusi jurnal konsisten secara aritmetika. Ini bukan konfirmasi bank.':'Perhatian: saldo atau atribusi jurnal tidak konsisten. Periksa pembukuan sebelum menggunakan laporan.',financial);
    el('p','Open Mabar, season, turnamen dan sponsor belum memiliki pengaitan kas canonical di laporan ini. Penerimaan manual tetap tercatat tanpa klaim kategori; nilai draf, biaya kegiatan dan status pembayaran eksternal tidak ditambahkan.',financial);
    const ex=view.exceptions,review=el('section');review.className='card';el('h3','Penerimaan yang perlu ditinjau',review);
    el('p',ex.receipt_count+' penerimaan manual belum teratribusi · '+money(ex.receipt_value),review);
    el('p',ex.link_required_count+' siap dikaitkan ke pesanan · '+ex.receipt_review_count+' perlu pemeriksaan referensi atau nominal.',review);
    el('p',ex.fulfilled_unpaid_count+' pesanan terpenuhi namun belum lunas ('+money(ex.fulfilled_unpaid_value)+') · '+ex.paid_unfulfilled_count+' pesanan lunas belum terpenuhi.',review);
    const reasons={UNATTRIBUTED:'Belum ada atribusi canonical',UNKNOWN_ORDER:'Referensi pesanan tidak ditemukan',CANCELLED_ORDER:'Pesanan sudah dibatalkan',FREE_ORDER:'Pesanan gratis',ALREADY_SETTLED:'Pesanan sudah memiliki penerimaan terkait',DUPLICATE_REFERENCE:'Referensi penerimaan ganda',RECEIPT_MISMATCH:'Nominal atau waktu tidak sesuai',LINK_REQUIRED:'Penerimaan siap dikaitkan'};
    if(!ex.receipts.length)el('p','Tidak ada penerimaan manual aktif yang belum teratribusi.',review);
    for(const e of ex.receipts){const line=el('section',undefined,review);el('strong',e.title,line);el('p',money(e.amount_idr)+' · '+reasons[e.reason],line);el('p','Referensi jurnal: '+e.id,line);const q=view.orders.find(q=>q.id===e.order_id);if(e.reason==='LINK_REQUIRED'&&q?.receipt_entry_id===e.id)button(line,'Hubungkan penerimaan',()=>linkReceipt(q));else if(e.reason==='LINK_REQUIRED')el('p','Buka pesanan terkait di katalog untuk mengaitkan penerimaan.',line)}
    if(ex.more_receipts)el('p','Menampilkan 50 penerimaan terbaru dari seluruh jurnal. Periksa riwayat Keuangan untuk sisanya.',review);
    el('p','Jangan mengulang pencatatan kas. Koreksi harus menggunakan jurnal existing dan bukti transaksi; tidak ada atribusi otomatis dari judul pemasukan.',review);
    const report=el('section');report.className='card';el('h3','Ringkasan pesanan & penerimaan',report);
    el('p','Seluruh histori kategori klub, bukan hanya halaman ini. Nilai pesanan bukan pendapatan aktual. Penerimaan terkait sudah termasuk jurnal kas; jangan dijumlahkan kembali.',report);
    for(const x of view.summary){const section=el('section',undefined,report);el('strong',categories[x.category],section);el('p',x.active_orders+' pesanan tidak batal · '+x.fulfilled_orders+' terpenuhi · '+x.cancelled_orders+' dibatalkan',section);el('p','Nilai pesanan: '+money(x.order_value),section);el('p','Penerimaan terkait: '+money(x.linked_receipts),section);el('p','Tagihan belum direkonsiliasi: '+money(x.open_invoice_value),section)}
   }
   if(role==='OWNER')button(root,'Buat penawaran',()=>edit(null),true);
   el('h3','Produk & layanan');
   if(!view.offers.length)el('p','Belum ada penawaran pada halaman ini.');
   for(const o of view.offers){const card=el('section',undefined);card.className='card';el('strong',o.title,card);el('p',categories[o.category]+' · '+money(o.unit_price)+' / unit · '+offerStatus[o.status]+' · '+o.remaining+' unit tersedia',card);
    if(role==='OWNER'&&o.status==='DRAFT'){button(card,'Edit',()=>edit(o));button(card,'Terbitkan untuk anggota',()=>{if(confirm('Terbitkan penawaran untuk anggota aktif klub?'))return command('PUBLISH',o.id,o.revision,{})})}
    if(role==='OWNER'&&o.status!=='ARCHIVED')button(card,'Arsipkan',()=>{if(confirm('Arsipkan penawaran? Histori tetap tersimpan.'))return command('ARCHIVE',o.id,o.revision,{})});
    if(o.status==='ACTIVE'&&o.remaining>0)button(card,'Ajukan pesanan',()=>order(o),true);
   }
   if(offerOffset>0)button(root,'Produk sebelumnya',()=>{offerOffset=Math.max(0,offerOffset-50);return refresh()});if(view.moreOffers)button(root,'Produk berikutnya',()=>{offerOffset+=50;return refresh()});
   el('h3',view.manage?'Pesanan klub':'Pesanan saya');
   if(!view.orders.length)el('p','Belum ada pesanan pada halaman ini.');
   for(const q of view.orders){const card=el('section',undefined);card.className='card';el('strong',q.offer_title,card);el('p',q.quantity+' unit · '+money(q.amount)+' · '+canonicalCommerceOrderLabel(q),card);if(q.invoice_status)button(card,'Lihat tagihan',()=>invoice(q));const actions=canonicalCommerceSettlementActions(q,role,view.manage);if(actions.link)button(card,'Hubungkan penerimaan kas',()=>linkReceipt(q));if(actions.fulfill)button(card,'Catat pemenuhan',()=>fulfill(q));if(!q.cancel_blocked)button(card,'Batalkan',()=>cancel(q));else if(view.manage&&['ELIGIBLE','REVIEW'].includes(q.receipt_state))el('p','Pembatalan dikunci sampai penerimaan direkonsiliasi.',card)}
   if(orderOffset>0)button(root,'Pesanan sebelumnya',()=>{orderOffset=Math.max(0,orderOffset-50);return refresh()});if(view.moreOrders)button(root,'Pesanan berikutnya',()=>{orderOffset+=50;return refresh()});
   button(root,'Riwayat permintaan saya',()=>receiptHistory(0));
   button(root,'Segarkan katalog',refresh);
  }catch{if(current()){root.replaceChildren();el('p','Katalog belum tersedia atau tidak dapat diverifikasi. Tidak ada perpindahan ke server lama.');button(root,'Coba lagi',refresh)}}
  finally{working=false}
 }
 await refresh();
}
function revenueCatalog(){return originalMode?undefined:(state.businessTransactions||[]).find(x=>x.clubId===cid)}
function revenueOfferEditor(id='',category=''){
 const x=revenueCatalog();if(!x?.manage||!can('OWNER'))throw Error('FORBIDDEN');const o=x.records.offers.find(o=>o.id===id),scope=cid;if(id&&!o)throw Error('NOT_FOUND');
 configForm(o?'Edit produk':'Buat produk',settingsSelect('Kategori','category',o?.category||(['MERCHANDISE','ACADEMY','VENUE'].includes(category)?category:'MERCHANDISE'),[['MERCHANDISE','Merchandise'],['ACADEMY','Akademi'],['VENUE','Sewa lapangan']])+field('Nama produk / layanan','title',o?.title||'','text','minlength="2" maxlength="80"')+field('Harga per unit (Rp)','price',o?.unitPrice??0,'number','min="0" max="10000000" step="1"')+field('Kapasitas / jumlah unit','capacity',o?.capacity??1,'number','min="1" max="10000" step="1"')+empty('Produk baru disimpan sebagai draf. Publikasi hanya untuk anggota klub; pembayaran belum aktif.'),(p,_,r)=>{if(cid!==scope||!revenueCatalog()?.manage||!can('OWNER'))throw Error('FORBIDDEN');return mutate(o?'business.offer.edit':'business.offer.create',{...(o?{offerId:o.id}:{}),offer:{category:p.category,title:p.title,unitPrice:Number(p.price),capacity:Number(p.capacity)}},r)});
}
function revenueStatus(id,action){
 const x=revenueCatalog(),o=x?.records?.offers.find(o=>o.id===id);if(!o||!can('OWNER'))throw Error('FORBIDDEN');
 if(confirm(action==='activate'?'Terbitkan produk ini untuk anggota aktif klub?':'Arsipkan produk? Riwayat pesanan tetap tersimpan.'))mutate('business.offer.'+action,{offerId:id});
}
function revenueOrder(id){
 const x=revenueCatalog(),o=x?.member?.offers.find(o=>o.id===id),scope=cid;if(!o||o.remaining<1||!mine())throw Error('FORBIDDEN');
 configForm('Ajukan pesanan',empty(o.title+' · '+money(o.unitPrice)+' / unit · '+o.remaining+' tersedia')+field('Jumlah','quantity',1,'number','min="1" max="'+o.remaining+'" step="1"')+empty('Harga dikunci saat pesanan dibuat. Jika berbayar, invoice berstatus belum lunas. Tidak ada pembayaran otomatis.'),(p,_,r)=>{if(cid!==scope||!revenueCatalog())throw Error('FORBIDDEN');return mutate('business.order.self',{offerId:id,memberId:mine().id,quantity:Number(p.quantity),expectedUnitPrice:o.unitPrice},r)});
}
function revenueInvoice(id){
 const x=revenueCatalog(),b=x?.manage?x.records:x?.member,o=b?.orders.find(o=>o.id===id),i=b?.invoices.find(i=>i.orderId===id);if(!o||!i)throw Error('FORBIDDEN');
 const lines=['INVOICE INTERNAL — '+(i.status==='CANCELLED'?'DIBATALKAN':'BELUM LUNAS'),club().name,'Invoice: '+i.id,'Pesanan: '+o.id,o.offerTitle+' × '+o.quantity,'Harga unit: '+money(o.unitPrice),'Total: '+money(i.amount),'Tanggal: '+i.createdAt,'Dokumen ini bukan bukti pembayaran. Hubungi pengurus.'];
 const scope=cid,uid=state.profile.uid,value=lines.join('\n');configPanel('Invoice pesanan',empty('Dokumen tagihan internal. Tidak menunjukkan pembayaran berhasil.')+'<textarea readonly rows="9" aria-label="Invoice pesanan">'+E(value)+'</textarea><button type="button" class="primary full" id="gbRevenueDownload">Unduh invoice (.txt)</button>');
 $('gbRevenueDownload').onclick=()=>{const b=revenueCatalog(),r=b?.manage?b.records:b?.member;if(cid!==scope||state.profile.uid!==uid||!r?.invoices.some(v=>v.id===i.id&&v.status===i.status))return;const u=URL.createObjectURL(new Blob([value],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='gasbola-invoice-'+i.id+'.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)};
}
function revenueCancel(id){
 const x=revenueCatalog(),scope=cid,o=x?.records?.orders.find(o=>o.id===id);if(!x?.manage||!o||o.status==='CANCELLED')throw Error('FORBIDDEN');
 configForm('Batalkan pesanan',field('Alasan','reason','','text','minlength="3" maxlength="180"'),(p,_,r)=>{if(cid!==scope||!revenueCatalog()?.manage)throw Error('FORBIDDEN');return mutate('business.order.cancel',{orderId:id,reason:p.reason},r)});
}
function revenueMemberCard(){
 const x=revenueCatalog();if(!x)return '';const b=x.member;
 return card('Katalog anggota',empty('Produk dan layanan yang telah diterbitkan untuk klub ini.')+(b.offers.length?pageList(b.offers.map(o=>row(o.title,money(o.unitPrice)+' · '+o.remaining+' tersedia',o.remaining>0?btn('Ajukan pesanan','revenueOrder',o.id,true):empty('Penuh')))):empty('Belum ada produk aktif.'))+'<h3>Pesanan saya</h3>'+(b.orders.length?pageList(b.orders.slice().reverse().map(o=>row(o.offerTitle,o.quantity+' unit · '+money(o.amount)+' · '+(o.status==='CANCELLED'?'Dibatalkan':o.status==='NO_PAYMENT_REQUIRED'?'Gratis / terdaftar':'Belum lunas'),b.invoices.some(i=>i.orderId===o.id)?btn('Lihat invoice','revenueInvoice',o.id):''))):empty('Belum ada pesanan.')));
}
function revenueManageCard(){
 const x=revenueCatalog();if(!x?.manage)return '';const b=x.records,owner=can('OWNER');
 return card('Katalog & pesanan internal',empty('Pilot terbatas: terbitkan produk untuk anggota aktif, terima pesanan dan hasilkan invoice belum lunas.')+(owner?btn('Buat produk','revenueOfferEdit','',true):'')+'<h3>Produk</h3>'+(b.offers.length?pageList(b.offers.map(o=>row(o.title,money(o.unitPrice)+' · '+({DRAFT:'Draf',ACTIVE:'Terbit untuk anggota',ARCHIVED:'Arsip'}[o.status]||o.status),owner&&o.status!=='ARCHIVED'?btn('Edit','revenueOfferEdit',o.id)+(o.status==='DRAFT'?btn('Terbitkan','revenuePublish',o.id,true):'')+btn('Arsipkan','revenueArchive',o.id):''))):empty('Belum ada produk.'))+'<h3>Pesanan masuk</h3>'+(b.orders.length?pageList(b.orders.slice().reverse().map(o=>row(o.offerTitle,mname(o.memberId)+' · '+o.quantity+' unit · '+money(o.amount)+' · '+(o.status==='CANCELLED'?'Dibatalkan':o.status==='NO_PAYMENT_REQUIRED'?'Gratis / terdaftar':'Belum lunas'),(b.invoices.some(i=>i.orderId===o.id)?btn('Lihat invoice','revenueInvoice',o.id):'')+(o.status!=='CANCELLED'?btn('Batalkan','revenueCancel',o.id):'')))):empty('Belum ada pesanan masuk.'))+empty('Penerimaan kas, pembayaran online dan pemenuhan pesanan belum diaktifkan.'));
}
function businessPage(){
 const d=businessContext(),c=club(),{income,expense,balance}=cashMovementSummary(scoped('cash'),Array.isArray(state.cashTotals)?scoped('cashTotals'):null,true),duesOpen=unpaidAmountSummary(scoped('dues'),x=>!x.paid&&x.amount>0),catalog=revenueCatalog(),invoiceOpen=catalog?.manage&&catalog.records?unpaidAmountSummary(catalog.records.invoices,x=>x.status==='UNPAID'&&x.amount>0):null,owner=can('OWNER');
 const paymentLabels={UNDECIDED:'Belum dipilih',DANA:'DANA Bisnis (rencana)',EXISTING_QRIS:'QRIS usaha sendiri (rencana)',TRANSFER:'Transfer langsung (rencana)'};
 const offers='<section class="card gb-business-programs"><h2>Pilih program bisnis</h2><p>Buka program yang ingin Anda jalankan. Rencana tersimpan: '+d.offers.length+' dari 8 kategori.</p><div class="gb-business-grid">'+businessCategories.map(([key,label])=>{const o=d.offers.find(x=>x.category===key),g=businessGuides[key];return '<article class="gb-business-program"><div><h3>'+E(g[0])+'</h3><small>'+E(['MABAR','MEMBERSHIP','SPONSOR','MERCHANDISE','ACADEMY','VENUE'].includes(key)?businessWorkStatus(key).detail:o?'Rencana tersimpan':'Belum disiapkan')+'</small></div><p>'+E(o?o.title+' · '+money(o.price):businessOutputs[key][0])+'</p>' +btn('Buka '+g[0],'businessOffer',key)+'</article>'}).join('')+'</div></section>';
 return creatorPage('Bisnis klub','<section class="gb-business-hero"><small>BISNIS KLUB</small><h2>'+E(c.name)+'</h2><p>Siapkan program dan harga, kelola kegiatan yang tersedia, lalu pantau pemasukan. Rencana bukan pendapatan.</p>'+(!businessDraftWritable()?empty('Penyimpanan rencana bisnis belum tersedia pada jalur ini. Rencana yang sudah tercatat tetap dapat dibaca.'):'')+''+ (owner?availableSetting('Atur rencana bisnis','businessEdit',businessDraftWritable()):'')+'</section>'+canonicalCommerceLink()+revenueManageCard()+(!canonicalCommerceAvailable()&&!revenueCatalog()?.manage?card('Katalog & pesanan',empty('Katalog internal belum diaktifkan untuk klub ini. Gunakan program kegiatan dan iuran yang sudah tersedia.')):'')+offers+card('Keuangan aktual','<div class="money-grid">'+[['Kas masuk tercatat',income],['Kas keluar tercatat',expense],['Saldo kas',balance],['Iuran belum lunas',duesOpen.amount]].map(([k,v])=>'<div><small>'+E(k)+'</small><strong>'+E(money(v))+'</strong></div>').join('')+'</div>'+empty(duesOpen.count+' tagihan iuran belum lunas · tidak termasuk saldo kas. Mutasi kas mencakup koreksi jurnal.')+(invoiceOpen?empty('Invoice katalog belum lunas: '+money(invoiceOpen.amount)+' · '+invoiceOpen.count+' invoice. Terpisah dari iuran dan kas.'):empty('Invoice katalog belum tersedia pada jalur ini.'))+btn('Buka kas & iuran','businessFinance'))+card('Penerimaan & integrasi',empty('Metode direncanakan:')+empty(paymentLabels[d.payment])+empty('DANA Bisnis, referral, QRIS dan ticketing membutuhkan integrasi resmi. Belum ada merchant aktif, invoice online atau komisi terverifikasi.')+'<div class="gb-command-actions">'+(owner?availableSetting('Atur metode penerimaan','businessPaymentPlan',businessDraftWritable()):'')+integrationTile('qris')+integrationTile('ticketing')+'</div>'));
}
function businessEditor(){if(!businessDraftWritable())throw Error('MIGRATION_READ_ONLY');
 if(!feature('creatorDrafts')||!can('OWNER'))throw Error('FORBIDDEN');const d=club().businessDraft||{payment:'UNDECIDED',offers:[]},scope=cid,before=JSON.stringify(d);
 configForm('Rencana bisnis klub','<div class="gb-task-guide"><strong>Pilih program yang ingin Anda siapkan</strong><p>Centang program, isi nama dan harga, lalu simpan. Ini masih rencana, bukan transaksi atau aktivasi pembayaran.</p></div>'+settingsSelect('Rencana metode penerimaan','payment',d.payment,[['UNDECIDED','Belum dipilih'],['DANA','DANA Bisnis'],['EXISTING_QRIS','QRIS usaha yang sudah dimiliki'],['TRANSFER','Transfer langsung']])+businessCategories.map(([key,label],i)=>{const o=d.offers.find(x=>x.category===key);return '<fieldset class="gb-business-draft"><legend>'+E(label)+'</legend><label class="check"><input type="checkbox" name="offer'+i+'" value="yes" '+(o?'checked':'')+'> Siapkan penawaran</label><div class="gb-offer-fields">'+field('Nama penawaran','title'+i,o?.title||label,'text','maxlength="80"')+field('Harga rencana (Rp)','price'+i,o?.price||0,'number','min="0" max="10000000" step="1"')+'</div></fieldset>'}).join(''),async(p,_,r)=>{businessWriteGuard(scope,before);const ok=await mutate('club.businessDraft',{draft:{payment:p.payment,offers:businessCategories.flatMap(([category],i)=>p['offer'+i]==='yes'?[{category,title:p['title'+i],price:Number(p['price'+i])}]:[])}},r);return ok});
}
function preparationEditor(id){if(!feature('competitionPreparation')||!can('OWNER','MATCH_ADMIN')||!dashboardWritable())throw Error('FORBIDDEN');const {q,p,isSeason}=prepSource(id),m=prepDefaults(q,p),scope=cid,epoch=state.rev;const hasDraft=Object.keys(q.draftFormations||{}).length>0,guardMessage='Formasi rencana masih tersimpan. Batal, buka Formasi rencana, lalu hapus formasi yang terdampak secara eksplisit sebelum mengubah format pemain.';configForm('Konfigurasi skuad & format',scheduleHeading('GAME PLAN','Siapkan skuad pertandingan','Tentukan format, nama dan warna jersey sebelum mengundang pemain. Hasil resmi baru tercatat setelah pertandingan.')+(hasDraft?empty(guardMessage+' Nama dan warna tim tetap dapat diedit dengan format yang sama.'):'')+settingsSelect('Format pemain per tim','playersPerTeam',m.playersPerTeam,playingFormats())+m.teams.map((t,i)=>'<div class="prep-edit-row gb-config-squad">'+field('Nama tim '+(i+1),'label'+i,t.label,'text','maxlength="40"')+field('Warna jersey','color'+i,t.color,'color')+'</div>').join(''),(v,_,r)=>{if(cid!==scope||state.rev!==epoch)throw Error('STALE');const size=Number(v.playersPerTeam);if(hasDraft&&size!==m.playersPerTeam)throw Error(guardMessage);return mutate('plan.configure',{...(isSeason?{seasonId:q.id}:{dayId:q.id}),preparation:{playersPerTeam:size,teams:m.teams.map((_,i)=>({label:v['label'+i],color:v['color'+i]}))}},r)})}
function trashButton(t,a,id){return '<button type="button" class="gb-trash" data-a="'+E(a)+'" data-id="'+E(id)+'" aria-label="'+E(t)+'" title="'+E(t)+'"><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg></button>'}
function deleteConfirm(){const form=$('form'),submit=form.querySelector('button[type=submit]');submit.textContent='Ya, hapus';submit.classList.add('gb-danger');const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Batal';cancel.className='gb-delete-cancel';cancel.onclick=()=>$('dialog').close();const footer=document.createElement('div');footer.className='gb-modal-actions';submit.before(footer);footer.append(cancel,submit);if(form.elements.reason&&!form.elements.reason.value)form.elements.reason.value='Dihapus oleh pengurus';cancel.focus()}
function pageList(items,size=8){if(items.length<=size)return items.join('');return '<div class="gb-page-list" data-page-size="'+size+'" data-page="0"><div class="gb-page-items">'+items.map((item,n)=>'<div class="gb-page-item"'+(n>=size?' hidden':'')+'>'+item+'</div>').join('')+'</div><div class="gb-pagination"><button type="button" data-page-step="-1" aria-label="Halaman sebelumnya" disabled>‹</button><span class="gb-page-status" role="status">1–'+size+' dari '+items.length+'</span><button type="button" data-page-step="1" aria-label="Halaman berikutnya">›</button></div></div>'}
document.addEventListener('click', event => {
  const button = event.target.closest('[data-page-step]');
  if (!button) return;
  const controls = button.closest('.gb-pagination');
  const list = controls.parentElement;
  const items = list.querySelector(':scope > .gb-page-items').children;
  const size = Number(list.dataset.pageSize);
  const lastPage = Math.ceil(items.length / size) - 1;
  const page = Math.max(0, Math.min(lastPage, Number(list.dataset.page) + Number(button.dataset.pageStep)));
  list.dataset.page = String(page);
  const first = page * size;
  const end = Math.min(first + size, items.length);
  Array.from(items).forEach((item, index) => { item.hidden = index < first || index >= end; });
  const status=controls.querySelector('.gb-page-status');status.textContent = (first + 1) + '–' + end + ' dari ' + items.length;status.setAttribute('aria-label','Halaman '+(page+1)+' dari '+(lastPage+1)+'. '+status.textContent);
  controls.querySelector('[data-page-step="-1"]').disabled = page === 0;
  controls.querySelector('[data-page-step="1"]').disabled = page === lastPage;
  if(button.disabled)controls.querySelector(button.dataset.pageStep==='1'?'[data-page-step="-1"]':'[data-page-step="1"]').focus({preventScroll:true});
  if(list.closest('.gb-squad-composition'))hydrateSquadPortraits(list);
});
function seasonLifecycleStatus(q){return GBCompetition.seasonProgress(q,scoped('comps').filter(c=>c.seasonId===q.id),today()).label}
function seasonLifecycleActions(q){if(!can('OWNER','MATCH_ADMIN'))return '';const comps=scoped('comps').filter(c=>c.seasonId===q.id);if(comps.length){if(!feature('completedSeasonArchive')||!comps.every(c=>c.fixtures.length&&c.fixtures.every(f=>f.status==='FINISHED')))return '';return q.archivedAt?btn('Pulihkan season','seasonUnarchive',q.id):btn('Arsipkan season selesai','seasonArchive',q.id)}if(!feature('seasonLifecycle'))return empty('Pengelolaan arsip season memerlukan pembaruan backend.');if(q.archivedAt)return btn('Pulihkan season','seasonUnarchive',q.id);if(q.cancelledAt)return '<div class="actions">'+btn('Pulihkan season','seasonUnarchive',q.id)+trashButton('Hapus season','seasonArchive',q.id)+'</div>';return '<div class="actions">'+btn('Edit season','seasonMeta',q.id)+btn('Batalkan season','seasonCancel',q.id)+trashButton('Hapus season','seasonArchive',q.id)+'</div>'}
function archivedSeasons(){const qs=scoped('seasons').filter(q=>q.archivedAt);return feature('seasonLifecycle')&&can('OWNER','MATCH_ADMIN')&&qs.length?card('Arsip season',pageList(qs.map(q=>row(q.name,q.start+' — '+q.end+' · '+q.entries.length+' peserta · '+(q.archiveReason||'Diarsipkan'),seasonLifecycleActions(q))))):''}
function seasonLifecycleEditor(a,id){if(!feature('seasonLifecycle')||!can('OWNER','MATCH_ADMIN'))throw Error('FORBIDDEN');const q=find('seasons',id);if(!q||q.clubId!==cid)throw Error('FORBIDDEN');const actions={seasonMeta:['season.edit','Edit season','Nama, periode dan kuota dapat diubah selama pertandingan resmi belum dibuat. Peserta yang sudah terdaftar tetap tersimpan.'],seasonCancel:['season.cancel','Batalkan season','Pendaftaran ditutup dan undian tidak dapat dilakukan. Peserta dan rencana tetap tersimpan.'],seasonArchive:['season.archive','Arsipkan season','Season dipindahkan ke arsip. Season selesai tidak dibatalkan. Peserta, hasil, statistik dan riwayat tetap tersimpan.'],seasonUnarchive:['season.unarchive','Pulihkan season','Season kembali ke daftar liga dalam keadaan pendaftaran ditutup. Anda dapat membuka pendaftaran kembali.'],seasonClearPlan:['season.clearPlan','Hapus jadwal liga','Hanya rencana kalender, konfigurasi dan logo skuad rencana dihapus. Season dan peserta tetap tersimpan. Anda dapat membuat rencana baru.']},[op,title,desc]=actions[a],completedArchive=a==='seasonArchive'&&scoped('comps').some(c=>c.seasonId===q.id),destructive=a==='seasonClearPlan'||a==='seasonArchive'&&!completedArchive;(a==='seasonMeta'||completedArchive?configForm:modal)(destructive?'Yakin hapus?':title,empty(q.name+' · '+desc)+(a==='seasonMeta'?field('Nama season','name',q.name)+field('Mulai','start',q.start,'date')+field('Berakhir','end',q.end,'date')+field('Kuota','cap',q.cap,'number','min="2" max="100"'):'')+field('Alasan','reason','','text','minlength="3" maxlength="180"'),(p,_,r)=>mutate(op,{seasonId:id,reason:p.reason,...(a==='seasonMeta'?{name:p.name,start:p.start,end:p.end,cap:Number(p.cap)}:{})},r));if(destructive)deleteConfirm()}
function seasonCards(){const qs=scoped('seasons').filter(q=>!q.archivedAt).slice().sort((a,b)=>b.start.localeCompare(a.start));return card('Liga internal & season',empty('Siapkan periode dan jadwal liga, buka pendaftaran, lalu undi skuad setelah pemain cukup.')+(can('OWNER','MATCH_ADMIN')&&(!qs.some(q=>q.open)||feature('creatorDrafts'))?btn('Buat liga internal','newLeague','',true):'')+(qs.length?pageList(qs.map(q=>{if(q.cancelledAt)return '<div class="league-block"><h3>'+E(q.name)+'</h3>'+empty('Dibatalkan · '+q.entries.length+' peserta · '+(q.cancelReason||''))+seasonLifecycleActions(q)+'</div>';const z=scoped('comps').find(c=>c.seasonId===q.id),p=q.leaguePlan,eligible=approved().filter(m=>q.entries.some(e=>e.memberId===m.id)).length,registered=q.entries.some(e=>e.memberId===mine().id);return '<div class="league-block gb-schedule-flat-season"><h3>'+E(q.name)+'</h3>'+empty(q.start+' — '+q.end+' · '+eligible+'/'+q.cap+' peserta')+empty(seasonLifecycleStatus(q))+(p?empty((z?'Rencana awal · ':'')+p.n+' tim · '+p.days.length+' hari · '+p.count+' laga · '+p.duration+' menit per laga')+('<details class="league-calendar"><summary>Lihat kalender lengkap ('+p.days.length+' hari)</summary>'+p.days.map((x,i)=>empty('Hari '+(i+1)+': '+x.date+' · '+x.time+' WIB')).join('')+'</details>'):empty('Kalender liga belum ditetapkan.'))+'<div class="actions">'+(registered?'<span class="chip">Anda terdaftar</span>':canEnrollSeason(q)?btn('Daftar liga','joinSeason',q.id,true):empty(seasonBlock(q)))+(can('OWNER','MATCH_ADMIN')&&!z?(feature('leaguePlanning')?btn(p?'Edit rencana liga':'Atur rencana liga','editLeague',q.id)+(p&&eligible>=p.n?btn('Undi & tetapkan laga','publishLeague',q.id,true):p?'<button type="button" disabled>Undian belum siap</button>'+empty('Butuh minimal '+p.n+' pemain terdaftar sebelum undian. Saat ini '+eligible+'. Undang pemain dan minta mereka daftar liga.'): ''):btn('Susun pertandingan','newComp','S:'+q.id))+ (q.open?btn('Undang anggota','shareInvite'):''):'')+(z?btn('Buka pertandingan resmi','openOfficialCompetition',z.id,true):'')+'</div>'+seasonAdmission(q)+(can('OWNER','MATCH_ADMIN')&&!z?'<details class="gb-competition-panel"><summary>Kelola peserta season</summary>'+seasonAdminRows(q)+'</details>':'')+seasonLifecycleActions(q)+(!z?preparationPreview(q,true):'')+'</div>'})):empty('Belum ada liga.')))+archivedSeasons()}
function registrationStartFields(){if(!feature('creatorDrafts'))return '';const open=privateSetupActive()||scoped('seasons').some(q=>q.open);return settingsSelect('Pendaftaran awal','registrationOpen',open?'false':'true',open?[['false','Simpan sebagai rencana tertutup']]:[['true','Buka pendaftaran'],['false','Simpan sebagai rencana tertutup']])+empty('Rencana tertutup dapat dilengkapi sebelum pendaftaran dibuka. Hanya satu season dapat membuka pendaftaran pada waktu yang sama.')}
function resizeSeasonPreparation(q,n){
 const old=q.preparation;if(!old||old.teams.length===n)return undefined;
 if(Object.keys(q.draftFormations||{}).some(k=>/^T[1-8]$/.test(k)&&Number(k.slice(1))>n))throw Error('Hapus terlebih dahulu formasi rencana pada tim yang akan dihapus. Formasi lain tetap tersimpan.');
 if(n<old.teams.length&&!confirm('Hapus '+(old.teams.length-n)+' slot tim terakhir beserta nama dan warna rencana? Tim lain dan peserta season tetap tersimpan.'))return null;
 const teams=old.teams.slice(0,n).map(t=>({label:t.label,color:t.color})),used=new Set(teams.map(t=>t.label.trim().toLowerCase())),colors=['#db3030','#2864d8','#d9a500','#14804b','#9b4ccd','#e77925','#333333','#888888'];
 while(teams.length<n){let label='Tim '+String.fromCharCode(65+teams.length),j=2;while(used.has(label.toLowerCase()))label='Tim '+String.fromCharCode(65+teams.length)+' '+j++;used.add(label.toLowerCase());teams.push({label,color:colors[teams.length]})}
 return {playersPerTeam:old.playersPerTeam,teams};
}
function leagueWizard(id=''){const q=id?find('seasons',id):null;if(!can('OWNER','MATCH_ADMIN'))throw Error('FORBIDDEN');if(!feature('leaguePlanning')){if(q){compWizard('S:'+q.id);return}action('newSeason','');return}const p=q?.leaguePlan;if(q&&p?.days.some(d=>Array.isArray(d.matches))){openPanel('Kalender manual aktif',empty('Edit, tukar, tambah atau hapus setiap laga dari kartu jadwal. Untuk mengubah jumlah tim, format atau durasi, kembalikan kalender ke otomatis terlebih dahulu.')+(manualSeasonAllowed(q)?btn('Kembali ke otomatis','manualSeasonReset','S|'+q.id):''));return}const st=q?.start||today(),en=q?.end||plusDate(st,29),first=p?.days||Array.from({length:q?1:4},(_,i)=>({date:plusDate(st,i*7),time:'19:00'}));const rowDate=(date,time)=>'<div class="date-row">'+field('Tanggal','date',date,'date')+field('Jam','time',time,'time')+'<button type="button" class="remove-league-day" aria-label="Hapus hari">×</button></div>';
configForm(q?'Atur rencana liga':'Buat liga internal',empty('Kalender dapat disimpan sebelum peserta bergabung. Pertandingan resmi baru dibuat setelah undian.')+(!q?field('Nama liga','name','Liga Internal')+field('Mulai season','start',st,'date')+field('Akhir season','end',en,'date')+field('Kuota peserta','cap',settingsDefaults().seasonCap,'number','min="2" max="100"')+(feature('seasonAdmission')?admissionFields({},en):'')+registrationStartFields():empty(q.name+' · '+st+' — '+en+' · kuota '+q.cap))+field('Lapangan','venue',p?.venue||club().venue)+field('Jumlah tim','n',p?.n||(club()?.settings?.teams??4),'number','min="2" max="8"')+select('Format','format',[['','Liga fleksibel'],['LEAGUE_TABLE','Liga penuh (round-robin)']])+select('Putaran','legs',[['1','1 putaran'],['2','2 putaran']])+field('Jumlah laga','count',p?.count||8,'number','min="1" max="120"')+field('Menit per laga','duration',p?.duration||settingsDefaults().duration,'number','min="5" max="180"')+'<h3>Hari pertandingan</h3><div id="leagueDates">'+first.map(x=>rowDate(x.date,x.time)).join('')+'</div><button type="button" id="addLeagueDay">+ Tambah hari</button>',(v,fd,r)=>{const days=fd.getAll('date').map((date,i)=>({date,time:fd.getAll('time')[i]})),start=q?.start||v.start,end=q?.end||v.end,cap=q?.cap||Number(v.cap),n=Number(v.n),count=Number(v.count);if(start>end||days.some(x=>x.date<start||x.date>end||x.date<today())||new Set(days.map(x=>x.date)).size!==days.length)throw Error('Tanggal harus berbeda, tidak lampau, dan berada dalam periode season.');if(n>cap||count<days.length)throw Error('Jumlah tim tidak boleh melebihi kuota; jumlah laga minimal sama dengan jumlah hari.');const leaguePlan={venue:v.venue,n,count,duration:Number(v.duration),format:v.format,legs:Number(v.legs),days};if(q&&!confirmDraftLogoReduction(q,n))return false;const preparation=q&&originalMode?resizeSeasonPreparation(q,n):undefined;if(preparation===null)return false;return mutate(q?'season.plan':'season.create',q?{seasonId:q.id,leaguePlan,...(preparation?{preparation}:{})}:{name:v.name,start,end,cap,leaguePlan,...(feature('creatorDrafts')?{registrationOpen:v.registrationOpen==='true'}:{}),...(feature('seasonAdmission')?{admission:admissionPayload(v)}:{})},r)});
const f=$('form');f.elements.format.value=p?.format||'';f.elements.legs.value=String(p?.legs||1);function sync(){const full=f.elements.format.value==='LEAGUE_TABLE';f.elements.legs.options[1].disabled=!full;if(!full)f.elements.legs.value='1';f.elements.count.readOnly=full;if(full){const n=Number(f.elements.n.value);f.elements.count.value=n*(n-1)/2*Number(f.elements.legs.value)}}f.elements.format.onchange=f.elements.legs.onchange=f.elements.n.oninput=sync;sync();$('addLeagueDay').onclick=()=>{const ds=$('leagueDates');if(ds.children.length>=31)return;const last=ds.lastElementChild.querySelector('input[name=date]').value,next=plusDate(last||st,1);ds.insertAdjacentHTML('beforeend',rowDate(next,ds.lastElementChild.querySelector('input[name=time]').value))};$('leagueDates').onclick=e=>{if(e.target.closest('.remove-league-day')&&$('leagueDates').children.length>1)e.target.closest('.date-row').remove()}}

function agendaCanDraw(d){return !!d&&d.clubId===cid&&!d.external&&!d.externalResult&&!d.archivedAt&&['OPEN','CLOSED'].includes(d.status)&&d.date>=today()&&!scoped('comps').some(c=>c.dayId===d.id)}
function compWizard(preselect=''){if(!can('OWNER','MATCH_ADMIN')||!dashboardWritable())throw Error('FORBIDDEN');const ds=scoped('days').filter(agendaCanDraw),qs=scoped('seasons').filter(q=>!q.archivedAt&&!q.cancelledAt&&q.end>=today()&&!q.leaguePlan&&!scoped('comps').some(z=>z.seasonId===q.id));if(preselect&&!(preselect.startsWith('S:')?qs.some(q=>'S:'+q.id===preselect):ds.some(d=>d.id===preselect))){openPanel('Jadwal tidak dapat disusun',empty('Agenda atau liga yang dipilih tidak lagi tersedia untuk pembagian tim. Kembali ke Jadwal dan periksa statusnya.'));return;}if(!ds.length&&!qs.length){openPanel('Susun pertandingan',empty('Siapkan rencana pertandingan melalui agenda atau liga. Anda dapat mengatur jumlah tim, format, kalender, kuota dan biaya sebelum ada peserta.')+btn('Buat jadwal main','newDay')+btn('Buka liga yang ada','cmsLeague','',true)+(!scoped('seasons').some(q=>q.open)||feature('creatorDrafts')?btn('Buat liga internal','newLeague'):''));return}
const fixedDay=preselect&&ds.some(d=>d.id===preselect),dayOpts=ds.filter(d=>!fixedDay||d.id===preselect).map(d=>[d.id,d.date+' · '+d.time+' WIB · '+d.venue]),seasonOpts=fixedDay?[]:qs.map(q=>[q.id,q.name]);const opts=[...dayOpts.map(([id,n])=>['D:'+id,n]),...seasonOpts.map(([id,n])=>['S:'+id,'Season: '+n])];
configForm('Susun pertandingan','<p>Pilih sumber pemain, lalu tentukan jumlah tim dan laga. Sistem membagi pemain secara otomatis.</p>'+select(fixedDay?'Agenda terpilih':'Pemain dari','source',opts)+'<div id="drawDetails"></div>'+field('Nama kegiatan','name','Main bareng')+(feature('competitionFormats')?select('Format pertandingan','format',[['','Bebas / sesuai kebutuhan'],...Object.entries(formatLabels)])+select('Putaran','legs',[['1','1 putaran'],['2','2 putaran (kandang-tandang)']]):'')+field('Jumlah tim','n',settingsDefaults().teams,'number','min="2" max="8"')+field('Jumlah laga','count',1,'number','min="1" max="120"')+field('Menit per laga','duration',settingsDefaults().duration,'number','min="5" max="180"')+'<div id="matchdayEstimate" class="matchday-estimate" role="status"></div>',async(p,fd,r)=>{const [kind,id]=p.source.split(':'),ag=ds.find(x=>x.id===id);const days=kind==='D'?[{date:ag.date,time:ag.time}]:fd.getAll('date').map((date,i)=>({date,time:fd.getAll('time')[i]}));if(Number(p.n)>Number($('drawCount').dataset.count))throw Error('Peserta belum cukup. Minta pemain daftar season atau konfirmasi hadir terlebih dahulu.');if(Number(p.count)<days.length||new Set(days.map(x=>x.date)).size!==days.length)throw Error('Jumlah laga minimal sama dengan jumlah hari dan tanggal tidak boleh berulang.');const scope=cid;if(scope!==cid||kind==='D'&&!agendaCanDraw(scoped('days').find(d=>d.id===id))||kind==='S'&&!scoped('seasons').some(q=>q.id===id&&!q.archivedAt&&!q.cancelledAt&&q.end>=today()&&!scoped('comps').some(c=>c.seasonId===q.id)))throw Error('SCHEDULE_LOCKED');const saved=await mutate('competition.create',{name:p.name,venue:kind==='D'?ag.venue:p.venue,kind:days.length===1?'SINGLE':'LEAGUE',dayId:kind==='D'?id:'',seasonId:kind==='S'?id:'',days,n:ag?.agendaPlan?.n??Number(p.n),count:ag?.agendaPlan?.count??Number(p.count),duration:ag?.agendaPlan?.duration??Number(p.duration),...(ag?.agendaPlan?.format?{format:ag.agendaPlan.format,legs:ag.agendaPlan.legs}:p.format?{format:p.format,legs:Number(p.legs)}:{})},r);if(saved&&kind==='D'&&scope===cid&&tab==='schedule'&&matchdayFocus===id){matchdayPanel='scores';render()}return saved});
const f=$('form'),source=f.elements.source;if(preselect.startsWith('S:')&&qs.some(x=>'S:'+x.id===preselect))source.value=preselect;else if(preselect&&ds.some(x=>x.id===preselect))source.value='D:'+preselect;
function details(){const [k,id]=source.value.split(':'),ag=ds.find(x=>x.id===id),q=qs.find(x=>x.id===id),players=approved().filter(m=>k==='D'?state.attendance.some(a=>a.clubId===cid&&a.dayId===id&&a.memberId===m.id&&a.status==='PRESENT'):q.entries.some(e=>e.memberId===m.id));if(k==='D')players.push(...dayGuests(id));$('drawDetails').innerHTML='<p class="draw-count" id="drawCount" data-count="'+players.length+'">'+players.length+' pemain siap dibagi</p>'+(k==='D'?'<p>'+E(ag.date+' · '+ag.time+' WIB · '+ag.venue)+'</p>':'<div id="drawDates">'+dateRow(q.start<today()?today():q.start,'19:00')+'</div><button type="button" id="addDate">+ Tambah hari</button>'+field('Lapangan','venue',club().venue));if(k==='S')$('addDate').onclick=()=>{if($('drawDates').children.length<31){const last=$('drawDates').lastElementChild; $('drawDates').insertAdjacentHTML('beforeend',dateRow(plusDate(last.querySelector('input[name=date]').value,1),last.querySelector('input[name=time]').value))}};f.elements.name.value=k==='D'?'Main bareng':q.name;const plan=ag?.agendaPlan;f.elements.n.readOnly=false;f.elements.count.readOnly=false;f.elements.duration.readOnly=false;if(f.elements.format){f.elements.format.disabled=false;f.elements.legs.disabled=false}f.elements.n.value=plan?.n??Math.min(settingsDefaults().teams,Math.max(2,players.length));f.elements.duration.value=plan?.duration??settingsDefaults().duration;f.elements.count.value=plan?.count??Math.max(1,Number(f.elements.n.value)*(Number(f.elements.n.value)-1)/2);if(f.elements.format){f.elements.format.value=plan?.format||'';f.elements.legs.value=String(plan?.legs??1)}updateFormat();f.elements.n.readOnly=!!plan||f.elements.n.readOnly;f.elements.count.readOnly=!!plan||f.elements.count.readOnly;f.elements.duration.readOnly=!!plan;if(f.elements.format){f.elements.format.disabled=!!plan;f.elements.legs.disabled=!!plan||f.elements.legs.disabled}if(plan)$('drawDetails').insertAdjacentHTML('beforeend',empty('Rencana dikunci sesuai konfigurasi agenda. Ubah melalui Edit jadwal sebelum membagi tim.'))}
function dateRow(d,t){return '<div class="date-row">'+field('Tanggal','date',d,'date')+field('Jam','time',t,'time')+'<button type="button" aria-label="Hapus hari" class="remove-day">×</button></div>'}
function estimate(){const n=Number(f.elements.n.value),games=Number(f.elements.count.value),duration=Number(f.elements.duration.value),count=Number($('drawCount')?.dataset.count||0);if(!Number.isInteger(n)||n<2||n>8||!Number.isInteger(games)||games<1||games>120||!Number.isInteger(duration)||duration<5||duration>180){$('matchdayEstimate').textContent='Periksa jumlah tim, laga, dan durasi.';return}const low=Math.floor(count/n),high=Math.ceil(count/n),total=games*duration;$('matchdayEstimate').innerHTML='<strong>'+E(count+' pemain · '+n+' tim · '+games+' laga')+'</strong><p>'+E('Per tim: '+low+(low!==high?'–'+high:'')+' pemain · '+Math.floor(total/60)+' jam '+total%60+' menit waktu bermain (tanpa jeda).')+'</p>'+(count<n?empty('Minimal '+n+' peserta hadir untuk '+n+' tim. Kuota hadir bukan syarat minimum undian.'): '')}function updateFormat(){if(ds.find(x=>'D:'+x.id===source.value)?.agendaPlan){estimate();return}if(!f.elements.format){estimate();return}const fmt=f.elements.format.value,n=f.elements.n,legs=f.elements.legs,count=f.elements.count;n.readOnly=['FRIENDLY','TROFEO','FOURFEO'].includes(fmt);if(n.readOnly)n.value={FRIENDLY:2,TROFEO:3,FOURFEO:4}[fmt];else if(fmt==='TOURNAMENT'&&Number(n.value)<3)n.value=3;legs.disabled=fmt!=='LEAGUE_TABLE';if(legs.disabled)legs.value='1';count.readOnly=!!fmt;if(fmt&&Number(n.value)>=2&&Number(n.value)<=8)count.value=Number(n.value)*(Number(n.value)-1)/2*Number(legs.value);if(fmt&&legs.disabled){legs.disabled=false;legs.options[1].disabled=true}else legs.options[1].disabled=false;estimate()}if(f.elements.format){f.elements.format.onchange=updateFormat;f.elements.legs.onchange=updateFormat;f.elements.n.oninput=updateFormat}else f.elements.n.oninput=estimate;f.elements.count.oninput=estimate;f.elements.duration.oninput=estimate;
$('drawDetails').onclick=e=>{if(e.target.closest('.remove-day')&&$('drawDates')?.children.length>1)e.target.closest('.date-row').remove()};source.onchange=details;details()}
function bindAgendaConfig(){const f=$('form');if(!f?.elements.agendaFormat)return;const x=f.elements,update=()=>{const mode=x.agendaFormat.value,plan=mode!=='DEFER',fixed=({FRIENDLY:2,TROFEO:3,FOURFEO:4})[mode];if(fixed)x.agendaTeams.value=fixed;x.agendaTeams.readOnly=!!fixed;for(const [name,visible] of [['agendaTeams',plan],['agendaDuration',plan],['agendaCount',mode==='FLEX'],['agendaLegs',mode==='LEAGUE_TABLE']]){const el=x[name],label=el.closest('label');label.hidden=!visible;el.disabled=!visible}const cap=Number(x.capacity.value),gk=x.goalkeeperCap.value===''?null:Number(x.goalkeeperCap.value),n=Number(x.agendaTeams.value),duration=Number(x.agendaDuration.value),legs=mode==='LEAGUE_TABLE'?Number(x.agendaLegs.value):1;let msg=gk===null?'Kuota gabungan: '+cap+' peserta.':gk<=cap?'Kiper '+gk+' · pemain lapangan '+(cap-gk)+'.':'Kuota kiper melebihi kuota hadir.';if(plan)try{const count=mode==='FLEX'?Number(x.agendaCount.value):GBCompetition.plan(mode,n,legs).count;msg+=' '+n+' tim · '+count+' laga · '+count*duration+' menit total bermain.';if(n>cap)msg+=' Jumlah tim melebihi kuota.'}catch{msg+=' Periksa format dan jumlah tim.'}$('agendaPreview').textContent=msg};for(const k of ['agendaFormat','agendaTeams','agendaCount','agendaDuration','agendaLegs','capacity','goalkeeperCap'])x[k].addEventListener('input',update);update()}
function agendaConfigFields(d){const p=d.agendaPlan;return '<h3>Kuota posisi & format</h3><label>Kuota kiper (opsional)<input name="goalkeeperCap" type="number" min="0" max="100" value="'+E(d.goalkeeperCap??'')+'"></label>'+empty('Kosongkan untuk kuota gabungan. Kuota pemain lapangan = kuota hadir dikurangi kuota kiper.')+settingsSelect('Format kegiatan','agendaFormat',p?(p.format||'FLEX'):'DEFER',[['DEFER','Tentukan saat bagi tim'],['FLEX','Internal game fleksibel'],...Object.entries(formatLabels)])+field('Jumlah tim rencana','agendaTeams',p?.n??settingsDefaults().teams,'number','min="2" max="8"')+field('Jumlah laga (format fleksibel)','agendaCount',p?.count??1,'number','min="1" max="120"')+field('Menit per laga','agendaDuration',p?.duration??settingsDefaults().duration,'number','min="5" max="180"')+settingsSelect('Putaran liga','agendaLegs',p?.legs??1,[['1','1 putaran'],['2','2 putaran']])+'<p id="agendaPreview" class="matchday-estimate" role="status"></p>'+empty('Format resmi menentukan jumlah laga. Rencana dapat diubah melalui Edit jadwal sebelum tim disusun.')}
function agendaConfigPayload(p){if(!feature('agendaConfiguration'))return {};const mode=p.agendaFormat,format=mode==='FLEX'?'':mode;let plan=null;if(mode!=='DEFER'){const n=({FRIENDLY:2,TROFEO:3,FOURFEO:4})[format]||Number(p.agendaTeams),legs=format==='LEAGUE_TABLE'?Number(p.agendaLegs):1,count=format?GBCompetition.plan(format,n,legs).count:Number(p.agendaCount);plan={n,count,legs,format,duration:Number(p.agendaDuration)}}return {goalkeeperCap:p.goalkeeperCap===''?null:Number(p.goalkeeperCap),agendaPlan:plan}}
function agendaUsage(d){const a=state.attendance.filter(r=>r.clubId===cid&&r.dayId===d.id&&r.status==='PRESENT'),gs=dayGuests(d.id),gk=a.filter(r=>(r.position||approved().find(m=>m.id===r.memberId)?.position)==='GK').length+gs.filter(g=>g.position==='GK').length;return {gk,used:a.length+gs.length}}function myAgendaFull(d){const {gk,used}=agendaUsage(d),cap=d.capacity??100;return used>=cap||d.goalkeeperCap!=null&&(mine()?.position==='GK'?gk>=d.goalkeeperCap:used-gk>=cap-d.goalkeeperCap)}function agendaConfigSummary(d){if(d.external)return empty('Lawan: '+d.external.opponent+' · '+d.external.playersPerTeam+' vs '+d.external.playersPerTeam);const {gk,used}=agendaUsage(d),p=d.agendaPlan;return (d.goalkeeperCap!=null?empty('Kiper '+gk+'/'+d.goalkeeperCap+' · Pemain '+(used-gk)+'/'+((d.capacity??100)-d.goalkeeperCap)):'')+(p?empty((formatLabels[p.format]||'Internal game fleksibel')+' · '+p.count+' laga · '+p.duration+' menit/laga'):'')}
function agendaSettings(d={}){return feature('matchdayQueue')?select('Jika kuota penuh','waitlistEnabled',d.waitlistEnabled===false?[['false','Tutup pendaftaran'],['true','Masukkan daftar tunggu']]:[['true','Masukkan daftar tunggu'],['false','Tutup pendaftaran']])+field('Biaya pemain (Rp)','playerFee',d.playerFee??0,'number','min="0" max="10000000" step="1"')+field('Biaya kiper (Rp)','goalkeeperFee',d.goalkeeperFee??0,'number','min="0" max="10000000" step="1"')+empty('Biaya hanya informasi agenda, bukan penagihan otomatis.')+(feature('agendaConfiguration')&&!d.external?agendaConfigFields(d):''):''}
// Reconcile preparation in the same agenda edit; never silently discard existing formation drafts.
function editedAgendaPreparation(d,plan,size){const old=d.preparation,slots=Object.keys(d.draftFormations||{});if(slots.some(k=>!plan||Number(k.slice(1))>plan.n||Number(size)!==old?.playersPerTeam))throw Error('DRAFT_RECONCILIATION_REQUIRED');if(old&&(!plan||plan.n<old.teams.length)&&!confirm('Jumlah slot tim berkurang. Nama dan warna tim pada slot yang dihapus tidak akan disimpan. Lanjutkan?'))return false;if(!plan)return {};const result=prepDefaults(d,plan),used=new Set((old?.teams||[]).slice(0,plan.n).map(t=>t.label.trim().toLowerCase()));result.teams=result.teams.map((t,i)=>{if(i<(old?.teams.length||0))return {label:t.label,color:t.color};let label=t.label,n=1;while(used.has(label.trim().toLowerCase()))label='Tim baru '+(i+1)+'-'+n++;used.add(label.trim().toLowerCase());return {label,color:t.color}});return {preparation:{playersPerTeam:Number(size),teams:result.teams}}}
function agendaPayload(p){return feature('matchdayQueue')?{waitlistEnabled:p.waitlistEnabled==='true',playerFee:Number(p.playerFee),goalkeeperFee:Number(p.goalkeeperFee),...(p.agendaFormat!==undefined?agendaConfigPayload(p):{})}:{}}
function squadPlanMenu(scope){
 const {q,p,isSeason}=prepSource(scope),clubId=cid,revision=state.rev;
 const eligible=()=>cid===clubId&&revision===state.rev&&!privateSetupActive()&&feature('manualSquads')&&dashboardWritable()&&can('OWNER','MATCH_ADMIN')&&(isSeason?seasonEditable(q):agendaCanDraw(q));
 if(!eligible())throw Error('SCHEDULE_LOCKED');
 const {count,missing,stale,overLimit}=matchPlanReadiness(q,isSeason);
 const teams=prepDefaults(q,p).teams;
 const pool=approved().filter(m=>isSeason?q.entries.some(e=>e.memberId===m.id):state.attendance.some(a=>a.clubId===cid&&a.dayId===q.id&&a.memberId===m.id&&a.status==='PRESENT')).concat(isSeason?[]:dayGuests(q.id));
 const add=isSeason?(rosterSeasonAllowed(q)?btn('Pilih anggota atau tambah pemain','rosterSeason',q.id):btn('Tambah anggota','seasonAdd',q.id)):attendanceEditable(q)?btn('Pilih pemain hadir','attendance',q.id)+(rosterCanAdd(q)?btn('Tambah pemain','rosterAdd',q.id):''):'';
 const ready=!missing&&!stale&&!overLimit;
 const guide=stale?'Perbarui jumlah tim di konfigurasi.':overLimit?'Maksimum 100 peserta.':missing?'Masih perlu '+missing+' pemain. Setiap tim perlu minimal satu pemain.':(isSeason?'Pendaftaran liga akan ditutup. ':'Daftar hadir akan dikunci. ')+'Laga akan diaktifkan dengan pembagian awal otomatis. Setelah itu, pindahkan pemain ke tim yang Anda inginkan sebelum mencatat skor.';
 configPanel('Atur pemain per tim','<section class="gb-squad-picker"><h3>'+E(q.name||q.venue)+'</h3><p>'+count+' pemain · '+p.n+' tim</p><div class="gb-squad-counts">'+teams.map((t,i)=>'<span>'+E(String.fromCharCode(65+i)+' · '+t.label)+'</span>').join('')+'</div><div class="actions">'+add+(feature('competitionPreparation')?btn('Atur nama dan warna tim','prepareCompetition',scope):'')+'</div><details><summary>Daftar peserta ('+pool.length+')</summary><ol>'+pool.map(m=>'<li>'+E(m.name+(m.jersey?' · #'+m.jersey:'')+' · '+(m.position||''))+'</li>').join('')+'</ol></details><p>'+E(guide)+'</p>'+(ready?'<button type="button" class="primary" id="gbStartSquads">Aktifkan laga & susun tim</button>':'')+'<p role="status" id="gbSquadNotice"></p></section>');
 const start=$('gbStartSquads'),msg=$('gbSquadNotice');
 if(!start)return;
 const request=crypto.randomUUID();
 start.onclick=async()=>{
  if(start.disabled||busy)return;
  if(!eligible()){msg.textContent='Data berubah. Buka ulang pengaturan tim.';return}
  start.disabled=true;msg.textContent='Menyiapkan tim…';
  const input=isSeason?{seasonId:q.id,dayId:'',...p}:{dayId:q.id,seasonId:'',days:[{date:q.date,time:q.time}],venue:q.venue,...p};
  const ok=await mutate('competition.create',input,request);
  if(cid!==clubId||!start.isConnected||!$('dialog').open)return;
  if(!ok){msg.textContent=$('notice').textContent||'Periksa kembali status laga.';start.disabled=false;return}
  const c=scoped('comps').find(x=>isSeason?x.seasonId===q.id:x.dayId===q.id);
  if(!c){msg.textContent='Periksa jadwal untuk melihat tim yang tersimpan.';return}
  openOfficialCompetition(c.id);
  if(squadEditable(c))squadEditor(c.id);
 };
}
function squadEditable(c){
 return !!c&&c.clubId===cid&&can('OWNER','MATCH_ADMIN')&&dashboardWritable()&&!privateSetupActive()&&feature('manualSquads')&&c.fixtures.every(f=>fixtureEditable(f,c)&&!f.replacements?.length&&!f.startingLineup);
}
function squadEditor(id){
 const c=find('comps',id),scope=cid,revision=state.rev;
 if(!squadEditable(c))throw Error('FORBIDDEN');
 const size=c.playersPerTeam||currentClubFormat(),groups=c.teams.map(t=>t.players.slice());
 const pool=groups.flat(),original=new Set(pool.map(m=>m.id));
 const letter=i=>String.fromCharCode(65+i),title=i=>'Tim '+letter(i)+(c.teams[i].label==='Tim '+letter(i)?'':' · '+c.teams[i].label);
 const name=m=>m.name+(m.jersey?' #'+m.jersey:'');
 let active=0,slot=null,last=null,request=crypto.randomUUID();
 configForm('Atur pemain per tim','<section class="gb-squad-picker" id="gbBoard"><div id="gbTeams"></div><p id="gbSquadInfo" role="status"></p><div id="gbPlaces"></div></section>',()=>{
  if(scope!==cid||state.rev!==revision||!squadEditable(find('comps',id)))throw Error('STALE');
  if(slot!==null)return false;
  const teams=groups.map((g,i)=>({id:c.teams[i].id,playerIds:g.map(m=>m.id)})),ids=teams.flatMap(t=>t.playerIds);
  if(groups.some(g=>!g.length)||ids.length!==original.size||new Set(ids).size!==ids.length||ids.some(x=>!original.has(x)))throw Error('INVALID_ROSTER');
  if(groups.every((g,i)=>g.length===c.teams[i].players.length&&g.every((m,j)=>m.id===c.teams[i].players[j].id)))return true;
  return mutate('competition.roster',{compId:id,teams},request);
 });
 const form=$('form'),save=form.querySelector('button[type=submit]'),tabs=$('gbTeams'),places=$('gbPlaces'),info=$('gbSquadInfo');
 save.textContent='Simpan susunan';
 function render(note=''){
  slot=null;
  const g=groups[active],emptyTeam=groups.findIndex(x=>!x.length);
  tabs.innerHTML=groups.map((a,i)=>'<button type="button" data-team="'+i+'" aria-pressed="'+(active===i)+'" aria-label="'+E(title(i))+' · '+a.length+' pemain">'+letter(i)+' <span>'+a.length+'/'+size+'</span></button>').join('');
  save.disabled=emptyTeam>=0;
  save.style.display=save.disabled?'none':'';
  info.textContent=save.disabled?title(emptyTeam)+' masih kosong. Setiap tim perlu satu pemain agar susunan bisa disimpan.':note||'Ketuk nama untuk menukar pemain. Ketuk tempat kosong untuk memindahkan pemain.';
  const row=(_,i)=>'<button type="button" data-slot="'+i+'"><b>'+(i<size?i+1:'C'+(i-size+1))+'</b>'+E(g[i]?name(g[i]):i<size?'+ Pilih pemain':'+ Tambah cadangan')+'</button>';
  const undo=last?'<button type="button" data-undo>Urungkan perubahan</button>':'';
  const help=emptyTeam<0?'':'<button type="button" data-fill="'+emptyTeam+'">Isi Tim '+letter(emptyTeam)+'</button>'+undo;
  places.innerHTML=help+'<h3>'+E(title(active))+' · '+size+' lawan '+size+'</h3>'+Array.from({length:size},row).join('')+(g.length>=size?'<strong>Cadangan</strong>'+g.slice(size).map((m,i)=>row(m,i+size)).join('')+row(null,g.length):'')+
   (emptyTeam<0?undo:'')+'<small>Perubahan tim mengatur ulang formasi tim terkait. Pemain dipilih dari peserta laga.</small>';
 }
 function choose(i){
  const g=groups[active],old=g[i];
  if(g.length===pool.length){
   info.textContent='Semua pemain sudah di tim ini. Pilih tim yang kosong untuk memindahkan pemain.';
   places.querySelector('[data-fill]').focus();
   return;
  }
  slot=i;save.disabled=true;save.style.display='none';
  info.textContent=old?'Tukar '+name(old)+' dengan pemain dari tim lain.':'Pindahkan pemain ke '+title(active)+'. Tim asalnya akan berkurang satu.';
  places.innerHTML='<button type="button" data-back>‹ Kembali ke tim</button><label>Cari pemain<input type="search" id="gbSquadSearch" autocomplete="off" placeholder="Nama atau nomor punggung"></label><div id="gbChoices"></div>';
  const search=$('gbSquadSearch');
  search.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
  search.oninput=()=>{
   const q=search.value.trim().toLowerCase();
   $('gbChoices').innerHTML=groups.map((a,j)=>j===active?'':a.map((m,k)=>name(m).toLowerCase().includes(q)?'<button type="button" data-from="'+j+'" data-index="'+k+'">'+E(name(m))+' · Tim '+letter(j)+'</button>':'').join('')).join('')||'<p>Nama atau nomor tidak ditemukan.</p><button type="button" data-clear>Hapus pencarian</button>';
  };
  search.oninput();search.focus();
 }
 tabs.onclick=e=>{const b=e.target.closest('[data-team]');if(b&&!busy){active=Number(b.dataset.team);render();tabs.children[active].focus()}};
 places.onclick=e=>{
  const b=e.target.closest('button');if(!b||busy)return;
  const d=b.dataset;
  if('fill' in d){active=Number(d.fill);render();choose(0);return}
  if('clear' in d){const search=$('gbSquadSearch');search.value='';search.oninput();search.focus();return}
  if('slot' in d)return choose(Number(d.slot));
  if('undo' in d&&last){request=crypto.randomUUID();groups.splice(0,groups.length,...last);last=null;render('Perubahan terakhir dibatalkan.');return}
  if(slot===null)return;
  const pos=slot;
  if('from' in d){
   const source=groups[Number(d.from)],k=Number(d.index),target=groups[active],old=target[pos],next=source[k];
   request=crypto.randomUUID();last=groups.map(a=>a.slice());
   if(old){source[k]=old;target[pos]=next}else{source.splice(k,1);target.push(next)}
   render(name(next)+' masuk '+title(active)+(old?'. '+name(old)+' pindah ke tim '+letter(Number(d.from))+'.':'.'));
  }else render();
  (places.querySelector('[data-fill]')||places.querySelector('[data-slot="'+pos+'"]'))?.focus();
 };
 render();
}
function adminAttendance(id){const [did,mid]=id.split('|'),d=find('days',did),m=approved().find(x=>x.id===mid);if(!feature('adminAttendance')||!can('OWNER','MATCH_ADMIN')||!d||d.clubId!==cid||!m||d.status!=='OPEN'||d.date<today()||scoped('comps').some(c=>c.dayId===did))throw Error('FORBIDDEN');modal('Atur kehadiran',empty(m.name+' · '+d.date+' · Kuota dan antrean tetap berlaku.')+select('Kehadiran','status',[['ABSENT','Berhalangan hadir'],...(originalMode?[['MAYBE','Ragu · tidak mengambil kuota']]:[]),['PRESENT','Hadir / daftar tunggu']])+field('Alasan','reason','','text','minlength="3" maxlength="180"'),(p,_,r)=>mutate('day.adminRsvp',{dayId:did,memberId:mid,status:p.status,reason:p.reason},r))}
function rosterAttendanceAllowed(d){return feature('persistentClubRoster')&&!privateSetupActive()&&attendanceEditable(d)}
function rosterCanAdd(d){return rosterScopeEnabled()&&rosterAttendanceAllowed(d)}
function rosterAddPanel(id){const d=find('days',id),scope=cid;if(!rosterCanAdd(d))throw Error('FORBIDDEN');modal('Tambah pemain klub',empty('Cari nama lama atau tambah pemain baru dan langsung tandai hadir pada jadwal ini.')+field('Cari atau masukkan nama','name','','text','minlength="1" maxlength="60"')+settingsSelect('Posisi pemain baru','position','FW',positions)+'<div id="rosterMatches" aria-live="polite"></div>',async(p,_,r)=>{if(cid!==scope||!rosterCanAdd(find('days',id)))throw Error('FORBIDDEN');const name=String(p.name||'').trim().replace(/\s+/g,' ');if(!name||name.length>60)throw Error('INVALID_INPUT');if(!rosterConfirmNewIdentity(name))return false;if(await mutate('roster.add',{name,position:p.position,dayId:id},r)&&cid===scope)attendancePanel(id);return false});const form=$('form'),input=form.elements.name,save=form.querySelector('button[type=submit]');const update=()=>{const q=input.value.trim(),key=rosterNameKey(q),matches=key?approved().filter(m=>rosterNameKey(m.name).includes(key)||rosterNameKey(m.playerName).includes(key)):[],inactive=rosterExactMatches(q).filter(m=>m.status==='INACTIVE');save.textContent='Tambah pemain baru & hadir';save.disabled=!q;$('rosterMatches').innerHTML=q?((inactive.length?'<p>Nama pemain nonaktif juga ditemukan. Owner dapat memulihkannya dari roster klub.</p>'+inactive.map(m=>row(m.name,'Nonaktif · '+m.position)).join(''):'')+(matches.length?'<p>Pilih pemain yang sudah ada, atau tambah identitas baru jika memang orang berbeda.</p>'+pageList(matches.map(m=>{const r=state.attendance.find(x=>x.dayId===id&&x.memberId===m.id);return row(m.name,(m.jersey?'#'+m.jersey+' · ':'')+m.position+(r?.status==='PRESENT'?' · Sudah hadir':r?.status==='WAITING'?' · Dalam antrean':''),r?.status==='PRESENT'||r?.status==='WAITING'?'':btn('Tandai hadir','rosterPresent',id+'|'+m.id,true))})):empty('Tidak ada pemain aktif yang cocok.'))):''};input.addEventListener('input',update);update()}
function rosterPresent(id){const [did,mid]=id.split('|'),d=find('days',did),m=approved().find(x=>x.id===mid);if(!rosterAttendanceAllowed(d)||!m)throw Error('FORBIDDEN');mutate('day.adminRsvp',{dayId:did,memberId:mid,status:'PRESENT',reason:'Kehadiran dipilih pengurus'}).then(ok=>{if(ok&&cid===d.clubId)attendancePanel(did)})}
function attendanceEditable(d){return (!originalMode||state?.originalWriteCandidate===true)&&feature('adminAttendance')&&can('OWNER','MATCH_ADMIN')&&d?.clubId===cid&&d.status==='OPEN'&&d.date>=today()&&!d.archivedAt&&!d.externalResult&&!scoped('comps').some(c=>c.dayId===d.id)}
function attendanceMarkup(d,inline=false){
 const id=d.id,editable=attendanceEditable(d),tentative=editable&&originalMode,players=approved().slice().sort((a,b)=>a.name.localeCompare(b.name,'id')),guests=dayGuests(id);
 return '<section id="'+(inline?'gbMatchdayAttendance':'gbAttendanceChecklist')+'" data-day-id="'+E(id)+'" class="gb-attendance-checklist"><div class="gb-attendance-summary"><strong data-attendance-count aria-live="polite"></strong><small>'+E(d.date+' · '+d.venue)+'</small></div><p class="gb-attendance-hint">'+(tentative?'Pilih Hadir, Ragu, atau Tidak hadir. Ragu tidak mengambil kuota. Perubahan tersimpan otomatis.':editable?'Centang jika hadir. Hilangkan centang jika tidak hadir. Tersimpan otomatis.':'Daftar hadir hanya dapat dilihat.')+'</p>'+(dashboardWritable()&&rosterCanAdd(d)?btn('Tambah pemain klub','rosterAdd',id,true):'')+'<div class="gb-attendance-rows">'+(players.length?pageList(players.map(m=>(tentative?'<div data-attendance-item style="display:grid;grid-template-columns:minmax(0,1fr);gap:4px;padding-bottom:10px">':'')+(tentative?'<div class="gb-attendance-row row" style="grid-template-columns:minmax(0,1fr) minmax(0,90px)!important;cursor:default"><span hidden data-attendance-member="'+E(m.id)+'"></span>':'<label class="gb-attendance-row row"><input type="checkbox" data-attendance-member="'+E(m.id)+'" aria-label="Hadir: '+E(m.name)+'"'+(!editable?' disabled':'')+'>')+'<span class="gb-attendance-person"><strong>'+E(m.name)+'</strong><small>'+E((m.jersey?'#'+m.jersey+' · ':'')+m.position)+'</small></span><small class="gb-attendance-status" data-attendance-status></small>'+(tentative?'</div><div role="group" aria-label="Kehadiran '+E(m.name)+'" style="display:grid;grid-template-columns:1fr 1fr 1.45fr;gap:4px">'+[['PRESENT','Hadir'],['MAYBE','Ragu'],['ABSENT','Tidak hadir']].map(([value,text])=>'<button type="button" data-attendance-alternative="'+E(m.id)+'" data-answer="'+value+'" style="min-width:0;min-height:44px;padding:4px;white-space:normal">'+text+'</button>').join('')+'</div></div>':'</label>'))):empty('Belum ada pemain.'))+'</div><p data-attendance-message role="status" class="gb-attendance-message"></p></section>'+(guests.length?card('Tamu disetujui',pageList(guests.map(g=>row(g.name,g.position)))):'');
}
function inlineAttendanceActive(id){const d=scoped('days').find(d=>d.id===id);return !!d&&tab==='schedule'&&matchdayFocus===id&&currentMatchdayPanel(d)==='attendance'}
function attendancePanel(id){
 const d=find('days',id);if(!d||d.clubId!==cid)throw Error('NOT_FOUND');
 if(tab==='schedule'&&matchdayFocus===id){if($('dialog').open)$('dialog').close();matchdayPanel='attendance';render();return}
 openPanel('Daftar hadir',attendanceMarkup(d));bindAttendance(id,$('gbAttendanceChecklist'),false);
}
function bindAttendance(id,root,inline){
 if(!root)return;
 const scope=cid,label={PRESENT:'Hadir',MAYBE:'Ragu',WAITING:'Antrean · belum hadir',ABSENT:'Tidak hadir',NONE:'Belum konfirmasi'},statusFor=m=>state.attendance.find(x=>x.dayId===id&&x.clubId===scope&&x.memberId===m)?.status||'NONE';

 const dialog=$('dialog'),pending=new Map(),identity=state.profile?.uid,demo=state.demo,role=mine()?.role;let saving=false,uncertain=false,failure='';
 const msg=root.querySelector('[data-attendance-message]');
 const sameScope=()=>!leaving&&!!state&&state.profile?.uid===identity&&state.demo===demo&&cid===scope&&mine()?.role===role;
 const present=()=>root.isConnected&&(inline?inlineAttendanceActive(id)&&!dialog.open:dialog.open);
 const allowed=()=>sameScope()&&present()&&!uncertain&&attendanceEditable(find('days',id));
 const activePlayer=mid=>approved().some(m=>m.id===mid);
 function sync(){
  if(!root.isConnected||!sameScope())return;
  const current=find('days',id),a=state.attendance.filter(x=>x.dayId===id&&x.clubId===scope),count=a.filter(x=>x.status==='PRESENT').length+dayGuests(id).length,waiting=a.filter(x=>x.status==='WAITING').length,maybe=a.filter(x=>x.status==='MAYBE').length;
  const countEl=root.querySelector('[data-attendance-count]'),countText=count+'/'+(current?.capacity??100)+' hadir'+(maybe?' · '+maybe+' ragu':'')+(waiting?' · '+waiting+' antrean':'');if(countEl.textContent!==countText)countEl.textContent=countText;
  for(const input of root.querySelectorAll('[data-attendance-member]')){
   const mid=input.dataset.attendanceMember,st=statusFor(mid),intent=pending.get(mid),line=input.closest('.gb-attendance-row');
   const checked=intent?intent.status==='PRESENT':st==='PRESENT'||st==='WAITING',mixed=!intent&&st==='WAITING',disabled=!allowed()||!activePlayer(mid),visual=intent?.status||st,status=intent?'Menyimpan…':label[st]||label.NONE;
   if(input.matches('input')){if(input.checked!==checked)input.checked=checked;if(input.indeterminate!==mixed)input.indeterminate=mixed;if(input.disabled!==disabled)input.disabled=disabled;}
   for(const choice of line.closest('[data-attendance-item]')?.querySelectorAll('[data-attendance-alternative]')||[]){
    const selected=choice.dataset.answer===visual;
    choice.disabled=disabled||!!intent;
    choice.setAttribute('aria-pressed',String(selected));
    choice.setAttribute('aria-label',choice.textContent+' untuk '+line.querySelector('strong').textContent);
    choice.style.boxShadow=selected?'inset 0 0 0 2px currentColor':'';

   }
   if(line.dataset.status!==visual)line.dataset.status=visual;
   line.toggleAttribute('data-attendance-pending',!!intent);
   const el=line.querySelector('[data-attendance-status]');if(el.textContent!==status)el.textContent=status;
  }
  const message=uncertain?(failure||'Memeriksa status penyimpanan…'):saving&&pending.size?'Menyimpan '+pending.size+' perubahan…':failure||'';if(msg.textContent!==message)msg.textContent=message;
  root.toggleAttribute('data-attendance-saving',saving);
 }
 async function drain(){
  if(saving||busy||!allowed())return;
  saving=true;busy=true;failure='';sync();
  try{
   while(pending.size){
    if(!allowed())throw Error('RSVP_LOCKED');
    const [mid,intent]=pending.entries().next().value;
    if(!activePlayer(mid))throw Error('FORBIDDEN');
    const old=statusFor(mid);
    if(intent.status!==old&&!(intent.status==='ABSENT'&&old==='NONE'&&!intent.explicit)){
     const v=await api('pilot.mutate',{action:'day.adminRsvp',clubId:scope,dayId:id,memberId:mid,status:intent.status,reason:'Kehadiran diubah melalui checklist pengurus',rev:state.rev,requestId:crypto.randomUUID()});
     if(!sameScope())throw Error('FORBIDDEN');
     accept(v,true);
    }
    if(pending.get(mid)===intent)pending.delete(mid);
    if(!sameScope())throw Error('FORBIDDEN');
    sync();
   }
   failure='Tersimpan';
  }catch(e){
   const remaining=pending.size;pending.clear();uncertain=true;
   failure='Periksa kembali '+remaining+' pilihan. '+error(e);sync();
   if(sameScope())try{accept(await api('pilot.view'),true);uncertain=false}catch{failure='Status penyimpanan belum pasti. Tutup dan segarkan aplikasi sebelum mencoba lagi.'}
   if(!present())notice(failure);
  }finally{
   saving=false;busy=false;
   if(sameScope()&&root.isConnected){sync();if(inline&&uncertain){notice(failure)}else{if(inline&&failure==='Tersimpan')notice('Kehadiran tersimpan');render()}}else if(!leaving&&state)render();
  }
 }
 if(originalMode)root.addEventListener('click',e=>{
  const control=e.target.closest('[data-attendance-alternative]');if(!control||control.disabled)return;
  const mid=control.dataset.attendanceAlternative;
  if(!allowed()||!activePlayer(mid)||busy&&!saving||pending.has(mid)){sync();return}
  const status=control.dataset.answer,old=statusFor(mid);
  if(!['PRESENT','MAYBE','ABSENT'].includes(status)||status===old||(status==='PRESENT'&&old==='WAITING'))return;
  pending.set(mid,{status,explicit:true});sync();void drain();
 });
 root.addEventListener('change',e=>{
  const input=e.target.closest('[data-attendance-member]');if(!input)return;
  const mid=input.dataset.attendanceMember;
  if(!allowed()||!activePlayer(mid)||busy&&!saving){sync();return}
  pending.set(mid,{status:input.checked?'PRESENT':'ABSENT'});input.indeterminate=false;sync();void drain();
 });
 sync();
}

let scheduleSection='active',scheduleCompetition='',matchdayFocus='',matchdayPanel='auto';
const chronological=(a,b)=>(a.date+a.time).localeCompare(b.date+b.time);
function careerCountingFields(value){
 if(!feature('careerCounting'))return '';value=value||club()?.careerDefaults;
 return '<fieldset class="gb-career-counting"><legend>Hitung ke statistik karier</legend><label class="check"><input type="checkbox" name="countCareerGoals" value="yes" '+(value?.goals!==false?'checked':'')+'> Gol</label><label class="check"><input type="checkbox" name="countCareerAssists" value="yes" '+(value?.assists!==false?'checked':'')+'> Assist</label>'+empty('Skor, klasemen dan catatan pertandingan tetap dihitung penuh. Pengaturan ini hanya untuk statistik karier.')+'</fieldset>';
}
function careerCountingPayload(p){return feature('careerCounting')?{careerCounting:{goals:p.countCareerGoals==='yes',assists:p.countCareerAssists==='yes'}}:{}}
function externalResultEditable(d){
 return !!(d?.external&&d.clubId===cid&&feature('externalResults')&&dashboardWritable()&&!privateSetupActive()&&can(...(d.externalResult?['OWNER']:['OWNER','MATCH_ADMIN']))&&d.date<=today()&&['OPEN','CLOSED'].includes(d.status)&&!d.archivedAt&&!scoped('comps').some(c=>c.dayId===d.id));
}
// Mirror the canonical external result constraints for immediate form feedback; RPC remains authoritative.
function externalResultSelection(players,played,rows,scoreFor,scoreAgainst,motm,cleanSheet){
 const ids=new Set(played),selected=players.filter(m=>ids.has(m.id)),keepers=scoreAgainst===0?selected.filter(m=>m.position==='GK'):[];
 const result={players:selected,keepers,reason:''};
 const limits={goals:99,assists:99,saves:999,ownGoals:99},valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
 if(!valid(scoreFor,99)||!valid(scoreAgainst,99)||rows.some(m=>Object.entries(limits).some(([k,max])=>!valid(m[k],max))))result.reason='Masukkan skor dan statistik berupa bilangan bulat dalam batas yang tersedia.';
 else if(!ids.size||ids.size!==played.length||selected.length!==ids.size||rows.some(m=>!ids.has(m.id)&&Object.keys(limits).some(k=>m[k]>0)))result.reason='Centang pemain yang benar-benar bermain untuk setiap statistik.';
 else {
  const actual=rows.filter(m=>ids.has(m.id)),goals=actual.reduce((n,m)=>n+m.goals,0),assists=actual.reduce((n,m)=>n+m.assists,0),ownGoals=actual.reduce((n,m)=>n+m.ownGoals,0);
  if(goals>scoreFor||ownGoals>scoreAgainst||assists>goals||actual.some(m=>m.assists>goals-m.goals))result.reason='Periksa total gol, assist dan gol bunuh diri terhadap skor. Assist hanya untuk gol pemain lain yang tercatat.';
  else if(motm&&!ids.has(motm))result.reason='MOTM harus berasal dari pemain yang bermain.';
  else if(cleanSheet&&!keepers.some(m=>m.id===cleanSheet))result.reason='Clean sheet hanya untuk kiper yang bermain dan tidak kebobolan.';
 }
 return result;
}
function externalResultPanel(d){
 if(!d.external||!feature('externalResults'))return '';
 const x=d.externalResult,edit=externalResultEditable(d);
 const summary=x?'<section class="gb-external-result"><strong>'+E(club().name)+' <span class="score">'+x.scoreFor+' : '+x.scoreAgainst+'</span> '+E(d.external.opponent)+'</strong><p>Hasil final · '+x.players.length+' pemain</p><details><summary>Statistik pemain</summary>'+x.players.map(m=>row(m.name,'Gol '+m.goals+' · Assist '+m.assists+' · Save '+m.saves+' · OG '+m.ownGoals+(x.motm===m.id?' · MOTM':'')+(x.cleanSheet===m.id?' · Clean sheet':''))).join('')+'</details>'+((!x.careerCounting.goals||!x.careerCounting.assists)?empty('Tidak dihitung ke karier: '+[!x.careerCounting.goals?'gol':'',!x.careerCounting.assists?'assist':''].filter(Boolean).join(' dan ')):'')+'</section>':'';
 return summary+(x?btn('Bagikan skor','shareExternal',d.id):'')+(edit?btn(x?'Koreksi hasil tim luar':'Catat hasil tim luar','externalResult',d.id,true):'');
}
function externalResultEditor(id){
 const d=find('days',id),old=d?.externalResult,scope=cid;if(!externalResultEditable(d))throw Error('FORBIDDEN');
 const roster=new Map();
 for(const m of approved().filter(m=>state.attendance.some(a=>a.dayId===id&&a.memberId===m.id&&a.status==='PRESENT')))roster.set(m.id,{id:m.id,name:m.name,position:state.attendance.find(a=>a.dayId===id&&a.memberId===m.id)?.position||m.position});
 for(const m of dayGuests(id))roster.set(m.id,m);
 for(const m of old?.players||[])roster.set(m.id,m);
 const players=[...roster.values()];if(!players.length){notice('Belum ada pemain hadir. Konfirmasi kehadiran sebelum mencatat hasil.');return}
 const metrics=[['goals','Gol',99],['assists','Assist',99],['saves','Save',999],['ownGoals','Gol bunuh diri',99]];
 const fields=players.map((m,i)=>{const prev=old?.players.find(p=>p.id===m.id);return '<fieldset class="gb-external-player"><legend>'+E(m.name+' · '+m.position)+'</legend><label class="check"><input type="checkbox" name="played" value="'+E(m.id)+'" '+(prev?'checked':'')+'> Benar-benar bermain</label><div class="gb-external-metrics">'+metrics.map(([key,label,max])=>'<label>'+label+'<input type="number" name="'+key+i+'" min="0" max="'+max+'" step="1" value="'+(prev?.[key]||0)+'" required></label>').join('')+'</div></fieldset>'}).join('');
 modal(old?'Koreksi hasil tim luar':'Catat hasil tim luar',empty('Hasil ini masuk riwayat dan statistik karier, bukan klasemen liga internal. Pilih pemain aktual; skor boleh mencakup gol tanpa pencetak yang diketahui.')+'<div class="gb-external-metrics">'+field('Gol '+club().name,'scoreFor',old?.scoreFor??0,'number','min="0" max="99" step="1"')+field('Gol '+d.external.opponent,'scoreAgainst',old?.scoreAgainst??0,'number','min="0" max="99" step="1"')+'</div>'+fields+'<p id="gbExternalSelection" role="status" class="muted"></p>'+select('MOTM','motm',[['','Tidak ditentukan'],...players.map(m=>[m.id,m.name])])+select('Kiper clean sheet','cleanSheet',[['','Tidak ditetapkan'],...players.filter(m=>m.position==='GK').map(m=>[m.id,m.name])])+careerCountingFields(old?.careerCounting)+(old?field('Alasan koreksi','reason','','text','minlength="3" maxlength="180"'):''),
 async(p,fd,r)=>{if(cid!==scope||find('days',id)!==d||!externalResultEditable(d))throw Error('STALE');const played=fd.getAll('played'),rows=players.map((m,i)=>({id:m.id,...Object.fromEntries(metrics.map(([key])=>[key,Number(p[key+i])]))})),selection=externalResultSelection(players,played,rows,Number(p.scoreFor),Number(p.scoreAgainst),p.motm,p.cleanSheet);if(selection.reason)throw Error(selection.reason);if(old&&String(p.reason||'').trim().length<3)throw Error('Masukkan alasan koreksi minimal 3 karakter.');const ids=new Set(played);const ok=await mutate('external.result',{dayId:id,scoreFor:Number(p.scoreFor),scoreAgainst:Number(p.scoreAgainst),players:rows.filter(m=>ids.has(m.id)),motm:p.motm,cleanSheet:p.cleanSheet,...careerCountingPayload(p),...(old?{reason:p.reason.trim()}:{})},r);if(ok){scheduleSection='history';render()}return ok});
 const form=$('form');form.elements.motm.value=old?.motm||'';form.elements.cleanSheet.value=old?.cleanSheet||'';
 const refresh=()=>{
  const fd=new FormData(form),p=Object.fromEntries(fd),rows=players.map((m,i)=>({id:m.id,...Object.fromEntries(metrics.map(([key])=>[key,Number(p[key+i])]))})),played=fd.getAll('played'),selection=externalResultSelection(players,played,rows,Number(p.scoreFor),Number(p.scoreAgainst),'','');
  const options=(el,placeholder,items)=>{const previous=el.value;el.innerHTML='<option value="">'+E(placeholder)+'</option>'+items.map(m=>'<option value="'+E(m.id)+'">'+E(m.name)+'</option>').join('');if(items.some(m=>m.id===previous))el.value=previous;};
  options(form.elements.motm,'Tidak ditentukan',selection.players);options(form.elements.cleanSheet,'Tidak ditetapkan',selection.keepers);
  $('gbExternalSelection').textContent=selection.reason||selection.players.length+' pemain dikonfirmasi bermain.';
 };
 form.addEventListener('input',e=>{if(e.target.name==='played'||e.target.name==='scoreFor'||e.target.name==='scoreAgainst'||metrics.some(([key])=>e.target.name?.startsWith(key)))refresh()});refresh();
}
function archivedAgenda(d){const cs=scoped('comps').filter(c=>c.dayId===d.id);return !!d.externalResult||d.status==='CANCELLED'||(cs.length>0?cs.every(c=>c.fixtures.length>0&&c.fixtures.every(f=>f.status==='FINISHED')):(d.status==='CLOSED'&&d.date<today()))}
function scheduleTabs(ds,cs){const standalone=cs.filter(c=>!c.dayId),active=ds.filter(d=>!d.archivedAt&&!archivedAgenda(d)).length+standalone.filter(c=>c.fixtures.some(f=>f.status!=='FINISHED')).length,history=ds.filter(d=>!d.archivedAt&&archivedAgenda(d)).length+standalone.filter(c=>c.fixtures.length&&c.fixtures.every(f=>f.status==='FINISHED')).length;return '<div class="schedule-tabs" role="group" aria-label="Tampilan jadwal">'+[['active','Aktif',active],['league','Liga',scoped('seasons').length],['history','Riwayat',history],...(feature('agendaArchive')&&can('OWNER','MATCH_ADMIN')?[['archive','Arsip',ds.filter(d=>d.archivedAt).length]]:[])].map(([k,label,n])=>'<button type="button" data-a="scheduleSection" data-id="'+k+'" aria-pressed="'+(scheduleSection===k)+'"><span>'+label+'</span><small>'+n+'</small></button>').join('')+'</div>'}
function fixturesFor(c){return c.fixtures.filter(f=>matchdayFocus?true:scheduleSection==='history'?f.status==='FINISHED':scheduleSection==='active'?f.status!=='FINISHED':true).slice().sort((a,b)=>scheduleSection==='history'?chronological(b,a):chronological(a,b))}
function competitionFilter(cs){if(!cs.length)return '';return '<label>Kompetisi<select id="scheduleCompetition"><option value="">Semua kompetisi</option>'+cs.map(c=>'<option value="'+E(c.id)+'" '+(c.id===scheduleCompetition?'selected':'')+'>'+E(c.name)+'</option>').join('')+'</select></label>'}
function fixtureLabel(f,c){return f.status==='FINISHED'?'Hasil final':f.events.length||f.clock&&(f.clock.end!==0||f.clock.left!==c?.duration*60000)?'Skor sementara':f.date<today()?'Lewat jadwal · belum selesai':'Terjadwal'}

function reserveEditable(c,f){return !f.startingLineup&&dashboardWritable()&&feature('fixtureReserves')&&!!c.seasonId&&can('OWNER','MATCH_ADMIN')&&fixtureEditable(f,c)&&f.date>=today()}
function reservePanel(id){const [c,f]=getFixture(id);if(!reserveEditable(c,f))throw Error('SCHEDULE_LOCKED');const base=c.teams.filter(t=>[f.home,f.away].includes(t.id)).flatMap(t=>t.players.map(p=>({...p,teamId:t.id}))),rs=f.replacements||[];openPanel('Pemain pengganti sebelum laga',empty('Penggantian sebelum kickoff hanya berlaku pada laga ini. Skuad season dan hasil laga lain tetap sama. Ini bukan pencatatan pergantian selama pertandingan.')+pageList(base.map(p=>{const r=rs.find(x=>x.outId===p.id);return row(p.name,c.teams.find(t=>t.id===p.teamId).label+' · '+(r?'Diganti: '+r.player.name:'Peserta awal'),btn(r?'Ubah pengganti':'Pilih pengganti','reserveEdit',id+'|'+p.id)+(r?btn('Pulihkan pemain','reserveUndo',id+'|'+p.id):''))})))}
function reserveEdit(id,undo){const [cid2,fid,mid]=id.split('|'),[c,f]=getFixture(cid2+'|'+fid);if(!reserveEditable(c,f))throw Error('SCHEDULE_LOCKED');const base=c.teams.filter(t=>[f.home,f.away].includes(t.id)).flatMap(t=>t.players).find(p=>p.id===mid);if(!base)throw Error('NOT_FOUND');const q=find('seasons',c.seasonId),rs=f.replacements||[],opts=approved().filter(m=>!c.teams.some(t=>t.players.some(x=>x.id===m.id))&&!rs.some(r=>r.outId!==mid&&r.player.id===m.id)&&!(q?.absences||[]).some(x=>x.memberId===m.id)&&(base.position==='GK')===(m.position==='GK')).map(m=>[m.id,m.name+' · '+m.position]);if(!undo&&!opts.length){openPanel('Pemain pengganti',empty('Tidak ada anggota cadangan aktif dengan kategori posisi yang sesuai.')+btn('Kembali','reservePanel',cid2+'|'+fid));return}modal(undo?'Pulihkan pemain':'Pilih pengganti',empty(base.name+' · Hanya untuk laga '+f.date+' '+f.time)+(undo?'':select('Pengganti','replacementId',opts))+field('Alasan','reason','','text','minlength="3" maxlength="180"'),(p,_,r)=>mutate(undo?'match.replace.undo':'match.replace',{compId:cid2,fixtureId:fid,memberId:mid,reason:p.reason,...(undo?{}:{replacementId:p.replacementId})},r))}
function fixtureEditable(f,c){return !!f&&f.status==='SCHEDULED'&&f.date>=today()&&!f.events.length&&!f.lastCorrection&&!f.played?.length&&!f.motm&&!f.cleanSheets?.length&&f.schedulePristine!==false&&(!f.clock||(f.clock.end===0&&Number.isSafeInteger(c?.duration)&&f.clock.left===c.duration*60000))}
function fixtureRemovable(c,f){return !f.startingLineup&&feature('fixtureRemoval')&&can('OWNER','MATCH_ADMIN')&&!c.format&&c.fixtures.length>1&&fixtureEditable(f,c)&&f.date>=today()&&!f.replacements?.length&&!f.played?.length&&!f.motm&&!f.cleanSheets?.length}
function fixtureRemove(id){const [c,f]=getFixture(id);if(!fixtureRemovable(c,f))throw Error('SCHEDULE_LOCKED');modal('Hapus laga',empty(c.teams.find(t=>t.id===f.home).label+' vs '+c.teams.find(t=>t.id===f.away).label+' · '+f.date+' '+f.time+' WIB. Hanya laga ini yang dihapus; laga lain dan riwayat resmi tetap utuh.')+field('Alasan','reason','Penyesuaian jadwal','text','minlength="3" maxlength="180"'),(v,_,r)=>{const [z,g]=getFixture(id);if(!fixtureRemovable(z,g))throw Error('SCHEDULE_LOCKED');return mutate('competition.removeFixture',{compId:z.id,fixtureId:g.id,reason:v.reason},r)});deleteConfirm()}
function nextScheduleSlot({date,endDate,base,duration,busy,defaultMinute=19*60}){
 const min=t=>Number(t.slice(0,2))*60+Number(t.slice(3)),fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 if(date<today()||date>endDate||!Number.isFinite(base)||!Number.isSafeInteger(duration)||duration<5)return null;
 for(let dt=date,i=0;dt<=endDate&&i<366;i++,dt=new Date(Date.parse(dt+'T00:00:00Z')+86400000).toISOString().slice(0,10)){
  let n=dt===date?base:defaultMinute;for(const f of busy.filter(f=>f.date===dt).sort((a,b)=>min(a.time)-min(b.time))){const start=min(f.time);if(n<start+f.duration&&start<n+duration)n=start+f.duration}if(n>=0&&n+duration<=1440)return {date:dt,time:fmt(n)}
 }return null
}
function nextFixtureSlot(c){
 const d=c.dayId?find('days',c.dayId):null,q=c.seasonId?find('seasons',c.seasonId):null,all=scoped('comps').flatMap(z=>z.fixtures.map(f=>({...f,duration:z.duration}))),last=c.fixtures.slice().sort(chronological).at(-1),min=t=>Number(t.slice(0,2))*60+Number(t.slice(3)),date=d?.date||[today(),last?.date||today(),q?.start||today()].sort().at(-1);
 const endDate=d?date:q?.end||date,base=Math.max(date===d?.date?min(d.time):0,date===last?.date?min(last.time)+c.duration:date===d?.date?min(d.time):19*60);
 return nextScheduleSlot({date,endDate,base,duration:c.duration,busy:all})
}
function nextDraftFixtureSlot(q,p,isSeason,rows){
 const last=rows.at(-1),min=t=>Number(t.slice(0,2))*60+Number(t.slice(3)),date=isSeason?[today(),q.start,last?.date||q.start].sort().at(-1):q.date,base=date===last?.date?min(last.time)+p.duration:isSeason?19*60:min(q.time);
 const busy=[...rows.map(f=>({...f,duration:p.duration})),...scoped('comps').flatMap(z=>z.fixtures.map(f=>({...f,duration:z.duration})))];
 return nextScheduleSlot({date,endDate:isSeason?q.end:q.date,base:isSeason?base:Math.max(base,min(q.time)),duration:p.duration,busy})
}
function fixtureEditor(id,add=false){const c=add?find('comps',id):getFixture(id)[0],f=add?null:getFixture(id)[1];if(!c||c.clubId!==cid||!can('OWNER','MATCH_ADMIN')||!feature('fixtureEditing')||!dashboardWritable())throw Error('FORBIDDEN');if(add?(!!c.format||!c.fixtures.some(f=>f.status==='SCHEDULED')||c.fixtures.length>=120):!fixtureEditable(f,c))throw Error('SCHEDULE_LOCKED');const last=c.fixtures.slice().sort(chronological).at(-1),d=c.dayId?find('days',c.dayId):null,slot=add?nextFixtureSlot(c):null,dt=f?.date||slot?.date||last?.date||today(),time=add?(slot?.time||''):(f?.time||last?.time||'19:00'),opts=c.teams.map(t=>[t.id,t.label]);(add?modal:configForm)(add?'Tambah laga pertandingan internal':'Ubah tanggal & jam',empty(add?'Tambahkan laga pada kompetisi bebas. Jam berikutnya diusulkan jika tersedia; format baku tidak dapat ditambah.':'Waktu laga berubah, tetapi skuad, identitas laga dan hasil pertandingan lain tetap utuh.')+(add&&!slot?empty('Tidak ada usulan jam setelah laga terakhir. Pilih slot kosong secara manual.'):'')+(add?'<div class="gb-fixture-pair">'+select('Tim pertama','home',opts)+'<span aria-hidden="true">VS</span>'+select('Tim kedua','away',opts.slice(1).concat(opts.slice(0,1)))+'</div>':'')+field('Tanggal','date',d?.date||dt,'date')+field('Jam mulai','time',time,'time'),(v,_,r)=>{if(add&&v.home===v.away)throw Error('Pilih dua tim berbeda.');return mutate(add?'competition.addFixture':'competition.reschedule',{...v,compId:c.id,...(f?{fixtureId:f.id}:{})},r)});if(d)$('form').elements.date.readOnly=true;if(add){const form=$('form');form.classList.add('gb-reference-add-fixture');const save=form.querySelector('button[type=submit]'),footer=document.createElement('div'),cancel=document.createElement('button');footer.className='gb-modal-actions';cancel.type='button';cancel.textContent='Batal';cancel.onclick=()=>$('dialog').close();save.textContent='Tambah Laga';save.classList.remove('full');save.before(footer);footer.append(cancel,save)}}
function matchdayRecapRows(d){
 const out=scoped('comps').filter(c=>c.dayId===d.id).flatMap(c=>c.fixtures.filter(f=>f.status==='FINISHED').slice().sort((a,b)=>fixtureOrder(c,a)-fixtureOrder(c,b)).map(f=>({home:c.teams.find(t=>t.id===f.home).label,away:c.teams.find(t=>t.id===f.away).label,score:score(f),detail:'Laga #'+fixtureOrder(c,f)+' · '+f.date+' '+f.time+' WIB'})));
 if(d.externalResult&&d.external)out.push({home:club().name,away:d.external.opponent,score:d.externalResult.scoreFor+' : '+d.externalResult.scoreAgainst,detail:d.date+' '+d.time+' WIB'});
 return out;
}
function matchdayRecapText(d,rows=matchdayRecapRows(d)){
 const total=d.external?1:scoped('comps').filter(c=>c.dayId===d.id).reduce((n,c)=>n+c.fixtures.length,0);
 return [club().name,rows.length===total?'Rekap hasil pertandingan':'Rekap sementara · hasil final yang sudah tercatat',d.date+' · '+d.venue,rows.length+'/'+total+' laga selesai',...rows.map(r=>r.home+' '+r.score+' '+r.away)].join('\n');
}
function matchdayRecapPoster(id){
 const d=scoped('days').find(x=>x.id===id);if(!d||privateSetupActive()||d.archivedAt||d.status==='CANCELLED')throw Error('FORBIDDEN');
 const rows=matchdayRecapRows(d);if(!rows.length)throw Error('Belum ada hasil final.');
 const size=6,pages=Math.ceil(rows.length/size),total=d.external?1:scoped('comps').filter(c=>c.dayId===id).reduce((n,c)=>n+c.fixtures.length,0),kind=rows.length===total?'REKAP HASIL':'REKAP SEMENTARA';
 configPanel('Poster Rekap (4:5)',empty('Hanya hasil pertandingan yang telah diselesaikan. Periksa poster dan caption sebelum membagikan.')+(pages>1?select('Halaman poster','recapPage',Array.from({length:pages},(_,i)=>[String(i),'Halaman '+(i+1)+' dari '+pages])):'')+'<div id="editionImage"></div>');
 const draw=()=>{const i=Number(document.querySelector('[name=recapPage]')?.value||0),results=rows.slice(i*size,(i+1)*size);imageEditor($('editionImage'),{kind:'club',name:club().name,scope:d.venue,city:club().city,kicker:kind,recap:{date:d.date,results,page:i+1,pages,completed:rows.length,total}},cid,'rekap-'+id+'-'+(i+1))};
 const page=document.querySelector('[name=recapPage]');if(page)page.onchange=draw;draw();
}
function matchdayOpenMabar(d,comps){
 const available=feature('openMabar'),editable=available&&can('OWNER','MATCH_ADMIN')&&dashboardWritable()&&!privateSetupActive()&&!d.archivedAt&&d.status==='OPEN'&&d.date>=today()&&!d.externalResult&&!comps.length;
 const hidden=originalMode&&club()?.publicShowcase!==true;
 const opened=available&&d.openGuest===true&&!d.externalResult&&!comps.length&&d.status==='OPEN'&&d.date>=today();
 if(available&&hidden&&editable)return '<section class="card gb-open-mabar-status"><h2>Open Mabar</h2><strong>Profil klub privat</strong><p>Owner perlu mengizinkan publikasi profil klub agar agenda dapat ditemukan pemain luar. Pendaftaran tidak dibuka otomatis.</p>'+(can('OWNER')?btn('Atur publikasi klub','editClub','',true):'')+(d.openGuest?btn('Kelola pendaftaran','guestManage',d.id):'')+'</section>';
 return '<section class="card gb-open-mabar-status"><h2>Status Pertandingan Umum (Open Mabar)</h2><strong>'+E(!available?'Belum tersedia pada layanan ini':opened?'Terbuka untuk umum':'Tertutup (khusus tim)')+'</strong><p>'+E(!available?'Pengelolaan pemain tamu belum aktif pada backend ini.':opened?'Pendaftaran pemain tamu mengikuti kuota dan persetujuan pengurus.':'Buka kegiatan untuk pemain luar jika klub membutuhkan tambahan peserta.')+'</p>'+(editable?btn(opened?'Kelola Open Mabar':'Buka untuk Umum',opened?'guestManage':'guestConfig',d.id,true):'')+'</section>';
}
function matchdayCareerStatus(d,fixtures){
 if(!feature('careerCounting'))return '';
 const finished=d.externalResult?[d.externalResult]:fixtures.filter(f=>f.status==='FINISHED');
 const summary=finished.length?(finished.every(f=>f.careerCounting?.goals!==false&&f.careerCounting?.assists!==false)?'Gol & assist dihitung ke statistik pemain':finished.every(f=>f.careerCounting?.goals===false&&f.careerCounting?.assists===false)?'Gol & assist tidak dihitung ke statistik pemain':'Aturan statistik berbeda per laga'):'Penghitungan statistik ditentukan saat finalisasi laga';
 return '<p class="gb-matchday-career">'+E(summary)+'</p>';
}
function matchdaySettingsAllowed(d){return !!d&&d.clubId===cid&&can('OWNER','MATCH_ADMIN')&&dashboardWritable()&&!privateSetupActive()&&!d.archivedAt&&!d.externalResult&&['OPEN','CLOSED'].includes(d.status)&&d.date>=today()&&!scoped('comps').some(c=>c.dayId===d.id)}
function matchdaySettings(id){const d=scoped('days').find(x=>x.id===id);if(!matchdaySettingsAllowed(d))throw Error('SCHEDULE_LOCKED');const open=d.status==='OPEN',p=d.agendaPlan;
 configPanel('Pengaturan sesi',row(d.date+' · '+d.time+' WIB',d.venue)+empty('Atur agenda, peserta dan rencana pertandingan dari sini. Pengaturan resmi terkunci setelah laga ditetapkan.')+
 card('Jadwal & pendaftaran',open?btn('Edit jadwal','editDay',id,true)+(feature('matchFlow')?btn('Tutup absensi','dayClose',id):''):empty('Buka kembali absensi untuk mengubah konfigurasi agenda.')+btn('Buka absensi','dayReopen',id,true))+
 card('Peserta',btn('Daftar hadir','attendance',id)+(open&&rosterCanAdd(d)?btn('Tambah pemain klub','rosterAdd',id,true):'')+(open&&feature('openMabar')?btn('Kelola Open Mabar','guestManage',id):''))+
 (!d.external?card('Skuad & format',p&&open&&feature('competitionPreparation')?btn('Konfigurasi skuad & format','prepareCompetition','D|'+id,true):empty(p?'Buka absensi untuk menyimpan konfigurasi skuad.':'Atur format dan jumlah laga melalui Edit jadwal.')+(agendaCanDraw(d)?btn('Bagi tim & susun laga','newComp',id):'')):'')+
 card('Status agenda',(feature('matchFlow')?btn('Batalkan jadwal','dayCancel',id):'')+(feature('agendaArchive')?trashButton('Hapus jadwal','dayArchive',id):'')));
}
function matchdaySummary(d,comps){
 const a=state.attendance.filter(x=>x.dayId===d.id&&x.clubId===cid),count=a.filter(x=>x.status==='PRESENT').length+dayGuests(d.id).length,cap=d.capacity??100;
 const teams=comps.flatMap(c=>c.teams),fixtures=comps.flatMap(c=>c.fixtures),done=fixtures.filter(f=>f.status==='FINISHED').length,minutes=comps.reduce((n,c)=>n+c.fixtures.length*c.duration,0),locked=!!d.externalResult||comps.length>0,open=d.status==='OPEN'&&d.date>=today()&&!locked;
 const stage=d.status==='CANCELLED'?'Dibatalkan':d.archivedAt?'Diarsipkan':d.externalResult||fixtures.length&&done===fixtures.length?'Hasil final':d.date<today()?'Lewat jadwal · Belum selesai':locked?'Pertandingan disusun':open?'Pendaftaran':'Persiapan';
 const planned=d.agendaPlan?.n||0,format=d.external?.playersPerTeam||d.preparation?.playersPerTeam||currentClubFormat(),recap=matchdayRecapRows(d),publishable=!d.archivedAt&&d.status!=='CANCELLED'&&!privateSetupActive();
 const identity='<div class="gb-matchday-identity">'+avatar('CLUB',cid,club().name)+'<div><h2>'+E(club().name+' — '+(d.external?'Lawan Tim Lain':'Internal Game'))+'</h2><p>'+E(d.external?'vs '+d.external.opponent:sport[club().sport]||club().sport)+'</p></div></div>';
 const chips=comps.length?'<div class="gb-matchday-team-chips">'+comps.flatMap(c=>c.teams.map(t=>squadName(t,competitionScope(c)))).join('')+'</div>':'';
 const share=publishable?'<div class="gb-matchday-publication">'+(recap.length?btn('Poster Rekap (4:5)','matchdayRecap',d.id,true):'<button type="button" disabled title="Belum ada hasil final">Poster Rekap (4:5)</button>')+btn('Formasi','matchdayPanel','teams')+(recap.length?'<a class="share-link" href="https://wa.me/?text='+E(encodeURIComponent(GBShare.protectedCaption(matchdayRecapText(d,recap),state.demo===true)))+'" target="_blank" rel="noopener noreferrer">Bagikan WA</a>'+btn('Bagikan rekap','matchdayShare',d.id):agendaShareLink(d)+btn('Bagikan','shareAgenda',d.id))+'</div>':'';
 return '<section class="matchday-hero gb-matchday-reference"><div class="gb-matchday-status-row"><span class="matchday-kicker">'+(d.external?'LAWAN TIM LAIN':'INTERNAL GAME')+'</span><span>'+E(format+'v'+format+' · '+(d.external?2:teams.length||planned)+' tim'+(!teams.length&&!d.external&&planned?' rencana':''))+'</span><span class="matchday-state">'+E(stage)+'</span></div>'+identity+chips+'<p class="gb-matchday-location">'+E(d.date+' · '+d.time+' WIB')+'<br>'+E(d.venue)+'</p><div class="matchday-metrics"><div><strong>'+count+'/'+cap+'</strong><small>Hadir</small></div><div><strong>'+(d.external?2:teams.length)+'</strong><small>Tim</small></div><div><strong>'+(d.externalResult?'1':done)+'/'+(d.external?1:fixtures.length)+'</strong><small>Laga selesai</small></div></div><div class="matchday-capacity"><div style="width:'+Math.min(100,Math.max(0,count/cap*100))+'%"></div></div><p>'+E(locked?(d.externalResult?'Hasil pertandingan tim luar sudah tercatat.':'Absensi terkunci · '+minutes+' menit total waktu bermain (tanpa jeda).'):Math.max(0,cap-count)+' slot tersedia · '+(open?'Pendaftaran terbuka':'Pendaftaran ditutup'))+'</p>'+ (d.waitlistEnabled?'<p>'+a.filter(x=>x.status==='WAITING').length+' pemain dalam daftar tunggu</p>':'') +agendaConfigSummary(d)+(d.playerFee!==undefined?'<p>Biaya pemain '+E(money(d.playerFee))+' · Kiper '+E(money(d.goalkeeperFee??d.playerFee))+'</p>':'')+share+matchdayCareerStatus(d,fixtures)+(matchdaySettingsAllowed(d)?'<div class="gb-matchday-context-actions">'+btn('Pengaturan sesi','matchdaySettings',d.id,true)+'</div>':'')+(can('OWNER','MATCH_ADMIN')&&!locked&&publishable&&d.status==='OPEN'&&d.date>=today()&&feature('matchdayV2')?'<div class="gb-matchday-context-actions">'+(dashboardWritable()?btn('Edit jadwal','editDay',d.id):'<button type="button" disabled title="Penyimpanan belum aktif">Edit jadwal</button>')+'</div>':'')+'</section>'+(comps.length?'<div class="gb-matchday-result-links">'+comps.map(c=>btn(comps.length===1?'Lihat klasemen':'Lihat klasemen '+c.name,'matchdayResults',c.id)).join('')+'</div>':'');
}
function leagueShortcut(){const qs=scoped('seasons').filter(q=>!q.archivedAt&&!q.cancelledAt),open=qs.filter(q=>GBCompetition.seasonProgress(q,scoped('comps').filter(c=>c.seasonId===q.id),today()).stage==='registration').length;return '<section class="workflow-note league-shortcut"><strong>Liga & season</strong><p>'+E(qs.length+' season · '+open+' pendaftaran terbuka')+'</p><div class="actions">'+btn('Buka liga','scheduleSection','league')+(can('OWNER','MATCH_ADMIN')&&(!qs.some(q=>q.open)||feature('creatorDrafts'))?btn('Buat liga internal','newLeague','',true):'')+'</div></section>'}
function privateAgenda(){const ds=scoped('days').slice().sort(chronological);return creatorPage('Jadwal Main',empty('Rencana privat. Absensi dan pertandingan resmi belum dibuka.')+'<div class="actions">'+btn('Buat jadwal','chooseScheduleMode','',true)+btn('Buka liga','creatorRoute','league')+'</div>'+card('Agenda rencana',ds.length?pageList(ds.map(d=>'<section class="league-block"><h3>'+E(d.venue)+'</h3>'+empty(d.date+' · '+d.time+' WIB · '+(d.external?'Lawan '+d.external.opponent:'Internal Game')+' · '+(d.archivedAt?'Arsip':d.status==='CANCELLED'?'Dibatalkan':'Rencana privat'))+'<div class="actions">'+(d.archivedAt?btn('Pulihkan ke riwayat','dayRestore',d.id):d.status==='OPEN'?btn('Edit jadwal','editDay',d.id)+trashButton('Hapus jadwal','dayArchive',d.id):'')+'</div>'+(!d.archivedAt&&d.status==='OPEN'?preparationPreview(d,false):'')+'</section>')):empty('Belum ada agenda.')))}
function currentMatchdayPanel(d){return matchdayPanel==='auto'?(d.externalResult||scoped('comps').some(c=>c.dayId===d.id)||d.external&&d.status==='CLOSED'?'scores':!d.external&&d.status==='CLOSED'&&!d.archivedAt?'teams':'attendance'):matchdayPanel}
function matchdayNextGuide(d,cs){
 const stage=GBCompetition.matchdayStage(d,cs,today()),inactive=stage==='inactive',done=stage==='results',current=inactive?null:stage,admin=can('OWNER','MATCH_ADMIN'),panel=currentMatchdayPanel(d);
 const title=inactive?(d.status==='CANCELLED'||d.archivedAt?'Jadwal tidak aktif':'Jadwal telah lewat'):done?'Lihat hasil pertandingan':current==='play'?(d.external?(d.date>today()?'Persiapan pertandingan eksternal':'Catat hasil pertandingan eksternal'):'Kelola pertandingan'):current==='teams'?'Siapkan tim & formasi':admin?'Periksa kehadiran terlebih dahulu':'Konfirmasi kehadiran';
 const desc=inactive?'Riwayat tetap tersedia. Tidak ada tindakan pertandingan baru pada jadwal ini.':done?'Periksa skor, klasemen dan rekap sebelum membagikan.':current==='play'?(d.external?'Gunakan hasil eksternal. Tidak ada klasemen internal untuk laga ini.':'Periksa susunan pemain, catat aktivitas pertandingan dan selesaikan laga.'):current==='teams'?'Periksa peserta, bagi tim, atur jersey dan formasi. Hanya pengurus berwenang dapat menetapkan skuad.':admin?(panel==='teams'?'Pendaftaran masih terbuka. Anda dapat meninjau tim; status berubah saat data pertandingan ditetapkan.':'Pastikan daftar hadir benar sebelum melanjutkan.'):'Buka Daftar Hadir dan pilih Hadir atau Izin.';
 const next=inactive?'':current==='results'||current==='play'?panel==='scores'?'':btn('Buka skor & hasil','matchdayPanel','scores',true):current==='teams'?panel==='teams'?'':btn('Buka persiapan tim','matchdayPanel','teams',true):panel==='attendance'?'':btn('Buka daftar hadir','matchdayPanel','attendance',true);
 const stages=d.external?[['attendance','Kehadiran'],['play','Bermain'],['results','Hasil']]:[['attendance','Kehadiran'],['teams','Tim'],['play','Bermain'],['results','Hasil']];
 return '<section class="gb-task-guide gb-matchday-guide" data-matchday-stage="'+E(current||'inactive')+'"><strong>'+E(title)+'</strong><p>'+E(desc)+'</p><div class="gb-task-progress" aria-label="Alur pertandingan">'+stages.map(([id,label],i)=>'<span'+(id===current?' aria-current="step"':'')+'>'+(i+1)+' · '+label+'</span>').join('')+'</div>'+next+'</section>';
}
function matchdayTabs(d,cs){const activityCount=cs.reduce((n,c)=>n+c.fixtures.reduce((m,f)=>m+f.events.length,0),0),attendance=agendaUsage(d).used;return '<div class="gb-matchday-tabs" role="group" aria-label="Panel pusat pertandingan">'+[['attendance','Daftar Hadir',attendance],['teams','Tim & Jersey',cs.reduce((n,c)=>n+c.teams.length,0)],['scores','Skor & Klasemen',null],['timeline','Linimasa Aktivitas',activityCount]].map(([id,label,count])=>'<button type="button" data-a="matchdayPanel" data-id="'+id+'" aria-pressed="'+(currentMatchdayPanel(d)===id)+'">'+E(label)+(count===null?'':' <small>'+count+'</small>')+'</button>').join('')+'</div>'}
function matchdayPane(d,id,content){return d?'<div class="gb-matchday-pane" data-matchday-pane="'+id+'"'+(currentMatchdayPanel(d)===id?'':' hidden')+'>'+content+'</div>':content}
function matchdayTimeline(cs){const rows=cs.flatMap(c=>c.fixtures.slice().sort(chronological).flatMap(f=>f.events.map(e=>{const ps=GBCompetition.participants(c,f),actor=ps.find(p=>p.id===e.memberId),assist=ps.find(p=>p.id===e.assistId),team=c.teams.find(t=>t.id===e.teamId);return row((e.minute==null?'':e.minute+'′ · ')+(actor?.name||mname(e.memberId)),(({GOAL:'Gol',OWN_GOAL:'Gol bunuh diri',SAVE:'Save',YELLOW_CARD:'🟨 Kartu kuning',RED_CARD:'🟥 Kartu merah',FOUL:'Pelanggaran',ASSIST:'Assist',SUBSTITUTION:'Pergantian pemain',DISMISSAL_REPLACEMENT:'Pengganti setelah pengusiran'})[e.kind]||e.kind)+(e.incomingId?' · Masuk: '+(ps.find(p=>p.id===e.incomingId)?.name||mname(e.incomingId)):'')+' · '+(team?.label||'Tim')+' · Laga #'+fixtureOrder(c,f)+(assist?' · Assist: '+assist.name:'')+' · '+(f.status==='FINISHED'?'Final':'Sementara'))})));return card('Linimasa Aktivitas',rows.length?pageList(rows):empty('Belum ada aktivitas tercatat.'))}
function schedule(){if(canonicalStarterWorkspace())return window.GBBuildFirst.render('schedule',state,{E,card,btn,empty});if(privateSetupActive())return privateAgenda();if(!cid)return '<h1>Jadwal</h1>'+card('Jadwal belum tersedia',empty('Jadwal klub muncul setelah klub atau keanggotaan disetujui dan pengurus membuat agenda.')+(starterWorkspace()?btn('Rencanakan agenda klub','creatorRoute','league',true):'')+btn('Lihat klub saya','gotoTeam')+(feature('openMabar')?btn('Cari Open Mabar','guestBrowse') :''));const admin=can('OWNER','MATCH_ADMIN'),allDays=scoped('days'),allComps=scoped('comps'),focus=allDays.find(d=>d.id===matchdayFocus),ds=allDays.filter(d=>scheduleSection==='archive'?admin&&!!d.archivedAt:!d.archivedAt&&(focus?d.id===focus.id:scheduleSection==='history'?archivedAgenda(d):!archivedAgenda(d))).slice().sort((a,b)=>scheduleSection==='history'?chronological(b,a):chronological(a,b)),pool=allComps.filter(c=>scheduleSection!=='archive'&&(!focus||c.dayId===focus.id)&&fixturesFor(c).length),cs=pool.filter(c=>focus||!scheduleCompetition||c.id===scheduleCompetition).sort((a,b)=>{const x=fixturesFor(a)[0],y=fixturesFor(b)[0];return scheduleSection==='history'?chronological(y,x):chronological(x,y)});return '<h1>Jadwal Main</h1><p class="muted">'+E(club().name)+'</p>'+clubSwitcher()+(!focus?'<section class="gb-sports-only gb-sports-kpi-grid gb-sports-schedule-summary" aria-label="Ringkasan agenda">'+sportsKpi('Agenda bulan ini',allDays.filter(x=>!x.archivedAt&&x.status!=='CANCELLED'&&String(x.date||'').slice(0,7)===today().slice(0,7)).length,'Jadwal tercatat','calendar')+sportsKpi('Pemain aktif',approved().length,'Roster klub','team')+sportsKpi('Kompetisi',allComps.length,'Kompetisi tercatat','pitch')+'</section>':'')+(focus?btn('Kembali ke semua jadwal','matchdayBack')+matchdaySummary(focus,allComps.filter(c=>c.dayId===focus.id))  +matchdayNextGuide(focus,allComps.filter(c=>c.dayId===focus.id))+matchdayTabs(focus,allComps.filter(c=>c.dayId===focus.id))+matchdayPane(focus,'scores',matchdayOpenMabar(focus,allComps.filter(c=>c.dayId===focus.id)))+(!allComps.some(c=>c.dayId===focus.id)?matchdayPane(focus,'teams',preparationPreview(focus,false)||matchdayTeamPrep(focus,admin)):''):scheduleTabs(allDays,allComps))+(admin&&!focus&&!['history','archive'].includes(scheduleSection)?'<div class="actions">'+btn('Buat jadwal','chooseScheduleMode','',true)+(!originalMode||scheduleSection==='league'?btn('Susun pertandingan','newComp'):'')+'</div>':'')+ (!focus&&scheduleSection==='league'?seasonCards():!focus&&scheduleSection==='active'?leagueShortcut():'')+matchdayPane(focus,'attendance',(focus?card('Daftar Hadir',attendanceMarkup(focus,true)+(admin&&agendaCanDraw(focus)?'<div class="gb-matchday-next">'+btn('Lanjut ke Tim & Jersey','matchdayPanel','teams',true)+'</div>':'')):'')+(scheduleSection!=='league'?card(focus?'Status kehadiran':scheduleSection==='archive'?'Arsip jadwal':scheduleSection==='history'?'Riwayat agenda':'Agenda main',ds.length?pageList(ds.map(d=>{const a=state.attendance.filter(x=>x.dayId===d.id&&x.clubId===cid),me=a.find(x=>x.memberId===mine().id),locked=!!d.externalResult||allComps.some(z=>z.dayId===d.id);if(d.archivedAt)return row(d.date+' · '+d.time+' WIB',d.venue+' · '+(d.archiveReason||'Diarsipkan'),btn('Pulihkan ke riwayat','dayRestore',d.id));return row(d.date+' · '+d.time+' WIB',d.venue+' · '+(a.filter(x=>x.status==='PRESENT').length+dayGuests(d.id).length)+'/'+(d.capacity??100)+' hadir · '+(me?.status==='PRESENT'?'Anda hadir':me?.status==='MAYBE'?'Anda ragu · belum mengambil kuota':me?.status==='ABSENT'?'Anda izin':me?.status==='WAITING'?'Anda dalam daftar tunggu':'Belum konfirmasi'),'<div class="actions">'+(!focus?btn('Buka pusat pertandingan','matchdayFocus',d.id,true):'')+(d.status==='OPEN'&&d.date>=today()&&!locked?btn(me?.status==='WAITING'?'Dalam antrean':d.waitlistEnabled&&myAgendaFull(d)&&me?.status!=='PRESENT'?'Masuk daftar tunggu':'Hadir','present',d.id,me?.status==='PRESENT')+ (originalMode?btn('Ragu','maybe',d.id,me?.status==='MAYBE'):'')+btn('Izin','absent',d.id,me?.status==='ABSENT'):'<span class="chip">'+(d.status==='CANCELLED'?'Dibatalkan':locked?'Absensi terkunci':d.date<today()&&d.status==='OPEN'?'Lewat jadwal':'Absensi ditutup')+'</span>')+agendaConfigSummary(d)+(!focus?externalResultPanel(d):'')+(!focus?btn('Daftar hadir','attendance',d.id):'')+(!focus&&feature('openMabar')&&admin&&!locked&&d.status==='OPEN'&&scheduleSection!=='history'?btn('Open Mabar','guestManage',d.id):'')+(!focus&&d.status!=='CANCELLED'&&!d.externalResult?btn('Bagikan','shareAgenda',d.id):'')+(feature('agendaArchive')&&admin&&!locked?trashButton('Hapus jadwal','dayArchive',d.id):'')+(!focus&&feature('matchdayV2')&&admin&&!locked&&d.status==='OPEN'&&scheduleSection!=='history'?btn('Edit jadwal','editDay',d.id):'')+(admin&&!locked&&scheduleSection!=='history'&&!scoped('comps').some(z=>z.dayId===d.id)&&d.status!=='CANCELLED'?(agendaCanDraw(d)&&!focus&&!originalMode?btn('Bagi tim','newComp',d.id,true):'')+(feature('matchFlow')?btn(d.status==='OPEN'?'Tutup absensi':'Buka absensi',d.status==='OPEN'?'dayClose':'dayReopen',d.id)+btn('Batalkan jadwal','dayCancel',d.id):''):'')+'</div>')})):empty(scheduleSection==='archive'?'Belum ada jadwal yang diarsipkan.':scheduleSection==='history'?'Belum ada riwayat agenda.':admin?'Belum ada agenda main aktif. Buat jadwal, undang anggota untuk konfirmasi hadir, lalu bagi tim dari agenda tersebut.':'Belum ada agenda main aktif. Jadwal akan tampil setelah pengurus membuat kegiatan.')+(!focus&&scheduleSection==='active'&&allDays.some(d=>!d.archivedAt&&archivedAgenda(d))?btn('Lihat riwayat agenda','scheduleSection','history'):'')):'') )+(!focus?competitionFilter(pool):'')+(cs.length?cs.map(c=>'<section class="gb-schedule-flat-competition"><h2>'+E(c.name)+'</h2>'+matchdayPane(focus,'teams',logoControls(c.teams,competitionScope(c)) + (scheduleSection!=='history'?btn('Spin hasil undian','spinReveal',c.id):'')+(scheduleSection!=='history'&&feature('matchdayV2')&&admin&&dashboardWritable()&&c.fixtures.every(f=>fixtureEditable(f,c))?btn('Nama & jersey','editSquads',c.id):'')+(squadEditable(c)?btn('Atur pemain per tim','squadEditor',c.id):'')+(scheduleSection!=='history'?c.teams.map(t=>row(t.label,t.players.length+' pemain',btn('Formasi','pitch',c.id+'|'+t.id))).join(''): '') )+matchdayPane(focus,'scores',empty(c.venue+' · '+fixturesFor(c).length+' dari '+c.fixtures.length+' laga ditampilkan') +competitionResult(c)+disciplinePolicySummary(c)+tables(c,!!focus)+'<h3 class="gb-match-list-heading">Jadwal & skor pertandingan ('+fixturesFor(c).length+' laga)</h3><div class="actions gb-fixture-list-actions">'+(feature('fixtureEditing')&&admin&&dashboardWritable()&&scheduleSection!=='history'&&!c.format&&c.fixtures.some(f=>f.status==='SCHEDULED')&&c.fixtures.length<120?btn('Tambah laga','addFixture',c.id):'')+(c.format?btn('Bagikan rekap','shareCompetition',c.id):'')+(admin&&dashboardWritable()&&scheduleSection!=='history'&&c.fixtures.some(f=>f.status==='SCHEDULED')?btn('Selesaikan sesi','finishSession',c.id):'')+'</div>'+pageList(fixturesFor(c).map(f=>'<div class="row gb-match-card gb-official-match"><div><div class="gb-match-card-head"><strong>LAGA #'+fixtureOrder(c,f)+'</strong><span class="gb-match-status" data-status="'+E(f.status)+'">'+E(f.status==='FINISHED'?'Selesai (FT)':fixtureLabel(f,c))+'</span>'+fixtureOptions(c,f,admin)+'</div><p class="gb-fixture-date">'+E(f.date+' · '+f.time+' WIB')+'</p>' +officialFixtureScoreboard(c,f,admin)+disciplineFixtureNotice(c,f)+inlineFixtureClock(c,f,admin)+(f.replacements?.length?empty(f.replacements.length+' penggantian · '+f.replacements.map(r=>mname(r.outId)+' → '+r.player.name).join(' · ')):'')+(f.events.length?matchTeamEvents(c,f,admin):'')+(Array.isArray(f.fixtureLineup)?'<div class="actions gb-fixture-lineup-actions">'+btn('Susunan & formasi laga','fixtureLineup',c.id+'|'+f.id)+'</div>':'')+matchCardActions(c,f,admin)+((f.motm||(f.cleanSheets||[]).length)?'<div class="gb-match-awards">'+(f.motm?row('MOTM laga',mname(f.motm)):'')+(f.cleanSheets||[]).map(id=>row('Clean sheet kiper',mname(id))).join('')+'</div>':'')+'</div></div>'))+empty('Klasemen dan statistik mencakup seluruh hasil resmi kompetisi.') +sessionAwards(c,!!focus))+'</section>').join(''):focus?.external?matchdayPane(focus,'scores',card('Hasil pertandingan eksternal',externalResultPanel(focus)||empty('Hasil belum tersedia.'))):scheduleSection==='history'&&ds.some(d=>d.externalResult)?'':matchdayPane(focus,'scores',card(scheduleSection==='history'?'Hasil pertandingan':'Pertandingan',empty(scheduleSection==='history'?'Belum ada hasil pertandingan resmi.':admin?'Belum ada pertandingan untuk pilihan ini. Buka agenda atau season, siapkan peserta, lalu susun pertandingan.':'Belum ada pertandingan untuk pilihan ini. Pengurus akan menetapkan tim dan laga.'))) )+(focus?matchdayPane(focus,'timeline',matchdayTimeline(cs)):'')}
const socialRules={INSTAGRAM:/^https:\/\/(?:www\.)?instagram\.com\/[A-Za-z0-9_.]{1,30}\/?$/,FACEBOOK:/^https:\/\/(?:www\.)?facebook\.com\/(?:[A-Za-z0-9.]{1,100}\/?|profile\.php\?id=[0-9]{1,24})$/,TIKTOK:/^https:\/\/(?:www\.)?tiktok\.com\/@[A-Za-z0-9_.]{1,30}\/?$/,YOUTUBE:/^https:\/\/(?:www\.)?youtube\.com\/(?:@[A-Za-z0-9_.-]{1,100}|(?:channel|c|user)\/[A-Za-z0-9_.-]{1,100})\/?$/,X:/^https:\/\/(?:www\.)?(?:x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/?$/,THREADS:/^https:\/\/(?:www\.)?threads\.(?:net|com)\/@[A-Za-z0-9_.]{1,30}\/?$/,TELEGRAM:/^https:\/\/t\.me\/[A-Za-z0-9_]{5,32}\/?$/,WHATSAPP:/^https:\/\/whatsapp\.com\/channel\/[A-Za-z0-9]{10,80}\/?$/,LINKEDIN:/^https:\/\/(?:www\.)?linkedin\.com\/(?:in|company)\/[A-Za-z0-9_-]{1,100}\/?$/};
function socialValid(v){return Array.isArray(v)&&v.length<=9&&new Set(v.map(x=>x?.platform)).size===v.length&&v.every(x=>x&&Object.keys(x).length===3&&Object.prototype.hasOwnProperty.call(socialRules,x.platform)&&typeof x.url==='string'&&x.url.length<=220&&x.url===x.url.trim()&&socialRules[x.platform].test(x.url)&&!/(?:^|\/)\.{1,2}(?:\/|$)/.test(x.url)&&!/^https:\/\/(?:www\.)?(?:instagram\.com\/(?:accounts|explore|direct|reels|stories|p)|facebook\.com\/(?:login|share|sharer|dialog|settings|help|watch|reel|groups)|(?:x|twitter)\.com\/(?:home|login|logout|settings|intent|search|explore|compose|i)|t\.me\/(?:joinchat|share|proxy|login|socks|addstickers))(?:\/|$)/i.test(x.url)&&typeof x.visible==='boolean')}
const socialLabels={INSTAGRAM:'Instagram',FACEBOOK:'Facebook',TIKTOK:'TikTok',YOUTUBE:'YouTube',X:'X',THREADS:'Threads',TELEGRAM:'Telegram',WHATSAPP:'WhatsApp Channel',LINKEDIN:'LinkedIn'};
function socialLinks(data,own=false){const links=(data||[]).filter(x=>x.visible||own).filter(x=>socialValid([x]));return links.length?'<div class="actions">'+links.map(x=>'<a class="share-link" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" href="'+E(x.url)+'">'+E(socialLabels[x.platform])+(own&&!x.visible?' · Privat':'')+'</a>').join('')+'</div>':empty('Belum ada tautan yang ditampilkan.')}
function socialPanel(data,editable,kind){const incomplete=kind==='player'&&editable&&originalMode&&!feature('profileExists'),ready=feature('socialProfiles')&&!incomplete;return footballSection('Media sosial',socialLinks(ready?data:[],editable&&ready)+(editable?(ready?btn('Atur media sosial',kind==='club'?'clubSocial':'playerSocial'):'<button type="button" disabled title="Penyimpanan media sosial belum tersedia">Atur media sosial</button>'):'')+(!ready&&editable?empty(incomplete?'Lengkapi profil pemain terlebih dahulu.':'Pengaturan media sosial belum tersedia pada layanan ini.') :''))}
function socialEditor(kind){if(!feature('socialProfiles')||kind==='club'&&(!can('OWNER')||originalMode&&club()?.status!=='APPROVED')||kind==='player'&&originalMode&&!feature('profileExists'))throw Error('FORBIDDEN');const target=kind==='club'?club():state.profile;configForm('Atur media sosial',empty(kind==='club'?'Tautan yang ditampilkan terlihat oleh anggota aktif klub ini. Tautan privat hanya terlihat oleh Owner. Tidak otomatis tampil di pencarian publik.':'Tautan yang ditampilkan terlihat oleh anggota aktif klub yang sama. Tautan privat hanya terlihat oleh Anda.')+empty('Masukkan URL profil HTTPS resmi, bukan tautan login, kata sandi atau token. Kosongkan untuk menghapus. WhatsApp hanya untuk Channel, bukan nomor pribadi.')+Object.entries(socialLabels).map(([k,label])=>{const v=(target.social||[]).find(x=>x.platform===k);return '<fieldset class="social-field"><legend>'+E(label)+'</legend><label>Alamat profil<input name="url_'+k+'" type="url" maxlength="220" placeholder="https://…" value="'+E(v?.url||'')+'"></label><label class="check"><input name="visible_'+k+'" type="checkbox" '+(v?.visible?'checked':'')+'> Tampilkan kepada anggota klub</label></fieldset>'}).join(''),(v,_,r)=>{const social=Object.keys(socialLabels).filter(k=>v['url_'+k]?.trim()).map(k=>({platform:k,url:v['url_'+k].trim(),visible:v['visible_'+k]==='on'}));if(!socialValid(social))throw Error('Gunakan alamat profil HTTPS resmi sesuai platform.');return mutate(kind==='club'?'club.social':'profile.social',{social},r)})}
function playerBioPanel(p,perf){const demo=state.demo===true,raw=p.bio||(demo?p.demoBio:null)||{},foot=({LEFT:'Kiri',RIGHT:'Kanan',BOTH:'Keduanya'})[raw.foot]||raw.foot||'Belum diisi';return footballSection('Biodata lengkap',footballBio([['Usia',raw.age!=null?raw.age+' tahun':'Belum diisi'],['Tinggi badan',raw.heightCm!=null?raw.heightCm+' cm':'Belum diisi'],['Kaki dominan',foot],['Gaya bermain',raw.playingStyle||'Belum diisi']])+empty(raw.bio||'Ceritakan tentang diri Anda sebagai pemain.')+(originalMode?availableSetting('Lengkapi biodata','playerBioEdit',feature('playerBio')&&dashboardWritable()):(feature('playerBio')?btn('Lengkapi biodata','playerBioEdit'):empty('Pengisian biodata lanjutan belum tersedia.'))))}
function playerPerformancePanel(perf){return footballSection('Indikator performa',empty('Berdasarkan pertandingan selesai, bukan penilaian kemampuan teknis. Tanda — berarti belum ada data.')+'<div class="demo-skill-list">'+GBCareer.attributes(perf).map(x=>'<div class="demo-skill"><span>'+E(x.label)+'</span><strong>'+E(x.value===null?'—':x.value+'%')+'</strong>'+(x.value!==null?'<progress aria-label="'+E(x.label)+'" value="'+E(x.value)+'" max="100"></progress>':'<small data-no-data>Belum ada data</small>')+'</div>').join('')+'</div>')}
function playerBioEdit(){if(!feature('playerBio'))throw Error('FORBIDDEN');const p=state.profile,raw=p.bio||(state.demo===true?p.demoBio:null)||{};configForm('Lengkapi biodata',empty('Opsional. Biodata ini hanya terlihat pada profil pribadi Anda. Kosongkan kolom jika tidak ingin menyimpan informasi tersebut.')+'<label>Usia (tahun)<input type="number" name="age" min="13" max="100" value="'+E(raw.age??'')+'"></label><label>Tinggi badan (cm)<input type="number" name="heightCm" min="100" max="250" value="'+E(raw.heightCm??'')+'"></label>'+settingsSelect('Kaki dominan','foot',['LEFT','RIGHT','BOTH'].includes(raw.foot)?raw.foot:({Kanan:'RIGHT',Kiri:'LEFT',Keduanya:'BOTH'})[raw.foot]||'',[['','Belum diisi'],['LEFT','Kiri'],['RIGHT','Kanan'],['BOTH','Keduanya']])+'<label>Gaya bermain<input name="playingStyle" maxlength="100" value="'+E(raw.playingStyle||'')+'"></label><label>Tentang saya<textarea name="bio" rows="4" maxlength="500">'+E(raw.bio||'')+'</textarea></label>',(v,_,r)=>mutate('profile.bio',{bio:{...v,age:v.age?Number(v.age):null,heightCm:v.heightCm?Number(v.heightCm):null}},r));const form=$('form'),scope=state;const tools=document.createElement('div');form.prepend(tools);attachAIProduction(tools,'identity.playerBio',()=>({displayName:p.name||'',position:p.position||'',style:form.elements.playingStyle.value}),{bio:form.elements.bio},()=>form.isConnected&&$('dialog').open&&state===scope&&!busy&&!leaving)}
function demoBioPanel(p){if(state?.demo!==true||!p.demoBio)return '';const d=p.demoBio,skills=Array.isArray(d.skills)?d.skills:[];return footballSection('Biodata lengkap · DEMO',footballBio([['Usia',d.age+' tahun'],['Tinggi badan',d.heightCm+' cm'],['Kaki dominan',d.foot],['Gaya bermain',d.playingStyle],['Peran simulasi',d.roleLabel]])+empty(d.bio))+footballSection('Player Ability · Simulasi',empty('Nilai contoh 0–100. Bukan hasil penilaian kemampuan nyata.')+'<div class="demo-skill-list">'+skills.map(x=>{const n=Math.max(0,Math.min(100,Number(x.value)||0));return '<div class="demo-skill"><span>'+E(x.label)+'</span><strong>'+n+'</strong><progress aria-label="'+E(x.label)+'" value="'+n+'" max="100"></progress></div>'}).join('')+'</div>')}
function exportMyProfile(){const p=state.profile;const pick=(obj,keys)=>Object.fromEntries(keys.filter(k=>obj[k]!==undefined).map(k=>[k,obj[k]]));const own={format:'GASBOLA-PLAYER-PROFILE-1',exportedAt:new Date().toISOString(),demo:state.demo===true,profile:pick(p,['name','username','city','position','jersey','bio','social']),memberships:state.myMemberships.map(m=>pick(m,['clubName','clubStatus','status','role','position','jersey','withdrawnAt']))};const url=URL.createObjectURL(new Blob([JSON.stringify(own,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='gasbola-profil-saya.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);notice('Profil pribadi siap diunduh.')}
function suspendedHistoryAvailable(){return originalMode&&state?.demo!==true&&!leaving&&window.GASBOLA_SUPABASE_PREVIEW?.originalSuspendedHistoryCandidate===true&&typeof window.GasbolaOriginalEntry?.suspendedHistory==='function'}
function suspendedHistoryPanel(){
 if(!suspendedHistoryAvailable())throw Error('FORBIDDEN');
 const scope=state;
 openPanel('Histori klub ditangguhkan','<div id="gbSuspendedHistory"></div>',true);
 const root=$('gbSuspendedHistory'),current=()=>scope===state&&suspendedHistoryAvailable()&&root.isConnected&&$('dialog').open;
 let ticket=0;
 const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node};
 const button=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=()=>{if(current())fn()};return b};
 const money=v=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(v);
 const date=v=>new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeZone:'Asia/Jakarta'}).format(new Date(v));
 const labels={fixtures:'Pertandingan internal',external:'Pertandingan eksternal',dues:'Iuran',cash:'Catatan kas',...(window.GASBOLA_SUPABASE_PREVIEW?.originalCommerceCandidate===true?{commerce:'Pesanan & layanan'}:{})};
 async function load(input,club=null){
  if(!current())return;
  const seq=++ticket;root.replaceChildren(el('p','Memuat histori…'));
  let d;try{d=await window.GasbolaOriginalEntry.suspendedHistory(input)}catch{if(current()&&seq===ticket)root.replaceChildren(el('p','Histori belum dapat diakses. Klub mungkin telah diaktifkan kembali atau hak akses Anda berubah.'),button('Coba lagi',()=>load(input,club)),button('Daftar klub',()=>load({op:'list',offset:0})));return}
  if(!current()||seq!==ticket)return;
  root.replaceChildren();
  root.append(el('p','Akses baca saja. Operasional klub tidak tersedia selama penangguhan.'));
  if(input.op==='list'){
   if(!d.rows.length)root.append(el('p','Tidak ada klub ditangguhkan pada halaman ini.'));
   for(const row of d.rows){const item=el('section');item.className='card';item.append(el('h3',row.name),el('p',roles[row.role]||'Anggota'),button('Lihat histori',()=>load({op:'history',clubId:row.id,section:'fixtures',offset:0},row)));root.append(item)}
  }else{
   root.append(button('Kembali ke daftar klub',()=>load({op:'list',offset:0})),el('h3',d.name),el('p',d.financeScope==='CLUB'?'Cakupan keuangan klub':'Cakupan keuangan pribadi'));
   const nav=el('div');nav.className='actions';
   for(const [key,label] of Object.entries(labels)){const b=button(label,()=>load({op:'history',clubId:d.clubId,section:key,offset:0},club));b.setAttribute('aria-pressed',String(input.section===key));nav.append(b)}root.append(nav);
   if(!d.rows.length)root.append(el('p','Belum ada catatan pada bagian ini.'));
   for(const r of d.rows){const item=el('section');item.className='card';
    if(input.section==='fixtures')item.append(el('strong',r.home_label+' '+r.home_score+' – '+r.away_score+' '+r.away_label),el('p',date(r.starts_at)+' · Selesai'));
    else if(input.section==='external')item.append(el('strong',d.name+' '+r.score_for+' – '+r.score_against+' '+r.opponent_name),el('p',date(r.starts_at||r.recorded_at)+' · Hasil tercatat'));
    else if(input.section==='dues')item.append(el('strong',money(r.amount_idr)),el('p',date(r.created_at)+' · Tagihan iuran'));
    else if(input.section==='cash')item.append(el('strong',(r.direction==='IN'?'+ ':'− ')+money(r.amount_idr)),el('p',r.title+' · '+date(r.recorded_at)));
    else if(input.section==='commerce'){
     const categories={MERCHANDISE:'Merchandise',ACADEMY:'Akademi',VENUE:'Lapangan'};
     const payment=r.status==='CANCELLED'?'Dibatalkan':r.amount===0?'Gratis':r.settlement_state==='RECORDED'?'Penerimaan tercatat':r.settlement_state==='REVERSED'?'Penerimaan dikoreksi':'Belum lunas';
     item.append(el('strong',r.offer_title),el('p',categories[r.category]+' · '+r.quantity+' × '+money(r.unit_price)),el('p',money(r.amount)+' · '+payment),el('p',date(r.created_at)+' · '+(r.fulfilled_at?'Terpenuhi':r.status==='CANCELLED'?'Pesanan ditutup':'Belum terpenuhi')));
     if(r.cancelled_at)item.append(el('p','Dibatalkan '+date(r.cancelled_at)));
     if(r.fulfilled_at)item.append(el('p','Terpenuhi '+date(r.fulfilled_at)));
    }
    root.append(item);
   }
  }
  const pager=el('div');pager.className='actions';
  if(input.offset>0)pager.append(button('Sebelumnya',()=>load({...input,offset:Math.max(0,input.offset-d.limit)},club)));
  if(input.offset+d.limit<d.total)pager.append(button('Berikutnya',()=>load({...input,offset:input.offset+d.limit},club)));
  if(pager.childElementCount)root.append(pager);
 }
 load({op:'list',offset:0});
}
function profile(){
 const p=state.profile, own=GBCareer.own(state),opts=[['','Semua klub'],...state.clubs.filter(c=>own.some(m=>m.clubId===c.id)).map(c=>[c.id,c.name])];
 if(statClub&&!opts.some(x=>x[0]===statClub))statClub='';
 const m=playerCardModel(statClub),perf=GBCareer.performance(state,statClub),selected=own.find(x=>x.clubId===statClub);
 const picker='<label>Statistik karier<select id="statClub">'+opts.map(([id,n])=>'<option value="'+E(id)+'" '+(id===statClub?'selected':'')+'>'+E(n)+'</option>').join('')+'</select></label>';
 const bio=footballBio([['Nama pemain',p.name],['Username',p.username?'@'+p.username:'Belum diisi'],['Kota',p.city||'Belum diisi'],['Posisi',m.position||'Belum diisi'],['Nomor punggung',m.jersey?'#'+m.jersey:'Belum diatur'],['Klub aktif',statClub?m.scope:own.length],...(selected?[['Peran di klub',roles[selected.role]||selected.role]]:[])]);
 const clubs=own.filter(x=>!statClub||x.clubId===statClub).map(x=>{const c=state.clubs.find(k=>k.id===x.clubId);return row(c.name,x.position+(x.jersey?' · #'+x.jersey:'')+' · '+(roles[x.role]||x.role),btn('Lihat klub','gotoClubProfile',x.clubId))}).join('')||empty('Belum ada klub aktif.');

 const complete=!(originalMode&&dashboardWritable()&&!feature('profileExists'));
 const milestones=GBCareer.milestones(perf),first=perf.matches.length>0,demo=state.demo===true;
 const history=first?footballSection('Lima pertandingan terakhir',footballHistory(perf)+(perf.matches.length>5?'<details class="gb-career-history" data-profile-disclosure="history"><summary>Lihat '+E(perf.matches.length-5)+' pertandingan lainnya</summary>'+footballHistory({matches:perf.matches.slice(5)},perf.matches.length-5,false)+'</details>':'')):'';
 const journey=footballSection('Perjalanan karier','<p class="gb-career-intro">'+E(first?(demo?'Contoh perjalanan dari data demo.':'Pencapaian pertama dalam catatan yang tersedia, bukan seluruh riwayat seumur hidup.'):(demo?'Contoh profil tanpa pertandingan selesai.':'Perjalanan Anda dimulai dari klub dan pertandingan resmi. Setiap laga yang selesai akan membangun catatan karier Anda.'))+'</p>'+(milestones.length?'<ol class="gb-career-timeline">'+milestones.map(([label,x])=>'<li><span class="gb-career-dot" aria-hidden="true"></span><div><strong>'+E(label)+'</strong><small>'+E([x.date,x.club,x.competition].filter(Boolean).join(' · '))+'</small></div><span class="gb-career-result">'+E(x.score)+'</span></li>').join('')+'</ol>':first?empty('Pertandingan tersedia, tetapi tanggal pencapaian belum dapat ditentukan.'):'<div class="gb-career-start"><strong>'+E(own.length?'Siap memulai perjalanan':'Mulai bersama klub')+'</strong><p>'+E(own.length?'Belum ada partisipasi pada pertandingan selesai. Riwayat dan pencapaian akan muncul setelah pertandingan resmi tercatat.':'Bergabung atau bangun klub untuk mulai mencatat perjalanan sepak bola Anda.')+'</p>'+btn(own.length?'Lihat jadwal':'Lihat tim',''+(own.length?'gotoSchedule':'gotoTeam'))+'</div>'));
 const group=(name,title,desc,content)=>'<section class="gb-career-chapter" data-career-chapter="'+name+'"><header><h2>'+E(title)+'</h2><p>'+E(desc)+'</p></header><div class="gb-career-content">'+content+'</div></section>';
 const hero=footballPlayerHero(m,availableSetting(complete?'Edit profil':'Lengkapi profil','profileEdit',dashboardWritable())+(feature('media')?btn('Ubah foto','profilePhoto'):''));
 const setup=complete?'':'<p class="gb-career-intro gb-career-setup">Isi nama, kota dan posisi untuk melengkapi identitas Anda.</p>';
 const publication=footballSection('Publikasi karier','<div class="actions">'+btn('Unduh poster karier','poster','',true)+btn('Buka Creative Studio',personalCreativeAllowed()?'personalCreativeStudio':'creativeDesignStudio')+btn('Buletin saya','myBulletin',statClub)+btn('Bagikan statistik','shareCareer')+btn('Bagikan profil pemain','sharePlayer')+'</div>');
 const ai=feature('creatorDrafts')&&aiControlAllowed()?card('Bantuan AI',integrationTile('ai-player')+integrationTile('ai-bulletin')+integrationTile('ai-poster')):'';
 const journeyChapter=group('journey','Jejak di lapangan',demo?'Data contoh · ruang demo.':'Riwayat dari klub aktif dalam cakupan akses Anda.',journey+footballSection('Klub aktif',clubs)+(suspendedHistoryAvailable()?footballSection('Histori klub ditangguhkan',btn('Lihat histori klub','suspendedHistory')):'')+history);
 const performanceChapter=group('performance','Perkembangan performa','Statistik mengikuti pertandingan yang telah selesai.',footballSection('Performa karier',first?footballStats(perf.totals,perf.cleanSheets)+empty('Dihitung dari partisipasi dan kejadian yang tercatat pada pertandingan selesai.'):empty('Statistik akan berkembang setelah Anda mengikuti pertandingan selesai.'))+(first?playerPerformancePanel(perf)+GBProPerformance.playerHtml(perf):footballSection('Indikator performa',empty('Belum ada pertandingan untuk menghitung indikator.'))));
 const identityChapter=group('identity','Identitas pemain','Lengkapi informasi pribadi dan kemampuan yang tercatat.',footballSection('Biodata pemain',bio)+playerBioPanel(p,perf)+socialPanel(p.social,true,'player'));
 const publicationChapter=group('publication','Bagikan perjalanan','Buat dan bagikan materi karier dari data Anda.',publication+ai+(feature('openMabar')?card('Karier Open Mabar',empty('Main '+(state.guestStats?.main||0)+' · Gol '+(state.guestStats?.goals||0)+' · Assist '+(state.guestStats?.assists||0)+' · Save '+(state.guestStats?.saves||0)+' · MOTM '+(state.guestStats?.motm||0))+btn('Pengajuan saya','guestBrowse')):''));
 return '<h1>Profil</h1><div class="gb-career-profile">'+hero+setup+'<div class="gb-career-scope">'+picker+(statClub||cid&&mine()?btn('Lihat profil klub','gotoClubProfile',statClub||cid):'')+'</div>'+
 (first?journeyChapter+performanceChapter+identityChapter+publicationChapter:identityChapter+journeyChapter+publicationChapter+performanceChapter)+
 '<details class="gb-career-account" data-profile-disclosure="account"><summary>Pengaturan akun & layanan</summary><div class="gb-career-content">'+planCard()+card('Privasi & data pribadi',empty('Unduh profil dan ringkasan keanggotaan milik Anda. File ini bukan backup seluruh akun atau klub.')+btn('Unduh profil saya','exportProfile'))+card('Preferensi tampilan','<div class="gb-theme-setting"><div><strong>Mode gelap</strong><p>Gunakan tampilan soft black. Pilihan tersimpan di perangkat ini.</p></div><button type="button" id="gbThemeToggle" aria-label="Mode gelap" aria-pressed="'+String(document.documentElement.dataset.theme==='dark')+'">'+(document.documentElement.dataset.theme==='dark'?'Aktif':'Nonaktif')+'</button></div>')+card('Akun','<div class="actions"><a class="share-link" href="./">Lihat halaman utama</a>'+adminWorkspaceLink()+btn('Keluar akun','signout')+'</div>')+'</div></details></div>';
}
let lastProfileRenderKey='';
function render(){if(!state)return;syncAgendaHistory();clearInterval(inlineClockTick);inlineClockTick=null;if($('dialog')?.classList.contains('gb-admin-inline')){if($('dialog').open)$('dialog').close();undockAdmin()}const profileKey=JSON.stringify([state.profile?.uid,state.demo===true,cid]),profileOpen=tab==='profile'&&$('screen').dataset.page==='profile'&&lastProfileRenderKey===profileKey?[...$('screen').querySelectorAll('[data-profile-disclosure][open]')].map(el=>el.dataset.profileDisclosure):[];lastProfileRenderKey=tab==='profile'?profileKey:'';const previous=$('screen').querySelector('.gb-club-page');const opened=tab==='team'&&clubSection==='overview'&&previous?.dataset.clubProfile===cid?[...previous.querySelectorAll('[data-club-panel][open]')].map(el=>el.dataset.clubPanel):[];if(!workspaceRouteAllowed(tab)){tab=routeFallback(tab);history.replaceState(null,'','#'+tab);clubSetupDraft=null;clubSetupRequest=null}document.body.classList.toggle('gb-setup-mode',tab==='club-setup');syncCreatorNav();if(tab==='club-setup'){renderClubSetup();return}const pages={home,team,schedule,profile,creator:creatorManage,members:creatorMembers,league:creatorLeague,creative:creatorCreative,business:businessPage,finance:creatorFinance,settings:creatorSettings,platform:platformPage};$('screen').dataset.page=tab;$('screen').innerHTML=(originalMode&&!state.originalWriteCandidate?'<aside class="workflow-note" role="status"><strong>Mode lihat</strong> · '+(feature('jerseyAssets')?'Data pertandingan dapat dilihat. Pengurus tetap dapat mengelola jersey.':'Perubahan data tidak tersedia dalam mode ini.')+'</aside>':'')+(tab==='platform'?'<div class="workspace-context"><span>Pengelola platform</span><span class="workspace-role">Super Admin</span></div>':cid&&mine()?'<div class="workspace-context"><span>'+E(club().name)+'</span><span class="workspace-role">'+E(roles[mine().role]||mine().role)+'</span></div>':'<div class="workspace-context"><span>'+(starterWorkspace()?'Ruang klub':'Ruang pemain')+'</span><span class="workspace-role">'+(starterWorkspace()?'Persiapan':'Akun pribadi')+'</span></div>')+(privateSetupActive()?'<aside class="workflow-note" role="status"><strong>Persiapan privat</strong> · Klub asli Anda belum dipublikasikan. Undangan, pendaftaran dan transaksi resmi belum aktif.</aside>':'')+(feature('creatorDrafts')?pilotContext():(state.demo===true?'<aside class="demo-strip" role="status">RUANG DEMO CUAN HOKI · Semua data dan pemain fiktif. Tidak terhubung ke klub asli.</aside>':'')) +(['home','platform'].includes(tab)?'':ownerQuickAccess())+(previewRoute(tab)&&tab!=='creator'?starterModule(tab):pages[tab]())+(tab==='home'&&!dashboardActiveClub()&&!privateSetupActive()?ownerQuickAccess():'');if(tab==='team'){const service=$('screen').querySelector('.gb-club-hub .gb-club-service');if(service){for(const el of $('screen').querySelectorAll(':scope > .workflow-note,:scope > .gb-pilot-context,:scope > .demo-strip,:scope > .gb-owner-access')){if(el.matches('.workflow-note')&&originalMode){el.classList.add('gb-club-availability');el.textContent=state.originalWriteCandidate?'Sebagian fitur belum tersedia.':(feature('jerseyAssets')?'Edit data klub belum tersedia. Jersey tetap dapat dikelola.':'Perubahan data belum dapat disimpan.');}else if(el.matches('.gb-pilot-context,.demo-strip')){if(state.demo===true){const exit=el.querySelector('[data-a="pilotExitDemo"]');el.classList.add('gb-club-demo-compact');el.replaceChildren();const text=document.createElement('span');text.textContent='Data contoh.';el.append(text);if(exit)el.append(exit);}else{el.remove();continue}}service.append(el);}if(!service.childElementCount)service.hidden=true;}}for(const el of $('screen').querySelectorAll('[data-profile-disclosure]'))if(profileOpen.includes(el.dataset.profileDisclosure))el.open=true;for(const el of $('screen').querySelectorAll('[data-club-panel]'))if(opened.includes(el.dataset.clubPanel))el.open=true;const attendance=$('gbMatchdayAttendance');if(attendance&&inlineAttendanceActive(attendance.dataset.dayId))bindAttendance(attendance.dataset.dayId,attendance,true);bindInlineFixtureClocks();if(tab==='creative')bindCreativeMaker();hydrateMedia();hydrateSquadPortraits($('screen'));hydrateJerseys();hydrateClubCover();hydrateNavPhoto();if(feature('dynamicCms'))hydrateCms();if(tab==='platform'&&$('gbPlatformControl')&&canonicalPlatformAllowed()){const scope=state,root=$('gbPlatformControl');window.GBPlatformControl?.mount(root,{connected:window.GASBOLA_SUPABASE_PREVIEW?.originalPlatformConsoleCandidate===true&&dashboardWritable(),services:adminSections.filter(([id])=>id==='integrationControlOpen'?feature('integrationControl'):aiControlAllowed()),openService:id=>action(id,'',null),leaveService:leaveAdminService,current:()=>state===scope&&tab==='platform'&&canonicalPlatformAllowed()&&!leaving&&root.isConnected,invoke:input=>window.GasbolaOriginalEntry.platformControl(input)})}for(const b of $('nav').querySelectorAll('button'))b.setAttribute('aria-current',b.dataset.tab===tab?'page':'false')}
function action(a,id,button){if(originalMode&&['cycle','pay','addDue','expense','income','reverseDue','reverseInstallment','reverseExpense','reverseIncome'].includes(a)&&!financeWritable()){notice('Pembukuan belum tersedia untuk penyimpanan pada akun ini.');return}if($('gbMatchdayAttendance')?.hasAttribute('data-attendance-saving')){notice('Kehadiran sedang disimpan.');return}if(originalMode&&!state?.originalWriteCandidate&&a==='request'){notice(error(Error('MIGRATION_READ_ONLY')));return}if(originalMode&&['startPrivateSetup','pilotBilling','studioText','visualBrief','privateLibrary'].includes(a)){notice(error(Error('MIGRATION_READ_ONLY')));return}switch(a){case 'canonicalCommerceOpen':canonicalCommercePanel().catch(e=>notice(error(e)));break;case 'businessFinanceReportOpen':businessFinanceReportPanel();break;case 'suspendedHistory':suspendedHistoryPanel();break;case 'creativeArchive':creativeArchivePanel(id);break;case 'guidedServiceOpen':guidedServiceOpen(id).catch(e=>notice(error(e)));break;case 'creativeDocumentOpen':creativeDocumentOpen(id);break;case 'sportingServiceOpen':sportingServiceOpen(id);break;case 'playerPhotoPrepare':professionalPhotoOpen();break;case 'localPlayerPhotoOpen':localPlayerPhotoOpen();break;case 'jerseyServiceOpen':jerseyServiceOpen().catch(e=>notice(error(e)));break;case 'personalCreativeStudio':creativeDesignStudio(id||'player',true);break;case 'creativeDesignStudio':creativeDesignStudio(id||'player');break;case 'integrationControlOpen':integrationControlPanel().catch(e=>notice(error(e)));break;case 'integrationControlEdit':integrationControlEdit(id);break;case 'aiGatewayOpen':aiGatewayPanel().catch(e=>notice(error(e)));break;case 'aiCanonicalPreviewOpen':aiCanonicalPreviewPanel().catch(e=>notice(error(e)));break;case 'aiDefaultSetupApply':applyAIDefaultSetup().catch(e=>notice(error(e)));break;case 'aiProductionOpen':aiProductionPanel(id).catch(e=>notice(error(e)));break;case 'aiGatewayProviderCheck':aiGatewayPanel(true).catch(e=>notice(error(e)));break;case 'aiEntitlementAdminOpen':aiEntitlementAdminPanel();break;case 'aiCreditOpen':aiCreditPanel().catch(e=>notice(error(e)));break;case 'aiCreditGrant':aiCreditEdit('CREDIT_GRANT');break;case 'aiCreditPrice':aiCreditEdit('CREDIT_PRICE',id);break;case 'aiBillingOpen':aiBillingPanel().catch(e=>notice(error(e)));break;case 'aiBillingDate':{const day=$('body').querySelector('[name=billingDay]')?.value;if(day)aiBillingPanel(day).catch(e=>notice(error(e)));break;}case 'aiBillingRecord':aiBillingRecord(id);break;case 'aiMediaControl':aiMediaControlPanel().catch(e=>notice(error(e)));break;case 'aiMediaGlobal':aiMediaEdit('MEDIA_GLOBAL');break;case 'aiMediaTask':aiMediaEdit('MEDIA_TASK',id);break;case 'aiMediaDisable':aiMediaEdit('MEDIA_DISABLE');break;case 'aiGatewayGlobal':aiGatewayEdit('GLOBAL');break;case 'aiGatewayTask':aiGatewayEdit('TASK',id);break;case 'aiGatewayDisable':aiGatewayEdit('DISABLE');break;case 'originalPlatformEdit':{if(!originalMode||!state.platform||!feature('originalPlatformClubManagement'))throw Error('FORBIDDEN');const c=state.adminClubs.find(x=>x.id===id);if(!c)throw Error('FORBIDDEN');configForm('Edit identitas klub',field('Nama klub','name',c.name)+field('Kota','city',c.city)+field('Lapangan','venue',c.venue)+field('Alasan','reason','','text','minlength="3" maxlength="180"'),(v,_,r)=>mutate('platform.club.edit',{clubId:id,...v},r));break}case 'originalPlatformStatus':{if(!originalMode||!state.platform||!feature('originalPlatformClubManagement'))throw Error('FORBIDDEN');const c=state.adminClubs.find(x=>x.id===id);if(!c||!['APPROVED','SUSPENDED'].includes(c.status))throw Error('FORBIDDEN');const active=c.status==='SUSPENDED';modal(active?'Aktifkan kembali klub':'Tangguhkan klub',empty(active?'Akses klub dipulihkan.':'Akses operasional klub dihentikan; riwayat tidak dihapus.')+field('Alasan','reason','','text','minlength="3" maxlength="180"'),(v,_,r)=>mutate('platform.club.status',{clubId:id,active,reason:v.reason},r));break}case 'ownerModules':ownerModules();break;case 'studioText':studioPanel();break;case 'privateLibrary':privateLibraryPanel();break;case 'visualBrief':visualBriefPanel();break;case 'pilotIntegration':integrationPanel(id);break;case 'manualAnnouncement':manualAnnouncementPanel();break;case 'closeIntegration':$('dialog').close();break;case 'pilotExitDemo':if(state.demo!==true)throw Error('FORBIDDEN');if(originalMode){signout(true);break}openPanel('Masuk ke akun asli',empty('Keluar dari ruang demo, lalu masuk menggunakan akun Google Anda sendiri. Data simulasi tidak akan disalin.')+btn('Keluar dari demo','signout','',true));break;case 'pilotBilling':if(!can('OWNER','TREASURER')||privateSetupActive())throw Error('FORBIDDEN');openPanel('Buat tagihan / event',empty('Buat periode iuran atau rencanakan kegiatan. Tagihan dan penerimaan dicatat terpisah; tidak ada pembayaran otomatis.')+btn('Buat periode iuran','cycle','',true)+(can('OWNER')?btn('Buat agenda','chooseScheduleMode'):'')+btn('Buka kas & iuran','businessFinance'));break;case 'startPrivateSetup':{const own=pendingOwned();if(!feature('privateCreatorSetup')||!own||own.clubId!==id)throw Error('FORBIDDEN');const go=()=>{cid=id;resetClubUI();mediaEpoch++;mediaCache.clear();mediaInflight.clear();change('creator')};if(state.clubs.find(c=>c.id===id)?.privateSetup===true)go();else mutate('club.setup.enable',{clubId:id}).then(ok=>{if(ok)go()});break}case 'shareExternal':{const d=find('days',id),x=d?.externalResult;if(!x||d.clubId!==cid)throw Error('FORBIDDEN');shareText('Bagikan skor',[club().name+' '+x.scoreFor+' : '+x.scoreAgainst+' '+d.external.opponent,d.date+' · '+d.time+' WIB',d.venue,'Hasil final · GASBOLA'].join('\n'));break}case 'externalResult':externalResultEditor(id);break;case 'squadLogo':mediaEditor('SQUAD',id);break;case 'sessionAward':chooseSessionAward(id);break;case 'seasonMeta':case 'seasonCancel':case 'seasonArchive':case 'seasonUnarchive':case 'seasonClearPlan':seasonLifecycleEditor(a,id);break;case 'prepareCompetition':preparationEditor(id);break;case 'draftFormation':draftFormationEditor(id);break;case 'draftFormationClear':draftFormationClear(id);break;case 'creatorRoute':if(!workspaceRouteAllowed(id))throw Error('FORBIDDEN');change(id);break;case 'businessCenter':businessCenter();break;case 'businessEdit':businessEditor();break;case 'businessOffer':businessOfferPanel(id);break;case 'sponsorProposal':sponsorProposal();break;case 'businessExport':businessExport(id);break;case 'revenueOfferCategory':if(!['MERCHANDISE','ACADEMY','VENUE'].includes(id))throw Error('INVALID_INPUT');revenueOfferEditor('',id);break;case 'revenueOfferEdit':revenueOfferEditor(id);break;case 'revenuePublish':revenueStatus(id,'activate');break;case 'revenueArchive':revenueStatus(id,'archive');break;case 'revenueOrder':revenueOrder(id);break;case 'revenueInvoice':revenueInvoice(id);break;case 'revenueCancel':revenueCancel(id);break;case 'businessShareMabar':businessShareMabar(id);break;case 'businessShareResult':if(!routeAllowed('business')||privateSetupActive()||!scoped('comps').some(c=>c.id===id&&c.fixtures.some(f=>f.status==='FINISHED')))throw Error('FORBIDDEN');shareCompetition(id);break;case 'businessOfferEdit':businessOfferEdit(id);break;case 'commercialDetailsOpen':commercialDetailsPanel(id).catch(e=>notice(error(e)));break;case 'businessOfferRemove':businessOfferRemove(id);break;case 'businessOfferPreview':businessOfferPreview(id);break;case 'businessPaymentPlan':businessPaymentPlan();break;case 'businessFinance':if(!routeAllowed('finance'))throw Error('FORBIDDEN');change('finance');break;case 'careerDefaults':if(!feature('creatorDrafts')||!can('OWNER'))throw Error('FORBIDDEN');configForm('Aturan statistik karier',empty('Berlaku sebagai pilihan bawaan saat finalisasi laga berikutnya. Hasil yang sudah tersimpan tidak berubah.')+careerCountingFields(club().careerDefaults),(p,_,r)=>mutate('club.careerDefaults',{counting:careerCountingPayload(p).careerCounting},r));break;case 'chooseScheduleMode':if(!can('OWNER','MATCH_ADMIN'))throw Error('FORBIDDEN');configPanel('Buat jadwal pertandingan baru',scheduleHeading('JADWAL & KUOTA RSVP','Pilih mode pertandingan','Siapkan agenda sebelum pemain mendaftar.')+'<div class="gb-mode-grid">'+btn('Internal Game','newDay','',true)+(feature('externalAgenda')?btn('Lawan Tim Lain','externalDay'):can('OWNER')&&feature('sparring')?btn('Lawan Tim Lain','sparring'):'')+'</div>'+empty('Internal Game: jadwal dan pembagian skuad dalam klub. Lawan Tim Lain: agenda melawan klub luar atau ajakan sparring; '+(feature('externalResults')?'hasil final dapat dicatat.':'skor eksternal belum terintegrasi.')+''));break;case 'previewClubSetup':if(!can('OWNER'))throw Error('FORBIDDEN');clubSection='overview';change('team');break;case 'recruitment':recruitmentPanel();break;case 'recruitPoster':recruitPoster();break;case 'historyFromHub':if(!can('OWNER','MATCH_ADMIN'))throw Error('FORBIDDEN');scheduleSection='history';scheduleCompetition='';matchdayFocus='';change('schedule');break;case 'exportProfile':exportMyProfile();break;case 'withdrawClub':case 'withdrawMember':{if(!feature('lifecycleCrud'))throw Error('ACTION_DENIED');const [clubId,memberId]=id.split('|'),m=state.myMemberships.find(x=>x.id===memberId&&x.clubId===clubId&&x.status==='PENDING');if(!m||((a==='withdrawClub')!==(m.role==='OWNER')))throw Error('FORBIDDEN');modal('Batalkan pengajuan',empty('Pengajuan akan ditutup. Riwayat tetap disimpan; Anda dapat mengajukan kembali.')+field('Alasan','reason','','text','minlength="3" maxlength="180"'),(p,_,r)=>mutate(a==='withdrawClub'?'club.withdraw':'member.withdraw',{...p,clubId,memberId},r));break}case 'withdrawRole':{if(!feature('lifecycleCrud')||!can('OWNER'))throw Error('FORBIDDEN');const q=state.requests.find(x=>x.id===id&&x.clubId===cid&&x.status==='PENDING');if(!q)throw Error('INVALID_STATE');modal('Batalkan pengajuan peran',empty('Peran anggota saat ini tidak berubah.')+field('Alasan','reason','','text','minlength="3" maxlength="180"'),(p,_,r)=>mutate('role.withdraw',{...p,clubId:q.clubId,roleRequestId:q.id},r));break}case 'playerSocial':socialEditor('player');break;case 'clubSocial':socialEditor('club');break;case 'squadPhotoSettings':squadPhotoSettings();break;case 'memberProfile':clubMemberProfile(id);break;case 'myBulletin':bulletin(true,id);break;case 'clubBulletin':bulletin(false,cid);break;case 'shareClub':shareClubComposer();break;case 'sharePlayer':{const p=state.profile,m=playerCardModel(statClub);if(!m)throw Error('FORBIDDEN');shareText('Bagikan profil pemain',[p.name,m.position,m.scope,...['Main','Gol','Assist','Save','Own goal','MOTM'].map((k,i)=>k+': '+m.stats[i]),'GASBOLA'].join('\n'),false,p.social||[]);break}case 'clubIdentityPoster':{const c=club(),s=GBCareer.clubSummary(state,cid);if(!c||!s)throw Error('FORBIDDEN');configPanel('Poster klub','<div id="editionImage"></div>');imageEditor($('editionImage'),{kind:'club',name:c.name,scope:sport[c.sport],city:c.city,kicker:'PROFIL KLUB',lines:[['Anggota',String(s.roster),''],['Laga selesai',String(s.finished),'']]},cid);break}case 'copyTeamId':copyTeamId(id,button);break;case 'clubPoster':poster(cid);break;case 'signout':signout();break;case 'notifications':if(!state||leaving)break;dashboardNotifications();break;case 'homeOwnDues':if(!dashboardActiveClub()||!mine())throw Error('FORBIDDEN');clubSection='finance';change('team');break;case 'viewClubJerseys':if(!cid||!mine())throw Error('FORBIDDEN');clubSection='overview';change('team');{const el=document.getElementById('gbClubJerseys');const panel=el?.closest('details');if(panel)panel.open=true;panel?.scrollIntoView({block:'start',behavior:'auto'});}break;case 'gotoClubProfile':{const target=id||cid;if(!target||!state.myMemberships.some(m=>m.clubId===target&&workspaceMembership(m)))throw Error('FORBIDDEN');if(target!==cid){action('pick',target);break}clubSection='overview';change('team');break;}case 'gotoProfile':change('profile');break;case 'homePoster':statClub='';poster();break;case 'homeShare':statClub='';action('shareCareer','');break;case 'tacticalBoard':window.GBTactics.open({sport:club()?.sport||'MINI_SOCCER',openPanel,saveCanvas,shareCanvas:(c,n)=>saveCanvas(c,n,true),roster:GBCareer.own(state,cid).length&&cid?approved():[]});break;case 'profilePhoto':mediaEditor('PROFILE','');break;case 'setClubGallery':setClubGallery(id);break;case 'clubLogo':mediaEditor('CLUB',cid);break;case 'clubCoverEditor':clubCoverEditor();break;

case 'externalDay':externalAgendaEditor();break;case 'editDay':{const d=find('days',id);if(originalMode&&Array.isArray(d.preparation?.matches)){openPanel('Kalender manual aktif',empty('Edit setiap laga dari kartu jadwal. Untuk mengubah konfigurasi agenda, kembalikan kalender ke otomatis terlebih dahulu.')+(manualSeasonAllowed(d)?btn('Kembali ke otomatis','manualSeasonReset','D|'+id):''));break}if(d.external){externalAgendaEditor(id);break}const editFormat=feature('competitionPreparation')&&feature('agendaConfiguration')&&(!originalMode||d.kind==='INTERNAL_MATCH');configForm('Edit jadwal',(editFormat?agendaPlayingFields(d)+'<p id="playingTarget" data-preserve-capacity class="matchday-estimate"></p>':'')+field('Tanggal','date',d.date,'date')+field('Jam','time',d.time,'time')+field('Lapangan','venue',d.venue)+field('Kuota hadir','capacity',d.capacity??100,'number','min="2" max="100"')+agendaSettings({...d,waitlistEnabled:d.waitlistEnabled===true}),(p,_,r)=>{const config=agendaPayload(p),plan=config.agendaPlan===undefined?d.agendaPlan:config.agendaPlan;const {playersPerTeam,...rest}=p;const prep=editFormat?editedAgendaPreparation(d,plan,playersPerTeam):{};if(prep===false||!confirmDraftLogoReduction(d,plan?.n||0))return false;return mutate('day.edit',{...rest,dayId:id,capacity:Number(p.capacity),...config,...prep},r)});break}
case 'squadPlanMenu':squadPlanMenu(id);break;case 'squadEditor':squadEditor(id);break;case 'editSquads':{const c=find('comps',id);if(!c||c.clubId!==cid||!can('OWNER','MATCH_ADMIN')||!dashboardWritable()||!c.fixtures.every(f=>fixtureEditable(f,c)))throw Error('SCHEDULE_LOCKED');configForm('Nama & jersey tim',c.teams.map((t,i)=>field('Nama tim '+(i+1),'n'+i,t.label)+field('Warna jersey','c'+i,t.color,'color')).join(''),(p,_,r)=>mutate('competition.teams',{compId:id,teams:c.teams.map((t,i)=>({id:t.id,label:p['n'+i],color:p['c'+i]}))},r));break}
case 'removeFixture':fixtureRemove(id);break;case 'addFixture':fixtureEditor(id,true);break;case 'editFixture':fixtureEditor(id);break;case 'swapFixture':{const [c,f]=getFixture(id);if(!can('OWNER','MATCH_ADMIN')||!dashboardWritable()||!feature('fixtureEditing')||!fixtureEditable(f,c))throw Error('SCHEDULE_LOCKED');const opts=c.fixtures.filter(x=>x.id!==f.id&&fixtureEditable(x,c)&&x.date>=today()).map(x=>[x.id,x.date+' '+x.time+' · '+c.teams.find(t=>t.id===x.home).label+' vs '+c.teams.find(t=>t.id===x.away).label]);if(!opts.length){notice('Tidak ada laga yang dapat ditukar.');break}modal('Tukar jadwal laga',select('Tukar dengan','otherId',opts),(p,_,r)=>mutate('competition.swap',{compId:c.id,fixtureId:f.id,otherId:p.otherId},r));break}
case 'sparring':{const is=can('OWNER'),s=state.sparring||[];openPanel('Cari lawan sparring',(is?btn('Buat ajakan','sparringNew','',true):'')+(s.length?pageList(s.map(q=>card(q.hostName,empty(q.date+' · '+q.time+' WIB · '+q.venue)+empty(q.cost)+(q.caption?empty(q.caption):'')+empty(q.status==='OPEN'?'Mencari lawan':q.status==='PENDING_ACC'?'Menunggu persetujuan':q.status==='APPROVED'?'Disetujui: '+q.challengerName:q.status==='REJECTED'?'Ditolak':'Dibatalkan')+(is&&q.status==='OPEN'&&q.hostClubId!==cid?btn('Ajukan sparring','sparringChallenge',q.id,true):'')+(is&&q.hostClubId===cid&&q.status==='PENDING_ACC'?'<div class="actions">'+btn('Setujui '+q.challengerName,'sparringAccept',q.id,true)+btn('Tolak','sparringReject',q.id)+'</div>':'')+(is&&q.hostClubId===cid&&['OPEN','PENDING_ACC'].includes(q.status)?btn('Tutup ajakan','sparringCancel',q.id):'')))):empty('Belum ada ajakan sparring.')));break}
case 'sparringNew':{if($('dialog').open)$('dialog').close();configForm('Buat ajakan sparring',field('Tanggal','date',today(),'date')+field('Jam','time','19:00','time')+field('Lapangan','venue',club().venue)+field('Skema biaya','cost','Patungan lapangan')+'<label>Catatan<textarea name="caption" maxlength="180"></textarea></label>',(p,_,r)=>mutate('sparring.create',p,r));break}
case 'sparringChallenge':case 'sparringAccept':case 'sparringReject':case 'sparringCancel':{const aMap={sparringChallenge:'sparring.challenge',sparringAccept:'sparring.review',sparringReject:'sparring.review',sparringCancel:'sparring.cancel'};if(confirm('Konfirmasi tindakan sparring ini?'))mutate(aMap[a],{sparringId:id,approve:a==='sparringAccept'}).then(ok=>{if(ok)$('dialog').close()});break}

case 'pitch':pitchPanel(id);break;case 'pitchReset':pitchPanel(id,true);break;case 'pitchCommit':{const [compId,teamId]=id.split('|'),c=find('comps',compId),t=c?.teams.find(x=>x.id===teamId),scope=formationBoardScope;if(!officialFormationAllowed(c)||!t||scope?.club!==cid||scope.id!==id||scope.rev!==state.rev||scope.actor!==state.profile?.uid||boardPoints.length!==t.players.length||new Set(boardPoints.map(x=>x.id)).size!==t.players.length||boardPoints.some(x=>!t.players.some(p=>p.id===x.id)))throw Error('STALE');const coord=n=>Math.max(5,Math.min(95,Math.round(n)));mutate(originalMode?'competition.formation':'formation.save',{compId,teamId,points:boardPoints.map(m=>({id:m.id,x:coord(m.x),y:coord(m.y)}))}).then(ok=>{if(ok&&$('dialog').open&&formationBoardScope===scope)$('dialog').close()});break}
case 'rosterDirectAdd':rosterDirectAdd();break;case 'rosterRename':rosterRename(id);break;case 'rosterOff':case 'rosterOn':rosterStatus(id,a==='rosterOn');break;case 'memberOff':case 'memberOn':{const active=a==='memberOn';modal(active?'Aktifkan kembali anggota':'Nonaktifkan anggota',empty(active?'Akses kembali sebagai pemain. Jadwal lama tidak diubah.':'Akses klub dicabut. Kehadiran mendatang yang masih terbuka dilepas; hasil laga, absensi terkunci dan kas tetap tersimpan. Jadwal terkunci harus diselesaikan dahulu.')+field('Alasan','reason','','text','minlength="3" maxlength="180"'),(p,_,r)=>mutate('member.status',{memberId:id,active,reason:p.reason},r));break}
case 'reverseInstallment':{
 const scope=cid,actor=state.profile?.uid;financeGuard(scope,actor);
 const item=financeTarget('cash',id);
 if(!originalMode||!feature('clubOps')||item.entryKind!=='DUES_PAYMENT'||!item.dueId)throw Error('INVALID_STATE');
 modal('Koreksi setoran',empty(mname(item.memberId)+' · '+money(item.amount)+' · '+(item.at||'').slice(0,10)+'. Hanya setoran ini yang dibatalkan.')+field('Alasan koreksi','reason','','text','minlength="3" maxlength="160"'),(p,_,r)=>{
  financeGuard(scope,actor);const current=financeTarget('cash',id,item.cycleId);
  if(current.dueId!==item.dueId||scoped('cash').some(x=>x.reversalOf===id))throw Error('STALE');
  if(current.amount>financeBalance())throw Error('INSUFFICIENT_CASH');
  return mutate('due.reverse',{dueId:item.dueId,entryId:id,reason:financeReason(p.reason)},r)
 });break;
}
case 'reverseDue':{const scope=cid,actor=state.profile?.uid;financeGuard(scope,actor);const d=financeTarget('dues',id);if(!feature('clubOps')||!d.paid||d.amount<=0)throw Error('INVALID_STATE');modal('Koreksi iuran',empty(mname(d.memberId)+' · '+money(d.amount)+'. Catatan asli tetap tersimpan; iuran kembali belum lunas.')+field('Alasan koreksi','reason','','text','minlength="3" maxlength="160"'),(p,_,r)=>{financeGuard(scope,actor);const current=financeTarget('dues',id,d.cycleId);if(!feature('clubOps')||!current.paid||current.amount!==d.amount)throw Error('INVALID_STATE');if(originalMode&&current.amount>financeBalance())throw Error('INSUFFICIENT_CASH');return mutate('due.reverse',{dueId:id,reason:financeReason(p.reason)},r)});break;}
case 'reverseExpense':case 'reverseIncome':{const scope=cid,actor=state.profile?.uid,isIncome=a==='reverseIncome';financeGuard(scope,actor);const valid=x=>feature('clubOps')&&!x.dueId&&!x.reversalOf&&!scoped('cash').some(y=>y.reversalOf===x.id)&&(isIncome?originalMode&&x.type==='IN'&&x.entryKind==='MANUAL_INCOME':x.type==='OUT'&&(!x.entryKind||x.entryKind==='EXPENSE'));const x=financeTarget('cash',id);if(!valid(x))throw Error('INVALID_STATE');modal(isIncome?'Koreksi pemasukan':'Koreksi pengeluaran',empty(x.title+' · '+money(x.amount)+'. Catatan asli tetap tersimpan; jurnal pembalik akan dibuat.')+field('Alasan koreksi','reason','','text','minlength="3" maxlength="160"'),(p,_,r)=>{financeGuard(scope,actor);const current=financeTarget('cash',id,x.cycleId);if(!valid(current)||current.amount!==x.amount)throw Error('INVALID_STATE');if(isIncome&&current.amount>financeBalance())throw Error('INSUFFICIENT_CASH');return mutate(isIncome?'cash.reverseIncome':'cash.reverseExpense',{cashId:id,reason:financeReason(p.reason)},r)});break;}
case 'reopenMatch':{const [c,f]=getFixture(id);modal('Koreksi hasil pertandingan','<p>Hasil sementara dikeluarkan dari statistik sampai diselesaikan kembali.</p>'+field('Alasan koreksi','reason','','text','minlength="3" maxlength="180"'),(p,_,r)=>mutate('match.reopen',{compId:c.id,fixtureId:f.id,...p},r));break}
case 'pitchSave':pitchSave(id);break;case 'pitchShare':pitchSave(id,true);break;case 'clock':clockPanel(id);break;
case 'clockRefresh':load().then(()=>{if(state)clockPanel(id)});break;
case 'clockStart':case 'clockPause':case 'clockReset':{const [c,f]=getFixture(id);if(!can('OWNER','MATCH_ADMIN')||!dashboardWritable()||f.status!=='SCHEDULED')throw Error('FORBIDDEN');if(feature('sharedClock')){mutate('match.clock',{compId:c.id,fixtureId:f.id,command:{clockStart:'START',clockPause:'PAUSE',clockReset:'RESET'}[a]}).then(ok=>{if(ok&&$('dialog').open)clockPanel(id)});break}const k=clocks.get(id);if(a==='clockStart'&&!k.end&&k.left>0)k.end=Date.now()+k.left;else if(a==='clockPause'){k.left=remaining(k);k.end=0}else if(a==='clockReset'){k.left=k.initial;k.end=0}break}
case 'poster':poster();break;case 'shareInvite':shareInvite();break;case 'shareAgenda':shareAgenda(id);break;case 'shareMatch':shareMatch(id);break;
case 'shareCareer':shareAttributes();break;
case 'shareCareerText':{const s=careerStats(statClub);shareText('Bagikan statistik',state.profile.name+' • GASBOLA\n'+['Main','Gol','Assist','Save','Own goal','MOTM'].map((k,i)=>k+': '+s[i]).join('\n'),false,state.profile.social||[]);break}
case 'copyShare':navigator.clipboard.writeText($('shareText').value).then(()=>notice('Teks disalin')).catch(()=>{const x=$('shareText');x.select();notice('Salin teks yang dipilih.')});break;
case 'pick':if(!state.myMemberships.some(m=>m.clubId===id&&workspaceMembership(m)))throw Error('FORBIDDEN');if(cid!==id){mediaEpoch++;mediaCache.clear();mediaInflight.clear();clocks.clear()}cid=id;resetClubUI();change('team');break;case 'clubAdmission':{if(!feature('originalOnboarding')||!can('OWNER'))throw Error('FORBIDDEN');const current=club().settings?.admission||'CLOSED',scope=cid,choices=[['OPEN','Terbuka untuk pengajuan'],...(feature('originalInvite')?[['INVITE','Hanya melalui undangan']]:[]),['CLOSED','Ditutup']];configForm('Pendaftaran anggota',select('Status pendaftaran','mode',choices,choices.some(x=>x[0]===current)?current:'CLOSED')+empty('Pengajuan anggota tetap memerlukan persetujuan pengurus. Menutup pendaftaran membatalkan kode undangan aktif.'),async(p,_,r)=>{if(cid!==scope||!can('OWNER'))throw Error('FORBIDDEN');if(p.mode==='INVITE'){if(!feature('originalInvite'))throw Error('FORBIDDEN');if(!confirm('Terbitkan kode undangan baru? Kode lama, jika ada, tidak berlaku lagi.'))return false;const ok=await mutate('club.invite.rotate',{mode:'INVITE'},r);if(ok)setTimeout(()=>{if(!leaving&&cid===scope&&club()?.inviteCode&&!$('dialog').open)shareInvite();else if(!leaving&&cid===scope)notice('Kode diterbitkan. Jika kode tidak tersedia, terbitkan ulang melalui Pengaturan.')},0);return ok}if(p.mode==='CLOSED'&&current!=='CLOSED'&&!confirm('Tutup pendaftaran dan batalkan kode undangan aktif?'))return false;return mutate('club.admission',{mode:p.mode},r)});break;}case 'clubSettings':clubSettingsEditor();break;case 'rotateInvite':if((originalMode?!feature('originalInvite'):!feature('clubSettings'))||!can('OWNER'))throw Error('FORBIDDEN');if(confirm('Ganti kode undangan? Tautan dan kode lama tidak berlaku untuk pengajuan baru.')){if(originalMode)issueInvite();else mutate('club.invite.rotate')}break;case 'clubCms':clubCms();break;case 'cmsOpen':if(!clubAdminAllowed())throw Error('FORBIDDEN');if(privateSetupActive()){change('creator');break}clubSection='manage';change('team');break;case 'openSeasonList':if(!scoped('seasons').some(q=>q.id===id))throw Error('NOT_FOUND');seasonSelection=id;clubSection='season';change('team');break;case 'cmsLeague':if(!can('OWNER','MATCH_ADMIN'))throw Error('FORBIDDEN');matchdayFocus='';scheduleSection='league';scheduleCompetition='';change('schedule');break;case 'clubSection':if(['overview','members','season','finance','memberships'].includes(id)||id==='manage'&&clubAdminAllowed()||id==='catalog'&&!!revenueCatalog()){clubSection=id;render()}break;case 'memberFilter':if(['ALL','PENDING','APPROVED','INACTIVE','REJECTED'].includes(id)){memberFilter=id;render()}break;case 'dueFilter':if(['ALL','UNPAID','PAID','FREE'].includes(id)){dueFilter=id;render()}break;case 'matchdayFocus':{const d=scoped('days').find(d=>d.id===id);if(!d||d.archivedAt)throw Error('NOT_FOUND');matchdayFocus=id;matchdayPanel='auto';scheduleSection=archivedAgenda(d)?'history':'active';scheduleCompetition='';change('schedule');break;}case 'matchdaySettings':matchdaySettings(id);break;case 'matchdayPanel':if(!scoped('days').some(d=>d.id===matchdayFocus)||!['scores','teams','attendance','timeline'].includes(id))throw Error('FORBIDDEN');matchdayPanel=id;render();$('screen').querySelector('[data-a=matchdayPanel][aria-pressed=true]')?.focus({preventScroll:true});break;case 'matchdayResults':{const c=scoped('comps').find(x=>x.id===id&&x.dayId===matchdayFocus);if(!c)throw Error('FORBIDDEN');matchdayPanel='scores';render();const panel=Array.from($('screen').querySelectorAll('[data-gb-results]')).find(x=>x.dataset.gbResults===id);if(panel){panel.open=true;panel.querySelector('summary')?.focus({preventScroll:true});panel.scrollIntoView({block:'start'})}break}case 'matchdayBack':matchdayPanel='auto';matchdayFocus='';scheduleCompetition='';render();scrollTo(0,0);break;case 'scheduleSection':matchdayPanel='auto';matchdayFocus='';if(['active','league','history'].includes(id)||id==='archive'&&feature('agendaArchive')&&can('OWNER','MATCH_ADMIN')){scheduleSection=id;scheduleCompetition='';render();scrollTo(0,0)}break;case 'gotoSchedule':matchdayPanel='auto';matchdayFocus='';scheduleSection='active';scheduleCompetition='';change('schedule');break;case 'gotoTeam':change('team');break;case 'directory':directoryPanel();break;case 'joinSelected':{const v=$('joinClubSelect')?.value;if(!v){notice('Pilih klub terlebih dahulu.');break}action('join',v);break}case 'join':if(!availableClubs().some(c=>c.id===id)){notice('Klub tidak tersedia untuk pengajuan baru. Segarkan data.');break}if(feature('clubPlayerIdentity')){joinClubProfile(id);break}if(confirm('Ajukan bergabung ke '+state.directory.find(c=>c.id===id).name+'? Pengurus klub akan memeriksa permintaan Anda.'))mutate('club.join',{clubId:id}).then(ok=>{if(ok){if($('dialog').open)$('dialog').close();notice('Pengajuan dikirim. Menunggu persetujuan pengurus klub.')}});break;
case 'joinCode':joinForm();break;
case 'request':beginClubSetup(id);break;case 'cancelClubSetup':change(clubSetupOrigin);break;
case 'memberIdentity':{const [c,m]=id.split('|');memberIdentity(c,m);break}case 'clubGallery':clubGalleryPanel();break;case 'editClub':editClubProfile(cid);break;case 'editPendingClub':editClubProfile(id);break;
case 'platformVerification':if(!canonicalPlatformAllowed())throw Error('FORBIDDEN');window.GBPlatformControl?.go($('gbPlatformControl'),'verification');break;case 'platformRoute':case 'review':platformPanel();break;
case 'clubApprove':case 'clubReject':if(!state.platform)throw Error('FORBIDDEN');mutate('club.review',{clubId:id,approve:a==='clubApprove'}).then(ok=>{if(ok&&$('dialog').open)platformPanel()});break;case 'roleApprove':case 'roleReject':mutate('role.review',{roleRequestId:id,approve:a==='roleApprove'},feature('roleReviewTarget')?crypto.randomUUID():id).then(ok=>{if(ok&&$('dialog').open)platformPanel()});break;
case 'acceptMember':case 'rejectMember':mutate('member.review',{memberId:id,approve:a==='acceptMember'});break;
case 'role':configForm('Ajukan peran',empty('Penunjukan pengurus memerlukan persetujuan Super Admin GASBOLA. Peran lama tetap berlaku sampai disetujui.')+select('Peran','role',[['TREASURER','Bendahara'],['MATCH_ADMIN','Admin lapangan'],['MEMBER','Pemain']]),(p,_,r)=>mutate('role.request',{...p,memberId:id},r));break;
case 'playerBioEdit':playerBioEdit();break;case 'profileEdit':{const p=state.profile;configForm('Edit profil',(feature('clubPlayerIdentity')?empty('Posisi dan nomor di sini adalah preferensi awal. Ubah identitas setiap klub melalui halaman Tim.'): '')+field('Nama','name',p.name)+(feature('matchdayV2')?'<label>Username (opsional)<input name="username" value="'+E(p.username||'')+'" pattern="[a-zA-Z0-9_]{3,24}" maxlength="24"></label>':'')+'<label>Kota<input name="city" value="'+E(p.city||'')+'" maxlength="80"></label>'+profilePositionField('Posisi',p.position)+'<label>Nomor punggung (opsional)<input name="jersey" type="number" min="1" max="99" value="'+E(p.jersey??'')+'"></label>',async(p,_,r)=>{const ok=await mutate('profile.save',{...p,...(!p.username?{username:feature('lifecycleCrud')?null:undefined}:{}),jersey:p.jersey?Number(p.jersey):null},r);if(ok&&originalMode)setTimeout(()=>{if(!leaving&&!$('dialog').open)openPendingInvite()},0);return ok});break}
case 'newSeason':configForm('Buat season',field('Nama','name')+field('Mulai','start',today(),'date')+field('Berakhir','end',plusDate(today(),29),'date')+field('Kuota','cap',settingsDefaults().seasonCap,'number','min="2" max="100"')+registrationStartFields(),(p,_,r)=>mutate('season.create',{...p,cap:Number(p.cap),...(feature('creatorDrafts')?{registrationOpen:p.registrationOpen==='true'}:{})},r));break;
case 'editAdmission':{const q=find('seasons',id);configForm('Atur pendaftaran liga',admissionFields(q,q.end),(v,_,r)=>mutate('season.admission',{seasonId:id,admission:admissionPayload(v)},r));break}case 'seasonAdd':case 'seasonAbsent':case 'seasonReplace':case 'seasonRestore':seasonEdit(id,a);break;case 'leaveSeason':if(confirm('Batalkan pendaftaran? Slot Anda dapat diambil pemain lain.'))mutate('season.leave',{seasonId:id});break;case 'reopenSeason':mutate('season.reopen',{seasonId:id});break;case 'joinSeason':mutate('season.join',{seasonId:id});break;case 'closeSeason':if(confirm('Tutup pendaftaran season?'))mutate('season.close',{seasonId:id});break;
case 'newDay':if(!can('OWNER','MATCH_ADMIN'))throw Error('FORBIDDEN');configForm('Buat jadwal pertandingan baru',scheduleHeading('JADWAL & KUOTA RSVP','Internal Game',privateSetupActive()?'Simpan rencana privat. Pemain belum dapat mendaftar.':'Siapkan format, lokasi, kuota dan biaya. Pemain dapat mendaftar setelah jadwal disimpan.')+'<div class="gb-mode-grid">'+btn('Internal Game','newDay','',true)+(feature('externalAgenda')?btn('Lawan Tim Lain','externalDay'):can('OWNER')&&feature('sparring')?btn('Lawan Tim Lain','sparring'):'')+'</div>'+agendaPlayingFields()+'<p id="playingTarget" class="matchday-estimate"></p><h3>Waktu & tempat</h3>'+field('Tanggal','date',defaultAgendaDate(),'date')+field('Jam','time','19:00','time')+field('Lapangan','venue',club().venue)+'<h3>Peserta & biaya</h3>'+(feature('matchdayV2')?field('Kuota hadir','capacity',settingsDefaults().agendaCap,'number','min="2" max="100"'):'')+agendaSettings(settingsDefaults()),async(p,_,r)=>{const before=new Set(scoped('days').map(d=>d.id)),scope=cid;const config=agendaPayload(p),{playersPerTeam,...rest}=p;const ok=await mutate('day.create',{...rest,...(feature('matchdayV2')?{capacity:Number(p.capacity)}:{}),...config,...initialPreparation(p,config)},r);if(ok&&cid===scope){const added=scoped('days').filter(d=>!before.has(d.id));if(added.length===1){matchdayFocus=added[0].id;matchdayPanel='auto';scheduleSection='active';scheduleCompetition='';change('schedule')}}return ok});break;
case 'maybe':if(!originalMode)throw Error('FORBIDDEN');mutate('day.rsvp',{dayId:id,status:'MAYBE'});break;
case 'present':case 'absent':mutate('day.rsvp',{dayId:id,status:a==='present'?'PRESENT':'ABSENT'});break;

case 'spinReveal':spinReveal(id);break;
case 'guestBrowse':guestPanel();break;case 'guestManage':guestAdmin(id);break;
case 'guestApply':modal('Ikut Open Mabar',profilePositionField('Posisi bermain',state.profile.position),(p,_,r)=>mutate('guest.apply',{clubId:'',dayId:id,position:p.position},r));break;
case 'guestConfig':{const d=find('days',id);if(originalMode&&club()?.publicShowcase!==true){notice('Owner perlu mengizinkan publikasi profil klub terlebih dahulu.');break}configForm('Buka Open Mabar',field('Kuota tamu','cap',d.guestCap||Math.min(4,d.capacity??100),'number','min="1" max="'+(d.capacity??100)+'"')+field('Biaya / patungan','cost',d.guestCost||'Gratis')+'<label>Catatan (opsional)<textarea name="caption" maxlength="180">'+E(d.guestCaption||'')+'</textarea></label>',(p,_,r)=>mutate('guest.configure',{dayId:id,open:true,cap:Number(p.cap),cost:p.cost,caption:p.caption},r));break}
case 'guestClose':mutate('guest.configure',{dayId:id,open:false}).then(ok=>{if(ok&&$('dialog').open)guestAdmin(id)});break;
case 'guestAccept':case 'guestReject':case 'guestRemove':{const g=(state.guestRoster||[]).find(x=>x.id===id);if(confirm('Konfirmasi perubahan status pemain tamu?'))mutate(a==='guestRemove'?'guest.remove':'guest.review',{guestId:id,approve:a==='guestAccept'}).then(ok=>{if(ok&&$('dialog').open)guestAdmin(g.dayId)});break}
case 'guestWithdraw':if(confirm('Batalkan keikutsertaan Open Mabar?'))mutate('guest.withdraw',{clubId:'',guestId:id}).then(ok=>{if(ok&&$('dialog').open)guestPanel()});break;

case 'shareCompetition':shareCompetition(id);break;case 'matchdayRecap':matchdayRecapPoster(id);break;case 'matchdayShare':{const d=scoped('days').find(x=>x.id===id);if(!d||d.archivedAt||d.status==='CANCELLED'||privateSetupActive()||!matchdayRecapRows(d).length)throw Error('FORBIDDEN');shareText('Bagikan rekap kompetisi',matchdayRecapText(d));break}
case 'newLeague':leagueWizard();break;case 'editLeague':leagueWizard(id);break;case 'openOfficialCompetition':openOfficialCompetition(id);break;case 'publishAgendaPlan':{const q=scoped('days').find(x=>x.id===id);if(!originalMode||!q?.agendaPlan||!agendaCanDraw(q)||!dashboardWritable()||privateSetupActive()||!can('OWNER','MATCH_ADMIN'))throw Error('FORBIDDEN');const scope=cid;if(confirm('Tetapkan jadwal dan bagi pemain hadir menjadi tim resmi?'))mutate('competition.create',{dayId:id,seasonId:'',days:[{date:q.date,time:q.time}],venue:q.venue,...q.agendaPlan}).then(ok=>{if(ok&&cid===scope){const z=scoped('comps').find(c=>c.dayId===id);if(z)openOfficialCompetition(z.id)}});break}
case 'publishLeague':{const q=scoped('seasons').find(x=>x.id===id);if(!q?.leaguePlan||privateSetupActive()||!can('OWNER','MATCH_ADMIN'))throw Error('FORBIDDEN');const scope=cid;if(confirm('Tetapkan jadwal dan undi pemain terdaftar? Pendaftaran liga akan ditutup.'))mutate('competition.create',{seasonId:id,dayId:'',...q.leaguePlan}).then(ok=>{if(ok&&cid===scope){const z=scoped('comps').find(c=>c.seasonId===id);if(z)openOfficialCompetition(z.id)}});break}
case 'manualSeasonFixture':manualSeasonFixtureEditor(id);break;case 'manualSeasonSwap':manualSeasonFixtureEditor(id,'SWAP');break;case 'manualSeasonRemove':manualSeasonFixtureEditor(id,'REMOVE');break;case 'manualSeasonAdd':manualSeasonFixtureEditor(id,'ADD');break;case 'manualSeasonReset':manualSeasonFixtureEditor(id,'RESET');break;case 'prepareMatchFromCard':prepareMatchFromCard(id);break;
  case 'planWizardGo':{const [k,u,st]=String(id).split('|');if(!['S','D'].includes(k))throw Error('INVALID_STATE');planWizardPanel(k+'|'+u,st===''||st===undefined?undefined:Number(st));break}case 'finishSession':finishSessionPanel(id);break;case 'newComp':compWizard(id);break;
case 'bulkRoster':bulkRosterPanel(id);break;case 'rosterSeason':rosterSeasonPanel(id);break;case 'rosterSeasonSelect':rosterSeasonSelect(id);break;case 'rosterAdd':rosterAddPanel(id);break;case 'rosterPresent':rosterPresent(id);break;case 'adminAttendance':adminAttendance(id);break;case 'attendance':attendancePanel(id);break;
case 'dayClose':case 'dayReopen':mutate(a==='dayClose'?'day.close':'day.reopen',{dayId:id});break;
case 'dayArchive':case 'dayRestore':{const archive=a==='dayArchive';modal(archive?'Yakin hapus jadwal?':'Pulihkan ke riwayat',empty(archive?'Jadwal dipindahkan ke arsip. Absensi dan jejak audit tetap tersimpan; jadwal yang sudah memiliki pertandingan tidak dapat dihapus.':'Jadwal kembali ke riwayat dengan status dibatalkan, bukan pendaftaran aktif.')+field('Alasan','reason','','text','minlength="3" maxlength="180"'),async(p,_,r)=>{const ok=await mutate(archive?'day.archive':'day.restore',{dayId:id,reason:p.reason},r);if(ok){matchdayFocus='';scheduleSection=archive?'archive':'history';render()}return ok});if(archive)deleteConfirm();break}case 'dayCancel':modal('Batalkan jadwal',field('Alasan pembatalan','reason','','text','minlength="3" maxlength="180"'),(p,_,r)=>mutate('day.cancel',{dayId:id,...p},r));break;
case 'disciplinePolicy':disciplinePolicyPanel(id);break;case 'fixtureLineup':fixtureLineupPanel(id);break;case 'fixtureStarters':fixtureStartersPanel(id);break;case 'clearFixtureStarters':{const [c,f]=getFixture(id);if(!fixtureStartersAllowed(c,f)||!f.startingLineup)throw Error('FORBIDDEN');if(confirm('Batalkan susunan starter sebelum kickoff? Pilihan sebelumnya tetap tercatat di histori audit.'))mutate('match.starters',{compId:c.id,fixtureId:f.id,lineup:null});break;}case 'fixturePitch':fixturePitchPanel(id);break;case 'reservePanel':reservePanel(id);break;case 'reserveEdit':case 'reserveUndo':reserveEdit(id,a==='reserveUndo');break;case 'eventTeam':case 'event':matchActivity(id);break;case 'substitution':substitutionPanel(id);break;case 'editSubstitution':substitutionPanel(id,true);break;case 'dismissalReplacement':substitutionPanel(id,false,true);break;case 'editDismissalReplacement':substitutionPanel(id,true,true);break;case 'editEvent':matchActivity(id,true);break;case 'finish':finishMatchPanel(id);break
case 'void':{const [compId,fixtureId,eventId]=id.split('|');if(confirm('Batalkan aktivitas ini?'))mutate('match.void',{compId,fixtureId,eventId});break}
case 'cycle':{const scope=cid,actor=state.profile?.uid;financeGuard(scope,actor);configForm('Periode iuran',field('Mulai','start',today(),'date')+field('Berakhir','end',today(),'date')+field('Iuran (Rp)','fee',settingsDefaults().cycleFee,'number','min="0" max="10000000" step="1"')+settingsSelect('Kiper gratis','gkFree',settingsDefaults().gkFree,[['false','Tidak'],['true','Ya']]),(p,_,r)=>{financeGuard(scope,actor);return mutate('cycle.create',financeCyclePayload(p,scoped('cycles')),r)});break;}
case 'pay':{const scope=cid,actor=state.profile?.uid;financeGuard(scope,actor);const d=financeTarget('dues',id);if(d.paid||d.amount<=0)throw Error('DUE_ALREADY_PAID_OR_FREE');if(originalMode){
 const limit=dueRemaining(d),expectedPaid=d.paidAmount??0;
 modal('Catat pembayaran iuran',empty(mname(d.memberId)+' · Sisa '+money(limit)+'. Isi nominal yang sudah diterima, termasuk jika baru sebagian. Tidak ada transfer otomatis.')+
 field('Uang diterima (Rp)','amount',limit,'number','min="1" step="1" inputmode="numeric" max="'+limit+'"'),(p,_,r)=>{
  financeGuard(scope,actor);const current=financeTarget('dues',id,d.cycleId),amount=Number(p.amount);
  if(current.memberId!==d.memberId||dueRemaining(current)!==limit||(current.paidAmount??0)!==expectedPaid)throw Error('STALE');
  if(!Number.isSafeInteger(amount)||amount<1||amount>limit)throw Error('INVALID_INPUT');
  return mutate('due.pay',{dueId:id,paid:true,amount,expectedPaid},r)
 });break;
}if(confirm('Konfirmasi uang iuran '+mname(d.memberId)+' sebesar '+money(d.amount)+' sudah benar-benar diterima?')){financeGuard(scope,actor);const current=financeTarget('dues',id,d.cycleId);if(current.paid||current.amount!==d.amount||current.memberId!==d.memberId)throw Error('STALE');mutate('due.pay',{dueId:id,paid:true})}break;}
case 'addDue':{financeGuard(cid,state.profile?.uid);const cycle=selectedCycle(),m=approved().find(x=>x.id===id&&!x.playerOnly);if(!cycle||!m)throw Error('FORBIDDEN');if(scoped('dues').some(d=>d.cycleId===cycle.id&&d.memberId===id))throw Error('DUE_EXISTS');mutate('due.add',{cycleId:cycle.id,memberId:id});break;}
case 'income':case 'expense':{const scope=cid,actor=state.profile?.uid,isIncome=a==='income';financeGuard(scope,actor);if(isIncome&&!originalMode)throw Error('FORBIDDEN');financeTarget('cycles',id);const balance=financeBalance();modal(isIncome?'Catat pemasukan':'Catat pengeluaran',empty(isIncome?'Catat uang yang benar-benar sudah diterima, selain iuran anggota.':'Saldo kas seluruh periode: '+money(balance))+field(isIncome?'Sumber pemasukan':'Keperluan','title','','text','maxlength="180"')+field('Nominal (Rp)','amount','','number','min="1" max="10000000" step="1"'),(p,_,r)=>{financeGuard(scope,actor);financeTarget('cycles',id);return mutate(isIncome?'cash.income':'cash.expense',{...financeCashPayload(p,financeBalance(),isIncome||!originalMode),cycleId:id},r)});break;}}}
async function signout(switchAccount=false){if(leaving)return;if(tab==='platform'&&window.GBPlatformControl?.canLeave($('gbPlatformControl'))===false)return;if(!studioCanLeave())return;if(busy){notice('Tunggu hingga penyimpanan selesai sebelum keluar.');return}purgeRetiredMatchSimulation();leaving=true;if($('gbHeaderNotifications'))$('gbHeaderNotifications').hidden=true;const s=session();$('signout').disabled=true;$('signout').setAttribute('aria-label','Sedang keluar');$('signout').setAttribute('aria-busy','true');$('signout').title='Sedang keluar';let revoked=!s&&!originalMode;try{if(originalMode){await window.GasbolaOriginalEntry.logout();revoked=true}else if(s){const c=new AbortController(),t=setTimeout(()=>c.abort(),8000);try{if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint||''))throw Error('ENDPOINT');const r=await fetch(endpoint,{method:'POST',body:JSON.stringify({action:'session.logout',token:s.token}),headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',signal:c.signal});const x=await r.json();revoked=x.ok===true&&x.data?.revoked===true||x.ok===false&&['SESSION_INVALID','SESSION_EXPIRED'].includes(x.error)}finally{clearTimeout(t)}}}catch(e){}finally{sessionStorage.removeItem(key);sessionStorage.removeItem('gb.auth.pending.v1');sessionStorage.removeItem('gb.invite.v1');state=null;cid='';bulletinPhotos.clear();mediaEpoch++;mediaCache.clear();mediaInflight.clear();resetNavPhoto();clocks.clear();clearInterval(tickHandle);$('nav').hidden=true;if($('dialog').open)$('dialog').close();undockAdmin();$('screen').replaceChildren();$('body').replaceChildren();if(!revoked)sessionStorage.setItem('gb.logout.notice','Sesi perangkat dihapus. Pencabutan sesi server belum terkonfirmasi.');else sessionStorage.removeItem('gb.logout.notice');location.replace(originalMode?(switchAccount?'auth.html?switch=1':revoked?'auth.html':'auth.html?switch=1'):'./')}}
window.addEventListener('popstate',e=>{if(state&&!busy&&!leaving){const t=['home','team','schedule','profile','creator','members','league','creative','business','finance','settings','club-setup','platform'].includes(location.hash.slice(1))?location.hash.slice(1):'home';if(originalMode&&t==='schedule')restoreAgendaHistory(e.state);change(t,false)}});window.addEventListener('pageshow',e=>{if(e.persisted&&originalMode){location.reload();return}if(e.persisted&&!session()){state=null;$('screen').replaceChildren();$('nav').hidden=true;location.replace('./')}});
document.addEventListener('input',adminSearch);$('signout').onclick=()=>signout();$('close').onclick=()=>{if($('gbAttendanceChecklist')?.hasAttribute('data-attendance-saving')&&$('dialog').open)return;$('dialog').classList.contains('gb-config-page')?closeConfig():studioCanLeave()&&$('dialog').close()};$('dialog').addEventListener('cancel',e=>{if($('gbAttendanceChecklist')?.hasAttribute('data-attendance-saving')||!studioCanLeave())e.preventDefault()});window.addEventListener('beforeunload',e=>{if(window.GBPlatformControl?.hasPending($('gbPlatformControl'))||$('gbAttendanceChecklist')?.hasAttribute('data-attendance-saving')||$('dialog').open&&$('body').querySelector('.gb-layer-studio[data-unsaved=true],.gb-layer-studio[data-cloud-busy=true],form[data-admin-dirty=true]')){e.preventDefault();e.returnValue=''}});document.addEventListener('change',e=>{if(e.target.id==='statClub'){statClub=e.target.value;render()}else if(e.target.id==='activeClub'&&state.myMemberships.some(m=>m.clubId===e.target.value&&workspaceMembership(m))){if(!studioCanLeave()){e.target.value=cid;return}if($('dialog').open)$('dialog').close();$('body').replaceChildren();mediaEpoch++;mediaCache.clear();mediaInflight.clear();cid=e.target.value;resetClubUI();render()}else if(e.target.id==='cycleSelect'){cycleSelection=e.target.value;dueFilter='ALL';render()}else if(e.target.id==='seasonSelect'){seasonSelection=e.target.value;render()}else if(e.target.id==='scheduleCompetition'){scheduleCompetition=e.target.value;render()}});document.addEventListener('input',e=>{if(e.target.id==='memberSearch'){memberSearch=e.target.value;$('memberRows').innerHTML=memberRows()}});document.addEventListener('click',e=>{const b=e.target.closest('[data-tab],[data-a]');if(!b||busy||leaving)return;if((b.closest('.gb-admin-tabs')||$('dialog')?.classList.contains('gb-admin-inline')&&adminSections.some(([id])=>id===b.dataset.a))&&!adminCanLeave())return;if(b.dataset.tab)change(b.dataset.tab);else if(state)try{action(b.dataset.a,b.dataset.id,b)}catch(e){notice(error(e))}});load()})();