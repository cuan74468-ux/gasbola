(function(root,factory){const v=factory();if(typeof module==='object'&&module.exports)module.exports=v;else root.GasbolaLegacyBridge=v})(globalThis,function(){
'use strict';
// Compatibility compiler. NOT a security boundary; every RPC checks authorization.
// It translates original form commands into existing authorized normalized RPCs.
// Revisions and UUIDs must come from the verified canonical read projection,
// never from a user-supplied role or a guessed legacy ID.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const actions=Object.freeze(['profile.save','roster.add','roster.rename','roster.status','day.adminRsvp','day.rsvp','day.close','day.reopen','day.cancel','day.archive','day.restore','season.close','season.reopen','season.cancel','season.archive','season.unarchive','season.add','season.absence','season.replace','season.restore','season.join','season.leave']);
const fail=code=>{throw Error(code)};
function need(ok,code='INVALID_INPUT'){if(!ok)fail(code)}
function id(v){need(typeof v==='string'&&UUID.test(v));return v}
function rev(v){need(Number.isSafeInteger(v)&&v>=-1);return v}
function str(v,min,max){need(typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max);return v.trim()}
function pos(v){need(['GK','DF','MF','FW'].includes(v));return v}
function jersey(v){if(v===null||v===undefined)return null;need(Number.isInteger(v)&&v>=1&&v<=99);return v}
function fields(p,keys){need(Object.keys(p).every(k=>['action','clubId','rev','requestId',...keys].includes(k)),'UNMAPPED_LEGACY_FIELD')}
function get(rows,key,club){const found=(rows||[]).filter(r=>r.legacyId===key&&r.club_id===club);need(found.length===1,'FORBIDDEN');return found[0]}
function compile(p,c){
 need(p&&c&&typeof p==='object'&&typeof c==='object');need(actions.includes(p.action),'LEGACY_ACTION_NOT_MAPPED');need(p.rev===c.legacyRev&&Number.isSafeInteger(c.legacyRev),'STALE');
 const request=id(p.requestId),actor=id(c.userId);
 const out=(name,args)=>Object.freeze({name,args:Object.freeze({...args,p_request:request})});
 if(p.action==='profile.save'){
  fields(p,['name','city','position','jersey','username']);
  need(!c.profile||c.profile.user_id===actor,'FORBIDDEN');
  let username=p.username===undefined?c.profile?.username??null:p.username;
  if(username!==null){username=str(username,3,24).toLowerCase();need(/^[a-z0-9_]{3,24}$/.test(username))}
  return out('save_my_profile',{p_revision:rev(c.profile?.revision??-1),p_name:str(p.name,2,60),p_city:str(p.city??'',0,80),p_position:pos(p.position),p_jersey:jersey(p.jersey),p_username:username});
 }
 const cl=c.club;need(cl&&cl.legacyId===p.clubId&&cl.workspace_kind==='REGULAR'&&cl.status==='APPROVED'&&cl.member_status==='APPROVED','FORBIDDEN');const club=id(cl.id);
 const match=['OWNER','MATCH_ADMIN'].includes(cl.role);
 // Self-enrollment must resolve the actor's approved player by membership, never accept a caller-supplied player ID.
 if(p.action==='day.rsvp'){
  fields(p,['dayId','status']);const a=get(c.agendas,p.dayId,club);need(cl.membership_id,'FORBIDDEN');const own=(c.players||[]).filter(x=>x.club_id===club&&x.membership_id===cl.membership_id&&x.status==='APPROVED');need(own.length===1,'FORBIDDEN');need(['PRESENT','ABSENT'].includes(p.status));const rows=(c.attendance||[]).filter(x=>x.club_id===club&&x.agenda_id===a.id&&x.player_id===own[0].id);need(rows.length<=1,'INTEGRITY');return out('set_agenda_attendance',{p_club:club,p_agenda:id(a.id),p_player:id(own[0].id),p_status:p.status,p_expected_revision:rev(rows[0]?.revision??-1),p_reason:''});
 }
 if(p.action==='season.join'||p.action==='season.leave'){
  fields(p,['seasonId']);const s=get(c.seasons,p.seasonId,club);need(cl.membership_id,'FORBIDDEN');
  const own=(c.players||[]).filter(x=>x.club_id===club&&x.membership_id===cl.membership_id&&x.status==='APPROVED');need(own.length===1,'FORBIDDEN');
  return out('manage_club_season_entry',{p_club:club,p_season:id(s.id),p_player:id(own[0].id),p_action:p.action==='season.join'?'JOIN':'LEAVE',p_revision:rev(s.revision),p_reason:''});
 }
 need(match,'FORBIDDEN');
 if(p.action.startsWith('season.')){
  const s=get(c.seasons,p.seasonId,club),action=p.action.slice(7).toUpperCase(),base={p_club:club,p_season:id(s.id),p_revision:rev(s.revision),p_action:action};
  if(['CLOSE','REOPEN','CANCEL','ARCHIVE','UNARCHIVE'].includes(action)){
   fields(p,['seasonId','reason']);return out('set_club_season_state',{...base,p_reason:['CANCEL','ARCHIVE','UNARCHIVE'].includes(action)?str(p.reason,3,180):str(p.reason??'',0,180)});
  }
  fields(p,action==='ADD'||action==='RESTORE'?['seasonId','memberId','reason']:['seasonId','memberId','replacementId','reason']);
  const player=get(c.players,p.memberId,club),reason=str(p.reason,3,180);if(action==='ADD'){need(player.status==='APPROVED','FORBIDDEN');return out('manage_club_season_entry',{...base,p_player:id(player.id),p_reason:reason})}
  need(['ABSENCE','REPLACE','RESTORE'].includes(action));let replacement=null;if(p.replacementId!=null){const x=get(c.players,p.replacementId,club);need(x.status==='APPROVED'&&x.id!==player.id,'FORBIDDEN');replacement=id(x.id)}need(action!=='REPLACE'||replacement!==null);
  return out('manage_club_season_absence',{...base,p_player:id(player.id),p_replacement:replacement,p_reason:reason});
 }
 const roster=(a,player,revision,extra={})=>out('manage_club_manual_roster',{p_club:club,p_player:id(player),p_action:a,p_expected_revision:rev(revision),...extra});
 if(p.action==='roster.add'){
  fields(p,['name','position','dayId','seasonId']);need(p.seasonId===undefined||p.dayId===undefined,'INVALID_INPUT');
  if(p.seasonId!==undefined){const s=get(c.seasons,p.seasonId,club);return out('add_manual_player_to_club_season',{p_club:club,p_season:id(s.id),p_player:request,p_revision:rev(s.revision),p_name:str(p.name,1,60),p_position:pos(p.position??'FW'),p_reason:'Tambah pemain baru ke liga'})}
  const agenda=p.dayId===undefined?null:id(get(c.agendas,p.dayId,club).id);
  return roster('ADD',request,-1,{p_name:str(p.name,1,60),p_position:pos(p.position??'FW'),p_agenda:agenda});
 }
 if(p.action==='roster.rename'||p.action==='roster.status'){
  need(cl.role==='OWNER','FORBIDDEN');const m=get(c.players,p.memberId,club);need(m.membership_id===null,'FORBIDDEN');
  if(p.action==='roster.rename'){fields(p,['memberId','name']);need(m.status==='APPROVED','FORBIDDEN');return roster('RENAME',m.id,m.revision,{p_name:str(p.name,1,60)})}
  fields(p,['memberId','active','reason']);need(typeof p.active==='boolean'&&m.status===(p.active?'INACTIVE':'APPROVED'),'INVALID_STATE');return roster(p.active?'REACTIVATE':'RETIRE',m.id,m.revision,{p_reason:str(p.reason,3,180)});
 }
 const agenda=get(c.agendas,p.dayId,club);
 if(p.action==='day.adminRsvp'){
  fields(p,['dayId','memberId','status','reason']);const player=get(c.players,p.memberId,club);need(player.status==='APPROVED'&&['PRESENT','ABSENT'].includes(p.status));
  const rows=(c.attendance||[]).filter(x=>x.club_id===club&&x.agenda_id===agenda.id&&x.player_id===player.id);need(rows.length<=1,'INTEGRITY');
  return out('set_agenda_attendance',{p_club:club,p_agenda:id(agenda.id),p_player:id(player.id),p_status:p.status,p_expected_revision:rev(rows[0]?.revision??-1),p_reason:str(p.reason,3,180)});
 }
 fields(p,['dayId','reason']);const action=p.action.slice(4).toUpperCase();
 const reason=['CANCEL','ARCHIVE','RESTORE'].includes(action)?str(p.reason,3,180):str(p.reason??'',0,180);
 return out('set_agenda_state',{p_club:club,p_agenda:id(agenda.id),p_action:action,p_expected_revision:rev(agenda.revision),p_reason:reason});
}
function inventory(domain,frontend){
 const commands=[...new Set([...domain.matchAll(/case\s+['"]([^'"]+)['"]\s*:/g)].map(m=>m[1]).filter(x=>x.includes('.')))].sort();
 const transport=[...new Set([...frontend.matchAll(/\bapi\(\s*['"]([^'"]+)['"]/g)].map(m=>m[1]))].sort();
 return {commands,transport,compiled:commands.filter(a=>actions.includes(a)),unmapped:commands.filter(a=>!actions.includes(a)),fullParity:false};
}
// Raw snapshot only: user-facing IDs are canonical UUIDs, never original GAS IDs.
function compileSnapshot(p,d,epoch){
 need(d?.contract==='GASBOLA_ORIGINAL_ROWS_V1'&&d.readOnly===true&&d.demo===false,'FORBIDDEN');
 need(['clubs','players','agendas','seasons','attendance'].every(k=>Array.isArray(d[k])),'INVALID_WORKSPACE_RESPONSE');
 const clubs=d.clubs.filter(x=>x.id===p.clubId);need(clubs.length<=1,'INTEGRITY');
 const cl=clubs[0], map=rows=>rows.map(x=>({...x,legacyId:x.id}));
 return compile(p,{legacyRev:epoch,userId:d.userId,profile:d.profile?{...d.profile,user_id:d.userId}:null,club:cl?{...cl,legacyId:cl.id,workspace_kind:cl.demo===false?'REGULAR':'DEMO'}:null,players:map(d.players),agendas:map(d.agendas),seasons:map(d.seasons),attendance:d.attendance});
}
return Object.freeze({compile,compileSnapshot,inventory,actions});

});
