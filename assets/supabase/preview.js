'use strict';
(()=>{
const $=id=>document.getElementById(id),config=window.GASBOLA_SUPABASE_PREVIEW,apiFactory=window.GasbolaSupabase;
// Neither callback nor historical preview may initialize without the release policy and gate.
if(typeof window.GASBOLA_RELEASE_POLICY?.supabaseOnly!=='boolean'||typeof window.GASBOLA_RELEASE_GATE?.ready!=='function'){
 $('google').disabled=true;$('notice').textContent='Konfigurasi backend tidak tersedia. Coba muat ulang halaman.';return;
}
if(config?.authEntry===true&&apiFactory?.configValid(config,location.href)){
 const source=new URL(location.href),target=new URL('auth.html',location.href),workspace=window.GASBOLA_RELEASE_GATE?.ready(config)===true?'app.html?uat=original-write#home':'app.html?uat=original#home';
 const adminIntent=()=>{try{const t=Number(sessionStorage.getItem('gb.admin.intent'));return t>0&&Date.now()>=t&&Date.now()-t<1800000}catch{return false}};
 const fail=()=>{target.searchParams.set('error','login_failed');location.replace(target.href)};
 const finish=async()=>{
  if(source.searchParams.has('error')||source.searchParams.has('error_code')){fail();return}
  if(source.searchParams.get('recover')==='1'){target.searchParams.set('switch','1');location.replace(target.href);return}
  document.getElementById('login').hidden=true;document.getElementById('notice').textContent='Membuka GASBOLA…';
  try{
   if(!window.supabase)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';s.integrity='sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';s.crossOrigin='anonymous';s.onload=resolve;s.onerror=reject;document.head.append(s)});
   const adapter=apiFactory.create({sdk:window.supabase,config,url:location.href,storage:sessionStorage});
   const user=await adapter.signedIn();
   if(!user?.id||user.is_anonymous||!user.email_confirmed_at){fail();return}
   let destination=workspace;if(adminIntent()){try{sessionStorage.removeItem('gb.admin.intent')}catch{}destination=workspace.replace('#home','#platform')}location.replace(destination);
  }catch{fail()}
 };
 finish();return
}
// Historical preview is not a fallback for a missing canonical configuration.
if(window.GASBOLA_RELEASE_POLICY.supabaseOnly!==false||config?.authEntry===true){
 $('google').disabled=true;$('notice').textContent='Konfigurasi backend tidak tersedia. Coba muat ulang halaman.';return;
}
const migrationReadOnly=config?.migrationReadOnly===true;
const SDK='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
const errors={PREVIEW_NOT_CONFIGURED:'Konfigurasi uji belum diaktifkan. Aplikasi live tidak berubah.',SESSION_REQUIRED:'Masuk dengan Google untuk melanjutkan.',SESSION_CHANGED:'Sesi berubah. Muat ulang data Anda.',FORBIDDEN:'Anda tidak memiliki izin untuk tindakan ini.','42501':'Anda tidak memiliki izin untuk tindakan ini.','40001':'Data sudah berubah. Muat ulang sebelum mencoba lagi.',USERNAME_TAKEN:'Username sudah digunakan.',INVALID_INPUT:'Periksa kembali isian Anda.',PROFILE_REQUIRED:'Lengkapi profil terlebih dahulu.',REQUEST_EXISTS:'Pengajuan sudah tersedia.',ACCOUNT_ALREADY_LINKED:'Akun sudah memiliki identitas klub.',INVITE_INVALID:'Kode undangan tidak valid atau sudah dicabut.',CLAIM_INVALID:'Kode klaim tidak valid atau kedaluwarsa.'};
let api,user=null,profile=null,clubs=[],selected=null,merchantState=null,epoch=0,busy=false,loggingOut=false,checking=false,checkAgain=false;
const notice=t=>{$('notice').textContent=t},say=e=>notice(errors[e?.message]||'Permintaan belum berhasil. Periksa akses dan koneksi. Untuk mengulang kirim isian yang sama pada sesi ini.');
function field(form,name){return form.elements.namedItem(name)}
function str(form,name){return field(form,name).value.trim()}
function number(form,name){const v=str(form,name);return v===''?null:Number(v)}
function row(parent,title,detail){const el=document.createElement('div');el.className='record';const a=document.createElement('strong');a.textContent=title;const b=document.createElement('small');b.textContent=detail;el.append(a,b);parent.append(el);return el}
function renderRows(id,items,format){const el=$(id);el.replaceChildren();if(!items.length)row(el,'Belum ada data','');for(const item of items){const [a,b]=format(item);row(el,a,b)}}
const statusLabel={PENDING:'Menunggu persetujuan',APPROVED:'Disetujui',REJECTED:'Ditolak / ditarik',INACTIVE:'Nonaktif',ISSUED:'Kode diterbitkan',CLAIMED:'Menunggu konfirmasi',CANCELLED:'Dibatalkan',OPEN:'Terbuka',CLOSED:'Ditutup'};
const label=v=>statusLabel[v]||v;
function resetMerchant(){merchantState=null;$('merchantSection').hidden=true;$('merchantStatus').replaceChildren();$('merchantForm').reset();$('referralForm').reset();$('merchantForm').hidden=true;$('referralForm').hidden=true}
function resetWorkspace(){resetMerchant();epoch++;user=null;profile=null;clubs=[];selected=null;$('workspace').hidden=true;$('login').hidden=false;$('clubTools').hidden=true;$('clubWorkspace').hidden=true;for(const id of ['profile','requestClub','invite','claim','agenda','roster'])$(id).reset();for(const id of ['applications','claims','adminRows','players','agendas','selectClub'])$(id).replaceChildren();$('identity').textContent='';$('clubName').textContent='';$('clubRole').textContent='';$('google').disabled=!api}
function fillProfile(){const f=$('profile');field(f,'name').value=profile?.display_name||'';field(f,'username').value=profile?.username||'';field(f,'city').value=profile?.city||'';field(f,'position').value=profile?.position||'FW';field(f,'jersey').value=profile?.jersey_number??'';$('clubTools').hidden=!profile}
function formatOptions(){const f=$('requestClub'),sport=str(f,'sport'),sel=field(f,'format');sel.replaceChildren();const values=sport==='FUTSAL'?[5]:sport==='FOOTBALL'?[11]:[5,6,7,8,9,10];for(const value of values){const option=document.createElement('option');option.value=value;option.textContent=value+' × '+value;sel.append(option)}}
function controls(disabled){for(const el of document.querySelectorAll('#workspace button,#workspace input,#workspace select'))el.disabled=disabled}
function selectedClub(){return clubs.find(c=>c.club_id===selected&&c.club_status==='APPROVED'&&c.member_status==='APPROVED')}
const merchantLabels={NOT_CONFIGURED:'Belum dikonfigurasi',PENDING_REVIEW:'Menunggu pemeriksaan',MANUALLY_CHECKED:'Diperiksa secara administratif',NEEDS_CORRECTION:'Perlu perbaikan'};
async function merchantRefresh(club,currentEpoch){
 resetMerchant();
 if(!club||!['OWNER','TREASURER'].includes(club.member_role))return;
 let result;
 try{result=await api.rpc('get_club_merchant_workspace',{p_club:club.club_id})}catch(e){
  if(e.message==='SESSION_CHANGED'||e.message==='SESSION_REQUIRED')throw e;
  if(currentEpoch===epoch&&selected===club.club_id){$('merchantSection').hidden=false;row($('merchantStatus'),'Pengaturan bisnis belum tersedia','Coba muat ulang atau periksa izin klub.')}
  return;
 }
 if(currentEpoch!==epoch||selected!==club.club_id)return;
 $('merchantSection').hidden=false;
 if(!result||!Object.hasOwn(merchantLabels,result.merchantStatus)||!['REQUESTED','NOT_REQUESTED'].includes(result.referralStatus)||result.paymentEnabled!==false||result.providerVerified!==false||result.commissionConfirmed!==false||result.referralLinkConfigured!==false){row($('merchantStatus'),'Status belum dapat dipastikan','Tidak ada tindakan pembayaran yang tersedia.');return}
 if(result.merchantStatus!=='NOT_CONFIGURED'&&(!Number.isSafeInteger(result.merchant?.revision)||result.merchant.revision<0)){row($('merchantStatus'),'Data merchant belum valid','Muat ulang sebelum melanjutkan.');return}
 merchantState={clubId:club.club_id,data:result};
 row($('merchantStatus'),'Merchant: '+merchantLabels[result.merchantStatus],result.merchant?.label||'DANA Bisnis');
 if(result.merchant?.reviewReason)row($('merchantStatus'),'Catatan pemeriksaan',result.merchant.reviewReason);
 row($('merchantStatus'),'Referral: '+(result.referralStatus==='REQUESTED'?'Permintaan tercatat':'Belum diajukan'),'Belum ada komisi terkonfirmasi.');
 const canConfigure=club.member_role==='OWNER'&&result.canConfigure===true;
 $('merchantForm').hidden=!canConfigure||result.merchantStatus==='PENDING_REVIEW';
 $('referralForm').hidden=!canConfigure||result.referralStatus==='REQUESTED';
 field($('merchantForm'),'label').value=result.merchant?.label||'';
 field($('merchantForm'),'reference').value=result.merchant?.reference||'';
}
async function clubRefresh(){const currentEpoch=epoch,club=selectedClub();resetMerchant();$('clubWorkspace').hidden=true;if(!club)return;const [agendas,players]=await Promise.all([api.clubRows('club_agendas',club.club_id),api.clubRows('club_players',club.club_id)]);if(currentEpoch!==epoch||selected!==club.club_id)return;$('clubName').textContent=club.name;$('clubRole').textContent='Peran: '+club.member_role;renderRows('agendas',agendas||[],a=>[a.venue,new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'medium',timeStyle:'short'}).format(new Date(a.starts_at))+' WIB · '+a.kind+' · '+label(a.status)]);renderRows('players',players||[],p=>[p.display_name,'#'+(p.jersey_number??p.player_number)+' · '+p.position+' · '+label(p.status)]);const canManage=['OWNER','MATCH_ADMIN'].includes(club.member_role);$('agenda').hidden=!canManage;$('roster').hidden=!canManage;await merchantRefresh(club,currentEpoch);if(currentEpoch!==epoch||selected!==club.club_id)return;$('clubWorkspace').hidden=false}
async function refresh(){const currentEpoch=++epoch;const verified=await api.signedIn();if(migrationReadOnly){if(currentEpoch!==epoch||loggingOut)return;user=verified;$('identity').textContent='Akun Google terverifikasi';$('login').hidden=true;$('workspace').hidden=false;$('profileSection').hidden=true;$('clubTools').hidden=true;$('migrationStatus').hidden=false;if(config.workspaceEntry===true){notice('Login berhasil. Membuka ruang kerja GASBOLA…');if(new URL(location.href).searchParams.get('recover')!=='1')location.replace('app.html?uat=original#home');else notice('Akun Google terverifikasi. Buka ruang kerja GASBOLA.')}else notice('Login berhasil. Data klub lama belum dipindahkan. Jangan mendaftar ulang.');return}const saved=await api.profile();const [memberships,claims]=saved?await Promise.all([api.rpc('list_my_club_applications'),api.rpc('list_player_link_claims')]):[[],[]];if(currentEpoch!==epoch||loggingOut)return;user=verified;profile=saved;clubs=memberships||[];$('identity').textContent=profile?.display_name||'Akun Google terverifikasi';$('login').hidden=true;$('workspace').hidden=false;fillProfile();renderRows('applications',clubs,c=>[c.name,label(c.club_status)+' · '+label(c.member_status)+' · '+c.member_role]);renderRows('claims',claims||[],c=>[c.player_name+' · '+c.club_name,label(c.status)]);const active=clubs.filter(c=>c.club_status==='APPROVED'&&c.member_status==='APPROVED');$('requestSection').hidden=clubs.some(c=>c.member_role==='OWNER'&&['PENDING','APPROVED'].includes(c.member_status)&&['PENDING','APPROVED'].includes(c.club_status));const sel=$('selectClub');sel.replaceChildren();for(const club of active){const option=document.createElement('option');option.value=club.club_id;option.textContent=club.name;sel.append(option)}selected=active.some(c=>c.club_id===selected)?selected:active[0]?.club_id||null;sel.value=selected||'';$('selectClubLabel').hidden=!active.length;await clubRefresh();if(currentEpoch===epoch)notice(profile?'Data akun dan klub diperbarui.':'Lengkapi profil untuk mulai.')}
async function checkSession(){if(loggingOut)return;if(checking){checkAgain=true;return}checking=true;try{do{checkAgain=false;const attempt=epoch+1;try{await refresh()}catch(e){if(attempt===epoch&&!loggingOut){resetWorkspace();say(e);$('retry').hidden=false}}}while(checkAgain&&!loggingOut)}finally{checking=false;if(location.search||location.hash)history.replaceState(null,'',location.pathname)}}
async function work(fn){if(migrationReadOnly||busy||!user||loggingOut)return;busy=true;controls(true);try{await fn()}catch(e){if(e.message==='SESSION_CHANGED'||e.message==='SESSION_REQUIRED'){resetWorkspace()}say(e)}finally{busy=false;controls(false)}}
function bind(id,fn){$(id).addEventListener('submit',event=>{event.preventDefault();const form=event.currentTarget;work(()=>fn(form))})}
bind('profile',async f=>{await api.mutate('save_my_profile',{p_revision:profile?.revision??-1,p_name:str(f,'name'),p_city:str(f,'city'),p_position:str(f,'position'),p_jersey:number(f,'jersey'),p_username:str(f,'username')||null},'profile');await refresh();notice('Profil disimpan.')});
bind('requestClub',async f=>{await api.mutate('request_my_club',{p_name:str(f,'name'),p_sport:str(f,'sport'),p_city:str(f,'city'),p_venue:str(f,'venue'),p_format:number(f,'format')},'request-club');f.reset();formatOptions();await refresh();notice('Pengajuan klub dikirim. Menunggu Super Admin.')});
bind('invite',async f=>{await api.mutate('join_club_by_invite',{p_code:str(f,'code').toUpperCase(),p_revision:-1,p_position:str(f,'position'),p_jersey:number(f,'jersey')},'invite');f.reset();await refresh();notice('Pengajuan anggota dikirim. Menunggu persetujuan.')});
bind('claim',async f=>{await api.mutate('claim_club_player',{p_code:str(f,'code').toUpperCase()},'claim');f.reset();await refresh();notice('Klaim pemain dikirim. Menunggu konfirmasi Owner.')});
bind('agenda',async f=>{const c=selectedClub();if(!c||!['OWNER','MATCH_ADMIN'].includes(c.member_role))throw Error('FORBIDDEN');const starts=str(f,'starts');if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(starts))throw Error('INVALID_INPUT');await api.mutate('save_club_agenda',{p_club:c.club_id,p_expected_revision:-1,p_kind:str(f,'kind'),p_starts_at:starts+':00+07:00',p_venue:str(f,'venue'),p_capacity:number(f,'capacity'),p_goalkeeper_capacity:null,p_waitlist_enabled:true,p_player_fee:0,p_goalkeeper_fee:0},'agenda:'+c.club_id);f.reset();await clubRefresh();notice('Agenda dibuat.')});
bind('roster',async f=>{const c=selectedClub();if(!c||!['OWNER','MATCH_ADMIN'].includes(c.member_role))throw Error('FORBIDDEN');await api.mutate('manage_club_manual_roster',{p_club:c.club_id,p_action:'ADD',p_expected_revision:-1,p_name:str(f,'name'),p_position:str(f,'position')},'roster:'+c.club_id);f.reset();await clubRefresh();notice('Pemain ditambahkan.')});
bind('merchantForm',async f=>{
 const club=selectedClub(),state=merchantState;
 if(!club||club.member_role!=='OWNER'||state?.clubId!==club.club_id||state.data.canConfigure!==true||state.data.merchantStatus==='PENDING_REVIEW')throw Error('FORBIDDEN');
 const label=str(f,'label'),reference=str(f,'reference');
 if(label.length<2||label.length>100||! /^[a-zA-Z0-9][a-zA-Z0-9_-]{2,79}$/.test(reference))throw Error('INVALID_INPUT');
 await api.mutate('submit_club_merchant',{p_club:club.club_id,p_expected_revision:state.data.merchant?.revision??-1,p_label:label,p_reference:reference},'merchant:'+club.club_id);
 await merchantRefresh(club,epoch);notice('Pengajuan merchant tercatat. Pembayaran belum aktif.');
});
bind('referralForm',async f=>{
 const club=selectedClub(),state=merchantState;
 if(!club||club.member_role!=='OWNER'||state?.clubId!==club.club_id||state.data.canConfigure!==true||state.data.referralStatus!=='NOT_REQUESTED')throw Error('FORBIDDEN');
 if(!field(f,'consent').checked)throw Error('INVALID_INPUT');
 await api.mutate('request_dana_referral',{p_club:club.club_id,p_consent:true},'referral:'+club.club_id);
 await merchantRefresh(club,epoch);notice('Permintaan bantuan pendaftaran tercatat. Belum ada komisi terkonfirmasi.');
});
async function adminQueue(){const rows=await api.rpc('list_pending_club_requests',{p_limit:20,p_offset:0}),el=$('adminRows');el.replaceChildren();if(!rows?.length)row(el,'Tidak ada pengajuan','');for(const c of rows||[]){const item=row(el,c.name,c.owner_name+' · '+c.city+' · '+c.sport);const form=document.createElement('form');const reason=document.createElement('input');reason.required=true;reason.minLength=3;reason.maxLength=180;reason.placeholder='Alasan keputusan';reason.setAttribute('aria-label','Alasan keputusan');const decision=document.createElement('select');decision.setAttribute('aria-label','Keputusan');for(const [v,t] of [['approve','Setujui'],['reject','Tolak']]){const o=document.createElement('option');o.value=v;o.textContent=t;decision.append(o)}const button=document.createElement('button');button.textContent='Simpan keputusan';form.append(reason,decision,button);item.append(form);form.addEventListener('submit',event=>{event.preventDefault();work(async()=>{await api.mutate('review_club_request',{p_club:c.club_id,p_revision:c.revision,p_approve:decision.value==='approve',p_reason:reason.value.trim()},'review:'+c.club_id);await adminQueue();notice('Keputusan disimpan.')})})}}
$('adminQueue').onclick=()=>work(adminQueue);$('refresh').onclick=()=>work(refresh);$('selectClub').onchange=()=>{selected=$('selectClub').value;work(clubRefresh)};field($('requestClub'),'sport').onchange=formatOptions;formatOptions();
$('retry').onclick=()=>checkSession();$('google').onclick=async()=>{if(!api)return;$('google').disabled=true;try{await api.login()}catch(e){say(e);$('google').disabled=false}};
$('logout').onclick=async()=>{if(!api||loggingOut)return;loggingOut=true;resetWorkspace();$('google').disabled=true;try{await api.logout();notice('Anda sudah keluar dari sesi uji.');$('google').disabled=false}catch(e){notice('Pencabutan sesi belum terkonfirmasi. Tutup tab dan masuk kembali setelah koneksi pulih.');$('retry').hidden=true}finally{loggingOut=false}};
async function boot(){if(!apiFactory?.configValid(config,location.href)){notice(errors.PREVIEW_NOT_CONFIGURED);return}try{if(!window.supabase){await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=SDK;script.integrity='sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';script.crossOrigin='anonymous';script.onload=resolve;script.onerror=()=>reject(Error('SDK_UNAVAILABLE'));document.head.append(script)})}api=apiFactory.create({sdk:window.supabase,config,url:location.href,storage:sessionStorage});api.subscribe(event=>{if(event==='SIGNED_OUT'){resetWorkspace();notice('Sesi telah berakhir.')}else if(!loggingOut){resetWorkspace();checkAgain=true;setTimeout(checkSession,0)}});$('google').disabled=false;await checkSession()}catch(e){say(e);$('google').disabled=true}}
boot();
})();
