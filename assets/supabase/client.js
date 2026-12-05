/* GASBOLA migration adapter. No GAS fallback, no service key, no role from user_metadata. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GasbolaSupabase=api;})(typeof globalThis==='object'?globalThis:this,function(){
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
function create({sdk,config,url,storage,randomUUID=()=>crypto.randomUUID()}){
 if(!configValid(config,url)||typeof sdk?.createClient!=='function')throw Error('PREVIEW_NOT_CONFIGURED');
 const client=sdk.createClient(config.projectUrl,config.publishableKey,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:STORAGE_KEY,storage}});
 const pending=new Map();let generation=0,activeUser=null,observedUser;
 const identityOnly=config.migrationReadOnly===true;
 function requireWorkspace(){if(identityOnly||config.workspaceReadOnly===true)throw Error('MIGRATION_READ_ONLY')}
 function clear(){generation++;activeUser=null;pending.clear()}
 async function verify(){const version=generation;const {user}=unwrap(await client.auth.getUser())||{};if(version!==generation)throw Error('SESSION_CHANGED');if(!user?.id||user.is_anonymous)throw Error('SESSION_REQUIRED');if(observedUser&&observedUser!==user.id)throw Error('SESSION_CHANGED');if(activeUser&&activeUser!==user.id){generation++;pending.clear()}activeUser=user.id;return user}
 async function signedIn(){return verify()}
 async function login(){return unwrap(await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:config.redirectTo,scopes:'openid email profile'}}))}
 async function logout(){clear();return unwrap(await client.auth.signOut({scope:'local'}))}
 function subscribe(fn){const {data}=client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'){observedUser=null;clear();fn(event);return}if(!['INITIAL_SESSION','SIGNED_IN','USER_UPDATED'].includes(event))return;const next=session?.user?.id??null;const previous=activeUser??observedUser;observedUser=next;if(previous===undefined||previous===null){if(next&&event!=='INITIAL_SESSION')fn(event);return}if(next!==previous){clear();fn(next?event:'SIGNED_OUT')}});return ()=>data.subscription.unsubscribe()}
 async function guarded(work){const user=await verify(),version=generation;const data=unwrap(await work(user));if(version!==generation||activeUser!==user.id)throw Error('SESSION_CHANGED');return data}
 async function rpc(name,args={}){requireWorkspace();if(!allowed.has(name)||mutating.has(name))throw Error('RPC_NOT_ALLOWED');return guarded(()=>client.rpc(name,args))}
 async function mutate(name,args={},slot=name){requireWorkspace();if(!mutating.has(name)||Object.hasOwn(args,'p_request'))throw Error('RPC_NOT_ALLOWED');return guarded(async user=>{const version=generation;const key=JSON.stringify(Object.keys(args).sort().map(k=>[k,args[k]]));const previous=pending.get(slot);let body;if(previous&&previous.key===key&&previous.name===name&&previous.userId===user.id){body=previous.body}else{body={...args,p_request:randomUUID()};const idField=uuidFields[name];if(idField&&!body[idField])body[idField]=randomUUID();pending.set(slot,{name,key,body,userId:user.id})}const response=await client.rpc(name,body);if(version===generation&&!response.error&&pending.get(slot)?.body===body)pending.delete(slot);return response})}
 async function profile(){requireWorkspace();return guarded(user=>client.from('profiles').select('user_id,display_name,city,position,jersey_number,username,revision').eq('user_id',user.id).maybeSingle())}
 async function clubRows(table,club){requireWorkspace();const fields={club_agendas:'id,kind,starts_at,venue,capacity,status,revision,opponent_name,archived_at',club_players:'id,display_name,player_number,jersey_number,position,status,revision'};if(!fields[table]||typeof club!=='string'||!club)throw Error('INVALID_INPUT');return guarded(()=>client.from(table).select(fields[table]).eq('club_id',club).order(table==='club_agendas'?'starts_at':'player_number',{ascending:table!=='club_agendas'}).limit(100))}
 async function readWorkspace(club=null){
  if(!identityOnly||config.workspaceReadOnly!==true)throw Error('WORKSPACE_READ_NOT_ENABLED');
  if(club!==null&&(typeof club!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(club)))throw Error('INVALID_INPUT');
  return guarded(async user=>{
   const response=await client.rpc('get_workspace_read_snapshot',{p_club:club});if(response.error)return response;
   const d=response.data;
   if(!d||d.contract!=='GASBOLA_WORKSPACE_READ_V1'||d.userId!==user.id||d.writeEnabled!==false||d.demoEnabled!==false||d.paymentEnabled!==false||!['clubs','players','agendas','seasons','competitions','teams','fixtures'].every(k=>Array.isArray(d[k]))||d.profile&&d.profile.user_id!==user.id||d.selectedClubId!==null&&!d.clubs.some(x=>x.id===d.selectedClubId)||club!==null&&d.selectedClubId!==club||d.selectedClubId===null&&(d.clubs.length!==0||['players','agendas','seasons','competitions','teams','fixtures'].some(k=>d[k].length)))throw Error('INVALID_WORKSPACE_RESPONSE');
   return response;
  })
 }
 return Object.freeze({signedIn,login,logout,subscribe,profile,rpc,mutate,clubRows,readWorkspace,clear})
}
return Object.freeze({create,configValid,PROJECT,STORAGE_KEY})
});
