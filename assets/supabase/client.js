/* GASBOLA migration adapter. No GAS fallback, no service key, no role from user_metadata. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./platform-contract.js'):root.GBPlatformContract);if(typeof module==='object'&&module.exports)module.exports=api;else root.GasbolaSupabase=api;})(typeof globalThis==='object'?globalThis:this,function(platformContract){
'use strict';
const PROJECT='https://vtguqdxzexxztocspakr.supabase.co';
const STORAGE_KEY='gb.supabase.preview.auth.v1';
const allowed=new Set(['save_my_profile','request_my_club','list_my_club_applications','join_club_by_invite','claim_club_player','list_player_link_claims','discover_clubs','manage_club_membership','save_club_agenda','manage_club_manual_roster','list_pending_club_requests','review_club_request','get_club_merchant_workspace','submit_club_merchant','request_dana_referral']);
const mutating=new Set(['save_my_profile','request_my_club','join_club_by_invite','claim_club_player','manage_club_membership','save_club_agenda','manage_club_manual_roster','review_club_request','submit_club_merchant','request_dana_referral']);
const uuidFields={request_my_club:'p_club',save_club_agenda:'p_agenda',manage_club_manual_roster:'p_player'};
function configValid(config,url){
 try{const u=new URL(url);return config?.enabled===true&&config.projectUrl===PROJECT&&typeof config.publishableKey==='string'&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey)&&typeof config.redirectTo==='string'&&config.redirectTo===u.origin+u.pathname&&(u.protocol==='https:'||(u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname)));}catch{return false}
}
function unwrap(response){if(!response||response.error)throw Error(response?.error?.code||response?.error?.message||'INVALID_RESPONSE');return response.data}
function create({sdk,config,url,storage,recoveryStorage=storage,recoveryLock=async(_uid,work)=>work(),randomUUID=()=>crypto.randomUUID()}){
 if(!configValid(config,url)||typeof sdk?.createClient!=='function')throw Error('PREVIEW_NOT_CONFIGURED');
 const client=sdk.createClient(config.projectUrl,config.publishableKey,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:STORAGE_KEY,storage}});
 const pending=new Map();let generation=0,activeUser=null,observedUser,workspace=null,workspaceTicket=0,workspaceBusy=false,attendance=null,attendanceTicket=0,manual=null,seasonEntries=null,seasonTicket=0,leaguePlan=null,agendaPlan=null,match=null,matchTicket=0,teamEdit=null,teamTicket=0,formation=null,replacement=null,finance=null,financeTicket=0;
 const identityOnly=config.migrationReadOnly===true;
 function requireWorkspace(){if(identityOnly||config.workspaceReadOnly===true)throw Error('MIGRATION_READ_ONLY')}
 function clear(){originalScope=null;generation++;activeUser=null;pending.clear();workspace=null;workspaceTicket++;attendance=null;attendanceTicket++;manual=null;seasonEntries=null;seasonTicket++;leaguePlan=null;agendaPlan=null;match=null;matchTicket++;teamEdit=null;teamTicket++;formation=null;replacement=null;finance=null;financeTicket++}
 async function verify(){const version=generation;const {user}=unwrap(await client.auth.getUser())||{};if(version!==generation)throw Error('SESSION_CHANGED');if(!user?.id||user.is_anonymous)throw Error('SESSION_REQUIRED');if(observedUser&&observedUser!==user.id)throw Error('SESSION_CHANGED');if(activeUser&&activeUser!==user.id){generation++;pending.clear();workspace=null;workspaceTicket++;attendance=null;attendanceTicket++;manual=null;seasonEntries=null;seasonTicket++;leaguePlan=null;agendaPlan=null;match=null;matchTicket++;teamEdit=null;teamTicket++;formation=null;replacement=null;finance=null;financeTicket++}activeUser=user.id;return user}
 async function signedIn(){return verify()}
 async function login(){return unwrap(await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:config.redirectTo,scopes:'openid email profile'}}))}
 async function logout(){clear();return unwrap(await client.auth.signOut({scope:'local'}))}
 function subscribe(fn){const {data}=client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'){observedUser=null;clear();fn(event);return}if(!['INITIAL_SESSION','SIGNED_IN','USER_UPDATED'].includes(event))return;const next=session?.user?.id??null;const previous=activeUser??observedUser;observedUser=next;if(previous===undefined||previous===null){if(next&&event!=='INITIAL_SESSION')fn(event);return}if(next!==previous){clear();fn(next?event:'SIGNED_OUT')}});return ()=>data.subscription.unsubscribe()}
 async function guarded(work){const user=await verify(),version=generation;const data=unwrap(await work(user));if(version!==generation||activeUser!==user.id)throw Error('SESSION_CHANGED');return data}
 async function rpc(name,args={}){requireWorkspace();if(!allowed.has(name)||mutating.has(name))throw Error('RPC_NOT_ALLOWED');return guarded(()=>client.rpc(name,args))}
 async function mutate(name,args={},slot=name){requireWorkspace();if(config.originalServerRecoveryCandidate===true)throw Error('CANONICAL_WORKSPACE_REQUIRED');if(!mutating.has(name)||Object.hasOwn(args,'p_request'))throw Error('RPC_NOT_ALLOWED');return guarded(async user=>{const version=generation;const key=JSON.stringify(Object.keys(args).sort().map(k=>[k,args[k]]));const previous=pending.get(slot);let body;if(previous&&previous.key===key&&previous.name===name&&previous.userId===user.id){body=previous.body}else{body={...args,p_request:randomUUID()};const idField=uuidFields[name];if(idField&&!body[idField])body[idField]=randomUUID();pending.set(slot,{name,key,body,userId:user.id})}const response=await client.rpc(name,body);if(version===generation&&!response.error&&pending.get(slot)?.body===body)pending.delete(slot);return response})}
 async function profile(){requireWorkspace();return guarded(user=>client.from('profiles').select('user_id,display_name,city,position,jersey_number,username,revision').eq('user_id',user.id).maybeSingle())}
 async function clubRows(table,club){requireWorkspace();const fields={club_agendas:'id,kind,starts_at,venue,capacity,status,revision,opponent_name,archived_at',club_players:'id,display_name,player_number,jersey_number,position,status,revision'};if(!fields[table]||typeof club!=='string'||!club)throw Error('INVALID_INPUT');return guarded(()=>client.from(table).select(fields[table]).eq('club_id',club).order(table==='club_agendas'?'starts_at':'player_number',{ascending:table!=='club_agendas'}).limit(100))}
 let originalScope=null,originalEpoch=0,originalBusy=false,originalUncertain=false;
 const journalNames=new Set(["create_club_internal_game_atomic","create_club_season_atomic","edit_club_internal_game_atomic","save_my_profile","manage_club_manual_roster","set_agenda_attendance","set_agenda_state","set_club_season_state","manage_club_season_entry","manage_club_season_absence","add_manual_player_to_club_season","save_club_agenda","save_club_season","manage_club_matchday","finalize_club_match","edit_club_competition_teams","edit_club_fixture_schedule","save_club_agenda_plan","save_club_season_plan","manage_club_formation_draft","generate_club_competition","manage_club_fixture_replacement","record_club_external_match","set_club_session_motm"]);
 const onboardingActions=new Set(["club.request","club.review","club.edit","club.withdraw","club.join","club.admission","club.careerDefaults","member.identity","member.review","member.status","member.withdraw","role.request","role.withdraw","role.review"]);
 const onboardingRpc=new Set(["request_my_club","review_club_request","manage_club_identity","manage_club_membership","join_club_by_invite","manage_club_role_request","set_club_career_defaults"]);
 for(const name of onboardingRpc)journalNames.add(name);
 const financeActions=new Set(['cycle.create','due.add','due.pay','due.reverse','cash.expense','cash.reverseExpense','cash.income','cash.reverseIncome']);
 journalNames.add('manage_club_finance');
 const guestActions=new Set(['guest.configure','guest.apply','guest.withdraw','guest.review','guest.remove']);
 journalNames.add('manage_club_agenda_guest');
 journalNames.add('save_canonical_club_defaults');
 journalNames.add('save_canonical_player_bio');
 journalNames.add('save_canonical_social');
 const journalEnabled=()=>config.originalWriteCandidate===true&&config.originalMatchdayPilot===true&&config.originalServerRecoveryCandidate===true;
 function journalReply(data){
  if(!data||Object.keys(data).sort().join(',')!=='contract,operation,requestId,status'||data.contract!=='GASBOLA_MATCHDAY_RECOVERY_V1'||!['NONE','PENDING','COMMITTED','FAILED','CANCELLED'].includes(data.status)||(data.status==='NONE'?(data.requestId!==null||data.operation!==null):(!uuid(data.requestId)||!journalNames.has(data.operation))))throw Error('INVALID_RESPONSE');
  return data;
 }
 async function inspectJournal(request=null){return journalReply(unwrap(await client.rpc('matchday_recovery_inspect',{p_request:request})))}
 // Serialize the local marker read/clear with writes in the same browser.
 // Inspect exact first, then latest; a stale earlier PENDING must not block after cancellation.
 async function journalSnapshot(uid,version){
  return recoveryLock(uid,async()=>{
   const assertSession=()=>{if(activeUser!==uid||generation!==version)throw Error('SESSION_CHANGED')};
   assertSession();
   let local;try{local=originalRecoveryRead(uid)}catch{return {blocked:true,requestId:null,available:false}}
   if(local!==null){
    const exact=await inspectJournal(local);assertSession();
    if(exact.status!=='NONE'&&exact.requestId!==local)throw Error('INVALID_RESPONSE');
    if(['COMMITTED','FAILED','CANCELLED'].includes(exact.status)){originalRecoveryClear(uid,local);originalUncertain=false;}
    else return {blocked:true,requestId:local,available:true,cancellable:exact.status==='PENDING',legacy:exact.status==='NONE'};
   }
   const latest=await inspectJournal();assertSession();
   return latest.status==='PENDING'?{blocked:true,requestId:latest.requestId,available:true,cancellable:true,legacy:false}:null;
  });
 }
 async function runJournal(scope,call){
  const req=call.args.p_request,version=generation;
  const assertSession=()=>{if(originalScope!==scope||activeUser!==scope.userId||generation!==version)throw Error('SESSION_CHANGED')};
  assertSession();let reservation;
  try{reservation=journalReply(unwrap(await client.rpc('matchday_recovery_reserve',{p_rpc:call.name,p_args:call.args})));}
  catch{originalUncertain=true;throw Error('ORIGINAL_RECOVERY_REQUIRED')}
  assertSession();
  if(reservation.requestId!==req){
   if(reservation.status!=='PENDING'){originalUncertain=true;throw Error('ORIGINAL_RECOVERY_REQUIRED')}
   // The server returned an existing pending request instead of reserving ours.
   originalRecoveryClear(scope.userId,req);
   scope.serverRecovery={blocked:true,requestId:reservation.requestId,available:true,cancellable:true,legacy:false};
   throw Error('ORIGINAL_RECOVERY_REQUIRED');
  }
  if(reservation.operation!==call.name){originalUncertain=true;throw Error('ORIGINAL_RECOVERY_REQUIRED')}
  let result=reservation;
  if(result.status==='PENDING'){
   try{result=journalReply(unwrap(await client.rpc('matchday_recovery_execute',{p_rpc:call.name,p_args:call.args})));}
   catch{originalUncertain=true;throw Error('ORIGINAL_RECOVERY_REQUIRED')}
  }
  assertSession();
  if(result.requestId!==req||result.operation!==call.name||!['COMMITTED','FAILED','CANCELLED'].includes(result.status)){originalUncertain=true;throw Error('ORIGINAL_RECOVERY_REQUIRED')}
  originalRecoveryClear(scope.userId,req);originalUncertain=false;
  if(result.status!=='COMMITTED'){originalScope=null;throw Error(result.status==='FAILED'?'MATCHDAY_SAVE_FAILED':'MATCHDAY_SAVE_CANCELLED')}
  return {data:result};
 }
 async function recoverServerJournal(cancel=false){
  if(!journalEnabled()||originalBusy)throw Error(originalBusy?'BUSY':'MIGRATION_READ_ONLY');
  const scope=originalScope,marker=getOriginalRecovery();
  if(!scope||scope.demo||!marker?.available||!uuid(marker.requestId))throw Error('ORIGINAL_RECOVERY_REQUIRED');
  if(cancel&&!marker.cancellable)throw Error('ORIGINAL_RECOVERY_REQUIRED');
  originalBusy=true;
  try{return await recoveryLock(scope.userId,async()=>{
   const result=await guarded(async user=>{
    if(originalScope!==scope||user.id!==scope.userId)throw Error('WORKSPACE_CHANGED');
    return client.rpc(cancel?'matchday_recovery_cancel':'matchday_recovery_inspect',{p_request:marker.requestId});
   });
   if(originalScope!==scope||activeUser!==scope.userId)throw Error('WORKSPACE_CHANGED');
   const j=journalReply(result);
   if(j.status==='NONE')return 'UNKNOWN';
   if(j.requestId!==marker.requestId)throw Error('INVALID_RESPONSE');
   if(['COMMITTED','CANCELLED','FAILED'].includes(j.status)){
    const local=originalRecoveryRead(scope.userId);if(local===j.requestId)originalRecoveryClear(scope.userId,local);
    originalUncertain=false;originalScope=null;
   }else scope.serverRecovery={blocked:true,requestId:j.requestId,available:true,cancellable:true,legacy:false};
   return j.status;
  })}finally{originalBusy=false}
 }

 // Browser-persistent request UUID is separate from same-tab authentication.
 // Never persist payloads or tokens. Legacy same-tab markers remain blockers.
 const originalRecoveryKey=uid=>'gb.original.pending.v1:'+uid;
 function originalRecoveryRead(uid){
  try{
   const key=originalRecoveryKey(uid),persistent=recoveryStorage.getItem(key),legacy=storage===recoveryStorage?null:storage.getItem(key);
   if(persistent!==null&&!uuid(persistent)||legacy!==null&&!uuid(legacy)||persistent!==null&&legacy!==null&&persistent!==legacy)throw Error();
   return persistent??legacy;
  }catch{throw Error('ORIGINAL_RECOVERY_REQUIRED')}
 }
 function originalRecoveryMark(uid,request){
  try{
   if(typeof recoveryStorage?.setItem!=='function'||typeof recoveryStorage?.removeItem!=='function'||originalRecoveryRead(uid)!==null||!uuid(request))throw Error();
   const key=originalRecoveryKey(uid);recoveryStorage.setItem(key,request);if(recoveryStorage.getItem(key)!==request)throw Error();
  }catch{originalUncertain=true;throw Error('ORIGINAL_RECOVERY_REQUIRED')}
 }
 function originalRecoveryClear(uid,request){
  try{
   const key=originalRecoveryKey(uid);if(originalRecoveryRead(uid)!==request)throw Error();
   if(storage!==recoveryStorage&&storage.getItem(key)===request){storage.removeItem(key);if(storage.getItem(key)!==null)throw Error()}
   if(recoveryStorage.getItem(key)===request){recoveryStorage.removeItem(key);if(recoveryStorage.getItem(key)!==null)throw Error()}
   if(originalRecoveryRead(uid)!==null)throw Error();
  }catch{originalUncertain=true;throw Error('ORIGINAL_RECOVERY_REQUIRED')}
 }
 // Explicit minimum sporting pilot; client-side defense in depth, not DB authorization.
 const originalMatchdayActions=new Set(["profile.save","roster.add","roster.rename","roster.status","day.create","day.edit","day.adminRsvp","day.rsvp","day.close","day.reopen","day.cancel","day.archive","day.restore","plan.configure","plan.formation","plan.formationClear","competition.create","competition.teams","competition.formation","competition.disciplinePolicy","match.formation","match.starters","competition.roster","competition.addFixture","competition.reschedule","competition.swap","competition.removeFixture","match.clock","match.event","match.edit","match.void","match.finish","match.reopen","match.replace","match.replace.undo","match.sessionMotm","external.result","season.create","season.edit","season.plan","season.fixturePlan","day.fixturePlan","season.admission","season.add","season.join","season.leave","season.absence","season.replace","season.restore","season.close","season.reopen","season.cancel","season.archive","season.unarchive"]);
 const originalWriteNames=new Set(['save_my_profile','manage_club_manual_roster','set_agenda_attendance','set_agenda_state','set_club_season_state','manage_club_season_entry','manage_club_season_absence','add_manual_player_to_club_season','save_club_agenda','save_club_season','manage_club_identity','set_club_career_defaults','manage_club_matchday','finalize_club_match','edit_club_competition_teams','edit_club_fixture_schedule','save_club_agenda_plan','save_club_season_plan','manage_club_formation_draft','generate_club_competition','manage_club_fixture_replacement','manage_club_agenda_guest','manage_club_membership','manage_club_finance','record_club_external_match','set_club_session_motm','request_my_club','join_club_by_invite','review_club_request','manage_club_role_request','rotate_club_invite']);
 async function mutateOriginal(payload){
  if(!identityOnly||config.originalReadOnly!==true||config.originalWriteCandidate!==true||config.originalMatchdayPilot!==true)throw Error('MIGRATION_READ_ONLY');
  if(originalBusy||originalUncertain)throw Error(originalUncertain?'ORIGINAL_RECOVERY_REQUIRED':'BUSY');
  const scope=originalScope;if(!scope||scope.demo||!scope.rows||!globalThis.GasbolaLegacyBridge)throw Error('FORBIDDEN');
  const directInvite=payload?.action==='club.invite.rotate'&&journalEnabled()&&config.originalOnboardingCandidate===true&&config.originalInviteCandidate===true&&config.originalRequestStatus===true;
  const journalFinance=journalEnabled()&&config.originalFinanceCandidate===true&&financeActions.has(payload?.action);
  const journalGuest=journalEnabled()&&config.originalGuestCandidate===true&&guestActions.has(payload?.action);
  const journalSettings=journalEnabled()&&config.originalClubDefaultsCandidate===true&&payload?.action==='club.settings';
  const journalBio=journalEnabled()&&config.originalPlayerBioCandidate===true&&payload?.action==='profile.bio';
  const journalSocial=journalEnabled()&&config.originalSocialCandidate===true&&['profile.social','club.social'].includes(payload?.action);
  if(!directInvite&&!journalFinance&&!journalGuest&&!journalSettings&&!journalBio&&!journalSocial&&!originalMatchdayActions.has(payload?.action)&&!(journalEnabled()&&config.originalOnboardingCandidate===true&&onboardingActions.has(payload?.action)))throw Error('MATCHDAY_PILOT_SCOPE');
  if((['match.event','match.edit'].includes(payload?.action)&&payload?.event?.kind==='DISMISSAL_REPLACEMENT'||payload?.action==='match.starters'&&payload?.lineup?.dismissalReplacement!==undefined)&&(!journalEnabled()||config.originalDismissalReplacementCandidate!==true))throw Error('MATCHDAY_PILOT_SCOPE');
  if(['match.event','match.edit'].includes(payload?.action)&&payload?.event?.kind==='SUBSTITUTION'&&(!journalEnabled()||config.originalLiveSubstitutionCandidate!==true))throw Error('MATCHDAY_PILOT_SCOPE');
  if(['match.event','match.edit'].includes(payload?.action)&&['YELLOW_CARD','RED_CARD','FOUL'].includes(payload?.event?.kind)&&(!journalEnabled()||config.originalDisciplineCandidate!==true))throw Error('MATCHDAY_PILOT_SCOPE');
  if(['season.fixturePlan','day.fixturePlan'].includes(payload?.action)&&(!journalEnabled()||config.originalManualSeasonFixturesCandidate!==true))throw Error('MATCHDAY_PILOT_SCOPE');
  if(payload?.action==='competition.disciplinePolicy'&&(!journalEnabled()||config.originalDisciplinePolicyCandidate!==true))throw Error('MATCHDAY_PILOT_SCOPE');
  if(payload?.action==='match.starters'&&(!journalEnabled()||config.originalStartingLineupCandidate!==true))throw Error('MATCHDAY_PILOT_SCOPE');
  if(payload?.action==='match.formation'&&(!journalEnabled()||config.originalFixtureFormationCandidate!==true))throw Error('MATCHDAY_PILOT_SCOPE');
  if(payload?.action==='competition.formation'&&(!journalEnabled()||config.originalOfficialFormationCandidate!==true))throw Error('MATCHDAY_PILOT_SCOPE');
  if(scope.serverRecovery?.blocked||originalRecoveryRead(scope.userId)!==null)throw Error('ORIGINAL_RECOVERY_REQUIRED');
  const call=globalThis.GasbolaLegacyBridge.compileSnapshot(payload,scope.rows,scope.epoch,{atomicGame:config.originalAtomicGameCandidate===true,atomicSeason:config.originalAtomicSeasonCandidate===true,atomicEdit:config.originalAtomicEditCandidate===true,canonicalSettings:journalSettings,canonicalBio:journalBio,canonicalSocial:journalSocial});if(!originalWriteNames.has(call.name)&&!(journalSocial&&call.name==='save_canonical_social')&&!(journalBio&&call.name==='save_canonical_player_bio')&&!(journalSettings&&call.name==='save_canonical_club_defaults')&&!(call.name==='create_club_internal_game_atomic'&&config.originalAtomicGameCandidate===true)&&!(call.name==='create_club_season_atomic'&&config.originalAtomicSeasonCandidate===true)&&!(call.name==='edit_club_internal_game_atomic'&&config.originalAtomicEditCandidate===true)&&!(call.name==='write_original_extension'&&config.originalParityExtensionCandidate===true&&scope.rows.extension?.contract==='GASBOLA_ORIGINAL_EXTENSION_V1'))throw Error('RPC_NOT_ALLOWED');
  if(journalSocial&&call.name!=='save_canonical_social'||call.name==='save_canonical_social'&&!journalSocial)throw Error('RPC_NOT_ALLOWED');
  if(journalBio&&call.name!=='save_canonical_player_bio'||call.name==='save_canonical_player_bio'&&!journalBio)throw Error('RPC_NOT_ALLOWED');
  if(journalSettings&&call.name!=='save_canonical_club_defaults'||call.name==='save_canonical_club_defaults'&&!journalSettings)throw Error('RPC_NOT_ALLOWED');
  if(journalGuest&&call.name!=='manage_club_agenda_guest'||call.name==='manage_club_agenda_guest'&&!journalGuest)throw Error('RPC_NOT_ALLOWED');
  if(directInvite&&call.name!=='rotate_club_invite'||journalFinance&&call.name!=='manage_club_finance'||call.name==='manage_club_finance'&&!journalFinance)throw Error('RPC_NOT_ALLOWED');
  if(journalEnabled()&&!directInvite&&(!journalNames.has(call.name)||(onboardingRpc.has(call.name)&&config.originalOnboardingCandidate!==true)))throw Error('MATCHDAY_JOURNAL_SCOPE');
  originalBusy=true;try{
   const result=await guarded(async user=>recoveryLock(user.id,async()=>{if(originalScope!==scope||user.id!==scope.userId||activeUser!==user.id)throw Error('WORKSPACE_CHANGED');
    const request=call.args.p_request,version=generation;
    const assertSession=()=>{if(originalScope!==scope||activeUser!==user.id||generation!==version)throw Error('SESSION_CHANGED')};
    if(directInvite){
     const latest=await inspectJournal();assertSession();
     if(latest.status==='PENDING'){scope.serverRecovery={blocked:true,requestId:latest.requestId,available:true,cancellable:true,legacy:false};throw Error('ORIGINAL_RECOVERY_REQUIRED')}
    }
    originalRecoveryMark(user.id,request);
    if(directInvite)scope.serverRecovery={blocked:true,requestId:request,available:true,cancellable:false,legacy:true};
    if(journalEnabled()&&!directInvite)return runJournal(scope,call);
    let response;try{response=await client.rpc(call.name,call.args)}catch(e){originalUncertain=true;throw Error('ORIGINAL_RECOVERY_REQUIRED')}
    assertSession();
    if(!response||(!response.error&&!response.data)){originalUncertain=true;throw Error('ORIGINAL_RECOVERY_REQUIRED')}
    if(response.error){const code=response.error.code,msg=response.error.message;if(!code||code==='40003'||!/^(?:22|23|40|42|55)[0-9A-Z]{3}$/.test(code)){originalUncertain=true;throw Error('ORIGINAL_RECOVERY_REQUIRED')}
     originalRecoveryClear(user.id,request);if(directInvite)scope.serverRecovery=null;
     throw Error(code==='40001'?'STALE':code==='42501'?'FORBIDDEN':typeof msg==='string'&&/^[A-Z_]{3,60}$/.test(msg)?msg:'AUTH_ERROR')}
    if(directInvite){
     const d=response.data;
     if(!d||d.club_id!==call.args.p_club||!revision(d.revision)||d.revision<=call.args.p_revision||d.admission_mode!==call.args.p_mode||typeof d.code_revealed!=='boolean'||(d.code_revealed?!/^[A-F0-9]{32}$/.test(d.code||''):d.code!==null)){originalUncertain=true;throw Error('ORIGINAL_RECOVERY_REQUIRED')}
    }
    originalRecoveryClear(user.id,request);return response}));
   originalScope=null;return result;
  }finally{originalBusy=false}
 }
 // Recover only the stored request belonging to the current verified account.
 // A positive receipt clears the local marker, but never replays the original mutation.
 function getOriginalRecovery(){
  const s=originalScope;
  if(!identityOnly||config.originalReadOnly!==true||config.originalWriteCandidate!==true||!s||s.demo)return null;
  if(journalEnabled()&&s.serverRecovery?.blocked)return {pending:true,available:s.serverRecovery.available,requestId:s.serverRecovery.requestId,cancellable:s.serverRecovery.cancellable===true,server:true,legacy:s.serverRecovery.legacy===true};
  let request;try{request=originalRecoveryRead(s.userId)}catch{return {pending:true,available:false}}
  if(request===null&&!originalUncertain)return null;
  return {pending:true,available:(journalEnabled()||config.originalRequestStatus===true)&&uuid(request),requestId:uuid(request)?request:null,server:journalEnabled(),cancellable:false};
 }
 async function cancelOriginalRequest(){return recoverServerJournal(true)}
 async function recoverOriginalRequest(){
  if(journalEnabled()&&!getOriginalRecovery()?.legacy)return recoverServerJournal(false);
  if(config.originalRequestStatus!==true)throw Error('MIGRATION_READ_ONLY');
  if(originalBusy)throw Error('BUSY');
  const scope=originalScope,marker=getOriginalRecovery();
  if(!scope||!marker?.available)throw Error('ORIGINAL_RECOVERY_REQUIRED');
  const request=marker.requestId;
  originalBusy=true;
  try{return await recoveryLock(scope.userId,async()=>{
   const result=await guarded(async user=>{
    if(originalScope!==scope||user.id!==scope.userId||originalRecoveryRead(user.id)!==request)throw Error('WORKSPACE_CHANGED');
    return client.rpc('get_original_request_status',{p_request:request});
   });
   if(originalScope!==scope||activeUser!==scope.userId||originalRecoveryRead(scope.userId)!==request)throw Error('WORKSPACE_CHANGED');
   if(!result||Object.keys(result).sort().join(',')!=='contract,requestId,status'||result.contract!=='GASBOLA_ORIGINAL_REQUEST_STATUS_V1'||result.requestId!==request||!['COMMITTED','UNKNOWN','AMBIGUOUS'].includes(result.status))throw Error('INVALID_RESPONSE');
   if(result.status==='COMMITTED'){
    originalRecoveryClear(scope.userId,request);originalUncertain=false;originalScope=null;
   }
   return result.status;
  })}finally{originalBusy=false}
 }
 // Two fixed, private jersey slots per approved regular club. Separate from general UAT writes.
 const integrationCatalog=Object.freeze(Object.fromEntries([["GEMINI_TEXT","TEXT","Google Gemini"],["DEEPSEEK_TEXT","TEXT","DeepSeek"],["CLAUDE_TEXT","TEXT","Anthropic Claude"],["AIPORT_TEXT","TEXT","AIport"],["BANGUNWEB_TEXT","TEXT","BangunWeb"],["DATTIO_TEXT","TEXT","Dattio AI"],["GEMINI_IMAGE","IMAGE","Google Gemini Image"],["FLUX_IMAGE","IMAGE","Black Forest Labs FLUX"],["SEEDREAM_IMAGE","IMAGE","BytePlus Seedream"],["SEEDANCE_VIDEO","VIDEO","BytePlus Seedance"],["VEO_VIDEO","VIDEO","Google Veo"],["DANA_MERCHANT","PAYMENT","DANA Bisnis"],["QRIS_PROVIDER","PAYMENT","QRIS provider"],["WHATSAPP","NOTIFICATION","WhatsApp Business"],["ASSET_STORAGE","STORAGE","Supabase Storage"],["PUBLISHING","PUBLISHING","Publishing provider"]].map(([id,capability,label])=>[id,Object.freeze({capability,label})])));
 const integrationModel=v=>typeof v==='string'&&(v===''||/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(v)&&!/^(sk-|AIza|sb_|eyJ|aip_)/i.test(v));
 const integrationLimits=(calls,budget)=>Number.isSafeInteger(calls)&&calls>=0&&calls<=100&&Number.isSafeInteger(budget)&&budget>=0&&budget<=1000000&&(calls===0)===(budget===0);
 const integrationProvider=(id,model)=>Object.hasOwn(integrationCatalog,id)&&integrationModel(model)&&(['TEXT','IMAGE','VIDEO'].includes(integrationCatalog[id].capability)||model==='');
 async function suspendedHistory(input){
  const scope=originalScope;
  if(!identityOnly||config.originalSuspendedHistoryCandidate!==true||!scope||scope.demo||input?.section==='commerce'&&config.originalCommerceCandidate!==true)throw Error('FORBIDDEN');
  return guarded(async user=>{
   if(originalScope!==scope||scope.userId!==user.id)throw Error('WORKSPACE_CHANGED');
   const call=platformContract.historyRequest(input),d=platformContract.historyResponse(input,unwrap(await client.rpc(call.name,call.args)),user.id);
   if(originalScope!==scope)throw Error('WORKSPACE_CHANGED');return d;
  });
 }
 async function platformControl(input){
  const scope=originalScope;
  if(!identityOnly||config.originalWriteCandidate!==true||config.originalPlatformConsoleCandidate!==true||!scope||scope.demo||scope.rows.platform!==true)throw Error('FORBIDDEN');
  if(!input||typeof input!=='object')throw Error('INVALID_INPUT');
  if(input.op==='write'&&input.action==='PUBLISH'&&config.originalPlatformPublicContentCandidate!==true)throw Error('PUBLICATION_DISABLED');
  if(input.op==='editClub'&&config.originalPlatformClubEditCandidate!==true)throw Error('FORBIDDEN');
  if(['clubPreflight','transitionClub'].includes(input.op)&&config.originalPlatformClubLifecycleCandidate!==true)throw Error('FORBIDDEN');
  if(input.op==='commerceCleanup'&&(config.originalPlatformClubLifecycleCandidate!==true||config.originalCommerceCandidate!==true))throw Error('FORBIDDEN');
  return guarded(async user=>{
   if(originalScope!==scope||scope.userId!==user.id)throw Error('WORKSPACE_CHANGED');
   if(!platformContract)throw Error('PLATFORM_CONTRACT_UNAVAILABLE');
   const call=platformContract.request(input),result=platformContract.response(input,unwrap(await client.rpc(call.name,call.args)),user.id);
   if(originalScope!==scope)throw Error('WORKSPACE_CHANGED');return {data:result};
  });
 }
 async function integrationControl(input=null){
  const scope=originalScope;
  if(!identityOnly||config.originalWriteCandidate!==true||config.originalIntegrationControlCandidate!==true||!scope||scope.demo||scope.rows.platform!==true)throw Error('FORBIDDEN');
  return guarded(async user=>{
   if(originalScope!==scope||scope.userId!==user.id)throw Error('WORKSPACE_CHANGED');
   if(input===null){
    const d=unwrap(await client.rpc('get_integration_control'));
    if(originalScope!==scope)throw Error('WORKSPACE_CHANGED');
    if(!d||Object.keys(d).sort().join(',')!=='contract,executionEnabled,paymentEnabled,providers,userId'||d.contract!=='GASBOLA_INTEGRATION_CONTROL_V1'||d.userId!==user.id||d.executionEnabled!==false||d.paymentEnabled!==false||!Array.isArray(d.providers)||d.providers.length!==Object.keys(integrationCatalog).length-Number(!d.providers.some(p=>p?.id==='AIPORT_TEXT'))-Number(!d.providers.some(p=>p?.id==='BANGUNWEB_TEXT'))-Number(!d.providers.some(p=>p?.id==='DATTIO_TEXT'))||new Set(d.providers.map(p=>p?.id)).size!==d.providers.length||d.providers.some(p=>!p||Object.keys(p).sort().join(',')!=='capability,credentialStatus,dailyBudgetIdr,dailyCalls,executionEnabled,id,label,modelId,revision,updatedAt'||!integrationProvider(p.id,p.modelId)||p.id==='DATTIO_TEXT'&&(p.modelId!=='glm-5.2'||p.dailyCalls!==1||p.dailyBudgetIdr!==1)||p.id==='BANGUNWEB_TEXT'&&(p.modelId!=='deepseek-v4.1-flash'||p.dailyCalls!==1||p.dailyBudgetIdr!==10)||p.capability!==integrationCatalog[p.id].capability||p.label!==integrationCatalog[p.id].label||!integrationLimits(p.dailyCalls,p.dailyBudgetIdr)||p.executionEnabled!==false||p.credentialStatus!=='NOT_VERIFIED'||!revision(p.revision)||typeof p.updatedAt!=='string'||!Number.isFinite(Date.parse(p.updatedAt))))throw Error('INVALID_WORKSPACE_RESPONSE');
    return {data:d};
   }
   if(!input||Object.keys(input).sort().join(',')!=='budget,calls,model,provider,request,revision'||!uuid(input.request)||!revision(input.revision)||['BANGUNWEB_TEXT','DATTIO_TEXT'].includes(input.provider)||!integrationProvider(input.provider,input.model)||!integrationLimits(input.calls,input.budget))throw Error('INVALID_INPUT');
   const d=unwrap(await client.rpc('save_integration_policy',{p_provider:input.provider,p_revision:input.revision,p_request:input.request,p_model:input.model,p_calls:input.calls,p_budget:input.budget}));
   if(originalScope!==scope)throw Error('WORKSPACE_CHANGED');
   if(!d||Object.keys(d).sort().join(',')!=='executionEnabled,id,revision'||d.id!==input.provider||d.revision!==input.revision+1||d.executionEnabled!==false)throw Error('INVALID_RESPONSE');
   return {data:d};
  });
 }
 async function aiProduction(body){
  const scope=originalScope;
  const mediaOps=['customerMediaQuote','customerMediaRun','customerMediaStatus','customerMediaHistory','customerMediaCancel','customerMediaImport','customerMediaDownload'];
  const photoOps=['playerPhotoReferenceCheck','playerPhotoQuote','playerPhotoRun'];
  const photoCustomer=photoOps.includes(body?.op)||['customerCatalog','customerEntitlement','customerMediaHistory'].includes(body?.op)&&body.task==='identity.photo';
  const recoveryOnly=['customerMediaStatus','customerMediaCancel','customerMediaImport','customerMediaDownload'].includes(body?.op);
  const mediaCustomer=mediaOps.includes(body?.op)||['customerCatalog','customerEntitlement'].includes(body?.op)&&['identity.logo','media.video'].includes(body.task);
  const customerOps=['customerCatalog','customerEntitlement','customerQuote','customerRun','customerStatus','customerHistory','customerCancel',...mediaOps,...photoOps];
  const customer=customerOps.includes(body?.op);
  if(!identityOnly||config.originalWriteCandidate!==true||!scope||scope.demo||(customer?(photoCustomer?config.originalAIPlayerPhotoCandidate!==true:mediaCustomer?config.originalAICustomerMediaCandidate!==true&&!(recoveryOnly&&config.originalAIPlayerPhotoCandidate===true):config.originalAICustomerTextCandidate!==true):config.originalAIGatewayControlCandidate!==true||scope.rows.platform!==true))throw Error('FORBIDDEN');
  const allowedOps=['bangunwebCheck','bangunwebEvidence','catalog','quote','run','status','history','mediaQuote','mediaRun','mediaStatus','mediaImport','mediaDownload','mediaHistory','mediaControl','billingRead','billingRecord','creditRead','cancelUnclaimed','contextPreview','contextReadiness','jerseyReferenceCheck','jerseyQuote','jerseyRunPilot','entitlementAdminRead','entitlementAdminSave','customerCreditAdminRead','customerCreditAdminGrant',...customerOps];
  if(!body||!allowedOps.includes(body.op)||JSON.stringify(body).length>12000)throw Error('INVALID_INPUT');
  const contextTasks={
   'competition.preview':{record:'fixtureId',fields:'home,away,date,time,venue,context',contract:'GASBOLA_CANONICAL_FIXTURE_CONTEXT_V1',source:'CANONICAL_FIXTURE'},
   'competition.report':{record:'fixtureId',fields:'home,away,score,matchFacts',contract:'GASBOLA_CANONICAL_FIXTURE_CONTEXT_V1',source:'CANONICAL_FIXTURE'},
   'media.bulletin':{record:'fixtureId',fields:'period,events,results',contract:'GASBOLA_CANONICAL_FIXTURE_CONTEXT_V1',source:'CANONICAL_FIXTURE'},
   'report.narrative':{record:'fixtureId',fields:'period,verifiedFacts',contract:'GASBOLA_CANONICAL_FIXTURE_CONTEXT_V1',source:'CANONICAL_FIXTURE'},
   'finance.summary':{record:null,fields:'period,verifiedTotals',contract:'GASBOLA_CANONICAL_FINANCE_CONTEXT_V1',source:'CANONICAL_FINANCE_SUMMARY'},
   'agenda.mabar':{record:'agendaId',fields:'date,time,venue,capacity,fee,registration',contract:'GASBOLA_CANONICAL_MABAR_CONTEXT_V1',source:'CANONICAL_AGENDA'}
  };
  const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===k.split(',').sort().join(',');
  if(['entitlementAdminRead','entitlementAdminSave'].includes(body.op)&&config.originalAIEntitlementAdminCandidate!==true)throw Error('FORBIDDEN');
  if(['customerCreditAdminRead','customerCreditAdminGrant'].includes(body.op)){
   if(config.originalAIEntitlementAdminCandidate!==true||config.originalAICustomerCreditAdminCandidate!==true||body.target===scope.userId)throw Error('FORBIDDEN');
   if(!uuid(body.target))throw Error('INVALID_INPUT');
   if(body.op==='customerCreditAdminRead'){
    if(!keys(body,'op,target,requestId')||body.requestId!==null&&!uuid(body.requestId))throw Error('INVALID_INPUT');
   }else if(!keys(body,'op,target,requestId,units,reason,balance,confirmed')||!uuid(body.requestId)||body.confirmed!==true||
    !Number.isSafeInteger(body.units)||body.units<1||body.units>1000||!keys(body.balance,'available,held,spent')||
    !Object.values(body.balance).every(x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000000)||
    typeof body.reason!=='string'||body.reason.trim()!==body.reason||body.reason.length<3||body.reason.length>240||
    /[\u0000-\u001f\u007f]/.test(body.reason))throw Error('INVALID_INPUT');
  }
  const ctx=body.op==='contextPreview'&&Object.hasOwn(contextTasks,body.task)?contextTasks[body.task]:null;
  if(photoCustomer){
   if(['customerCatalog','customerEntitlement','customerMediaHistory'].includes(body.op)){if(!keys(body,'op,task,clubId')||body.task!=='identity.photo'||body.clubId!==null)throw Error('INVALID_INPUT')}
   else{
    const fields=body.op==='playerPhotoReferenceCheck'?'op,reference':body.op==='playerPhotoQuote'?'op,requestId,reference,input':'op,requestId,reference,input,quote,confirmed,transferConsent';
    if(!keys(body,fields)||!keys(body.reference,'projectId,revision,assetId,selfConsent')||!uuid(body.reference.projectId)||!uuid(body.reference.assetId)||!Number.isSafeInteger(body.reference.revision)||body.reference.revision<1||body.reference.selfConsent!==true)throw Error('INVALID_INPUT');
    if(body.op!=='playerPhotoReferenceCheck'&&(!uuid(body.requestId)||!keys(body.input,'style,background,lighting')))throw Error('INVALID_INPUT');
    if(body.op==='playerPhotoRun'&&(body.confirmed!==true||body.transferConsent!==true||!keys(body.quote,'requestId,inputDigest,manifestDigest,promptDigest,mode,model,resolution,policyRevision,mediaRevision,estimatedIdr,creditUnits')||body.quote.requestId!==body.requestId||!Number.isSafeInteger(body.quote.creditUnits)||body.quote.creditUnits<=0))throw Error('INVALID_INPUT');
   }
  }else if(mediaCustomer){
   if(['customerMediaStatus','customerMediaCancel','customerMediaImport','customerMediaDownload'].includes(body.op)){if(!keys(body,'op,requestId')||!uuid(body.requestId))throw Error('INVALID_INPUT')}
   else{
    const fields=body.op==='customerMediaQuote'?'op,task,clubId,input,options':body.op==='customerMediaRun'?'op,task,clubId,input,options,requestId,quote,confirmed':'op,task,clubId';
    if(!keys(body,fields)||!['identity.logo','media.video'].includes(body.task)||!uuid(body.clubId))throw Error('INVALID_INPUT');
    if(body.op==='customerMediaRun'&&(!uuid(body.requestId)||body.confirmed!==true||!keys(body.quote,'creditUnits,estimatedIdr,inputDigest,mediaRevision,mode,model,policyRevision,resolution')||!Number.isSafeInteger(body.quote.creditUnits)||body.quote.creditUnits<=0))throw Error('INVALID_INPUT');
    if(['customerMediaQuote','customerMediaRun'].includes(body.op)&&(!body.input||typeof body.input!=='object'||Array.isArray(body.input)||(body.task==='identity.logo'?(!keys(body.options,'aspect')||body.options.aspect!=='1:1'):(!keys(body.options,'aspect,duration')||body.options.aspect!=='9:16'||body.options.duration!==6))))throw Error('INVALID_INPUT');
    if(body.op!=='customerMediaHistory'&&!scope.rows.clubs.some(c=>c.id===body.clubId&&c.demo===false&&c.status==='APPROVED'&&c.member_status==='APPROVED'&&(c.role==='OWNER'||body.task==='media.video'&&c.role==='MATCH_ADMIN')))throw Error('FORBIDDEN');
   }
  }else if(customer){
   const roles={'identity.brandGuide':'OWNER','identity.bio':'OWNER','identity.playerBio':'SELF','recruitment.onboarding':'OWNER','agenda.training':'CLUB','sponsor.proposal':'OWNER','sponsor.outreach':'OWNER','media.caption':'CLUB','development.plan':'OWNER'};
   if(['customerStatus','customerCancel'].includes(body.op)){if(!keys(body,'op,requestId')||!uuid(body.requestId))throw Error('INVALID_INPUT')}
   else{
    const fields=body.op==='customerQuote'?'op,task,clubId,input':body.op==='customerRun'?'op,task,clubId,input,requestId,quote,confirmed':'op,task,clubId';
    if(!keys(body,fields)||!Object.hasOwn(roles,body.task)||(roles[body.task]==='SELF'?body.clubId!==null:!uuid(body.clubId)))throw Error('INVALID_INPUT');
    if(body.op==='customerRun'&&(!uuid(body.requestId)||body.confirmed!==true||!keys(body.quote,'creditUnits,estimatedIdr,inputDigest,model,policyRevision,provider,providerRevision')||!Number.isSafeInteger(body.quote.creditUnits)||body.quote.creditUnits<=0))throw Error('INVALID_INPUT');
    if(['customerQuote','customerRun'].includes(body.op)&&(!body.input||typeof body.input!=='object'||Array.isArray(body.input)))throw Error('INVALID_INPUT');
    // History remains own-job metadata even after club revocation; production and catalog require current scope.
    if(body.op!=='customerHistory'&&roles[body.task]!=='SELF'&&!scope.rows.clubs.some(c=>c.id===body.clubId&&c.demo===false&&c.status==='APPROVED'&&c.member_status==='APPROVED'&&(c.role==='OWNER'||roles[body.task]==='CLUB'&&c.role==='MATCH_ADMIN')))throw Error('FORBIDDEN');
   }
  }
  if(['jerseyReferenceCheck','jerseyQuote','jerseyRunPilot'].includes(body.op)){
   if(config.originalAIJerseyPilotCandidate!==true)throw Error('FORBIDDEN');
   if(!keys(body,body.op==='jerseyRunPilot'?'op,clubId,references,requestId,input,quote,confirmed,transferConsent':body.op==='jerseyQuote'?'op,clubId,references,requestId,input':'op,clubId,references')||body.op==='jerseyRunPilot'&&(body.confirmed!==true||body.transferConsent!==true||!keys(body.quote,'requestId,inputDigest,manifestDigest,version,mode,model,resolution,policyRevision,mediaRevision,estimatedIdr,creditUnits')||body.quote.requestId!==body.requestId)||body.op!=='jerseyReferenceCheck'&&(!uuid(body.requestId)||!body.input||typeof body.input!=='object'||Array.isArray(body.input))||!uuid(body.clubId)||!Array.isArray(body.references)||body.references.length<1||body.references.length>3||body.references.some(x=>!keys(x,'role,projectId,revision,assetId,consent')||!['CLUB_CREST','SPONSOR_LOGO','DESIGN_REFERENCE'].includes(x.role)||!uuid(x.projectId)||!uuid(x.assetId)||!Number.isSafeInteger(x.revision)||x.revision<1||x.consent!==true))throw Error('INVALID_INPUT');
   if(!scope.rows.clubs.some(c=>c.id===body.clubId&&c.demo===false&&c.status==='APPROVED'&&c.member_status==='APPROVED'&&c.role==='OWNER'))throw Error('FORBIDDEN');
  }
  if(body.op==='bangunwebCheck'&&!keys(body,'op')||body.op==='bangunwebEvidence'&&(!keys(body,'op,requestId')||!uuid(body.requestId)))throw Error('INVALID_INPUT');
  if(body.op==='contextReadiness'&&!keys(body,'op'))throw Error('INVALID_INPUT');
  if(body.op==='contextPreview'){
   if(!ctx||!keys(body,'op,task,clubId'+(ctx.record?','+ctx.record:''))||!uuid(body.clubId)||ctx.record&&!uuid(body[ctx.record]))throw Error('INVALID_INPUT');
   const roles=body.task==='finance.summary'?['OWNER','TREASURER']:['OWNER','MATCH_ADMIN'];
   if(!scope.rows.clubs.some(c=>c.id===body.clubId&&c.demo===false&&c.status==='APPROVED'&&c.member_status==='APPROVED'&&roles.includes(c.role)))throw Error('FORBIDDEN');
  }
  return guarded(async user=>{
   if(originalScope!==scope||scope.userId!==user.id)throw Error('WORKSPACE_CHANGED');
   if(typeof client.functions?.invoke!=='function')throw Error('AI_CATALOG_UNAVAILABLE');
   const result=await client.functions.invoke('ai-gateway',{body});
   if(originalScope!==scope)throw Error('WORKSPACE_CHANGED');
   if(result?.error||!result?.data||typeof result.data!=='object')throw Error('AI_REQUEST_UNCERTAIN');
   const d=result.data;
   if(body.op==='bangunwebCheck'||body.op==='bangunwebEvidence'){
    const models=['deepseek-v4.1-flash','glm-5.3-flash','gpt-6.2-sol','deepseek-v4-pro'];
    const count=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000000;
    if(d.actualBillingVerified!==false)throw Error('AI_REQUEST_UNCERTAIN');
    if(body.op==='bangunwebCheck'){
     if(!keys(d,'contract,models,routes,paidExecutionTested,actualBillingVerified')||d.contract!=='GASBOLA_BW_CATALOG_V1'||d.paidExecutionTested!==false||
      !Array.isArray(d.routes)||d.routes.length!==32||new Set(d.routes.map(x=>x?.task)).size!==32||
      !d.routes.every(x=>keys(x,'task,gate')&&typeof x.task==='string'&&/^[A-Za-z]+[.][A-Za-z]{1,50}$/.test(x.task)&&
       ['CAPTION_PILOT','TEXT_REVIEW','CANONICAL_REQUIRED','IMAGE_CONTRACT','REFERENCE_REVIEW','SILENT_VIDEO_UNVERIFIED'].includes(x.gate))||
      !Array.isArray(d.models)||d.models.length!==models.length||!models.every((name,i)=>keys(d.models[i],'model,state')&&d.models[i].model===name&&
      ['MATCH','REPRICE','UNSUPPORTED','MISSING'].includes(d.models[i].state)))throw Error('AI_CATALOG_UNAVAILABLE');
    }else if(!keys(d,'contract,requestId,model,reported,statement,agrees,reviewCharge,actualBillingVerified')||
      d.contract!=='GASBOLA_BW_EVIDENCE_V1'||d.requestId!==body.requestId||!models.includes(d.model)||!count(d.reported)||!count(d.statement)||
      typeof d.agrees!=='boolean'||typeof d.reviewCharge!=='boolean'||(d.agrees&&d.reported!==d.statement)||(!d.agrees&&!d.reviewCharge))throw Error('AI_REQUEST_UNCERTAIN');
   }
   if(body.op==='contextReadiness'){
    if(!keys(d,'contract,actor,previewTasks,executionEnabled,reviewRequired')||d.contract!=='GASBOLA_CANONICAL_CONTEXT_READINESS_V1'||d.actor!==user.id||d.executionEnabled!==false||d.reviewRequired!==true||!Array.isArray(d.previewTasks)||new Set(d.previewTasks).size!==d.previewTasks.length||d.previewTasks.some(t=>!Object.hasOwn(contextTasks,t)))throw Error('INVALID_WORKSPACE_RESPONSE');
   }
   if(ctx){
    if(!keys(d,'contract,task,clubId,source,input,reviewRequired,executionEnabled'+(ctx.record?','+ctx.record:''))||d.contract!==ctx.contract||d.task!==body.task||d.clubId!==body.clubId||d.source!==ctx.source||ctx.record&&d[ctx.record]!==body[ctx.record]||d.reviewRequired!==true||d.executionEnabled!==false||!keys(d.input,ctx.fields)||Object.values(d.input).some(v=>typeof v!=='string'||!v.trim()||v.length>800)||JSON.stringify(d.input).length>6000)throw Error('INVALID_WORKSPACE_RESPONSE');
   }
   return {data:d};
  });
 }
 async function aiProviderCheck(){
  const scope=originalScope;
  if(!identityOnly||config.originalWriteCandidate!==true||config.originalAIGatewayControlCandidate!==true||!scope||scope.demo||scope.rows.platform!==true)throw Error('FORBIDDEN');
  return guarded(async user=>{
   if(originalScope!==scope||scope.userId!==user.id)throw Error('WORKSPACE_CHANGED');
   if(typeof client.functions?.invoke!=='function')throw Error('AI_CATALOG_UNAVAILABLE');
   const result=await client.functions.invoke('ai-gateway',{body:{op:'providerCheck'}});
   if(originalScope!==scope)throw Error('WORKSPACE_CHANGED');
   if(result?.error)throw Error('AI_CATALOG_UNAVAILABLE');
   const d=result?.data;
   if(!d||Object.keys(d).sort().join(',')!=='actualBillingVerified,catalogVerified,models,paidExecutionTested,provider'||d.provider!=='AIPORT_TEXT'||d.catalogVerified!==true||d.actualBillingVerified!==false||d.paidExecutionTested!==false||!Array.isArray(d.models)||!d.models.length||d.models.length>500||new Set(d.models).size!==d.models.length||d.models.some(m=>typeof m!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(m)||/^(sk-|AIza|sb_|eyJ|aip_)/i.test(m)))throw Error('INVALID_WORKSPACE_RESPONSE');
   return {data:d};
  });
 }
 async function aiDefaultSetup(request){
  const scope=originalScope;if(!identityOnly||config.originalWriteCandidate!==true||config.originalAIGatewayControlCandidate!==true||config.originalAIDefaultSetupCandidate!==true||!scope||scope.demo||scope.rows.platform!==true||!uuid(request))throw Error('FORBIDDEN');
  return guarded(async user=>{if(originalScope!==scope||scope.userId!==user.id)throw Error('WORKSPACE_CHANGED');const d=unwrap(await client.rpc('save_ai_default_setup',{p_request:request}));if(originalScope!==scope)throw Error('WORKSPACE_CHANGED');if(d?.contract!=='GASBOLA_AI_DEFAULT_SETUP_V2'||d.revision!==38||d.changes!==39||d.executionEnabled!==false)throw Error('INVALID_RESPONSE');return {data:d}});
 }
 async function aiGatewayControl(input=null){
  const scope=originalScope,cat={"club.announcement":{"capability":"TEXT","state":"TEXT_PILOT_CANDIDATE"},"identity.bio":{"capability":"TEXT","state":"TEXT_PILOT_CANDIDATE"},"identity.playerBio":{"capability":"TEXT","state":"TEXT_PILOT_CANDIDATE"},"identity.brandGuide":{"capability":"TEXT","state":"TEXT_PILOT_CANDIDATE"},"recruitment.caption":{"capability":"TEXT","state":"TEXT_PILOT_CANDIDATE"},"recruitment.onboarding":{"capability":"TEXT","state":"TEXT_PILOT_CANDIDATE"},"agenda.mabar":{"capability":"TEXT","state":"BLOCKED_PENDING_ADAPTER"},"agenda.training":{"capability":"TEXT","state":"TEXT_PILOT_CANDIDATE"},"competition.preview":{"capability":"TEXT","state":"BLOCKED_PENDING_ADAPTER"},"competition.report":{"capability":"TEXT","state":"BLOCKED_PENDING_ADAPTER"},"competition.tactics":{"capability":"TEXT","state":"TEXT_PILOT_CANDIDATE"},"finance.summary":{"capability":"TEXT","state":"BLOCKED_PENDING_ADAPTER"},"media.caption":{"capability":"TEXT","state":"TEXT_PILOT_CANDIDATE"},"media.bulletin":{"capability":"TEXT","state":"BLOCKED_PENDING_ADAPTER"},"media.calendar":{"capability":"TEXT","state":"TEXT_PILOT_CANDIDATE"},"sponsor.proposal":{"capability":"TEXT","state":"TEXT_PILOT_CANDIDATE"},"sponsor.contract":{"capability":"TEXT","state":"TEXT_PILOT_CANDIDATE"},"sponsor.outreach":{"capability":"TEXT","state":"TEXT_PILOT_CANDIDATE"},"sponsor.deliveryReport":{"capability":"TEXT","state":"BLOCKED_PENDING_ADAPTER"},"membership.offer":{"capability":"TEXT","state":"BLOCKED_PENDING_ADAPTER"},"merchandise.listing":{"capability":"TEXT","state":"BLOCKED_PENDING_ADAPTER"},"academy.program":{"capability":"TEXT","state":"BLOCKED_PENDING_ADAPTER"},"venue.offer":{"capability":"TEXT","state":"BLOCKED_PENDING_ADAPTER"},"development.plan":{"capability":"TEXT","state":"TEXT_PILOT_CANDIDATE"},"report.narrative":{"capability":"TEXT","state":"BLOCKED_PENDING_ADAPTER"},"identity.photo":{"capability":"IMAGE","state":"BLOCKED_PENDING_ADAPTER"},"identity.logo":{"capability":"IMAGE","state":"BLOCKED_PENDING_ADAPTER"},"identity.jersey":{"capability":"IMAGE","state":"BLOCKED_PENDING_ADAPTER"},"recruitment.poster":{"capability":"IMAGE","state":"BLOCKED_PENDING_ADAPTER"},"media.poster":{"capability":"IMAGE","state":"BLOCKED_PENDING_ADAPTER"},"merchandise.photo":{"capability":"IMAGE","state":"BLOCKED_PENDING_ADAPTER"},"media.video":{"capability":"VIDEO","state":"BLOCKED_PENDING_ADAPTER"}},providers=['GEMINI_TEXT','DEEPSEEK_TEXT','CLAUDE_TEXT','AIPORT_TEXT'];
  const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b,model=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(x)&&!/^(sk-|AIza|sb_|eyJ|aip_)/i.test(x);
  const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===k.split(',').sort().join(',');
  if(!identityOnly||config.originalWriteCandidate!==true||config.originalAIGatewayControlCandidate!==true||!scope||scope.demo||scope.rows.platform!==true)throw Error('FORBIDDEN');
  return guarded(async user=>{
   if(originalScope!==scope||scope.userId!==user.id)throw Error('WORKSPACE_CHANGED');
   if(input===null){
    const d=unwrap(await client.rpc('get_ai_gateway_control'));if(originalScope!==scope)throw Error('WORKSPACE_CHANGED');
    const g=d?.policy;
    if(!keys(d,'contract,actor,policy,routes,actualBillingVerified')||d.contract!=='GASBOLA_AI_CONTROL_V1'||d.actor!==user.id||d.actualBillingVerified!==false||!keys(g,'enabled,provider,dailyBudgetIdr,maxEstimatedIdr,userDailyCalls,maxTokens,revision')||typeof g.enabled!=='boolean'||!(g.provider===null||providers.includes(g.provider)||g.provider==='DATTIO_TEXT'&&g.dailyBudgetIdr===1&&g.maxEstimatedIdr===1&&g.userDailyCalls===1&&g.maxTokens===512||g.provider==='BANGUNWEB_TEXT'&&g.dailyBudgetIdr===10&&g.maxEstimatedIdr===10&&g.userDailyCalls===1&&g.maxTokens===512)||!int(g.dailyBudgetIdr,0,1000000)||!int(g.maxEstimatedIdr,0,g.dailyBudgetIdr)||!int(g.userDailyCalls,0,20)||!int(g.maxTokens,64,2048)||!revision(g.revision)||!Array.isArray(d.routes)||d.routes.length!==Object.keys(cat).length||new Set(d.routes.map(x=>x?.task)).size!==d.routes.length||d.routes.some(x=>!keys(x,'task,capability,state,provider,model,estimatedIdr,maxTokens')||!Object.hasOwn(cat,x.task)||x.capability!==cat[x.task].capability||x.state!==cat[x.task].state||!(x.provider===null&&x.model===null&&x.estimatedIdr===null&&x.maxTokens===null||x.provider==='DATTIO_TEXT'&&x.task==='media.caption'&&x.model==='glm-5.2'&&x.estimatedIdr===1&&x.maxTokens===512||x.provider==='BANGUNWEB_TEXT'&&x.task==='media.caption'&&x.model==='deepseek-v4.1-flash'&&x.estimatedIdr===10&&x.maxTokens===512||providers.includes(x.provider)&&model(x.model)&&int(x.estimatedIdr,1,1000000)&&int(x.maxTokens,64,2048)&&x.state==='TEXT_PILOT_CANDIDATE')))throw Error('INVALID_WORKSPACE_RESPONSE');
    return {data:d};
   }
   if(!keys(input,'request,revision,change')||!uuid(input.request)||!revision(input.revision))throw Error('INVALID_INPUT');
   const z=input.change;
   const valid=['DISABLE','MEDIA_DISABLE'].includes(z?.kind)?keys(z,'kind'):z?.kind==='CREDIT_PRICE'?keys(z,'kind,task,units')&&Object.hasOwn(cat,z.task)&&(cat[z.task].state==='TEXT_PILOT_CANDIDATE'||['identity.logo','identity.jersey','recruitment.poster','media.poster','media.video'].includes(z.task))&&int(z.units,1,100000):z?.kind==='CREDIT_GRANT'?keys(z,'kind,units')&&int(z.units,1,1000):z?.kind==='MEDIA_GLOBAL'?keys(z,'kind,dailyBudgetIdr')&&int(z.dailyBudgetIdr,1,1000000):z?.kind==='MEDIA_TASK'?keys(z,'kind,task,estimatedIdr')&&['identity.logo','identity.jersey','recruitment.poster','media.poster','media.video'].includes(z.task)&&int(z.estimatedIdr,1,1000000):z?.kind==='GLOBAL'?keys(z,'kind,provider,dailyBudgetIdr,maxEstimatedIdr,userDailyCalls,maxTokens')&&z.provider==='AIPORT_TEXT'&&int(z.dailyBudgetIdr,1,1000000)&&int(z.maxEstimatedIdr,1,z.dailyBudgetIdr)&&int(z.userDailyCalls,1,20)&&int(z.maxTokens,64,2048):z?.kind==='TASK'?keys(z,'kind,task,model,estimatedIdr,maxTokens')&&Object.hasOwn(cat,z.task)&&cat[z.task].state==='TEXT_PILOT_CANDIDATE'&&model(z.model)&&int(z.estimatedIdr,1,1000000)&&int(z.maxTokens,64,2048):false;
   if(!valid)throw Error('INVALID_INPUT');
   const d=unwrap(await client.rpc('save_ai_gateway_control',{p_request:input.request,p_revision:input.revision,p_change:z}));if(originalScope!==scope)throw Error('WORKSPACE_CHANGED');
   if(!keys(d,'revision,executionEnabled')||d.revision!==input.revision+1||d.executionEnabled!==false)throw Error('INVALID_RESPONSE');return {data:d};
  });
 }
 async function originalClubAsset(kind,club,slot,operation,blob=null){
  const scope=originalScope;
  if(!identityOnly||config.originalReadOnly!==true||(kind==='cover'?config.originalClubCoverCandidate!==true:kind!=='jersey'||config.originalJerseyAssets!==true)||!scope||scope.demo||!(kind==='cover'?slot==='profile':['primary','secondary'].includes(slot))||!['read','save','remove'].includes(operation)||typeof club!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(club))throw Error('FORBIDDEN');
  const membership=scope.rows.clubs.find(c=>c.id===club&&c.demo===false&&c.status==='APPROVED'&&c.member_status==='APPROVED');
  if(!membership||(operation!=='read'&&(membership.role!=='OWNER'||kind==='cover'&&config.originalWriteCandidate!==true)))throw Error('FORBIDDEN');
  const folder=kind+'/'+club,name=slot+'.webp',key=folder+'/'+name;
  const run=fn=>guarded(user=>{if(originalScope!==scope||user.id!==scope.userId)throw Error('WORKSPACE_CHANGED');return fn(client.storage.from('gasbola-media'))});
  const check=()=>{if(originalScope!==scope)throw Error('WORKSPACE_CHANGED')};
  const valid=b=>b&&b.type==='image/webp'&&Number.isInteger(b.size)&&b.size>=20&&b.size<=1572864;
  async function read(){const entries=await run(b=>b.list(folder,{limit:10,search:name}));check();if(!Array.isArray(entries))throw Error('INVALID_MEDIA');if(!entries.some(e=>e.name===name))return null;const data=await run(b=>b.download(key));check();if(!valid(data))throw Error('INVALID_MEDIA');return data}
  if(operation==='read')return read();
  if(operation==='save'){if(!valid(blob))throw Error('INVALID_MEDIA');await run(b=>b.upload(key,blob,{upsert:true,contentType:'image/webp',cacheControl:'0'}));check();const saved=await read();if(!saved||saved.size!==blob.size)throw Error('MEDIA_SAVE_NOT_VERIFIED');const x=new Uint8Array(await blob.arrayBuffer()),y=new Uint8Array(await saved.arrayBuffer());if(x.some((v,i)=>v!==y[i]))throw Error('MEDIA_SAVE_NOT_VERIFIED');check();return saved}
  await run(b=>b.remove([key]));check();if(await read())throw Error('MEDIA_DELETE_NOT_VERIFIED');return null;
 }
 async function originalJersey(club,slot,operation,blob=null){return originalClubAsset('jersey',club,slot,operation,blob)}
 async function originalCover(club,operation,blob=null){return originalClubAsset('cover',club,'profile',operation,blob)}
 function identityMediaScope(kind,subject,write=false){
  const scope=originalScope;
  if(!identityOnly||config.originalReadOnly!==true||config.originalIdentityMediaCandidate!==true||!scope||scope.demo||!['PROFILE','CLUB'].includes(kind)||write&&config.originalWriteCandidate!==true)throw Error('FORBIDDEN');
  const club=kind==='CLUB'?subject:null;
  if(kind==='PROFILE'&&subject||kind==='CLUB'&&!uuid(club))throw Error('INVALID_INPUT');
  if(club){const m=scope.rows.clubs.find(x=>x.id===club&&x.demo===false&&((x.status==='APPROVED'&&x.member_status==='APPROVED')||(!write&&x.status==='PENDING'&&x.member_status==='PENDING'&&x.role==='OWNER')));if(!m||write&&m.role!=='OWNER')throw Error('FORBIDDEN')}
  return {scope,club,target:club||scope.userId};
 }
 function validateIdentityMedia(row,kind,target){if(!row||row.contract!=='GASBOLA_IDENTITY_MEDIA_V1'||row.kind!==kind||row.subjectId!==target||!revision(row.revision)||row.jpeg!==null&&(typeof row.jpeg!=='string'||row.jpeg.length<28||row.jpeg.length>53336||!/^[A-Za-z0-9+/]+={0,2}$/.test(row.jpeg))||row.revision===0&&row.jpeg!==null)throw Error('INVALID_MEDIA');return {revision:row.revision,jpeg:row.jpeg}}
 async function identityMediaState(kind,subject){
  const {scope,club,target}=identityMediaScope(kind,subject);
  const row=await guarded(user=>{if(originalScope!==scope||user.id!==scope.userId)throw Error('WORKSPACE_CHANGED');return client.rpc('get_identity_media',{p_kind:kind,p_club:club})});
  if(originalScope!==scope)throw Error('WORKSPACE_CHANGED');const result=validateIdentityMedia(row,kind,target);
  if(result.revision===0){const old=await readOriginalMedia(kind,subject);if(old){let binary='';for(const x of new Uint8Array(await old.arrayBuffer()))binary+=String.fromCharCode(x);result.jpeg=btoa(binary)}}
  if(originalScope!==scope)throw Error('WORKSPACE_CHANGED');return result;
 }
 async function identityMediaWrite(kind,subject,expected,jpeg){
  const {scope,club,target}=identityMediaScope(kind,subject,true);
  if(!revision(expected)||expected>=2147483647||jpeg!==null&&(typeof jpeg!=='string'||jpeg.length<28||jpeg.length>53336||!/^[A-Za-z0-9+/]+={0,2}$/.test(jpeg)))throw Error('INVALID_INPUT');
  const row=await guarded(user=>{if(originalScope!==scope||user.id!==scope.userId)throw Error('WORKSPACE_CHANGED');return client.rpc('save_identity_media',{p_kind:kind,p_club:club,p_revision:expected,p_jpeg:jpeg})});
  if(originalScope!==scope)throw Error('WORKSPACE_CHANGED');const result=validateIdentityMedia(row,kind,target);
  if(result.revision!==expected+1||result.jpeg!==jpeg)throw Error('MEDIA_SAVE_NOT_VERIFIED');
  const confirmed=await identityMediaState(kind,subject);if(originalScope!==scope||confirmed.revision!==result.revision||confirmed.jpeg!==result.jpeg)throw Error('MEDIA_SAVE_NOT_VERIFIED');return confirmed;
 }
 function squadLogoScope(subject,write=false){
  const scope=originalScope;
  if(!identityOnly||config.originalReadOnly!==true||config.originalSquadLogoCandidate!==true||!scope||scope.demo||write&&config.originalWriteCandidate!==true||typeof subject!=='string')throw Error('FORBIDDEN');
  const parts=subject.split('|'),[kind,parent,team]=parts;if(parts.length!==3||!uuid(parent)||!['S','D','C'].includes(kind))throw Error('INVALID_INPUT');
  const source=(kind==='S'?scope.rows.seasons:kind==='D'?scope.rows.agendas:scope.rows.competitions)?.find(x=>x.id===parent);if(!source)throw Error('FORBIDDEN');
  const club=source.club_id,member=scope.rows.clubs.find(c=>c.id===club&&c.demo===false&&c.status==='APPROVED'&&c.member_status==='APPROVED');if(!member||write&&!['OWNER','MATCH_ADMIN'].includes(member.role))throw Error('FORBIDDEN');
  let parentKind=kind,parentId=parent,slot;
  if(kind==='C'){if(!uuid(team))throw Error('INVALID_INPUT');slot=scope.rows.teams?.find(t=>t.id===team&&t.competition_id===parent&&t.club_id===club)?.team_slot;if(source.season_id){parentKind='S';parentId=source.season_id}else if(source.agenda_id){parentKind='D';parentId=source.agenda_id}}
  else{if(!/^T[1-8]$/.test(team))throw Error('INVALID_INPUT');slot=Number(team.slice(1));if(slot>source.plan_teams)throw Error('FORBIDDEN')}
  if(!Number.isInteger(slot)||slot<1||slot>8)throw Error('FORBIDDEN');return {scope,club,kind,parent,team,parentKind,parentId,slot,subject};
 }
 function validateSquadLogo(row,t){
  if(!row||row.contract!=='GASBOLA_SQUAD_LOGO_V1'||row.subject!==t.subject||row.clubId!==t.club||row.parentKind!==t.parentKind||row.parentId!==t.parentId||row.slot!==t.slot||!revision(row.revision)||row.jpeg!==null&&(typeof row.jpeg!=='string'||row.jpeg.length<28||row.jpeg.length>53336||!/^[A-Za-z0-9+/]+={0,2}$/.test(row.jpeg))||row.revision===0&&row.jpeg!==null)throw Error('INVALID_MEDIA');return {revision:row.revision,jpeg:row.jpeg};
 }
 async function squadLogoState(subject){
  const t=squadLogoScope(subject),call=fn=>guarded(user=>{if(originalScope!==t.scope||user.id!==t.scope.userId)throw Error('WORKSPACE_CHANGED');return fn()});
  const row=await call(()=>client.rpc('get_squad_logo',{p_kind:t.kind,p_parent:t.parent,p_team:t.team}));if(originalScope!==t.scope)throw Error('WORKSPACE_CHANGED');
  const result=validateSquadLogo(row,t);
  if(result.revision===0&&t.parentKind==='S'){
   const rows=await call(()=>client.rpc('get_migrated_media',{p_club:t.club}));if(!Array.isArray(rows)||rows.length>160)throw Error('INVALID_MEDIA');
   const match=rows.filter(x=>x.kind==='SQUAD'&&x.clubId===t.club&&x.seasonId===t.parentId&&x.teamSlot===t.slot);
   if(match.length>1||match.length===1&&!/^legacy-regular-[a-f0-9]{64}\.jpg$/.test(match[0].objectName))throw Error('INVALID_MEDIA');
   if(match.length===1){const file=await call(()=>client.storage.from('gasbola-media').download(match[0].objectName));if(!file||file.type!=='image/jpeg'||!Number.isInteger(file.size)||file.size<20||file.size>40000)throw Error('INVALID_MEDIA');let binary='';for(const x of new Uint8Array(await file.arrayBuffer()))binary+=String.fromCharCode(x);result.jpeg=btoa(binary)}
  }if(originalScope!==t.scope)throw Error('WORKSPACE_CHANGED');return result;
 }
 async function squadLogoWrite(subject,expected,jpeg){
  const t=squadLogoScope(subject,true);if(!revision(expected)||expected>=2147483647||jpeg!==null&&(typeof jpeg!=='string'||jpeg.length<28||jpeg.length>53336||!/^[A-Za-z0-9+/]+={0,2}$/.test(jpeg)))throw Error('INVALID_INPUT');
  const row=await guarded(user=>{if(originalScope!==t.scope||user.id!==t.scope.userId)throw Error('WORKSPACE_CHANGED');return client.rpc('save_squad_logo',{p_kind:t.kind,p_parent:t.parent,p_team:t.team,p_revision:expected,p_jpeg:jpeg})});
  if(originalScope!==t.scope)throw Error('WORKSPACE_CHANGED');const result=validateSquadLogo(row,t);if(result.revision!==expected+1||result.jpeg!==jpeg)throw Error('MEDIA_SAVE_NOT_VERIFIED');
  const confirmed=await squadLogoState(subject);if(originalScope!==t.scope||confirmed.revision!==result.revision||confirmed.jpeg!==result.jpeg)throw Error('MEDIA_SAVE_NOT_VERIFIED');return confirmed;
 }
 async function readOriginalMedia(kind,subject){
  if(!identityOnly||config.originalReadOnly!==true||!originalScope)throw Error('FORBIDDEN');
  const scope=originalScope;if(kind==='MEMBER_PROFILE'){
   if(!config.originalParityExtensionCandidate||scope.demo) return null;const pref=scope.rows.extension?.photoPreferences?.find(z=>z.playerId===subject&&z.visible===true);if(!pref||!scope.clubs.includes(pref.clubId))return null;
   const result=await guarded(user=>{if(originalScope!==scope||user.id!==scope.userId)throw Error('WORKSPACE_CHANGED');return client.rpc('get_original_member_photo',{p_club:pref.clubId,p_player:subject})});if(originalScope!==scope)throw Error('WORKSPACE_CHANGED');if(!result?.objectName)return null;if(!/^legacy-regular-[a-f0-9]{64}\.jpg$/.test(result.objectName))throw Error('INVALID_MEDIA');
   const file=await guarded(user=>{if(originalScope!==scope||user.id!==scope.userId)throw Error('WORKSPACE_CHANGED');return client.storage.from('gasbola-media').download(result.objectName)});if(originalScope!==scope||file?.type!=='image/jpeg'||!Number.isInteger(file.size)||file.size<20||file.size>40000)throw Error('INVALID_MEDIA');return file;
  }
  if(!['PROFILE','CLUB'].includes(kind))return null;
  if(scope.demo)return null;const club=kind==='CLUB'?subject:null;if(club&&!scope.clubs.includes(club))throw Error('FORBIDDEN');
  const rows=await guarded(user=>{if(originalScope!==scope||user.id!==scope.userId)throw Error('WORKSPACE_CHANGED');return client.rpc('get_migrated_media',{p_club:club})});
  if(originalScope!==scope||!Array.isArray(rows)||rows.length>160)throw Error('INVALID_WORKSPACE_RESPONSE');
  const match=rows.filter(r=>r?.kind===kind&&(kind==='PROFILE'?r.clubId===null:r.clubId===club)&&r.seasonId===null&&r.teamSlot===null);
  if(!match.length)return null;if(match.length!==1||!/^legacy-regular-[a-f0-9]{64}\.jpg$/.test(match[0].objectName))throw Error('INVALID_WORKSPACE_RESPONSE');
  const file=await guarded(user=>{if(originalScope!==scope||user.id!==scope.userId)throw Error('WORKSPACE_CHANGED');return client.storage.from('gasbola-media').download(match[0].objectName)});
  if(originalScope!==scope||!file||file.type!=='image/jpeg'||!Number.isInteger(file.size)||file.size<20||file.size>40000)throw Error('INVALID_MEDIA');return file;
 }
 function validBusinessDraft(x){return !!x&&Object.keys(x).sort().join(',')==='offers,payment'&&['UNDECIDED','DANA','EXISTING_QRIS','TRANSFER'].includes(x.payment)&&Array.isArray(x.offers)&&x.offers.length<=8&&new Set(x.offers.map(o=>o?.category)).size===x.offers.length&&x.offers.every(o=>o&&Object.keys(o).sort().join(',')==='category,price,title'&&['MEMBERSHIP','MABAR','SEASON','TOURNAMENT','SPONSOR','MERCHANDISE','ACADEMY','VENUE'].includes(o.category)&&typeof o.title==='string'&&o.title.trim().length>=2&&o.title.length<=80&&Number.isSafeInteger(o.price)&&o.price>=0&&o.price<=10000000)}
 function validateBusinessDraft(row,club){if(!row||row.contract!=='GASBOLA_BUSINESS_DRAFT_V1'||row.clubId!==club||row.paymentEnabled!==false||!revision(row.revision)||!validBusinessDraft(row.draft))throw Error('INVALID_BUSINESS_DRAFT');return {clubId:club,revision:row.revision,draft:{payment:row.draft.payment,offers:row.draft.offers.map(o=>({category:o.category,title:o.title,price:o.price}))}}}
 async function clubGallery(input){
  const scope=originalScope,club=input?.clubId,op=input?.op;
  const membership=scope?.rows.clubs.find(c=>c.id===club&&c.demo===false&&c.status==='APPROVED'&&c.member_status==='APPROVED');
  if(!identityOnly||config.originalClubGalleryCandidate!==true||!scope||scope.demo||!uuid(club)||!membership||op!=='LIST'&&(membership.role!=='OWNER'||config.originalWriteCandidate!==true))throw Error('FORBIDDEN');
  if(!['LIST','ADD','PUBLISH','WITHDRAW','DELETE'].includes(op)||op!=='LIST'&&(!uuid(input.id)||!Number.isSafeInteger(input.revision)||input.revision<0))throw Error('INVALID_INPUT');
  const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
  const jpeg=x=>typeof x==='string'&&x.length>=28&&x.length<=133336&&/^[A-Za-z0-9+/]+={0,2}$/.test(x);
  if(op==='ADD'&&(input.revision!==0||typeof input.caption!=='string'||input.caption.length>160||!jpeg(input.jpeg)))throw Error('INVALID_INPUT');
  if(op!=='ADD'&&(input.caption!=null||input.jpeg!=null)||op==='LIST'&&(input.id!=null||input.revision!=null)||!['LIST','ADD'].includes(op)&&input.revision<1)throw Error('INVALID_INPUT');
  const d=await guarded(user=>{
   if(originalScope!==scope||scope.userId!==user.id)throw Error('WORKSPACE_CHANGED');
   if(op==='ADD')return client.functions.invoke('club-gallery-upload',{body:{clubId:club,id:input.id,caption:input.caption,jpeg:input.jpeg}});
   return client.rpc('club_gallery',{p_club:club,p_op:op,p_id:input.id??null,p_revision:input.revision??null,p_caption:input.caption??null,p_jpeg:input.jpeg??null});
  });
  if(originalScope!==scope)throw Error('WORKSPACE_CHANGED');
  if(!exact(d,['contract','clubId','owner','showcase','rows'])||d.contract!=='GASBOLA_CLUB_GALLERY_V1'||d.clubId!==club||d.owner!==(membership.role==='OWNER')||typeof d.showcase!=='boolean'||!Array.isArray(d.rows)||d.rows.length>12||d.rows.some(x=>!exact(x,['id','revision','caption','published','jpeg'])||!uuid(x.id)||!Number.isSafeInteger(x.revision)||x.revision<1||typeof x.caption!=='string'||x.caption.length>160||typeof x.published!=='boolean'||!jpeg(x.jpeg)||!d.owner&&(!x.published||!d.showcase)||x.published&&!d.showcase)||new Set(d.rows.map(x=>x.id)).size!==d.rows.length)throw Error('INVALID_GALLERY_RESPONSE');
  return d;
 }
 async function creativeProject(input){
  const scope=originalScope,club=input?.clubId??null,op=input?.op,project=input?.id??null,asset=input?.assetId??null;
  if(!identityOnly||config.originalReadOnly!==true||config.originalWriteCandidate!==true||config.originalCreativeProjectsCandidate!==true||!scope||scope.demo)throw Error('FORBIDDEN');
  const validId=v=>uuid(v)&&v===v.toLowerCase();
  if(club!==null&&(!validId(club)||!scope.rows.clubs.some(c=>c.id===club&&c.demo===false&&c.status==='APPROVED'&&c.member_status==='APPROVED'&&c.role==='OWNER')))throw Error('FORBIDDEN');
  if(!['LIST','GET','SAVE','DELETE','RESERVE','RETIRE','RELEASE','DOWNLOAD','UPLOAD','REMOVE'].includes(op)||op!=='LIST'&&!validId(project))throw Error('INVALID_INPUT');
  const run=fn=>guarded(user=>{if(originalScope!==scope||user.id!==scope.userId)throw Error('WORKSPACE_CHANGED');return fn()});
  const check=()=>{if(originalScope!==scope)throw Error('WORKSPACE_CHANGED')};
  if(['DOWNLOAD','UPLOAD','REMOVE'].includes(op)){
   if(!validId(asset))throw Error('INVALID_ASSET');const path=project+'/'+asset+'.png';
   const r=await run(()=>client.rpc('creative_project_command',{p_club:club,p_project:project,p_op:'GET',p_revision:null,p_title:null,p_doc:null,p_asset:null}));check();
   if(r?.contract!=='GASBOLA_CREATIVE_PROJECT_V1'||r.id!==project||r.clubId!==club||r.publicationEnabled!==false||!Array.isArray(r.assets)||!r.assets.some(x=>x.id===asset&&x.path===path&&(op==='REMOVE'?x.retired===true:x.retired===false)))throw Error('FORBIDDEN');
   const storage=()=>client.storage.from('gasbola-creative');
   const valid=b=>b&&b.type==='image/png'&&Number.isInteger(b.size)&&b.size>=8&&b.size<=524288;
   if(op==='DOWNLOAD'){const b=await run(()=>storage().download(path));check();if(!valid(b))throw Error('INVALID_ASSET');return b}
   if(op==='UPLOAD'){const b=input.blob;if(!valid(b))throw Error('INVALID_ASSET');await run(()=>storage().upload(path,b,{upsert:false,contentType:'image/png',cacheControl:'0'}));check();const saved=await run(()=>storage().download(path));check();if(!valid(saved)||saved.size!==b.size)throw Error('ASSET_SAVE_NOT_VERIFIED');const x=new Uint8Array(await b.arrayBuffer()),y=new Uint8Array(await saved.arrayBuffer());check();if(x.some((v,i)=>v!==y[i]))throw Error('ASSET_SAVE_NOT_VERIFIED');return true}
   await run(()=>storage().remove([path]));check();return true;
  }
  if(!['LIST','GET'].includes(op)&&(!revision(input.revision)||input.revision>=2147483647))throw Error('INVALID_REVISION');
  if(['RESERVE','RETIRE','RELEASE'].includes(op)&&!validId(asset))throw Error('INVALID_ASSET');
  const result=await run(()=>client.rpc('creative_project_command',{p_club:club,p_project:project,p_op:op,p_revision:input.revision??null,p_title:input.title??null,p_doc:input.document??null,p_asset:asset}));check();return result;
 }
 const commercialFields=Object.freeze({MEMBERSHIP:['benefits','period','eligibility','registration'],MERCHANDISE:['specs','stockRecorded','orderMethod'],ACADEMY:['audience','objective','schedule','coach','registration'],VENUE:['venue','facilities','plannedSlots','bookingMethod'],SPONSOR:['period','agreedDeliverables','evidenceReferences','gaps']});
 const commercialKeys=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===[...ks].sort().join(',');
 function commercialValid(category,d){const fields=commercialFields[category];return !!fields&&commercialKeys(d,fields)&&fields.every(k=>k==='stockRecorded'?Number.isSafeInteger(d[k])&&d[k]>=0&&d[k]<=999999:typeof d[k]==='string'&&d[k].trim().length>0&&d[k].length<=(k==='period'?160:800)&&!/[\u0000-\u001f\u007f]/.test(d[k]))}
 function commercialReceipt(d,club){
  if(!commercialKeys(d,['contract','clubId','baseRevision','revision','records','draftOnly','paymentEnabled'])||d.contract!=='GASBOLA_COMMERCIAL_DETAILS_V1'||d.clubId!==club||!revision(d.baseRevision)||!revision(d.revision)||d.draftOnly!==true||d.paymentEnabled!==false||!d.records||typeof d.records!=='object'||Array.isArray(d.records)||Object.keys(d.records).length>5)throw Error('INVALID_COMMERCIAL_DETAILS');
  for(const [category,x] of Object.entries(d.records)){if(!Object.hasOwn(commercialFields,category)||!commercialKeys(x,['baseRevision','offerTitle','offerPrice','details','provenance','recordedAt'])||!revision(x.baseRevision)||x.baseRevision<1||x.baseRevision>d.baseRevision||typeof x.offerTitle!=='string'||x.offerTitle.trim().length<2||x.offerTitle.length>80||!Number.isSafeInteger(x.offerPrice)||x.offerPrice<0||x.offerPrice>10000000||x.provenance!=='OWNER_RECORDED_DRAFT'||typeof x.recordedAt!=='string'||!Number.isFinite(Date.parse(x.recordedAt))||!commercialValid(category,x.details))throw Error('INVALID_COMMERCIAL_DETAILS')}
  return d;
 }
 function commerceProjection(d,club,manager,membership,receiptOffset=0){
  const integer=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
  const cat=x=>['MERCHANDISE','ACADEMY','VENUE'].includes(x);
  const stamp=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
  const title=x=>typeof x==='string'&&x.trim().length>=2&&x.length<=80;
  const unique=rows=>new Set(rows.map(x=>x.id)).size===rows.length;
  const fail=()=>{throw Error('INVALID_COMMERCE_RESPONSE')};
  if(!d||d.contract!=='GASBOLA_COMMERCE_V1'||d.clubId!==club||d.manage!==manager||d.paymentEnabled!==false||typeof d.moreOffers!=='boolean'||typeof d.moreOrders!=='boolean'||!Array.isArray(d.offers)||!Array.isArray(d.orders)||d.offers.length>50||d.orders.length>50)fail();
  if(d.offers.some(o=>!o||!uuid(o.id)||!cat(o.category)||!title(o.title)||!integer(o.unit_price,0,10000000)||!integer(o.capacity,1,10000)||!integer(o.remaining,0,o.capacity)||!integer(o.revision,1,Number.MAX_SAFE_INTEGER)||!stamp(o.created_at)||!['DRAFT','ACTIVE','ARCHIVED'].includes(o.status)||(!manager&&o.status!=='ACTIVE')))fail();
  if(d.orders.some(q=>!q||!uuid(q.id)||!uuid(q.offer_id)||!uuid(q.buyer_membership_id)||(!manager&&q.buyer_membership_id!==membership)||!cat(q.category)||!title(q.offer_title)||!integer(q.unit_price,0,10000000)||!integer(q.quantity,1,10000)||q.amount!==q.unit_price*q.quantity||!integer(q.revision,1,Number.MAX_SAFE_INTEGER)||!stamp(q.created_at)||!['UNPAID','NO_PAYMENT_REQUIRED','CANCELLED'].includes(q.status)||(q.status==='CANCELLED'?!stamp(q.cancelled_at):q.cancelled_at!==null)||(q.status!=='CANCELLED'&&(q.amount===0)!==(q.status==='NO_PAYMENT_REQUIRED'))||!['NONE','RECORDED','REVERSED'].includes(q.settlement_state)||(q.amount===0&&q.settlement_state!=='NONE')||(q.status==='CANCELLED'&&(q.settlement_state==='RECORDED'||q.fulfilled_at!==null))||(q.fulfilled_at!==null&&!stamp(q.fulfilled_at))||q.invoice_status!==(q.amount===0?null:q.status==='CANCELLED'?'CANCELLED':q.settlement_state==='RECORDED'?'PAID':'UNPAID')))fail();
  if(d.orders.some(q=>!integer(q.amount,0,10000000)||typeof q.cancel_blocked!=='boolean'||
    ((q.status==='CANCELLED'||q.fulfilled_at!==null||q.settlement_state==='RECORDED')&&!q.cancel_blocked)||
    (manager?(!['NONE','ELIGIBLE','REVIEW','NOT_APPLICABLE'].includes(q.receipt_state)||
     (q.receipt_state==='ELIGIBLE'?!uuid(q.receipt_entry_id):q.receipt_entry_id!==null)||
     (['ELIGIBLE','REVIEW'].includes(q.receipt_state)&&!q.cancel_blocked)||
     ((q.status==='CANCELLED'||q.amount===0||q.settlement_state==='RECORDED')!==(q.receipt_state==='NOT_APPLICABLE'))):
     (q.receipt_state!==null||q.receipt_entry_id!==null))))fail();
  if(manager){
   if(!Array.isArray(d.summary)||d.summary.length!==3||new Set(d.summary.map(x=>x?.category)).size!==3||
    d.summary.some(x=>!x||!cat(x.category)||!['active_orders','cancelled_orders','fulfilled_orders','order_value','linked_receipts','open_invoice_value'].every(k=>integer(x[k],0,Number.MAX_SAFE_INTEGER))||
      x.fulfilled_orders>x.active_orders||x.linked_receipts+x.open_invoice_value!==x.order_value||!Number.isSafeInteger(x.linked_receipts+x.open_invoice_value)))fail();
   const l=d.ledger;
   if(!l||!['cash_in','cash_out','membership_receipts','commerce_receipts','unattributed_receipts','net_expense','correction_count','open_dues_count','open_dues_value','net_receipts'].every(k=>integer(l[k],0,Number.MAX_SAFE_INTEGER))||
    !Number.isSafeInteger(l.cash_balance)||l.cash_balance!==l.cash_in-l.cash_out||
    l.net_receipts!==l.membership_receipts+l.commerce_receipts+l.unattributed_receipts||
    typeof l.reconciled!=='boolean'||l.reconciled!==(l.cash_balance===l.net_receipts-l.net_expense&&l.commerce_receipts===d.summary.reduce((n,x)=>n+x.linked_receipts,0)))fail();
   const ex=d.exceptions;
   if(!ex||!['receipt_count','receipt_value','link_required_count','receipt_review_count','fulfilled_unpaid_count','fulfilled_unpaid_value','paid_unfulfilled_count'].every(k=>integer(ex[k],0,Number.MAX_SAFE_INTEGER))||
    ex.receipt_value!==l.unattributed_receipts||ex.link_required_count+ex.receipt_review_count>ex.receipt_count||
    ex.fulfilled_unpaid_value>d.summary.reduce((n,x)=>n+x.open_invoice_value,0)||
    ex.more_receipts!==(ex.receipt_count>receiptOffset+50)||!Array.isArray(ex.receipts)||ex.receipts.length!==Math.min(Math.max(0,ex.receipt_count-receiptOffset),50)||!unique(ex.receipts)||
    ex.receipts.some(e=>!e||!uuid(e.id)||typeof e.title!=='string'||!e.title.trim()||e.title.length>180||!integer(e.amount_idr,1,10000000)||!stamp(e.recorded_at)||
     !['UNATTRIBUTED','UNKNOWN_ORDER','CANCELLED_ORDER','FREE_ORDER','ALREADY_SETTLED','DUPLICATE_REFERENCE','RECEIPT_MISMATCH','LINK_REQUIRED'].includes(e.reason)||
     (['UNATTRIBUTED','UNKNOWN_ORDER'].includes(e.reason)?e.order_id!==null:!uuid(e.order_id))||
     (e.order_id!==null&&e.title!=='Commerce '+e.order_id))||
    ex.receipts.reduce((n,e)=>n+e.amount_idr,0)>ex.receipt_value||
    (receiptOffset===0&&!ex.more_receipts&&(ex.receipts.reduce((n,e)=>n+e.amount_idr,0)!==ex.receipt_value||
      ex.receipts.filter(e=>e.reason==='LINK_REQUIRED').length!==ex.link_required_count||
      ex.receipts.filter(e=>!['LINK_REQUIRED','UNATTRIBUTED'].includes(e.reason)).length!==ex.receipt_review_count)))fail();
  }else if(d.summary!==null||d.ledger!==null||d.exceptions!==null)fail();
  if(!unique(d.offers)||!unique(d.orders))fail();
  return d;
 }
 function commerceCommandReceipt(d,club,input){
  const action=input.action,expected={CREATE:['DRAFT'],EDIT:['DRAFT'],PUBLISH:['ACTIVE'],ARCHIVE:['ARCHIVED'],ORDER:['UNPAID','NO_PAYMENT_REQUIRED'],CANCEL:['CANCELLED'],LINK_RECEIPT:['UNPAID'],FULFILL:['UNPAID','NO_PAYMENT_REQUIRED']}[action];
  if(!d||d.contract!=='GASBOLA_COMMERCE_V1'||d.clubId!==club||d.requestId!==input.requestId||d.paymentEnabled!==false||!uuid(d.id)||!revision(d.revision)||d.revision<1||!expected?.includes(d.status)||(['EDIT','PUBLISH','ARCHIVE','CANCEL','LINK_RECEIPT','FULFILL'].includes(action)&&(d.id!==input.target||d.revision!==input.expected+1))||(['CREATE','ORDER'].includes(action)&&d.revision!==1))throw Error('INVALID_COMMERCE_RESPONSE');
  if(['ORDER','CANCEL','LINK_RECEIPT','FULFILL'].includes(action)?(!Number.isSafeInteger(d.amount)||d.amount<0||d.amount>100000000000):d.amount!==null)throw Error('INVALID_COMMERCE_RESPONSE');
  if(action==='ORDER'&&(d.amount!==input.payload.quantity*input.payload.expectedUnitPrice||(d.amount===0)!==(d.status==='NO_PAYMENT_REQUIRED')))throw Error('INVALID_COMMERCE_RESPONSE');
  return d;
 }
 function businessFinanceAttribution(a){
  const count=v=>Number.isSafeInteger(v)&&v>=0;
  if(!a||a.membership!=='JOURNAL_LINKED'||a.commerce!=='JOURNAL_LINKED'||a.openMabar!=='EXTERNAL_EVIDENCE_ONLY'||a.sponsorship!=='NOT_JOURNAL_LINKED'||a.competition!=='NOT_JOURNAL_LINKED'||a.includedInCash!==false||!a.externalEvents||Object.keys(a.externalEvents).length!==8)throw Error('INVALID_COMMERCE_RESPONSE');
  for(const k of ['verified','refund','late_received','late_refund']){
   const n=a.externalEvents[k+'_count'],v=a.externalEvents[k+'_value'];
   if(!count(n)||!count(v)||(n===0?v!==0:v<n||v/n>10000000))throw Error('INVALID_COMMERCE_RESPONSE');
  }
  return a;
 }
 function commerceReceiptHistory(d,club,offset){
  const statuses={CREATE:['DRAFT'],EDIT:['DRAFT'],PUBLISH:['ACTIVE'],ARCHIVE:['ARCHIVED'],ORDER:['UNPAID','NO_PAYMENT_REQUIRED'],CANCEL:['CANCELLED'],LINK_RECEIPT:['UNPAID'],FULFILL:['UNPAID','NO_PAYMENT_REQUIRED']};
  if(!d||d.contract!=='GASBOLA_COMMERCE_RECEIPT_HISTORY_V1'||d.clubId!==club||d.offset!==offset||d.paymentEnabled!==false||typeof d.more!=='boolean'||!Array.isArray(d.rows)||d.rows.length>50||(d.more&&d.rows.length!==50)||new Set(d.rows.map(x=>x?.request_id)).size!==d.rows.length)throw Error('INVALID_COMMERCE_RESPONSE');
  for(const x of d.rows){
   if(!x||Object.keys(x).sort().join(',')!=='action,amount,request_id,requested_at,result_status,state,target_id'||!uuid(x.request_id)||typeof x.requested_at!=='string'||!Number.isFinite(Date.parse(x.requested_at)))throw Error('INVALID_COMMERCE_RESPONSE');
   if(x.state==='ABANDONED'){
    if((x.action!==null&&!Object.hasOwn(statuses,x.action))||x.target_id!==null||x.result_status!==null||x.amount!==null)throw Error('INVALID_COMMERCE_RESPONSE');
   }else if(x.state!=='COMMITTED'||!Object.hasOwn(statuses,x.action)||!statuses[x.action].includes(x.result_status)||!uuid(x.target_id)||(['ORDER','CANCEL','LINK_RECEIPT','FULFILL'].includes(x.action)?!Number.isSafeInteger(x.amount)||x.amount<0||x.amount>10000000:x.amount!==null))throw Error('INVALID_COMMERCE_RESPONSE');
  }
  return d;
 }
 function commerceRecoveryReceipt(d,club,m,abandon){
  if(!d||d.contract!=='GASBOLA_COMMERCE_RECOVERY_V1'||d.clubId!==club||d.requestId!==m.requestId||d.paymentEnabled!==false||!['ABSENT','PENDING','ABANDONED','COMMITTED'].includes(d.state)||(abandon&&['ABSENT','PENDING'].includes(d.state)))throw Error('INVALID_COMMERCE_RESPONSE');
  if(d.state==='COMMITTED')commerceCommandReceipt(d.receipt,club,m);
  else if(d.receipt!==null)throw Error('INVALID_COMMERCE_RESPONSE');
  return d;
 }
 async function commerce(input){
  const scope=originalScope,club=input?.clubId,member=scope?.rows.clubs.find(c=>c.id===club&&c.demo===false&&c.status==='APPROVED'&&c.member_status==='APPROVED');
  if(!identityOnly||config.originalReadOnly!==true||config.originalWriteCandidate!==true||config.originalCommerceCandidate!==true||!scope||scope.demo||!member||!uuid(member.membership_id))throw Error('FORBIDDEN');
  if(input.op==='REPORT'&&commercialKeys(input,['op','clubId','offset'])&&revision(input.offset)&&input.offset<=1000000){
   if(!['OWNER','TREASURER'].includes(member.role))throw Error('FORBIDDEN');
   const report=await guarded(user=>{if(originalScope!==scope||user.id!==scope.userId)throw Error('WORKSPACE_CHANGED');return client.rpc('get_club_business_finance',{p_club:club,p_offset:input.offset})});
   if(originalScope!==scope||activeUser!==scope.userId)throw Error('WORKSPACE_CHANGED');
   if(!report||report.contract!=='GASBOLA_BUSINESS_FINANCE_V1'||report.clubId!==club||report.offset!==input.offset||report.paymentEnabled!==false)throw Error('INVALID_COMMERCE_RESPONSE');
   commerceProjection({...report,contract:'GASBOLA_COMMERCE_V1',manage:true,offers:[],orders:[],moreOffers:false,moreOrders:false},club,true,member.membership_id,input.offset);
   businessFinanceAttribution(report.attribution);
   return report;
  }
  const call=(name,args)=>guarded(user=>{if(originalScope!==scope||user.id!==scope.userId)throw Error('WORKSPACE_CHANGED');return client.rpc(name,args)});
  if(input.op==='RECEIPTS'&&commercialKeys(input,['op','clubId','offset'])&&revision(input.offset)&&input.offset<=1000000){
   const d=await call('get_club_commerce_receipts',{p_club:club,p_offset:input.offset});
   if(originalScope!==scope||activeUser!==scope.userId)throw Error('WORKSPACE_CHANGED');
   return commerceReceiptHistory(d,club,input.offset);
  }
  const markerKey='gb.commerce.pending.v1:'+scope.userId+':'+club;
  const verifyScope=()=>{if(originalScope!==scope||activeUser!==scope.userId)throw Error('WORKSPACE_CHANGED')};
  const readMarker=()=>{try{const raw=recoveryStorage.getItem(markerKey);if(raw===null)return null;const m=JSON.parse(raw);if(!m||m.clubId!==club||m.op!=='COMMAND'||!uuid(m.requestId)||!['CREATE','EDIT','PUBLISH','ARCHIVE','ORDER','CANCEL','LINK_RECEIPT','FULFILL'].includes(m.action))throw Error();return m}catch{throw Error('COMMERCE_RECOVERY_REQUIRED')}};
  const putMarker=m=>{try{const raw=JSON.stringify(m);recoveryStorage.setItem(markerKey,raw);if(recoveryStorage.getItem(markerKey)!==raw)throw Error()}catch{throw Error('COMMERCE_RECOVERY_REQUIRED')}};
  const clearMarker=m=>{try{if(readMarker()?.requestId!==m.requestId)throw Error();recoveryStorage.removeItem(markerKey);if(recoveryStorage.getItem(markerKey)!==null)throw Error()}catch{throw Error('COMMERCE_RECOVERY_REQUIRED')}};
  if(input.op==='PENDING'&&commercialKeys(input,['op','clubId']))return recoveryLock(scope.userId,async()=>{
   verifyScope();const local=readMarker();
   const remote=await call('get_pending_club_commerce',{p_club:club});verifyScope();
   if(!remote||remote.contract!=='GASBOLA_COMMERCE_PENDING_V1'||remote.clubId!==club||remote.paymentEnabled!==false||!Object.hasOwn(remote,'pending'))throw Error('INVALID_COMMERCE_RESPONSE');
   const m=remote.pending;
   if(m!==null&&(!commercialKeys(m,['op','clubId','requestId','action','target','expected','payload'])||m.op!=='COMMAND'||m.clubId!==club||!uuid(m.requestId)||!['CREATE','EDIT','PUBLISH','ARCHIVE','ORDER','CANCEL','LINK_RECEIPT','FULFILL'].includes(m.action)||!revision(m.expected)||!m.payload||typeof m.payload!=='object'||Array.isArray(m.payload)||(m.action==='CREATE'?(m.target!==null||m.expected!==0):(!uuid(m.target)||m.expected<1))))throw Error('INVALID_COMMERCE_RESPONSE');
   // Never overwrite an unresolved local intent with a different server intent.
   // The user resolves the local request first, then discovers the server reservation.
   if(!local&&m)putMarker(m);
   const pending=local||m;return pending?{requestId:pending.requestId,action:pending.action}:null;
  });
  if(input.op==='READ'&&commercialKeys(input,['op','clubId','offerOffset','orderOffset'])&&revision(input.offerOffset)&&revision(input.orderOffset)&&input.offerOffset<=2147483647&&input.orderOffset<=2147483647){
   const d=await call('get_club_commerce',{p_club:club,p_offer_offset:input.offerOffset,p_order_offset:input.orderOffset});
   if(originalScope!==scope)throw Error('WORKSPACE_CHANGED');
   return commerceProjection(d,club,['OWNER','TREASURER'].includes(member.role),member.membership_id);
  }
  if(['CHECK','ABANDON'].includes(input.op)&&commercialKeys(input,['op','clubId']))return recoveryLock(scope.userId,async()=>{
   verifyScope();const m=readMarker();if(!m)throw Error('NO_PENDING_COMMERCE');
   const d=await call('recover_club_commerce',{p_club:club,p_request:m.requestId,p_abandon:input.op==='ABANDON'});
   verifyScope();
   const result=commerceRecoveryReceipt(d,club,m,input.op==='ABANDON');
   if(!['ABSENT','PENDING'].includes(result.state))clearMarker(m);
   return result;
  });
  const retry=input.op==='RETRY'&&commercialKeys(input,['op','clubId']);
  return recoveryLock(scope.userId,async()=>{
  verifyScope();
  const previous=readMarker();
  if(retry){if(!previous)throw Error('NO_PENDING_COMMERCE');input=previous}
  else if(previous)throw Error('COMMERCE_RECOVERY_REQUIRED');
  if(input.op!=='COMMAND'||!commercialKeys(input,['op','clubId','requestId','action','target','expected','payload'])||!uuid(input.requestId)||!['CREATE','EDIT','PUBLISH','ARCHIVE','ORDER','CANCEL','LINK_RECEIPT','FULFILL'].includes(input.action)||!revision(input.expected)||!input.payload||typeof input.payload!=='object'||Array.isArray(input.payload)||(input.action==='CREATE'?(input.target!==null||input.expected!==0):(!uuid(input.target)||input.expected<1)))throw Error('INVALID_INPUT');
  if(['CREATE','EDIT','PUBLISH','ARCHIVE'].includes(input.action)&&member.role!=='OWNER')throw Error('FORBIDDEN');
  if(['LINK_RECEIPT','FULFILL'].includes(input.action)&&!['OWNER','TREASURER'].includes(member.role))throw Error('FORBIDDEN');
  if(!retry)putMarker(input);
  const reserved=await call('reserve_club_commerce',{p_club:club,p_request:input.requestId,p_action:input.action,p_target:input.target,p_expected:input.expected,p_payload:input.payload});
  verifyScope();
  if(!reserved||reserved.contract!=='GASBOLA_COMMERCE_RESERVATION_V1'||reserved.clubId!==club||reserved.requestId!==input.requestId||reserved.paymentEnabled!==false||!['PENDING','COMMITTED'].includes(reserved.state))throw Error('INVALID_COMMERCE_RESPONSE');
  const d=await call('manage_club_commerce',{p_club:club,p_request:input.requestId,p_action:input.action,p_target:input.target,p_expected:input.expected,p_payload:input.payload});
  verifyScope();
  const result=commerceCommandReceipt(d,club,input);
  clearMarker(input);
  return result;
  });
 }
 async function commercialDetails(input){
  const scope=originalScope,club=input?.clubId,previous=scope?.rows.businessDrafts?.find(x=>x.clubId===club);
  if(!identityOnly||config.originalReadOnly!==true||config.originalWriteCandidate!==true||config.originalBusinessDraftCandidate!==true||!scope||scope.demo||!previous||!scope.rows.clubs.some(c=>c.id===club&&c.demo===false&&c.status==='APPROVED'&&c.member_status==='APPROVED'&&c.role==='OWNER'))throw Error('FORBIDDEN');
  const read=()=>guarded(user=>{if(originalScope!==scope||user.id!==scope.userId)throw Error('WORKSPACE_CHANGED');return client.rpc('get_club_commercial_details',{p_club:club})});
  if(input.op==='READ'&&commercialKeys(input,['op','clubId'])){const d=commercialReceipt(await read(),club);if(originalScope!==scope||d.baseRevision!==previous.revision)throw Error('STALE');return d}
  if(input.op!=='SAVE'||!commercialKeys(input,['op','clubId','baseRevision','revision','category','details'])||!revision(input.baseRevision)||input.baseRevision<1||!revision(input.revision)||!Object.hasOwn(commercialFields,input.category)||!commercialValid(input.category,input.details))throw Error('INVALID_INPUT');
  const offer=previous.draft.offers.find(x=>x.category===input.category);
  if(!offer||input.baseRevision!==previous.revision)throw Error('STALE');
  const equal=(a,b)=>{if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;const k=Object.keys(a);return k.length===Object.keys(b).length&&k.every(x=>Object.hasOwn(b,x)&&equal(a[x],b[x]))};
  let saved;
  try{
   const before=commercialReceipt(await read(),club);if(before.baseRevision!==input.baseRevision||before.revision!==input.revision)throw Error('STALE');
   saved=commercialReceipt(await guarded(user=>{if(originalScope!==scope||user.id!==scope.userId)throw Error('WORKSPACE_CHANGED');return client.rpc('save_club_commercial_details',{p_club:club,p_base_revision:input.baseRevision,p_revision:input.revision,p_category:input.category,p_details:input.details})}),club);
   const rec=saved.records[input.category];if(saved.baseRevision!==input.baseRevision||saved.revision!==input.revision+1||!rec||rec.baseRevision!==input.baseRevision||rec.offerTitle!==offer.title||rec.offerPrice!==offer.price||!equal(rec.details,input.details))throw Error('INVALID_COMMERCIAL_DETAILS');
   const confirmed=commercialReceipt(await read(),club);if(originalScope!==scope||!equal(saved,confirmed))throw Error('INVALID_COMMERCIAL_DETAILS');return confirmed;
  }catch(e){if(e.message==='40001'||e.message==='STALE')throw Error('STALE');throw Error('COMMERCIAL_REFRESH_REQUIRED')}
 }
 async function businessDraftWrite(payload){
  const scope=originalScope,club=payload?.clubId,previous=scope?.rows.businessDrafts?.find(x=>x.clubId===club);
  if(!identityOnly||config.originalReadOnly!==true||config.originalWriteCandidate!==true||config.originalBusinessDraftCandidate!==true||!scope||scope.demo||!previous||!scope.rows.clubs.some(c=>c.id===club&&c.demo===false&&c.status==='APPROVED'&&c.member_status==='APPROVED'&&c.role==='OWNER'))throw Error('FORBIDDEN');
  if(payload.rev!==scope.epoch)throw Error('STALE');if(!validBusinessDraft(payload.draft))throw Error('INVALID_INPUT');
  const expected={payment:payload.draft.payment,offers:payload.draft.offers.map(o=>({category:o.category,title:o.title,price:o.price}))};
  let raw;try{raw=await guarded(user=>{if(originalScope!==scope||user.id!==scope.userId)throw Error('WORKSPACE_CHANGED');return client.rpc('save_club_business_draft',{p_club:club,p_revision:previous.revision,p_draft:expected})})}catch(e){if(e.message==='40001')throw Error('STALE');if(originalScope===scope)originalScope=null;throw Error('BUSINESS_DRAFT_REFRESH_REQUIRED')}
  if(originalScope!==scope)throw Error('WORKSPACE_CHANGED');let saved,confirmed;try{saved=validateBusinessDraft(raw,club);
  if(saved.revision!==previous.revision+1||JSON.stringify(saved.draft)!==JSON.stringify(expected))throw Error('BUSINESS_DRAFT_SAVE_NOT_VERIFIED');
  confirmed=validateBusinessDraft(await guarded(user=>{if(originalScope!==scope||user.id!==scope.userId)throw Error('WORKSPACE_CHANGED');return client.rpc('get_club_business_draft',{p_club:club})}),club);
  if(originalScope!==scope||JSON.stringify(saved)!==JSON.stringify(confirmed))throw Error('BUSINESS_DRAFT_SAVE_NOT_VERIFIED');}catch(e){if(originalScope===scope)originalScope=null;throw Error('BUSINESS_DRAFT_REFRESH_REQUIRED')}originalScope=null;return confirmed;
 }
 async function readOriginalWorkspace(onVerified){if(!identityOnly||config.originalReadOnly!==true)throw Error('WORKSPACE_READ_NOT_ENABLED');return guarded(async user=>{const version=generation;try{if(typeof onVerified==='function')onVerified()}catch{}const r=await client.rpc('get_original_workspace_rows');if(r.error)return r;const d=r.data;if(!d||d.contract!=='GASBOLA_ORIGINAL_ROWS_V1'||d.readOnly!==true||d.userId!==user.id)throw Error('INVALID_WORKSPACE_RESPONSE');if(!Array.isArray(d.clubs))throw Error('INVALID_WORKSPACE_RESPONSE');// Fetch membership revisions separately, never substitute player revision. Only candidate mode reads these.
 if(config.originalWriteCandidate===true&&config.originalMembershipRead===true&&d.demo===false){
  const own=unwrap(await client.from('club_memberships').select('id,club_id,role,status,revision').eq('user_id',user.id).limit(501));
  if(!Array.isArray(own)||own.length>500||own.some(m=>!uuid(m.id)||!uuid(m.club_id)||!revision(m.revision)))throw Error('INVALID_WORKSPACE_RESPONSE');
  const rows=own.filter(m=>d.clubs.some(c=>c.id===m.club_id&&c.membership_id===m.id&&c.member_status===m.status&&c.role===m.role));
  for(const c of d.clubs.filter(c=>c.member_status==='APPROVED'&&c.status==='APPROVED'&&['OWNER','MATCH_ADMIN'].includes(c.role))){
   const members=unwrap(await client.rpc('list_club_memberships',{p_club:c.id}));
   if(!Array.isArray(members)||members.length>500||new Set(members.map(m=>m.member_id)).size!==members.length||members.some(m=>!uuid(m.member_id)||!revision(m.member_revision)))throw Error('INVALID_WORKSPACE_RESPONSE');
   for(const m of members){const p=d.players.find(x=>x.club_id===c.id&&x.id===m.player_id&&x.membership_id===m.member_id&&x.status===m.member_status);if(!p)continue;const prev=rows.find(x=>x.id===m.member_id);if(prev){if(prev.revision!==m.member_revision||prev.status!==m.member_status||prev.role!==m.member_role)throw Error('WORKSPACE_CHANGED')}else rows.push({id:m.member_id,club_id:c.id,role:m.member_role,status:m.member_status,revision:m.member_revision})}
  }
  d.memberships=rows;d.ownMemberships=own;
 }
 if(config.originalSupplementRead===true&&d.demo===false){
  const ids=d.clubs.filter(c=>c.status==='APPROVED'&&c.member_status==='APPROVED').map(c=>c.id);
  const specs={externalResults:['external_match_results','club_id,agenda_id,score_for,score_against,recorded_at,revision,career_count_goals,career_count_assists,corrected_at',2000],externalPlayers:['external_match_players','club_id,agenda_id,identity_id,player_id,guest_id,display_name,player_position,goals,assists,saves,own_goals,motm,clean_sheet',10000],sessionAwards:['competition_session_motm','club_id,competition_id,session_date,participant_id',2000],formationDrafts:['formation_drafts','id,club_id,season_id,agenda_id,team_slot,points,revision',4000],guests:['agenda_guests','id,club_id,agenda_id,display_name,position,status,revision',5000]};
  for(const [key,[table,cols,max]] of Object.entries(specs)){
   const rows=[];if(ids.length){for(let start=0;;start+=500){const part=unwrap(await client.from(table).select(cols).in('club_id',ids).order('club_id',{ascending:true}).order(key==='sessionAwards'?'competition_id':key==='formationDrafts'?'team_slot':'agenda_id',{ascending:true}).order(key==='externalPlayers'?'identity_id':key==='guests'?'id':key==='sessionAwards'?'session_date':key==='formationDrafts'?'id':'revision',{ascending:true}).range(start,start+499));if(!Array.isArray(part)||part.length>500||part.some(z=>!ids.includes(z.club_id)))throw Error('INVALID_WORKSPACE_RESPONSE');rows.push(...part);if(rows.length>max)throw Error('WORKSPACE_READ_LIMIT');if(part.length<500)break}}
   d[key]=rows;
  }
 }
 if(config.originalIdentityRead===true&&d.demo===false){
  const paged=async(name,args,cap)=>{const rows=[];for(let offset=0;;offset+=100){const response=await client.rpc(name,{...args,p_limit:100,p_offset:offset});if(response.error)throw Error(response.error.code||'INVALID_RESPONSE');const part=response.data;if(!Array.isArray(part)||part.length>100)throw Error('INVALID_WORKSPACE_RESPONSE');rows.push(...part);if(rows.length>cap)throw Error('WORKSPACE_READ_LIMIT');if(part.length<100)return rows}};
  d.directory=await paged('discover_clubs',{p_search:'',p_sport:null,p_city:''},1000);
  if(d.directory.some(x=>!uuid(x.club_id)))throw Error('INVALID_WORKSPACE_RESPONSE');
  d.platform=false;d.reviewClubs=[];d.roleRequests=[];
  try{d.reviewClubs=await paged('list_pending_club_requests',{},1000);d.platform=true}catch(e){if(e.message!=='42501')throw e}
  if(d.platform){d.roleRequests=await paged('list_club_role_requests',{p_club:null},2000)}
  else for(const club of d.clubs.filter(x=>x.status==='APPROVED'&&x.member_status==='APPROVED'&&x.role==='OWNER')){const requests=await paged('list_club_role_requests',{p_club:club.id},1000);if(requests.some(r=>r.club_id!==club.id))throw Error('INVALID_WORKSPACE_RESPONSE');d.roleRequests.push(...requests)}
  if(d.reviewClubs.some(x=>!uuid(x.club_id)||!revision(x.revision))||d.roleRequests.some(x=>!uuid(x.id)||!uuid(x.club_id)||!revision(x.revision)))throw Error('INVALID_WORKSPACE_RESPONSE');
  // Own application rows only. Public offers need an authoritative capacity read RPC, not a guessed count.
  const ownGuests=unwrap(await client.from('agenda_guests').select('id,club_id,agenda_id,display_name,position,status,revision').eq('user_id',user.id).order('id',{ascending:true}).limit(501));if(!Array.isArray(ownGuests)||ownGuests.length>500||ownGuests.some(g=>!uuid(g.id)||!uuid(g.club_id)||!uuid(g.agenda_id)||!revision(g.revision)))throw Error('INVALID_WORKSPACE_RESPONSE');d.ownGuests=ownGuests;
  d.guestOffers=[];d.guestApplicationAgendas=[];
  const agendaIds=[...new Set(ownGuests.map(g=>g.agenda_id))];for(let i=0;i<agendaIds.length;i+=50){const chunk=agendaIds.slice(i,i+50),rows=unwrap(await client.from('club_agendas').select('id,club_id,starts_at,venue,status').in('id',chunk).limit(51));if(!Array.isArray(rows)||rows.length>50||rows.some(a=>!chunk.includes(a.id)||!ownGuests.some(g=>g.agenda_id===a.id&&g.club_id===a.club_id)))throw Error('INVALID_WORKSPACE_RESPONSE');d.guestApplicationAgendas.push(...rows)}
 }
 if(journalEnabled()&&config.originalSocialCandidate===true&&d.demo===false){
  const socialRules={INSTAGRAM:/^https:\/\/(?:www\.)?instagram\.com\/[A-Za-z0-9_.]{1,30}\/?$/,FACEBOOK:/^https:\/\/(?:www\.)?facebook\.com\/(?:[A-Za-z0-9.]{1,100}\/?|profile\.php\?id=[0-9]{1,24})$/,TIKTOK:/^https:\/\/(?:www\.)?tiktok\.com\/@[A-Za-z0-9_.]{1,30}\/?$/,YOUTUBE:/^https:\/\/(?:www\.)?youtube\.com\/(?:@[A-Za-z0-9_.-]{1,100}|(?:channel|c|user)\/[A-Za-z0-9_.-]{1,100})\/?$/,X:/^https:\/\/(?:www\.)?(?:x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/?$/,THREADS:/^https:\/\/(?:www\.)?threads\.(?:net|com)\/@[A-Za-z0-9_.]{1,30}\/?$/,TELEGRAM:/^https:\/\/t\.me\/[A-Za-z0-9_]{5,32}\/?$/,WHATSAPP:/^https:\/\/whatsapp\.com\/channel\/[A-Za-z0-9]{10,80}\/?$/,LINKEDIN:/^https:\/\/(?:www\.)?linkedin\.com\/(?:in|company)\/[A-Za-z0-9_-]{1,100}\/?$/};
function socialValid(v){return Array.isArray(v)&&v.length<=9&&new Set(v.map(x=>x?.platform)).size===v.length&&v.every(x=>x&&Object.keys(x).length===3&&Object.prototype.hasOwnProperty.call(socialRules,x.platform)&&typeof x.url==='string'&&x.url.length<=220&&x.url===x.url.trim()&&socialRules[x.platform].test(x.url)&&!/(?:^|\/)\.{1,2}(?:\/|$)/.test(x.url)&&!/^https:\/\/(?:www\.)?(?:instagram\.com\/(?:accounts|explore|direct|reels|stories|p)|facebook\.com\/(?:login|share|sharer|dialog|settings|help|watch|reel|groups)|(?:x|twitter)\.com\/(?:home|login|logout|settings|intent|search|explore|compose|i)|t\.me\/(?:joinchat|share|proxy|login|socks|addstickers))(?:\/|$)/i.test(x.url)&&typeof x.visible==='boolean')}
  const q=unwrap(await client.rpc('get_canonical_social')),member=id=>d.clubs.find(cl=>cl.id===id&&cl.status==='APPROVED'&&cl.member_status==='APPROVED'&&cl.demo===false);
  if(q?.contract!=='GASBOLA_SOCIAL_V1'||q.userId!==user.id||!socialValid(q.own)||(!d.profile&&q.own.length)||!Array.isArray(q.clubs)||!Array.isArray(q.players)||q.clubs.length>500||q.players.length>5000||new Set(q.clubs.map(x=>x?.clubId)).size!==q.clubs.length||new Set(q.players.map(x=>x?.playerId)).size!==q.players.length||q.clubs.some(x=>!x||!member(x.clubId)||!socialValid(x.links)||(member(x.clubId).role!=='OWNER'&&x.links.some(l=>!l.visible)))||q.players.some(x=>!x||!member(x.clubId)||!d.players.some(p=>p.id===x.playerId&&p.club_id===x.clubId&&p.status==='APPROVED')||!socialValid(x.links)||x.links.some(l=>!l.visible)))throw Error('INVALID_WORKSPACE_RESPONSE');
  d.socialState=q;
 }
 if(journalEnabled()&&config.originalPlayerBioCandidate===true&&d.demo===false){
  const q=unwrap(await client.rpc('get_canonical_player_bio'));
  const valid=b=>b&&Object.keys(b).sort().join(',')==='age,bio,foot,heightCm,playingStyle'&&(b.age===null||Number.isSafeInteger(b.age)&&b.age>=13&&b.age<=100)&&(b.heightCm===null||Number.isSafeInteger(b.heightCm)&&b.heightCm>=100&&b.heightCm<=250)&&['','LEFT','RIGHT','BOTH'].includes(b.foot)&&typeof b.playingStyle==='string'&&b.playingStyle.length<=100&&typeof b.bio==='string'&&b.bio.length<=500;
  if(q?.contract!=='GASBOLA_PLAYER_BIO_V1'||q.userId!==user.id||(q.bio!==null&&(!d.profile||!valid(q.bio))))throw Error('INVALID_WORKSPACE_RESPONSE');
  d.playerBio=q.bio;
 }
 if(journalEnabled()&&config.originalClubDefaultsCandidate===true&&d.demo===false){
  const q=unwrap(await client.rpc('get_canonical_club_defaults'));
  const valid=s=>s&&Object.keys(s).sort().join(',')==="agendaCap,cycleFee,duration,gkFree,goalkeeperFee,playerFee,rules,seasonCap,teams,waitlistEnabled"&&typeof s.rules==='string'&&s.rules.length<=1500&&typeof s.waitlistEnabled==='boolean'&&typeof s.gkFree==='boolean'&&Number.isSafeInteger(s.agendaCap)&&s.agendaCap>=2&&s.agendaCap<=100&&Number.isSafeInteger(s.playerFee)&&s.playerFee>=0&&s.playerFee<=10000000&&Number.isSafeInteger(s.goalkeeperFee)&&s.goalkeeperFee>=0&&s.goalkeeperFee<=10000000&&Number.isSafeInteger(s.seasonCap)&&s.seasonCap>=2&&s.seasonCap<=100&&Number.isSafeInteger(s.teams)&&s.teams>=2&&s.teams<=8&&Number.isSafeInteger(s.duration)&&s.duration>=5&&s.duration<=180&&Number.isSafeInteger(s.cycleFee)&&s.cycleFee>=0&&s.cycleFee<=10000000;
  if(q?.contract!=='GASBOLA_CLUB_DEFAULTS_V1'||q.userId!==user.id||!Array.isArray(q.clubs)||q.clubs.length>500||new Set(q.clubs.map(x=>x?.clubId)).size!==q.clubs.length||q.clubs.some(x=>!x||!d.clubs.some(cl=>cl.id===x.clubId&&cl.status==='APPROVED'&&cl.member_status==='APPROVED'&&cl.demo===false)||!valid(x.settings)))throw Error('INVALID_WORKSPACE_RESPONSE');
  d.clubDefaults=q.clubs;
 }
 if(journalEnabled()&&config.originalGuestCandidate===true&&d.demo===false){
  const g=unwrap(await client.rpc('get_canonical_guest_state'));
  if(g?.contract!=='GASBOLA_CANONICAL_GUEST_STATE_V1'||g.userId!==user.id||g.paymentEnabled!==false||!['guestOffers','ownGuests','guestApplicationAgendas'].every(k=>Array.isArray(g[k]))||g.guestOffers.length>1000||g.ownGuests.length>500||g.guestApplicationAgendas.length>500||g.guestOffers.some(x=>!uuid(x.id)||!uuid(x.club_id)||x.guest_open!==true||x.status!=='OPEN'||!Number.isSafeInteger(x.remaining)||x.remaining<0)||g.ownGuests.some(x=>!uuid(x.id)||!uuid(x.club_id)||!uuid(x.agenda_id)||!revision(x.revision))||g.guestApplicationAgendas.some(x=>!g.ownGuests.some(y=>x.id===y.agenda_id&&x.club_id===y.club_id)))throw Error('INVALID_WORKSPACE_RESPONSE');
  d.guestOffers=g.guestOffers;d.ownGuests=g.ownGuests;d.guestApplicationAgendas=g.guestApplicationAgendas;
 }
 if(config.originalWriteCandidate===true&&config.originalParityExtensionCandidate===true&&d.demo===false){
  const ext=unwrap(await client.rpc('get_original_extension_state',{}));
  if(ext?.contract!=='GASBOLA_ORIGINAL_EXTENSION_V1'||ext.userId!==user.id||ext.paymentEnabled!==false||ext.platform!==d.platform||!['clubs','sparring','guestOffers','adminClubs','photoPreferences'].every(k=>Array.isArray(ext[k]))||ext.clubs.length>500||ext.sparring.length>1000||ext.guestOffers.length>1000||ext.adminClubs.length>1000||ext.photoPreferences.length>5000||ext.photoPreferences.some(z=>!uuid(z.playerId)||!uuid(z.clubId)||typeof z.visible!=='boolean'||!d.clubs.some(a=>a.id===z.clubId)||!d.players.some(p=>p.id===z.playerId&&p.club_id===z.clubId))||ext.clubs.some(z=>!d.clubs.some(a=>a.id===z.clubId))||ext.sparring.some(z=>!uuid(z.id)||!uuid(z.host_id)||!revision(z.revision))||ext.guestOffers.some(z=>!uuid(z.id)||!uuid(z.club_id)||!Number.isSafeInteger(z.remaining)||z.remaining<0)||(!d.platform&&ext.adminClubs.length)||ext.adminClubs.some(z=>!uuid(z.id)||!revision(z.revision)))throw Error('INVALID_WORKSPACE_RESPONSE');
  d.extension=ext;d.guestOffers=ext.guestOffers;
 }
 if(config.originalBusinessDraftCandidate===true&&d.demo===false){d.businessDrafts=[];for(const cl of d.clubs.filter(c=>c.demo===false&&c.status==='APPROVED'&&c.member_status==='APPROVED'&&c.role==='OWNER'))d.businessDrafts.push(validateBusinessDraft(unwrap(await client.rpc('get_club_business_draft',{p_club:cl.id})),cl.id));}
 const serverRecovery=journalEnabled()&&d.demo===false?await journalSnapshot(user.id,version):null;
 if(version!==generation||activeUser!==user.id)throw Error('SESSION_CHANGED');
 originalScope={userId:user.id,demo:d.demo===true,clubs:d.clubs.map(c=>c.id),rows:JSON.parse(JSON.stringify(d)),epoch:++originalEpoch,serverRecovery};return {data:{rows:d,epoch:originalScope.epoch,actor:{id:user.id,name:user.user_metadata?.full_name||user.user_metadata?.name||'Akun Google'}}}})}
 async function readWorkspace(club=null,onVerified){
  if(!identityOnly||config.workspaceReadOnly!==true)throw Error('WORKSPACE_READ_NOT_ENABLED');
  if(club!==null&&(typeof club!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(club)))throw Error('INVALID_INPUT');
  const ticket=++workspaceTicket;workspace=null;attendance=null;attendanceTicket++;manual=null;seasonEntries=null;seasonTicket++;leaguePlan=null;agendaPlan=null;match=null;matchTicket++;teamEdit=null;teamTicket++;formation=null;replacement=null;finance=null;financeTicket++;
  const result=await guarded(async user=>{
   try{if(typeof onVerified==='function')onVerified()}catch{}
   const response=await client.rpc('get_workspace_read_snapshot',{p_club:club});if(response.error)return response;
   const d=response.data;
   if(!d||d.contract!=='GASBOLA_WORKSPACE_READ_V1'||d.userId!==user.id||d.writeEnabled!==false||d.demoEnabled!==false||d.paymentEnabled!==false||!['clubs','players','agendas','seasons','competitions','teams','fixtures'].every(k=>Array.isArray(d[k]))||d.profile&&d.profile.user_id!==user.id||d.selectedClubId!==null&&!d.clubs.some(x=>x.id===d.selectedClubId)||club!==null&&d.selectedClubId!==club||d.selectedClubId===null&&(d.clubs.length!==0||['players','agendas','seasons','competitions','teams','fixtures'].some(k=>d[k].length)))throw Error('INVALID_WORKSPACE_RESPONSE');
   return response;
  });
  if(ticket!==workspaceTicket)throw Error('WORKSPACE_CHANGED');
  const chosen=result.clubs.find(x=>x.id===result.selectedClubId);
  workspace={userId:result.userId,club:chosen?{id:chosen.id,status:chosen.status,role:chosen.role,member_status:chosen.member_status,sport:chosen.sport}:null,agendas:result.agendas.map(a=>({id:a.id,kind:a.kind,status:a.status,archived_at:a.archived_at,revision:a.revision})),players:result.players.map(p=>({id:p.id,status:p.status,revision:p.revision,position:p.position})),seasons:result.seasons.map(s=>({id:s.id,revision:s.revision,registration_open:s.registration_open,archived_at:s.archived_at,cancelled_at:s.cancelled_at,starts_on:s.starts_on,ends_on:s.ends_on,capacity:s.capacity})),competitions:result.competitions.map(x=>({id:x.id,season_id:x.season_id,agenda_id:x.agenda_id,revision:x.revision})),fixtures:result.fixtures.map(x=>({id:x.id,competition_id:x.competition_id,revision:x.revision,status:x.status}))};
  return result;
 }
 function approvedWorkspace(){
  const w=workspace,c=w?.club;
  if(!identityOnly||config.workspaceReadOnly!==true||c?.status!=='APPROVED'||c.member_status!=='APPROVED')throw Error('FORBIDDEN');
  return w;
 }
 function financeScope(manager=false){
  const w=approvedWorkspace();
  if(manager&&!['OWNER','TREASURER'].includes(w.club.role))throw Error('FORBIDDEN');
  return w;
 }
 async function readFinance(){
  if(workspaceBusy)throw Error('BUSY');
  const w=financeScope(),c=w.club,manager=['OWNER','TREASURER'].includes(c.role),ticket=++financeTicket;finance=null;
  const result=await guarded(async user=>{
   if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');
   const summary=unwrap(await client.rpc('get_club_finance_summary',{p_club:c.id,p_cycle:null}));
   const amount=v=>Number.isSafeInteger(v)&&v>=0;
   if(!summary||summary.scope!==(manager?'CLUB':'SELF')||summary.cycleId!==null||!['dueCount','invoiceIdr','paidIdr','unpaidIdr','freeCount'].every(k=>amount(summary[k]))||summary.invoiceIdr!==summary.paidIdr+summary.unpaidIdr||(!manager&&(summary.cash!==null||summary.clubBalanceIdr!==null||!Array.isArray(summary.ownRecentDues)||summary.ownRecentDues.length>30)))throw Error('INVALID_WORKSPACE_RESPONSE');
   if(!manager)return {data:{summary,cycles:[],dues:[],entries:[],merchant:null}};
   if(!summary.cash||!amount(summary.cash.inIdr)||!amount(summary.cash.outIdr)||!Number.isSafeInteger(summary.clubBalanceIdr)||summary.cash.inIdr-summary.cash.outIdr!==summary.cash.netIdr||summary.clubBalanceIdr!==summary.cash.netIdr)throw Error('INVALID_WORKSPACE_RESPONSE');
   const query=(table,cols)=>client.from(table).select(cols).eq('club_id',c.id);
   const [a,b,d,m]=await Promise.all([
    query('club_dues_cycles','id,starts_on,ends_on,fee_idr,goalkeeper_free').order('starts_on',{ascending:false}).limit(501),
    query('club_dues','id,cycle_id,player_id,amount_idr').order('id',{ascending:true}).limit(2001),
    query('club_cash_entries','id,cycle_id,due_id,direction,entry_kind,amount_idr,title,reversal_of,recorded_at').order('recorded_at',{ascending:false}).limit(5001),
    client.rpc('get_club_merchant_workspace',{p_club:c.id})
   ]);
   const cycles=unwrap(a),dues=unwrap(b),entries=unwrap(d),merchant=unwrap(m);
   const valid=(rows,cap)=>Array.isArray(rows)&&rows.length<=cap&&new Set(rows.map(x=>x?.id)).size===rows.length&&rows.every(x=>uuid(x?.id));
   if(!valid(cycles,500)||!valid(dues,2000)||!valid(entries,5000)||cycles.some(x=>!amount(x.fee_idr)||typeof x.goalkeeper_free!=='boolean')||dues.some(x=>!amount(x.amount_idr)||!cycles.some(y=>y.id===x.cycle_id)||!uuid(x.player_id))||entries.some(x=>!amount(x.amount_idr)||!['IN','OUT'].includes(x.direction)||!['DUES_PAYMENT','MANUAL_INCOME','EXPENSE','REVERSAL'].includes(x.entry_kind)||!cycles.some(y=>y.id===x.cycle_id)||x.due_id!==null&&!dues.some(y=>y.id===x.due_id))||!merchant||merchant.provider!=='DANA_BISNIS'||merchant.paymentEnabled!==false||merchant.commissionConfirmed!==false||merchant.providerVerified!==false)throw Error('INVALID_WORKSPACE_RESPONSE');
   const reversed=new Set(entries.filter(x=>x.reversal_of).map(x=>x.reversal_of)),paid=new Map();
   for(const entry of entries)if(entry.entry_kind==='DUES_PAYMENT'&&!reversed.has(entry.id))paid.set(entry.due_id,(paid.get(entry.due_id)||0)+entry.amount_idr);
   const normalizedDues=dues.map(x=>{
    const received=paid.get(x.id)||0;
    if(received>x.amount_idr)throw Error('FINANCE_CHANGED');
    return {...x,paid_amount_idr:received,status:x.amount_idr===0?'FREE':received===x.amount_idr?'PAID':received?'PARTIAL':'UNPAID'};
   });
   const inIdr=entries.filter(x=>x.direction==='IN').reduce((s,x)=>s+x.amount_idr,0),outIdr=entries.filter(x=>x.direction==='OUT').reduce((s,x)=>s+x.amount_idr,0);
   if(inIdr!==summary.cash.inIdr||outIdr!==summary.cash.outIdr||dues.length!==summary.dueCount||dues.reduce((s,x)=>s+x.amount_idr,0)!==summary.invoiceIdr||normalizedDues.reduce((s,x)=>s+x.paid_amount_idr,0)!==summary.paidIdr)throw Error('FINANCE_CHANGED');
   return {data:{summary,cycles,dues:normalizedDues,entries:entries.map(x=>({...x,reversed:reversed.has(x.id)})),merchant}};
  });
  if(workspace!==w||ticket!==financeTicket)throw Error('WORKSPACE_CHANGED');
  finance={workspace:w,cycles:result.cycles.map(x=>({...x})),dues:result.dues.map(x=>({...x})),entries:result.entries.map(x=>({...x})),balance:result.summary.clubBalanceIdr};return result;
 }
 async function saveFinance(action,payload){
  if(workspaceBusy)throw Error('BUSY');if(config.workspaceWriteCandidate!==true)throw Error('FORBIDDEN');
  const w=financeScope(true),club=w.club;if(finance?.workspace!==w)throw Error('FINANCE_NOT_LOADED');
  const fields={CREATE_CYCLE:['start','end','fee','goalkeeperFree'],PAY_DUE:payload?.amount===undefined?['due']:['due','amount','expectedPaid'],INCOME:['cycle','amount','title'],EXPENSE:['cycle','amount','title'],REVERSE:['entry','reason']};
  const keys=Object.hasOwn(fields,action)?fields[action]:null;
  if(!keys||!payload||Object.keys(payload).length!==keys.length||!keys.every(k=>Object.hasOwn(payload,k)))throw Error('INVALID_INPUT');
  const body=Object.fromEntries(keys.map(k=>[k,payload[k]])),money=(v,min=0)=>Number.isSafeInteger(v)&&v>=min&&v<=10000000;
  const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(Date.parse(v+'T00:00:00Z')).toISOString().slice(0,10)===v;
  if(action==='CREATE_CYCLE'&&(!day(body.start)||!day(body.end)||body.start>body.end||!money(body.fee)||typeof body.goalkeeperFree!=='boolean'||finance.cycles.some(x=>x.starts_on<=body.end&&body.start<=x.ends_on)))throw Error('INVALID_INPUT');
  if(action==='PAY_DUE'&&!finance.dues.some(x=>x.id===body.due&&(body.amount===undefined?x.status==='UNPAID':money(body.amount,1)&&body.expectedPaid===x.paid_amount_idr&&body.amount<=x.amount_idr-x.paid_amount_idr)))throw Error('INVALID_INPUT');
  if(['INCOME','EXPENSE'].includes(action)&&(!finance.cycles.some(x=>x.id===body.cycle)||!money(body.amount,1)||typeof body.title!=='string'||body.title!==body.title.trim()||body.title.length<1||body.title.length>180||action==='EXPENSE'&&body.amount>finance.balance))throw Error('INVALID_INPUT');
  if(action==='REVERSE'&&(!finance.entries.some(x=>x.id===body.entry&&!x.reversed&&x.entry_kind!=='REVERSAL'&&(x.direction==='OUT'||x.amount_idr<=finance.balance))||typeof body.reason!=='string'||body.reason!==body.reason.trim()||body.reason.length<3||body.reason.length>160))throw Error('INVALID_INPUT');
  workspaceBusy=true;
  try{return await guarded(async user=>{
   if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');
   const slot='finance:'+user.id+':'+club.id,key=JSON.stringify([action,body]),prev=pending.get(slot),version=generation;
   if(prev&&prev.key!==key)throw Error('UNRESOLVED_REQUEST');
   const args=prev?.body??{p_club:club.id,p_request:randomUUID(),p_action:action,p_payload:body};
   pending.set(slot,{key,body:args});
   const response=await client.rpc('manage_club_finance',args);
   if(version===generation&&pending.get(slot)?.body===args&&((!response?.error&&response?.data)||['40001','22023','42501','55000','23505'].includes(response?.error?.code))){pending.delete(slot);finance=null;financeTicket++}
   return response;
  })}finally{workspaceBusy=false}
 }
 async function readMigratedDemo(){
  const w=workspace;
  if(!identityOnly||config.workspaceReadOnly!==true||!w)throw Error('FORBIDDEN');
  const result=await guarded(user=>{if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');return client.rpc('get_migrated_demo_snapshot',{})});
  if(workspace!==w)throw Error('WORKSPACE_CHANGED');
  if(!result||result.contract!=='GASBOLA_DEMO_READ_V1'||result.userId!==w.userId||typeof result.available!=='boolean'||result.writeEnabled!==false||result.paymentEnabled!==false)throw Error('INVALID_WORKSPACE_RESPONSE');
  if(!result.available)return {available:false};
  const caps={players:500,agendas:500,seasons:500,competitions:500,teams:2000,fixtures:2000};
  if(!result.club||!uuid(result.club.id)||result.club.status!=='APPROVED'||w.club?.id===result.club.id||Object.entries(caps).some(([k,n])=>!Array.isArray(result[k])||result[k].length>n||new Set(result[k].map(x=>x?.id)).size!==result[k].length||result[k].some(x=>!x||!uuid(x.id)))||![null,'UNDECIDED','DANA','EXISTING_QRIS','TRANSFER'].includes(result.paymentChoice))throw Error('INVALID_WORKSPACE_RESPONSE');
  return {available:true,club:result.club,profile:result.profile,players:result.players,agendas:result.agendas,seasons:result.seasons,competitions:result.competitions,teams:result.teams,fixtures:result.fixtures,paymentChoice:result.paymentChoice,writeEnabled:false,paymentEnabled:false};
 }
 async function readMigratedMedia(){
  const w=workspace;
  if(!identityOnly||config.workspaceReadOnly!==true||!w)throw Error('FORBIDDEN');
  const rows=await guarded(user=>{if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');return client.rpc('get_migrated_media',{p_club:w.club?.id??null})});
  if(workspace!==w)throw Error('WORKSPACE_CHANGED');
  if(!Array.isArray(rows)||rows.length>160||new Set(rows.map(r=>r?.objectName)).size!==rows.length||rows.some(r=>!r||typeof r.objectName!=='string'||!/^legacy-regular-[a-f0-9]{64}\.jpg$/.test(r.objectName)||!['PROFILE','CLUB','SQUAD'].includes(r.kind)||r.kind==='PROFILE'&&(r.clubId!==null||r.seasonId!==null||r.teamSlot!==null)||r.kind!=='PROFILE'&&(!w.club||r.clubId!==w.club.id)||r.kind==='CLUB'&&(r.seasonId!==null||r.teamSlot!==null)||r.kind==='SQUAD'&&(!w.seasons.some(s=>s.id===r.seasonId)||!Number.isInteger(r.teamSlot)||r.teamSlot<1||r.teamSlot>8)))throw Error('INVALID_WORKSPACE_RESPONSE');
  return rows.map(r=>({kind:r.kind,objectName:r.objectName,clubId:r.clubId,seasonId:r.seasonId,teamSlot:r.teamSlot}));
 }
 async function downloadMigratedMedia(name){
  const w=workspace;
  if(typeof name!=='string'||!/^legacy-regular-[a-f0-9]{64}\.jpg$/.test(name))throw Error('INVALID_INPUT');
  const rows=await readMigratedMedia();
  if(workspace!==w||!rows.some(r=>r.objectName===name))throw Error('FORBIDDEN');
  const file=await guarded(user=>{if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');return client.storage.from('gasbola-media').download(name)});
  if(workspace!==w)throw Error('WORKSPACE_CHANGED');
  if(!file||file.type!=='image/jpeg'||!Number.isInteger(file.size)||file.size<20||file.size>40000)throw Error('INVALID_MEDIA');
  return file;
 }
 async function readMigratedSetup(){
  const w=workspace,c=w?.club;
  if(!identityOnly||config.workspaceReadOnly!==true||!c||c.role!=='OWNER'||!((c.status==='PENDING'&&c.member_status==='PENDING')||(c.status==='APPROVED'&&c.member_status==='APPROVED')))throw Error('FORBIDDEN');
  const result=await guarded(user=>{if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');return client.rpc('get_migrated_club_setup',{p_club:c.id})});
  if(workspace!==w)throw Error('WORKSPACE_CHANGED');
  if(!result||result.clubId!==c.id||result.readOnly!==true||result.paymentEnabled!==false||typeof result.hasDraft!=='boolean'||typeof result.privateSetup!=='boolean'||!(result.sourceRevision===null||Number.isSafeInteger(result.sourceRevision)&&result.sourceRevision>=0)||!Array.isArray(result.offers)||result.offers.length>8||result.hasDraft!==['UNDECIDED','DANA','EXISTING_QRIS','TRANSFER'].includes(result.paymentChoice)||!result.hasDraft&&(result.paymentChoice!==null||result.offers.length!==0)||result.offers.some(o=>!o||!['MEMBERSHIP','MABAR','SEASON','TOURNAMENT','SPONSOR','MERCHANDISE','ACADEMY','VENUE'].includes(o.category)||typeof o.title!=='string'||o.title.length<2||o.title.length>80||!Number.isInteger(o.price)||o.price<0||o.price>10000000)||new Set(result.offers.map(o=>o.category)).size!==result.offers.length)throw Error('INVALID_WORKSPACE_RESPONSE');
  return {hasDraft:result.hasDraft,privateSetup:result.privateSetup,sourceRevision:result.sourceRevision,paymentChoice:result.paymentChoice,offers:result.offers.map(o=>({category:o.category,title:o.title,price:o.price})),readOnly:true,paymentEnabled:false};
 }
 const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
 const revision=n=>Number.isSafeInteger(n)&&n>=0;
 function candidateScope(){
  if(!identityOnly||config.workspaceReadOnly!==true||config.workspaceWriteCandidate!==true)throw Error('WORKSPACE_WRITE_NOT_ENABLED');
  const w=workspace,club=w?.club;
  if(!club||club.status!=='APPROVED'||club.member_status!=='APPROVED'||!['OWNER','MATCH_ADMIN'].includes(club.role))throw Error('FORBIDDEN');
  return w;
 }
 // A single unresolved event ADD per signed-in user/club/tab. Store no names, notes or tokens.
 const matchJournalMemory=new Map();
 function matchJournalKey(w){return 'gb.supabase.match-add.v1:'+w.userId+':'+w.club.id}
 function journalRead(w){
  const key=matchJournalKey(w),raw=typeof storage?.getItem==='function'?storage.getItem(key):matchJournalMemory.get(key);
  if(raw==null)return null;
  let b;try{b=JSON.parse(raw)}catch{throw Error('RECOVERY_UNAVAILABLE')}
  const keys=['p_club','p_competition','p_fixture','p_revision','p_action','p_kind','p_participant','p_assist','p_minute','p_request','p_event'];
  if(!b||Object.keys(b).length!==keys.length||!keys.every(k=>Object.hasOwn(b,k))||b.p_club!==w.club.id||!['p_competition','p_fixture','p_participant','p_request','p_event'].every(k=>uuid(b[k]))||!revision(b.p_revision)||b.p_action!=='ADD'||!['GOAL','OWN_GOAL','SAVE'].includes(b.p_kind)||b.p_assist!==null&&(!uuid(b.p_assist)||b.p_assist===b.p_participant||b.p_kind!=='GOAL')||b.p_minute!==null&&(!Number.isInteger(b.p_minute)||b.p_minute<0||b.p_minute>180))throw Error('RECOVERY_UNAVAILABLE');
  return b;
 }
 function journalWrite(w,b){
  const key=matchJournalKey(w),raw=JSON.stringify(b);
  if(typeof storage?.setItem==='function'){storage.setItem(key,raw);if(storage.getItem(key)!==raw)throw Error('RECOVERY_UNAVAILABLE')}
  else matchJournalMemory.set(key,raw);
 }
 function journalClear(w){
  const key=matchJournalKey(w);if(typeof storage?.removeItem==='function')storage.removeItem(key);else matchJournalMemory.delete(key);
 }
 function getMatchRecovery(){
  const w=candidateScope(),b=journalRead(w);
  return b?{fixture:b.p_fixture,competition:b.p_competition,kind:b.p_kind,request:b.p_request}:null;
 }
 async function retryMatchRecovery(){
  if(config.originalServerRecoveryCandidate===true)throw Error('CANONICAL_WORKSPACE_REQUIRED');
  if(workspaceBusy)throw Error('BUSY');
  const w=candidateScope(),b=journalRead(w);
  if(!b||!w.fixtures.some(f=>f.id===b.p_fixture&&f.competition_id===b.p_competition))throw Error('RECOVERY_UNAVAILABLE');
  workspaceBusy=true;
  try{return await guarded(async user=>{
   if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');
   const version=generation,response=await client.rpc('manage_club_matchday',b);
   if(version===generation&&!response?.error&&response?.data){
    journalClear(w);const slot='main-candidate:'+w.club.id+':match-event:'+b.p_fixture+':';if(pending.get(slot)?.body?.p_request===b.p_request)pending.delete(slot);workspace=null;workspaceTicket++;attendance=null;attendanceTicket++;manual=null;seasonEntries=null;seasonTicket++;leaguePlan=null;agendaPlan=null;match=null;matchTicket++;teamEdit=null;teamTicket++;formation=null;replacement=null;finance=null;financeTicket++;
   }
   return response;
  })}finally{workspaceBusy=false}
 }
 async function readAgendaAttendance(id){
  if(workspaceBusy)throw Error('BUSY');
  const w=candidateScope();
  if(!uuid(id)||!w.agendas.some(a=>a.id===id&&!a.archived_at&&['OPEN','CLOSED'].includes(a.status)))throw Error('FORBIDDEN');
  const ticket=++attendanceTicket;attendance=null;
  const rows=await guarded(async user=>{
   if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');
   return client.from('agenda_attendance').select('agenda_id,player_id,status,revision').eq('club_id',w.club.id).eq('agenda_id',id).order('player_id',{ascending:true}).limit(1001);
  });
  if(workspace!==w||ticket!==attendanceTicket)throw Error('WORKSPACE_CHANGED');
  if(!Array.isArray(rows)||rows.length>1000||new Set(rows.map(x=>x.player_id)).size!==rows.length||rows.some(x=>x.agenda_id!==id||!uuid(x.player_id)||!revision(x.revision)||!['PRESENT','ABSENT','MAYBE','WAITING','REMOVED','CANCELLED'].includes(x.status)))throw Error('INVALID_WORKSPACE_RESPONSE');
  attendance={workspace:w,agenda:id,rows:new Map(rows.map(x=>[x.player_id,{status:x.status,revision:x.revision}]))};
  return rows;
 }
 async function readManualPlayers(){
  if(workspaceBusy)throw Error('BUSY');
  const w=candidateScope();if(w.club.role!=='OWNER')throw Error('FORBIDDEN');manual=null;
  const rows=await guarded(async user=>{
   if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');
   return client.from('club_players').select('id,revision').eq('club_id',w.club.id).is('membership_id',null).order('id',{ascending:true}).limit(501);
  });
  if(workspace!==w)throw Error('WORKSPACE_CHANGED');
  if(!Array.isArray(rows)||rows.length>500||new Set(rows.map(x=>x.id)).size!==rows.length||rows.some(x=>!uuid(x.id)||!revision(x.revision)||!w.players.some(p=>p.id===x.id&&p.revision===x.revision)))throw Error('WORKSPACE_CHANGED');
  manual={workspace:w,ids:new Set(rows.map(x=>x.id))};return [...manual.ids];
 }
 async function readSeasonEntries(id){
  if(workspaceBusy)throw Error('BUSY');
  const w=candidateScope();
  if(!uuid(id)||!w.seasons.some(s=>s.id===id))throw Error('FORBIDDEN');
  const ticket=++seasonTicket;seasonEntries=null;
  const rows=await guarded(async user=>{
   if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');
   return client.from('season_entries').select('season_id,player_id,position,entry_order,status').eq('club_id',w.club.id).eq('season_id',id).order('entry_order',{ascending:true}).limit(501);
  });
  if(workspace!==w||ticket!==seasonTicket)throw Error('WORKSPACE_CHANGED');
  if(!Array.isArray(rows)||rows.length>500||new Set(rows.map(x=>x.player_id)).size!==rows.length||rows.some(x=>x.season_id!==id||!uuid(x.player_id)||!Number.isSafeInteger(x.entry_order)||x.entry_order<1||!['ACTIVE','ABSENT','WITHDRAWN','REPLACED'].includes(x.status)))throw Error('INVALID_WORKSPACE_RESPONSE');
  seasonEntries={workspace:w,season:id,rows:new Map(rows.map(x=>[x.player_id,x.status]))};return rows;
 }
 async function readAgendaPlan(id){
  if(workspaceBusy)throw Error('BUSY');const w=candidateScope(),a=w.agendas.find(x=>x.id===id);
  if(!uuid(id)||!a||a.kind!=='INTERNAL_MATCH'||a.archived_at||!['OPEN','CLOSED'].includes(a.status)||!revision(a.revision))throw Error('FORBIDDEN');
  agendaPlan=null;
  const result=await guarded(async user=>{
   if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');
   const scoped=(table,cols)=>client.from(table).select(cols).eq('club_id',w.club.id);
   const read=()=>scoped('club_agendas','id,revision,kind,status,starts_at,capacity,archived_at,plan_teams,plan_duration_minutes,plan_match_count,plan_format,plan_legs,team_preparation').eq('id',id).single();
   const plan=unwrap(await read());if(!plan||plan.id!==id||plan.revision!==a.revision||plan.kind!=='INTERNAL_MATCH'||plan.status!==a.status||plan.archived_at||!Number.isInteger(plan.capacity)||plan.capacity<2)throw Error('WORKSPACE_CHANGED');
   const [x,y]=await Promise.all([scoped('agenda_attendance','player_id,status').eq('agenda_id',id).eq('status','PRESENT').limit(101),scoped('agenda_guests','id,status').eq('agenda_id',id).eq('status','APPROVED').limit(101)]);
   const present=unwrap(x),guests=unwrap(y),latest=unwrap(await read());
   if(!latest||latest.revision!==plan.revision)throw Error('WORKSPACE_CHANGED');
   if(!Array.isArray(present)||!Array.isArray(guests)||present.length>100||guests.length>100||new Set(present.map(r=>r.player_id)).size!==present.length||new Set(guests.map(r=>r.id)).size!==guests.length||present.some(r=>!uuid(r.player_id)||r.status!=='PRESENT'||!w.players.some(p=>p.id===r.player_id))||guests.some(r=>!uuid(r.id)||r.status!=='APPROVED'))throw Error('INVALID_WORKSPACE_RESPONSE');
   return {data:{plan,present:present.filter(r=>w.players.some(p=>p.id===r.player_id&&p.status==='APPROVED')).length,guests:guests.length,linked:w.competitions.some(x=>x.agenda_id===id)}};
  });
  if(workspace!==w)throw Error('WORKSPACE_CHANGED');agendaPlan={workspace:w,id,plan:JSON.parse(JSON.stringify(result.plan)),count:result.present+result.guests,linked:result.linked};return result;
 }
 async function readLeaguePlan(id){
  if(workspaceBusy)throw Error('BUSY');
  const w=candidateScope(),s=w.seasons.find(x=>x.id===id);
  if(!uuid(id)||!s||!revision(s.revision))throw Error('FORBIDDEN');
  leaguePlan=null;
  const row=await guarded(async user=>{
   if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');
   return client.from('club_seasons').select('id,revision,plan_teams,plan_duration_minutes,plan_match_count,plan_format,plan_legs,plan_days,plan_venue,team_preparation').eq('club_id',w.club.id).eq('id',id).single();
  });
  if(workspace!==w||!row||row.id!==id||row.revision!==s.revision)throw Error('WORKSPACE_CHANGED');
  leaguePlan={workspace:w,id,teams:row.plan_teams,count:row.plan_match_count,format:row.plan_format,playersPerTeam:row.team_preparation?.playersPerTeam,colors:Array.isArray(row.team_preparation?.teams)?row.team_preparation.teams.map(t=>t.color):[]};return row;
 }
 async function readMatch(id){
  if(workspaceBusy)throw Error('BUSY');
  const w=candidateScope(),f=w.fixtures.find(x=>x.id===id);
  if(!uuid(id)||!f||!uuid(f.competition_id)||!w.competitions.some(x=>x.id===f.competition_id))throw Error('FORBIDDEN');
  const ticket=++matchTicket;match=null;
  const result=await guarded(async user=>{
   if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');
   const scoped=(table,fields)=>client.from(table).select(fields).eq('club_id',w.club.id).eq('competition_id',f.competition_id);
   const fixture=()=>scoped('match_fixtures','id,competition_id,revision,status,home_team_id,away_team_id,home_score,away_score,clock_remaining_ms,clock_end_at').eq('id',id).single();
   const row=unwrap(await fixture());
   if(!row||row.id!==id||row.competition_id!==f.competition_id||row.revision!==f.revision||row.status!==f.status||!revision(row.revision)||!['SCHEDULED','FINISHED'].includes(row.status))throw Error('WORKSPACE_CHANGED');
   const [fp,cp,events]=await Promise.all([
    scoped('fixture_participants','fixture_id,participant_id,played,clean_sheet,motm').eq('fixture_id',id).limit(101),
    scoped('competition_participants','id,team_id,display_name,position').limit(501),
    scoped('match_events','id,fixture_id,participant_id,assist_participant_id,event_type,event_order,minute,note,voided_at').eq('fixture_id',id).order('event_order',{ascending:true}).limit(501)
   ]);
   const entries=unwrap(fp),pool=unwrap(cp),ev=unwrap(events),end=unwrap(await fixture());
   if(!end||end.revision!==row.revision)throw Error('WORKSPACE_CHANGED');
   if(![entries,pool,ev].every(Array.isArray)||entries.length>100||pool.length>500||ev.length>500||new Set(entries.map(x=>x.participant_id)).size!==entries.length||new Set(pool.map(x=>x.id)).size!==pool.length||new Set(ev.map(x=>x.id)).size!==ev.length)throw Error('INVALID_WORKSPACE_RESPONSE');
   const players=entries.map(e=>{const p=pool.find(p=>p.id===e.participant_id);if(e.fixture_id!==id||!p||!uuid(p.id)||![row.home_team_id,row.away_team_id].includes(p.team_id))throw Error('INVALID_WORKSPACE_RESPONSE');return {...p,played:e.played,clean_sheet:e.clean_sheet,motm:e.motm}});
   if(ev.some(e=>e.fixture_id!==id||!uuid(e.id)||!players.some(p=>p.id===e.participant_id)||e.assist_participant_id&&!players.some(p=>p.id===e.assist_participant_id)))throw Error('INVALID_WORKSPACE_RESPONSE');
   return {data:{fixture:row,players,events:ev}};
  });
  if(workspace!==w||ticket!==matchTicket)throw Error('WORKSPACE_CHANGED');
  match={workspace:w,id,fixture:{...result.fixture},players:result.players.map(p=>({...p})),events:result.events.map(e=>({...e}))};return result;
 }
 async function readOfficialFixture(id){
  const w=approvedWorkspace(),f=w.fixtures.find(x=>x.id===id);
  if(!uuid(id)||f?.status!=='FINISHED'||!w.competitions.some(c=>c.id===f.competition_id))throw Error('FORBIDDEN');
  const row=await guarded(user=>{
   if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');
   return client.from('match_fixtures').select('id,status,revision,home_team_id,away_team_id,home_score,away_score')
    .eq('club_id',w.club.id).eq('competition_id',f.competition_id).eq('id',id).eq('status','FINISHED').single();
  });
  if(workspace!==w||row?.id!==id||row.status!=='FINISHED'||row.revision!==f.revision)throw Error('WORKSPACE_CHANGED');
  return row;
 }
 async function readCompetitionResults(id){
  const w=approvedWorkspace(),competition=w.competitions.find(c=>c.id===id);
  if(!uuid(id)||!competition||!revision(competition.revision))throw Error('FORBIDDEN');
  const result=await guarded(async user=>{
   if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');
   const scope={p_club:w.club.id,p_competition:id};
   const standings=unwrap(await client.rpc('club_competition_standings',scope));
   if(!Array.isArray(standings)||standings.length>8)throw Error('INVALID_WORKSPACE_RESPONSE');
   const players=[],seen=new Set();
   for(let offset=0;offset<=100000;offset+=100){
    if(workspace!==w)throw Error('WORKSPACE_CHANGED');
    const page=unwrap(await client.rpc('club_player_statistics',{...scope,p_limit:100,p_offset:offset}));
    if(!Array.isArray(page)||page.length>100)throw Error('INVALID_WORKSPACE_RESPONSE');
    for(const player of page){
     if(!uuid(player.identity_id)||seen.has(player.identity_id))throw Error('INVALID_WORKSPACE_RESPONSE');
     players.push(player);seen.add(player.identity_id);
    }
    if(page.length<100)break;
    if(offset===100000)throw Error('WORKSPACE_READ_LIMIT');
   }
   const version=unwrap(await client.from('club_competitions').select('id,revision').eq('club_id',w.club.id).eq('id',id).single());
   if(version?.id!==id||version.revision!==competition.revision)throw Error('WORKSPACE_CHANGED');
   return {data:{standings,players}};
  });if(workspace!==w)throw Error('WORKSPACE_CHANGED');return result;
 }
 async function readTeamEditor(id){
  if(workspaceBusy)throw Error('BUSY');const w=candidateScope(),comp=w.competitions.find(x=>x.id===id);
  if(!uuid(id)||!comp||!revision(comp.revision))throw Error('FORBIDDEN');
  const ticket=++teamTicket;teamEdit=null;
  const result=await guarded(async user=>{
   if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');
   const scope=(table,fields)=>client.from(table).select(fields).eq('club_id',w.club.id).eq('competition_id',id);
   const check=async()=>{const r=unwrap(await client.from('club_competitions').select('id,revision').eq('club_id',w.club.id).eq('id',id).single());if(!r||r.id!==id||r.revision!==comp.revision)throw Error('WORKSPACE_CHANGED')};
   await check();
   const [a,b]=await Promise.all([scope('competition_teams','id,label,color,team_slot').order('team_slot',{ascending:true}).limit(9),scope('competition_participants','id,team_id,display_name,position,is_replacement,formation_x,formation_y').limit(501)]);
   const teams=unwrap(a),players=unwrap(b);await check();
   if(!Array.isArray(teams)||teams.length<2||teams.length>8||new Set(teams.map(t=>t.id)).size!==teams.length||teams.some(t=>!uuid(t.id))||!Array.isArray(players)||players.length>500||new Set(players.map(p=>p.id)).size!==players.length||players.some(p=>!uuid(p.id)||!teams.some(t=>t.id===p.team_id)))throw Error('INVALID_WORKSPACE_RESPONSE');
   return {data:{teams,players}};
  });
  if(workspace!==w||ticket!==teamTicket)throw Error('WORKSPACE_CHANGED');teamEdit={workspace:w,id,teams:result.teams.map(t=>({...t})),players:result.players.map(p=>({...p}))};return result;
 }
 async function readAgendaFormationDrafts(id){
  if(workspaceBusy)throw Error('BUSY');const w=candidateScope(),a=w.agendas.find(x=>x.id===id),d=agendaPlan;
  if(!uuid(id)||!a||a.kind!=='INTERNAL_MATCH'||a.status!=='OPEN'||a.archived_at||!revision(a.revision)||d?.workspace!==w||d.id!==id||d.linked||w.competitions.some(x=>x.agenda_id===id))throw Error('FORBIDDEN');
  const pp=d.plan.team_preparation?.playersPerTeam,n=d.plan.plan_teams;
  if(!Number.isInteger(pp)||pp<5||pp>11||!Number.isInteger(n)||n<2||n>8)throw Error('PLAN_REQUIRED');formation=null;
  const rows=await guarded(async user=>{
   if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');
   const result=await client.from('formation_drafts').select('agenda_id,team_slot,points,revision').eq('club_id',w.club.id).eq('agenda_id',id).order('team_slot',{ascending:true}).limit(9);
   const current=unwrap(await client.from('club_agendas').select('id,revision').eq('club_id',w.club.id).eq('id',id).single());
   if(!current||current.id!==id||current.revision!==a.revision)throw Error('WORKSPACE_CHANGED');return result;
  });
  if(workspace!==w||agendaPlan!==d||!Array.isArray(rows)||rows.length>n||new Set(rows.map(x=>x?.team_slot)).size!==rows.length||rows.some(x=>!x||x.agenda_id!==id||!revision(x.revision)||!Number.isInteger(x.team_slot)||x.team_slot<1||x.team_slot>n||!Array.isArray(x.points)||x.points.length!==pp||x.points.some(p=>!p||Object.keys(p).length!==2||!['x','y'].every(k=>Number.isInteger(p[k])&&p[k]>=5&&p[k]<=95))))throw Error('INVALID_WORKSPACE_RESPONSE');
  formation={workspace:w,id,context:'agenda',slots:new Set(rows.map(r=>r.team_slot))};return rows;
 }
 async function readFormationDrafts(id){
  if(workspaceBusy)throw Error('BUSY');const w=candidateScope(),s=w.seasons.find(x=>x.id===id);
  if(!uuid(id)||!s||leaguePlan?.workspace!==w||leaguePlan.id!==id)throw Error('FORBIDDEN');
  const plan=leaguePlan;formation=null;
  const rows=await guarded(async user=>{
   if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');
   const result=await client.from('formation_drafts').select('season_id,team_slot,points,revision').eq('club_id',w.club.id).eq('season_id',id).order('team_slot',{ascending:true}).limit(9);
   const current=unwrap(await client.from('club_seasons').select('id,revision').eq('club_id',w.club.id).eq('id',id).single());
   if(!current||current.id!==id||current.revision!==s.revision)throw Error('WORKSPACE_CHANGED');return result;
  });
  if(workspace!==w||leaguePlan!==plan||!Array.isArray(rows)||rows.length>8||new Set(rows.map(x=>x.team_slot)).size!==rows.length||rows.some(x=>x.season_id!==id||!Number.isInteger(x.team_slot)||x.team_slot<1||x.team_slot>8||!Array.isArray(x.points)))throw Error('INVALID_WORKSPACE_RESPONSE');
  formation={workspace:w,id,context:'season',slots:new Set(rows.map(r=>r.team_slot))};return rows;
 }
 async function readReplacementOptions(id){
  if(workspaceBusy)throw Error('BUSY');
  const w=candidateScope(),f=match?.fixture,comp=w.competitions.find(x=>x.id===f?.competition_id);
  if(match?.workspace!==w||match.id!==id||!comp?.season_id||f.status!=='SCHEDULED')throw Error('FORBIDDEN');
  const current=match;replacement=null;
  const result=await guarded(async user=>{
   if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');
   const scope=(table,fields)=>client.from(table).select(fields).eq('club_id',w.club.id).eq('competition_id',comp.id);
   const [a,b]=await Promise.all([scope('competition_participants','id,team_id,player_id,display_name,position,is_replacement').limit(501),scope('fixture_replacements','fixture_id,original_participant_id,replacement_participant_id').eq('fixture_id',id).limit(101)]);
   const pool=unwrap(a),rows=unwrap(b),latest=unwrap(await scope('match_fixtures','id,revision').eq('id',id).single());
   if(!latest||latest.id!==id||latest.revision!==f.revision)throw Error('WORKSPACE_CHANGED');
   if(!Array.isArray(pool)||pool.length>500||new Set(pool.map(x=>x.id)).size!==pool.length||!Array.isArray(rows)||rows.length>100||new Set(rows.map(x=>x.original_participant_id)).size!==rows.length||rows.some(x=>x.fixture_id!==id||!pool.some(p=>p.id===x.original_participant_id&&!p.is_replacement)||!pool.some(p=>p.id===x.replacement_participant_id&&p.is_replacement)))throw Error('INVALID_WORKSPACE_RESPONSE');
   const active=new Set(current.players.map(p=>p.id)),byOriginal=new Map(rows.map(x=>[x.original_participant_id,x.replacement_participant_id]));
   const originals=pool.filter(p=>!p.is_replacement&&p.player_id&&[f.home_team_id,f.away_team_id].includes(p.team_id)&&active.has(byOriginal.get(p.id)??p.id)).map(p=>({...p,replacement:byOriginal.get(p.id)??null}));
   const candidates=w.players.filter(p=>p.status==='APPROVED'&&!pool.some(x=>x.player_id===p.id&&!x.is_replacement));
   return {data:{originals,candidates}};
  });
  if(workspace!==w||match!==current)throw Error('WORKSPACE_CHANGED');replacement={workspace:w,match:current,originals:result.originals.map(x=>({...x})),candidates:new Map(result.candidates.map(x=>[x.id,x.position]))};return result;
 }
 // Explicit candidate-only commands. Generic RPC and mutation methods remain locked.
 async function createWorkspaceItem(kind,input){
  if(config.originalServerRecoveryCandidate===true)throw Error('CANONICAL_WORKSPACE_REQUIRED');
  if(!identityOnly||config.workspaceReadOnly!==true||config.workspaceWriteCandidate!==true)throw Error('WORKSPACE_WRITE_NOT_ENABLED');
  if(workspaceBusy)throw Error('BUSY');
  const w=workspace,club=w?.club;
  if(!club||club.status!=='APPROVED'||club.member_status!=='APPROVED'||!['OWNER','MATCH_ADMIN'].includes(club.role))throw Error('FORBIDDEN');
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('INVALID_INPUT');
  if((kind.startsWith('match-')||kind==='fixture-replacement'||kind==='fixture-schedule'||kind==='team-edit')&&journalRead(w))throw Error('MATCH_RECOVERY_REQUIRED');
  const strict=(keys)=>Object.keys(input).length===keys.length&&keys.every(k=>Object.hasOwn(input,k));
  const str=(s,max)=>typeof s==='string'&&s===s.trim()&&s.length>0&&s.length<=max;
  let name,args,entity;
  if(kind==='player'){
   if(!strict(['name','position'])||!str(input.name,60)||!['GK','DF','MF','FW'].includes(input.position))throw Error('INVALID_INPUT');
   name='manage_club_manual_roster';entity='p_player';args={p_club:club.id,p_action:'ADD',p_expected_revision:-1,p_name:input.name,p_position:input.position};
  }else if(kind==='player-attendance'){
   const a=w.agendas.find(a=>a.id===input.agenda);
   if(!strict(['agenda','name','position'])||!uuid(input.agenda)||!a||a.archived_at||a.status!=='OPEN'||attendance?.workspace!==w||attendance.agenda!==a.id||!str(input.name,60)||!['GK','DF','MF','FW'].includes(input.position))throw Error('INVALID_INPUT');
   name='manage_club_manual_roster';entity='p_player';args={p_club:club.id,p_action:'ADD',p_expected_revision:-1,p_name:input.name,p_position:input.position,p_agenda:a.id,p_reason:'ROSTER_ADD_FROM_ATTENDANCE'};
  }else if(kind==='agenda'){
   const stamp=input.starts;
   if(!strict(['kind','starts','venue','capacity'])||!['TRAINING','INTERNAL_MATCH'].includes(input.kind)||typeof stamp!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(stamp)||!Number.isFinite(Date.parse(stamp+':00+07:00'))||new Date(Date.parse(stamp+':00+07:00')+25200000).toISOString().slice(0,16)!==stamp||!str(input.venue,160)||!Number.isInteger(input.capacity)||input.capacity<2||input.capacity>500)throw Error('INVALID_INPUT');
   name='save_club_agenda';entity='p_agenda';args={p_club:club.id,p_expected_revision:-1,p_kind:input.kind,p_starts_at:stamp+':00+07:00',p_venue:input.venue,p_capacity:input.capacity,p_goalkeeper_capacity:null,p_waitlist_enabled:true,p_player_fee:0,p_goalkeeper_fee:0};
  }else if(kind==='season'){
   const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(Date.parse(v+'T00:00:00Z')).toISOString().slice(0,10)===v;
   if(!strict(['name','start','end','capacity','open','gk'])||!str(input.name,100)||!date(input.start)||!date(input.end)||input.start>input.end||!Number.isInteger(input.capacity)||input.capacity<2||input.capacity>100||typeof input.open!=='boolean'||input.gk!==null&&(!Number.isInteger(input.gk)||input.gk<0||input.gk>=input.capacity))throw Error('INVALID_INPUT');
   name='save_club_season';entity='p_season';args={p_club:club.id,p_revision:-1,p_name:input.name,p_start:input.start,p_end:input.end,p_capacity:input.capacity,p_open:input.open,p_gk:input.gk};
  }else if(kind==='agenda-plan'||kind==='agenda-generate'){
   const a=w.agendas.find(a=>a.id===input.agenda),d=agendaPlan;
   if(!a||!uuid(input.agenda)||a.kind!=='INTERNAL_MATCH'||a.archived_at||!revision(a.revision)||d?.workspace!==w||d.id!==a.id||d.linked||w.competitions.some(x=>x.agenda_id===a.id))throw Error('INVALID_INPUT');
   const p=d.plan,integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
   const validFormat=(format,n,legs)=>['FRIENDLY','TROFEO','FOURFEO','LEAGUE_TABLE'].includes(format)&&integer(n,2,8)&&integer(legs,1,2)&&(format==='LEAGUE_TABLE'||legs===1&&n==={FRIENDLY:2,TROFEO:3,FOURFEO:4}[format]);
   if(kind==='agenda-generate'){
    if(!strict(['agenda'])||!['OPEN','CLOSED'].includes(a.status)||!validFormat(p.plan_format,p.plan_teams,p.plan_legs)||!integer(p.plan_match_count,1,120)||p.plan_match_count!==p.plan_teams*(p.plan_teams-1)/2*p.plan_legs||d.count<p.plan_teams||d.count>100)throw Error('INVALID_INPUT');
    name='generate_club_competition';entity='p_competition';args={p_club:club.id,p_season:null,p_agenda:a.id,p_revision:a.revision};
   }else{
    const {format,teams,duration,legs,playersPerTeam,labels,colors}=input;
    if(!strict(['agenda','format','teams','duration','legs','playersPerTeam','labels','colors'])||a.status!=='OPEN'||p.plan_teams!=null&&!validFormat(p.plan_format,p.plan_teams,p.plan_legs)||!validFormat(format,teams,legs)||teams>p.capacity||!integer(duration,5,180)||!integer(playersPerTeam,5,11)||!Array.isArray(labels)||labels.length!==teams||labels.some(l=>!str(l,40)||l.length<2)||new Set(labels.map(l=>l.toLowerCase())).size!==teams||!Array.isArray(colors)||colors.length!==teams||colors.some(v=>typeof v!=='string'||!/^#[a-f0-9]{6}$/i.test(v)))throw Error('INVALID_INPUT');
    const count=teams*(teams-1)/2*legs,start=new Date(Date.parse(p.starts_at)+25200000);
    if(!Number.isFinite(start.getTime())||start.getUTCHours()*60+start.getUTCMinutes()+start.getUTCSeconds()/60+count*duration>1440)throw Error('INVALID_INPUT');
    name='save_club_agenda_plan';args={p_club:club.id,p_agenda:a.id,p_expected_revision:a.revision,p_teams:teams,p_duration:duration,p_count:count,p_format:format,p_legs:legs,p_preparation:{playersPerTeam,teams:labels.map((label,i)=>({label,color:colors[i]}))}};
   }
  }else if(kind==='league-plan'||kind==='league-generate'){
   const s=w.seasons.find(s=>s.id===input.season);
   if(!s||!uuid(input.season)||!revision(s.revision)||s.archived_at||s.cancelled_at||w.competitions.some(x=>x.season_id===s.id)||leaguePlan?.workspace!==w||leaguePlan.id!==s.id)throw Error('INVALID_INPUT');
   if(leaguePlan.teams!=null&&leaguePlan.format!=='LEAGUE_TABLE')throw Error('PLAN_FORMAT_NOT_SUPPORTED');
   if(kind==='league-generate'){
    if(!strict(['season'])||!Number.isInteger(leaguePlan.teams)||!Number.isInteger(leaguePlan.count)||s.registration_open!==false)throw Error('INVALID_INPUT');
    name='generate_club_competition';entity='p_competition';args={p_club:club.id,p_season:s.id,p_agenda:null,p_revision:s.revision};
   }else{
    const {teams,duration,legs,days,venue,playersPerTeam}=input;
    const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
    if(!strict(['season','teams','duration','legs','days','venue','playersPerTeam','labels'])||!integer(teams,2,8)||teams>s.capacity||!integer(duration,5,180)||!integer(legs,1,2)||!integer(playersPerTeam,5,11)||!str(venue,80)||!Array.isArray(days)||!days.length||days.length>31||!Array.isArray(input.labels)||input.labels.length!==teams||input.labels.some(l=>!str(l,40)||l.length<2)||new Set(input.labels.map(l=>l.toLowerCase())).size!==teams)throw Error('INVALID_INPUT');
    const count=teams*(teams-1)/2*legs;
    if(days.length>count||new Set(days.map(d=>d?.date)).size!==days.length||days.some(d=>!d||Object.keys(d).length!==2||typeof d.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||!Number.isFinite(Date.parse(d.date+'T00:00:00Z'))||new Date(Date.parse(d.date+'T00:00:00Z')).toISOString().slice(0,10)!==d.date||d.date<s.starts_on||d.date>s.ends_on||typeof d.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time)))throw Error('INVALID_INPUT');
    const sorted=[...days].sort((a,b)=>a.date.localeCompare(b.date));if(sorted.some((d,i)=>{const [h,m]=d.time.split(':').map(Number);return h*60+m+(Math.ceil((i+1)*count/sorted.length)-Math.ceil(i*count/sorted.length))*duration>1440}))throw Error('INVALID_INPUT');
    const colors=['#db3030','#2864d8','#d9a500','#14804b','#9b4ccd','#e77925','#333333','#888888'];
    name='save_club_season_plan';args={p_club:club.id,p_season:s.id,p_revision:s.revision,p_teams:teams,p_duration:duration,p_count:count,p_format:'LEAGUE_TABLE',p_legs:legs,p_days:sorted,p_venue:venue,p_preparation:{playersPerTeam,teams:input.labels.map((label,i)=>({label,color:/^#[0-9a-f]{6}$/i.test(leaguePlan.colors[i]??'')?leaguePlan.colors[i]:colors[i]}))}};
   }
  }else if(kind==='match-clock'||kind==='match-event'||kind==='match-finish'||kind==='match-reopen'){
   if(match?.workspace!==w||match.id!==input.fixture)throw Error('INVALID_INPUT');
   const f=match.fixture,action=input.action;
   args={p_club:club.id,p_competition:f.competition_id,p_fixture:f.id,p_revision:f.revision};
   const participant=id=>match.players.find(p=>p.id===id);
   if(kind==='match-reopen'){
    if(club.role!=='OWNER'||f.status!=='FINISHED'||!strict(['fixture','reason'])||!str(input.reason,180)||input.reason.length<3)throw Error('INVALID_INPUT');
    name='finalize_club_match';args.p_action='REOPEN';args.p_reason=input.reason;
   }else{
    if(f.status!=='SCHEDULED')throw Error('INVALID_INPUT');
    if(kind==='match-clock'){
     if(!strict(['fixture','action'])||!['START','PAUSE','RESET'].includes(action))throw Error('INVALID_INPUT');name='manage_club_matchday';args.p_action=action;
    }else if(kind==='match-event'){
     name='manage_club_matchday';
     if(action==='ADD'||action==='EDIT'){
      const player=participant(input.participant),assist=input.assist===null?null:participant(input.assist);
      const keys=['fixture','action','kind','participant','assist','minute'];
      const editing=action==='EDIT';
      if(editing)keys.push('event','reason');
      if(!strict(keys)||!['GOAL','OWN_GOAL','SAVE'].includes(input.kind)||!player||
       input.assist!==null&&(!assist||assist.id===player.id||assist.team_id!==player.team_id||input.kind!=='GOAL')||
       input.minute!==null&&(!Number.isInteger(input.minute)||input.minute<0||input.minute>180))throw Error('INVALID_INPUT');
      Object.assign(args,{p_action:action,p_kind:input.kind,p_participant:player.id,p_assist:input.assist,p_minute:input.minute});
      if(editing){
       const original=match.events.find(event=>event.id===input.event&&!event.voided_at);
       if(!original||!str(input.reason,180)||input.reason.length<3)throw Error('INVALID_INPUT');
       Object.assign(args,{p_event:original.id,p_note:original.note??'',p_reason:input.reason});
      }else entity='p_event';
     }else if(action==='VOID'){
      if(!strict(['fixture','action','event','reason'])||!match.events.some(e=>e.id===input.event&&!e.voided_at)||!str(input.reason,180)||input.reason.length<3)throw Error('INVALID_INPUT');
      Object.assign(args,{p_action:'VOID',p_event:input.event,p_reason:input.reason});
     }else throw Error('INVALID_INPUT');
    }else{
     const played=input.played,keepers=input.keepers;
     if(!strict(['fixture','played','motm','keepers'])||!Array.isArray(played)||played.length<2||played.length>100||new Set(played).size!==played.length||played.some(id=>!participant(id))||new Set(played.map(id=>participant(id).team_id)).size!==2||input.motm!==null&&!played.includes(input.motm)||!Array.isArray(keepers)||keepers.length>2||new Set(keepers).size!==keepers.length||keepers.some(id=>!played.includes(id)||participant(id).position!=='GK')||match.events.some(e=>!e.voided_at&&(!played.includes(e.participant_id)||e.assist_participant_id&&!played.includes(e.assist_participant_id))))throw Error('INVALID_INPUT');
     name='finalize_club_match';Object.assign(args,{p_action:'FINISH',p_played:[...played].sort(),p_motm:input.motm,p_keepers:[...keepers].sort()});
    }
   }
  }else if(kind==='fixture-replacement'){
   const f=match?.fixture,action=input.action,original=replacement?.originals.find(p=>p.id===input.original);
   if(match?.workspace!==w||match.id!==input.fixture||replacement?.workspace!==w||replacement.match!==match||!original||!str(input.reason,180)||input.reason.length<3||!['REPLACE','UNDO'].includes(action)||!strict(action==='REPLACE'?['fixture','action','original','player','reason']:['fixture','action','original','reason'])||(action==='REPLACE'&&(!replacement.candidates.has(input.player)||(replacement.candidates.get(input.player)==='GK')!==(original.position==='GK')))||(action==='UNDO'&&!original.replacement))throw Error('INVALID_INPUT');
   name='manage_club_fixture_replacement';args={p_club:club.id,p_competition:f.competition_id,p_fixture:f.id,p_original:original.id,p_revision:f.revision,p_action:action,p_player:action==='REPLACE'?input.player:null,p_reason:input.reason};
  }else if(kind==='fixture-schedule'){
   const f=w.fixtures.find(x=>x.id===input.fixture),comp=w.competitions.find(x=>x.id===f?.competition_id),action=input.action;
   if(!f||f.status!=='SCHEDULED'||!comp||!revision(comp.revision)||!str(input.reason,180)||input.reason.length<3||!['RESCHEDULE','SWAP'].includes(action))throw Error('INVALID_INPUT');
   name='edit_club_fixture_schedule';args={p_club:club.id,p_competition:comp.id,p_fixture:f.id,p_revision:comp.revision,p_action:action,p_reason:input.reason};
   if(action==='RESCHEDULE'){
    const stamp=input.starts;if(!strict(['fixture','action','starts','reason'])||typeof stamp!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(stamp)||!Number.isFinite(Date.parse(stamp+':00+07:00'))||new Date(Date.parse(stamp+':00+07:00')+25200000).toISOString().slice(0,16)!==stamp)throw Error('INVALID_INPUT');args.p_start=stamp+':00+07:00';
   }else{
    if(!strict(['fixture','action','other','reason'])||input.other===f.id||!w.fixtures.some(x=>x.id===input.other&&x.competition_id===comp.id&&x.status==='SCHEDULED'))throw Error('INVALID_INPUT');args.p_other=input.other;
   }
  }else if(kind==='team-edit'){
   const comp=w.competitions.find(x=>x.id===input.competition),action=input.action;
   if(!comp||!revision(comp.revision)||teamEdit?.workspace!==w||teamEdit.id!==comp.id||!strict(['competition','action','teams','reason'])||!['IDENTITY','ROSTER'].includes(action)||!str(input.reason,180)||input.reason.length<3||!Array.isArray(input.teams)||input.teams.length!==teamEdit.teams.length||new Set(input.teams.map(t=>t?.id)).size!==input.teams.length||input.teams.some(t=>!t||Object.keys(t).length!==(action==='IDENTITY'?3:2)||!teamEdit.teams.some(x=>x.id===t.id)))throw Error('INVALID_INPUT');
   if(action==='IDENTITY'){
    if(input.teams.some(t=>!str(t.label,40)||t.label.length<2||typeof t.color!=='string'||!/^#[0-9a-f]{6}$/i.test(t.color))||new Set(input.teams.map(t=>t.label.toLowerCase())).size!==input.teams.length)throw Error('INVALID_INPUT');
   }else{
    if(input.teams.some(t=>!Array.isArray(t.participant_ids)||!t.participant_ids.length))throw Error('INVALID_INPUT');
    const ids=input.teams.flatMap(t=>t.participant_ids),pool=teamEdit.players.filter(p=>!p.is_replacement);
    if(ids.length!==pool.length||new Set(ids).size!==ids.length||ids.some(id=>!pool.some(p=>p.id===id)))throw Error('INVALID_INPUT');
   }
   name='edit_club_competition_teams';args={p_club:club.id,p_competition:comp.id,p_revision:comp.revision,p_action:action,p_teams:input.teams,p_reason:input.reason};
  }else if(kind==='agenda-formation'){
   const a=w.agendas.find(x=>x.id===input.agenda),d=agendaPlan,slot=input.slot,action=input.action,n=d?.plan.plan_teams,pp=d?.plan.team_preparation?.playersPerTeam;
   if(!a||!uuid(input.agenda)||a.kind!=='INTERNAL_MATCH'||a.status!=='OPEN'||a.archived_at||!revision(a.revision)||w.competitions.some(x=>x.agenda_id===a.id)||d?.workspace!==w||d.id!==a.id||d.linked||formation?.workspace!==w||formation.id!==a.id||formation.context!=='agenda'||!Number.isInteger(n)||!Number.isInteger(pp)||pp<5||pp>11||!Number.isInteger(slot)||slot<1||slot>n)throw Error('INVALID_INPUT');
   if(action==='SAVE'){
    if(!strict(['agenda','slot','action','points'])||!Array.isArray(input.points)||input.points.length!==pp||input.points.some(p=>!p||Object.keys(p).length!==2||!['x','y'].every(k=>Number.isInteger(p[k])&&p[k]>=5&&p[k]<=95)))throw Error('INVALID_INPUT');
   }else if(action==='CLEAR'){
    if(!strict(['agenda','slot','action','reason'])||!formation.slots.has(slot)||!str(input.reason,180)||input.reason.length<3)throw Error('INVALID_INPUT');
   }else throw Error('INVALID_INPUT');
   name='manage_club_formation_draft';args={p_club:club.id,p_season:null,p_agenda:a.id,p_revision:a.revision,p_slot:slot,p_action:action,p_points:action==='SAVE'?input.points:null,p_reason:input.reason??''};
  }else if(kind==='formation'){
   const s=w.seasons.find(x=>x.id===input.season),action=input.action,slot=input.slot;
   if(!s||!revision(s.revision)||s.archived_at||s.cancelled_at||w.competitions.some(x=>x.season_id===s.id)||formation?.workspace!==w||formation.id!==s.id||formation.context!=='season'||leaguePlan?.workspace!==w||leaguePlan.id!==s.id||!Number.isInteger(slot)||slot<1||slot>leaguePlan.teams)throw Error('INVALID_INPUT');
   if(action==='SAVE'){
    if(!strict(['season','slot','action','points'])||!Array.isArray(input.points)||input.points.length!==leaguePlan.playersPerTeam||input.points.some(p=>!p||Object.keys(p).length!==2||!['x','y'].every(k=>Number.isInteger(p[k])&&p[k]>=5&&p[k]<=95)))throw Error('INVALID_INPUT');
   }else if(action==='CLEAR'){
    if(!strict(['season','slot','action','reason'])||!formation.slots.has(slot)||!str(input.reason,180)||input.reason.length<3)throw Error('INVALID_INPUT');
   }else throw Error('INVALID_INPUT');
   name='manage_club_formation_draft';args={p_club:club.id,p_season:s.id,p_agenda:null,p_revision:s.revision,p_slot:slot,p_action:action,p_points:action==='SAVE'?input.points:null,p_reason:input.reason??''};
  }else if(kind==='season-entry'){
   const s=w.seasons.find(s=>s.id===input.season),p=w.players.find(p=>p.id===input.player);
   if(!strict(['season','player','reason'])||!uuid(input.season)||!uuid(input.player)||!s||s.archived_at||s.cancelled_at||!revision(s.revision)||w.competitions.some(x=>x.season_id===s.id)||!p||p.status!=='APPROVED'||seasonEntries?.workspace!==w||seasonEntries.season!==s.id||seasonEntries.rows.has(p.id)&&seasonEntries.rows.get(p.id)!=='WITHDRAWN'||!str(input.reason,180)||input.reason.length<3)throw Error('INVALID_INPUT');
   name='manage_club_season_entry';args={p_club:club.id,p_season:s.id,p_player:p.id,p_action:'ADD',p_revision:s.revision,p_reason:input.reason};
  }else if(kind==='season-state'){
   const s=w.seasons.find(s=>s.id===input.season),action=input.action,reasonRequired=['CANCEL','ARCHIVE','UNARCHIVE'].includes(action);
   if(!s||!uuid(input.season)||!revision(s.revision)||!strict(reasonRequired?['season','action','reason']:['season','action']))throw Error('INVALID_INPUT');
   const validState=(!s.archived_at&&!s.cancelled_at&&((s.registration_open===true&&action==='CLOSE')||(s.registration_open===false&&action==='REOPEN')||action==='CANCEL'))||(!s.archived_at&&action==='ARCHIVE')||((s.archived_at||s.cancelled_at)&&action==='UNARCHIVE');
   if(!validState||reasonRequired&&(!str(input.reason,180)||input.reason.length<3))throw Error('INVALID_INPUT');
   name='set_club_season_state';args={p_club:club.id,p_season:s.id,p_action:action,p_revision:s.revision};if(reasonRequired)args.p_reason=input.reason;
  }else if(kind==='player-manage'){
   const p=w.players.find(p=>p.id===input.player),action=input.action;
   if(club.role!=='OWNER'||manual?.workspace!==w||!manual.ids.has(input.player)||!p||!revision(p.revision))throw Error('FORBIDDEN');
   args={p_club:club.id,p_player:p.id,p_action:action,p_expected_revision:p.revision};name='manage_club_manual_roster';
   if(action==='RENAME'){
    if(p.status!=='APPROVED'||!strict(['player','action','name'])||!str(input.name,60))throw Error('INVALID_INPUT');args.p_name=input.name;
   }else if(action==='IDENTITY'){
    if(p.status!=='APPROVED'||!strict(['player','action','position','jersey'])||!['GK','DF','MF','FW'].includes(input.position)||input.jersey!==null&&(!Number.isInteger(input.jersey)||input.jersey<1||input.jersey>99))throw Error('INVALID_INPUT');args.p_position=input.position;args.p_jersey=input.jersey;
   }else if(['RETIRE','REACTIVATE'].includes(action)){
    if(!strict(['player','action','reason'])||!str(input.reason,180)||input.reason.length<3||p.status!==(action==='RETIRE'?'APPROVED':'INACTIVE'))throw Error('INVALID_INPUT');args.p_reason=input.reason;
   }else throw Error('INVALID_INPUT');
  }else if(kind==='agenda-state'){
   const a=w.agendas.find(a=>a.id===input.agenda);
   const action=input.action,reasonRequired=['CANCEL','ARCHIVE','RESTORE'].includes(action);
   const validState=a&&((!a.archived_at&&((a.status==='OPEN'&&action==='CLOSE')||(a.status==='CLOSED'&&action==='REOPEN')||(['OPEN','CLOSED'].includes(a.status)&&action==='CANCEL')||(['OPEN','CLOSED','CANCELLED'].includes(a.status)&&action==='ARCHIVE')))||(a.archived_at&&a.status==='CANCELLED'&&action==='RESTORE'));
   if(!strict(reasonRequired?['agenda','action','reason']:['agenda','action'])||!uuid(input.agenda)||!validState||!revision(a.revision)||reasonRequired&&(!str(input.reason,180)||input.reason.length<3))throw Error('INVALID_INPUT');
   name='set_agenda_state';args={p_club:club.id,p_agenda:a.id,p_action:action,p_expected_revision:a.revision};if(reasonRequired)args.p_reason=input.reason;
  }else if(kind==='attendance'){
   const a=w.agendas.find(a=>a.id===input.agenda),p=w.players.find(p=>p.id===input.player);
   if(!strict(['agenda','player','status'])||!uuid(input.agenda)||!uuid(input.player)||!a||a.archived_at||a.status!=='OPEN'||!p||p.status!=='APPROVED'||!['PRESENT','ABSENT','MAYBE'].includes(input.status)||attendance?.workspace!==w||attendance.agenda!==a.id)throw Error('INVALID_INPUT');
   name='set_agenda_attendance';args={p_club:club.id,p_agenda:a.id,p_player:p.id,p_status:input.status,p_expected_revision:attendance.rows.get(p.id)?.revision??-1,p_reason:'MANAGER_RSVP'};
  }else throw Error('RPC_NOT_ALLOWED');
  workspaceBusy=true;
  try{return await guarded(async user=>{
   if(workspace!==w||user.id!==w.userId)throw Error('WORKSPACE_CHANGED');
   const slot='main-candidate:'+club.id+':'+kind+(entity&&!['league-generate','agenda-generate','match-event'].includes(kind)?'':':'+(args.p_agenda??args.p_season??args.p_fixture??args.p_competition??'')+':'+(args.p_player??args.p_slot??'')),key=JSON.stringify(args),version=generation;
   const prev=pending.get(slot);
   if(prev&&prev.key!==key)throw Error('UNRESOLVED_REQUEST');
   const body=prev?.body??{...args,p_request:randomUUID(),...(entity?{[entity]:randomUUID()}: {})};
   const durableAdd=kind==='match-event'&&args.p_action==='ADD';
   if(durableAdd){if(journalRead(w))throw Error('MATCH_RECOVERY_REQUIRED');journalWrite(w,body)}
   pending.set(slot,{key,body});
   const response=await client.rpc(name,body);
   if(durableAdd&&version===generation&&((!response?.error&&response?.data)||['40001','22023','42501','55000'].includes(response?.error?.code)))journalClear(w);
   if(version===generation&&!response?.error&&response?.data&&pending.get(slot)?.body===body){pending.delete(slot);if(!entity||kind==='match-event'||kind==='league-generate'||kind==='agenda-generate'){workspace=null;workspaceTicket++;attendance=null;attendanceTicket++;manual=null;seasonEntries=null;seasonTicket++;leaguePlan=null;agendaPlan=null;match=null;matchTicket++;teamEdit=null;teamTicket++;formation=null;replacement=null;finance=null;financeTicket++}}else if(response?.error&&['40001','22023','42501','55000'].includes(response.error.code)&&pending.get(slot)?.body===body){pending.delete(slot);workspace=null;workspaceTicket++;attendance=null;attendanceTicket++;manual=null;seasonEntries=null;seasonTicket++;leaguePlan=null;agendaPlan=null;match=null;matchTicket++;teamEdit=null;teamTicket++;formation=null;replacement=null;finance=null;financeTicket++}
   return response;
  })}finally{workspaceBusy=false}
 }
 return Object.freeze({signedIn,login,logout,subscribe,profile,rpc,mutate,clubRows,readOriginalWorkspace,readOriginalMedia,identityMediaState,identityMediaWrite,squadLogoState,squadLogoWrite,businessDraftWrite,commercialDetails,commerce,clubGallery,creativeProject,suspendedHistory,platformControl,integrationControl,aiDefaultSetup,aiGatewayControl,aiProviderCheck,aiProduction,originalJersey,originalCover,mutateOriginal,getOriginalRecovery,recoverOriginalRequest,cancelOriginalRequest,readWorkspace,readFinance,saveFinance,readMigratedDemo,readMigratedMedia,downloadMigratedMedia,readMigratedSetup,readAgendaAttendance,readManualPlayers,readSeasonEntries,readAgendaPlan,readLeaguePlan,readMatch,readOfficialFixture,readCompetitionResults,readTeamEditor,readFormationDrafts,readAgendaFormationDrafts,readReplacementOptions,createWorkspaceItem,getMatchRecovery,retryMatchRecovery,clear})
}
return Object.freeze({create,configValid,PROJECT,STORAGE_KEY})
});
