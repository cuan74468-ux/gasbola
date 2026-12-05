/* Uses the original GASBOLA renderer with a read-only, server-scoped Supabase transport. */
'use strict';(()=>{
 const mode=window.GASBOLA_APP_BACKEND?.mode;if(!['supabase-original-read','supabase-original-write-candidate'].includes(mode))return;
 const writeCandidate=mode==='supabase-original-write-candidate'&&window.GASBOLA_SUPABASE_PREVIEW?.originalWriteCandidate===true;
 let ready=null,adapter=null,closed=false,established=false;
 async function initialize(){
  const cfg=window.GASBOLA_SUPABASE_PREVIEW;
  if(!cfg||cfg.enabled!==true||!window.GasbolaSupabase||!window.GasbolaOriginalView)throw Error('ACTION_DENIED');
  if(!window.supabase)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';s.integrity='sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';s.crossOrigin='anonymous';s.onload=resolve;s.onerror=()=>reject(Error('SDK_UNAVAILABLE'));document.head.append(s)});
  adapter=window.GasbolaSupabase.create({sdk:window.supabase,config:{...cfg,redirectTo:location.origin+location.pathname,migrationReadOnly:true,workspaceReadOnly:true,originalReadOnly:true,originalWriteCandidate:writeCandidate,originalMembershipRead:writeCandidate,originalSupplementRead:writeCandidate,originalIdentityRead:writeCandidate},url:location.href,storage:sessionStorage});
  adapter.subscribe(event=>{if(closed||(!established&&event!=='SIGNED_OUT'))return;closed=true;document.getElementById('screen')?.replaceChildren();document.getElementById('body')?.replaceChildren();document.getElementById('nav').hidden=true;const dialog=document.getElementById('dialog');if(dialog?.open)dialog.close();location.replace('auth.html')});
  return adapter;
 }
 const get=()=>ready||(ready=initialize());
 async function read(){if(closed)throw Error('SESSION_REQUIRED');try{const a=await get();const d=await a.readOriginalWorkspace();if(closed)throw Error('SESSION_REQUIRED');const view=window.GasbolaOriginalView.project(d.rows,d.actor,window.GBCompetition);view.rev=d.epoch;view.originalWriteCandidate=writeCandidate&&d.rows.demo===false; if(view.originalWriteCandidate){const ids=d.rows.clubs.filter(c=>c.demo===false&&c.status==='APPROVED'&&c.member_status==='APPROVED'&&['OWNER','MATCH_ADMIN'].includes(c.role)).map(c=>c.id);Object.assign(view.features,{privateCreatorSetup:false,publicClubRing:false,adminAttendance:true,matchdayQueue:true,externalAgenda:true,externalResults:true,sessionMotm:true,competitionPreparation:true,seasonLifecycle:true,sharedClock:true,officialEventEdit:true,fixtureEditing:true,clubPlayingFormat:true,lifecycleCrud:true,persistentClubRosterCreate:true,persistentClubRosterLifecycle:true,persistentClubRosterClubIds:ids})}established=true;return view}catch(e){if(['SESSION_REQUIRED','Auth session missing!','session_not_found','42501'].includes(e?.message))throw Error('SIGN_IN_REQUIRED');throw e}}
 async function logout(){closed=true;const a=await get();await a.logout()}
 async function media(payload){if(closed||!established)throw Error('SESSION_REQUIRED');const a=await get();const blob=await a.readOriginalMedia(payload.kind,payload.subject);if(!blob)return {jpeg:null};const bytes=new Uint8Array(await blob.arrayBuffer());if(closed)throw Error('SESSION_REQUIRED');let binary='';for(const x of bytes)binary+=String.fromCharCode(x);return {jpeg:btoa(binary)}}
 async function mutate(payload){if(!writeCandidate||closed||!established)throw Error('MIGRATION_READ_ONLY');const a=await get();const result=await a.mutateOriginal(payload);try{const v=await read();if(payload.action==='club.invite.rotate'&&result?.code_revealed===true&&/^[A-F0-9]{32}$/.test(result.code||'')){const club=v.clubs.find(c=>c.id===payload.clubId);if(club)club.inviteCode=result.code}return v}catch{throw Error('ORIGINAL_SAVED_REFRESH_FAILED')}}
 window.GasbolaOriginalEntry=Object.freeze({read,logout,media,mutate});
})();
