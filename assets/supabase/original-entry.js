/* Uses the original GASBOLA renderer with a read-only, server-scoped Supabase transport. */
'use strict';(()=>{
 const mode=window.GASBOLA_APP_BACKEND?.mode;if(!['supabase-original-read','supabase-original-write-candidate'].includes(mode))return;
 const writeCandidate=mode==='supabase-original-write-candidate'&&window.GASBOLA_SUPABASE_PREVIEW?.originalWriteCandidate===true&&window.GASBOLA_SUPABASE_PREVIEW?.originalMatchdayPilot===true;
 let ready=null,adapter=null,closed=false,established=false,demo=false;
 async function initialize(){
  const cfg=window.GASBOLA_SUPABASE_PREVIEW;
  if(!cfg||cfg.enabled!==true||!window.GasbolaSupabase||!window.GasbolaOriginalView)throw Error('ACTION_DENIED');
  if(!window.supabase)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';s.integrity='sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';s.crossOrigin='anonymous';s.onload=resolve;s.onerror=()=>reject(Error('SDK_UNAVAILABLE'));document.head.append(s)});
  // Browser-wide request marker; auth stays session-scoped. Fail closed when durable recovery is unavailable.
  let recoveryStorage=null;try{recoveryStorage=window.localStorage}catch{}
  const recoveryLock=(uid,work)=>{if(!navigator.locks?.request)throw Error('ORIGINAL_RECOVERY_REQUIRED');return navigator.locks.request('gb.original.pending.v1:'+uid,{mode:'exclusive',ifAvailable:true},lock=>{if(!lock)throw Error('BUSY');return work()})};
  adapter=window.GasbolaSupabase.create({sdk:window.supabase,config:{...cfg,redirectTo:location.origin+location.pathname,migrationReadOnly:true,workspaceReadOnly:true,originalReadOnly:true,originalWriteCandidate:writeCandidate,originalMembershipRead:writeCandidate,originalSupplementRead:writeCandidate,originalIdentityRead:writeCandidate,originalParityExtensionCandidate:false},url:location.href,storage:sessionStorage,recoveryStorage,recoveryLock});
  adapter.subscribe(event=>{if(closed||(!established&&event!=='SIGNED_OUT'))return;closed=true;document.getElementById('gbOriginalRecovery')?.remove();const dialog=document.getElementById('dialog');if(dialog?.open)dialog.close();if(dialog?.classList.contains('gb-admin-inline')){dialog.classList.remove('gb-admin-inline');document.body.append(dialog)}document.getElementById('body')?.replaceChildren();document.getElementById('screen')?.replaceChildren();document.getElementById('nav').hidden=true;location.replace('auth.html')});
  window.GBAccountLoading?.advance(1);return adapter;
 }
 const get=()=>ready||(ready=initialize());
 function syncRecovery(a){
  const old=document.getElementById('gbOriginalRecovery');
  if(closed||!writeCandidate){old?.remove();return}
  const marker=a.getOriginalRecovery();
  if(!marker){old?.remove();return}
  if(old)return;
  const screen=document.getElementById('screen');if(!screen)return;
  const panel=document.createElement('aside');panel.id='gbOriginalRecovery';panel.className='gb-original-recovery';panel.setAttribute('aria-label','Pemulihan penyimpanan');
  const heading=document.createElement('strong');heading.textContent='Penyimpanan perlu diperiksa';
  const msg=document.createElement('p');msg.setAttribute('role','status');msg.textContent='Jangan ulangi transaksi. Periksa status penyimpanan sebelum membuat perubahan baru.';
  panel.append(heading,msg);
  if(marker.available){
   const check=document.createElement('button');check.type='button';check.textContent='Periksa status penyimpanan';
   check.onclick=async()=>{if(closed||check.disabled)return;check.disabled=true;msg.textContent='Memeriksa catatan server…';try{
    const status=await a.recoverOriginalRequest();if(closed)return;
    if(status==='COMMITTED'){msg.textContent='Transaksi telah tersimpan. Memuat ulang data…';location.reload();return}
    if(['FAILED','CANCELLED'].includes(status)){msg.textContent='Transaksi tidak disimpan. Memuat ulang data…';location.reload();return}
    if(status==='PENDING'){msg.textContent='Transaksi masih tertunda di server. Muat ulang halaman untuk melihat pilihan pembatalan.';return}
    msg.textContent=status==='AMBIGUOUS'?'Catatan perlu diperiksa pengelola. Jangan ulangi transaksi.':'Status belum diketahui. Jangan ulangi transaksi.';
   }catch{if(!closed)msg.textContent='Status belum dapat diverifikasi. Coba periksa kembali atau hubungi pengelola.'}finally{if(!closed)check.disabled=false}};
   panel.append(check);
   if(marker.cancellable){const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Batalkan penyimpanan tertunda';cancel.onclick=async()=>{if(closed||cancel.disabled||!window.confirm('Batalkan penyimpanan yang masih tertunda? Perubahan yang sudah tersimpan tidak akan dihapus.'))return;cancel.disabled=true;check.disabled=true;try{const status=await a.cancelOriginalRequest();if(closed)return;if(['CANCELLED','FAILED','COMMITTED'].includes(status)){msg.textContent=status==='COMMITTED'?'Perubahan ternyata sudah tersimpan.':'Penyimpanan tertunda telah dibatalkan.';location.reload();return}msg.textContent='Status belum dapat dipastikan. Jangan ulangi penyimpanan.'}catch{if(!closed)msg.textContent='Pembatalan belum terverifikasi. Periksa kembali.'}finally{if(!closed){cancel.disabled=false;check.disabled=false}}};panel.append(cancel);}
  }else{msg.textContent='Status belum dapat dipastikan. Hubungi pengelola sebelum melakukan penyimpanan baru.'}
  screen.before(panel);
 }
 async function read(){if(closed)throw Error('SESSION_REQUIRED');try{const a=await get();const d=await a.readOriginalWorkspace(()=>window.GBAccountLoading?.advance(2));if(closed)throw Error('SESSION_REQUIRED');let view=window.GasbolaOriginalView.project(d.rows,d.actor,window.GBCompetition);view.rev=d.epoch;view=window.GasbolaOriginalView.applyCapabilities(view,d.rows,window.GASBOLA_SUPABASE_PREVIEW,writeCandidate);demo=view.demo===true;established=true;syncRecovery(a);return view}catch(e){if(['SESSION_REQUIRED','Auth session missing!','session_not_found','42501'].includes(e?.message))throw Error('SIGN_IN_REQUIRED');throw e}}
 async function logout(){closed=true;const a=await get();await a.logout()}
 async function media(payload){if(closed||!established)throw Error('SESSION_REQUIRED');const a=await get();if(!demo&&window.GASBOLA_SUPABASE_PREVIEW?.originalSquadLogoCandidate===true&&payload.kind==='SQUAD'){const result=await a.squadLogoState(payload.subject);if(closed)throw Error('SESSION_REQUIRED');return result}if(!demo&&window.GASBOLA_SUPABASE_PREVIEW?.originalIdentityMediaCandidate===true&&['PROFILE','CLUB'].includes(payload.kind)){const state=await a.identityMediaState(payload.kind,payload.subject);if(closed)throw Error('SESSION_REQUIRED');return state}const blob=await a.readOriginalMedia(payload.kind,payload.subject);if(!blob)return {jpeg:null};const bytes=new Uint8Array(await blob.arrayBuffer());if(closed)throw Error('SESSION_REQUIRED');let binary='';for(const x of bytes)binary+=String.fromCharCode(x);return {jpeg:btoa(binary)}}
 async function mediaWrite(payload){if(!writeCandidate||closed||!established||demo)throw Error('FORBIDDEN');const a=await get();if(payload.kind==='SQUAD'){if(window.GASBOLA_SUPABASE_PREVIEW?.originalSquadLogoCandidate!==true)throw Error('FORBIDDEN');const result=await a.squadLogoWrite(payload.subject,payload.revision,payload.jpeg);if(closed)throw Error('SESSION_REQUIRED');return result}if(window.GASBOLA_SUPABASE_PREVIEW?.originalIdentityMediaCandidate!==true)throw Error('FORBIDDEN');const result=await a.identityMediaWrite(payload.kind,payload.subject,payload.revision,payload.jpeg);if(closed)throw Error('SESSION_REQUIRED');return result}
 async function mutate(payload){if(!writeCandidate||closed||!established)throw Error('MIGRATION_READ_ONLY');const a=await get();let result;try{result=payload.action==='club.businessDraft'?await a.businessDraftWrite(payload):await a.mutateOriginal(payload)}catch(e){if(e.message==='ORIGINAL_RECOVERY_REQUIRED')syncRecovery(a);if(e.message==='BUSINESS_DRAFT_REFRESH_REQUIRED')throw Error('STALE');throw e}try{const v=await read();if(payload.action==='club.invite.rotate'&&result?.code_revealed===true&&/^[A-F0-9]{32}$/.test(result.code||'')){const club=v.clubs.find(c=>c.id===payload.clubId);if(club&&club.revision===result.revision&&club.settings.admission===result.admission_mode)club.inviteCode=result.code}return v}catch{throw Error('ORIGINAL_SAVED_REFRESH_FAILED')}}
 async function jersey(club,slot,operation,blob){if(closed||!established)throw Error('SESSION_REQUIRED');const a=await get();const result=await a.originalJersey(club,slot,operation,blob);if(closed)throw Error('SESSION_REQUIRED');return result}
 async function cover(club,operation,blob){if(closed||!established||demo||window.GASBOLA_SUPABASE_PREVIEW?.originalClubCoverCandidate!==true)throw Error('FORBIDDEN');const a=await get();const result=await a.originalCover(club,operation,blob);if(closed)throw Error('SESSION_REQUIRED');return result}
 async function suspendedHistory(input){if(closed||!established||demo||window.GASBOLA_SUPABASE_PREVIEW?.originalSuspendedHistoryCandidate!==true)throw Error('FORBIDDEN');const a=await get();const result=await a.suspendedHistory(input);if(closed)throw Error('SESSION_REQUIRED');return result}
 async function platformControl(input){if(!writeCandidate||closed||!established||demo||window.GASBOLA_SUPABASE_PREVIEW?.originalPlatformConsoleCandidate!==true)throw Error('FORBIDDEN');const a=await get();const result=await a.platformControl(input);if(closed)throw Error('SESSION_REQUIRED');return result}
 async function integrationControl(input=null){if(!writeCandidate||closed||!established)throw Error('FORBIDDEN');const a=await get();const result=await a.integrationControl(input);if(closed)throw Error('SESSION_REQUIRED');return result}
 async function aiDefaultSetup(request){if(!writeCandidate||closed||!established||demo||window.GASBOLA_SUPABASE_PREVIEW?.originalAIDefaultSetupCandidate!==true)throw Error('FORBIDDEN');const a=await get();const result=await a.aiDefaultSetup(request);if(closed)throw Error('SESSION_REQUIRED');return result}
 async function aiGatewayControl(input=null){if(!writeCandidate||closed||!established)throw Error('FORBIDDEN');const a=await get();const result=await a.aiGatewayControl(input);if(closed)throw Error('SESSION_REQUIRED');return result}
 async function aiProviderCheck(){if(!writeCandidate||closed||!established)throw Error('FORBIDDEN');const a=await get();const result=await a.aiProviderCheck();if(closed)throw Error('SESSION_REQUIRED');return result}
 async function aiProduction(body){if(!writeCandidate||closed||!established)throw Error('FORBIDDEN');const a=await get();const result=await a.aiProduction(body);if(closed)throw Error('SESSION_REQUIRED');return result}
 async function commerce(input){if(!writeCandidate||closed||!established||demo||window.GASBOLA_SUPABASE_PREVIEW?.originalCommerceCandidate!==true)throw Error('FORBIDDEN');const a=await get();const result=await a.commerce(input);if(closed)throw Error('SESSION_REQUIRED');return result}
 async function commercialDetails(input){if(!writeCandidate||closed||!established||demo)throw Error('FORBIDDEN');const a=await get();const result=await a.commercialDetails(input);if(closed)throw Error('SESSION_REQUIRED');return result}
 async function clubGallery(input){if(closed||!established||demo||window.GASBOLA_SUPABASE_PREVIEW?.originalClubGalleryCandidate!==true)throw Error('FORBIDDEN');const a=await get();const result=await a.clubGallery(input);if(closed)throw Error('SESSION_REQUIRED');return result}
 async function creativeProject(input){if(!writeCandidate||closed||!established||demo||window.GASBOLA_SUPABASE_PREVIEW?.originalCreativeProjectsCandidate!==true)throw Error('FORBIDDEN');const a=await get();const result=await a.creativeProject(input);if(closed)throw Error('SESSION_REQUIRED');return result}
 window.GasbolaOriginalEntry=Object.freeze({read,logout,media,mediaWrite,mutate,jersey,cover,suspendedHistory,platformControl,integrationControl,aiDefaultSetup,aiGatewayControl,aiProviderCheck,aiProduction,commercialDetails,commerce,clubGallery,creativeProject});
})();
