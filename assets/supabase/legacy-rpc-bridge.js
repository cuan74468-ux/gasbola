(function(root,factory){const v=factory();if(typeof module==='object'&&module.exports)module.exports=v;else root.GasbolaLegacyBridge=v})(globalThis,function(){
'use strict';
// Compatibility compiler. NOT a security boundary; every RPC checks authorization.
// It translates original form commands into existing authorized normalized RPCs.
// Revisions and UUIDs must come from the verified canonical read projection,
// never from a user-supplied role or a guessed legacy ID.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const actions=Object.freeze(['profile.save','roster.add','roster.rename','roster.status','day.adminRsvp','day.rsvp','day.close','day.reopen','day.cancel','day.archive','day.restore','season.close','season.reopen','season.cancel','season.archive','season.unarchive','season.add','season.absence','season.replace','season.restore','season.join','season.leave','day.create','day.edit','season.create','season.edit','season.admission','club.edit','club.careerDefaults','match.clock','match.event','match.edit','match.void','match.finish','match.reopen','competition.teams','competition.reschedule','competition.swap','competition.addFixture','competition.removeFixture']);
const fail=code=>{throw Error(code)};
function need(ok,code='INVALID_INPUT'){if(!ok)fail(code)}
function id(v){need(typeof v==='string'&&UUID.test(v));return v}
function rev(v){need(Number.isSafeInteger(v)&&v>=-1);return v}
function str(v,min,max){need(typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max);return v.trim()}
function pos(v){need(['GK','DF','MF','FW'].includes(v));return v}
function jersey(v){if(v===null||v===undefined)return null;need(Number.isInteger(v)&&v>=1&&v<=99);return v}
function num(v,min,max){need(Number.isSafeInteger(v)&&v>=min&&v<=max);return v}
function bool(v){need(typeof v==='boolean');return v}
function date(v){need(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v);return v}
function stamp(d,t){date(d);need(typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t));return d+'T'+t+':00+07:00'}
function color(v){need(typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v));return v.toLowerCase()}
function plain(v,keys){need(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>keys.includes(k)),'UNMAPPED_LEGACY_FIELD');return v}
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
 if(p.action==='club.edit'||p.action==='club.careerDefaults'){
  need(cl.role==='OWNER','FORBIDDEN');
  if(p.action==='club.careerDefaults'){fields(p,['counting']);const k=plain(p.counting,['goals','assists']);return out('set_club_career_defaults',{p_club:club,p_revision:rev(cl.revision),p_goals:bool(k.goals),p_assists:bool(k.assists)})}
  fields(p,['name','city','venue','caption','jerseyPrimary','jerseySecondary','defaultPlayersPerTeam','publicShowcase']);
  return out('manage_club_identity',{p_club:club,p_revision:rev(cl.revision),p_action:'EDIT',p_name:str(p.name,2,80),p_city:str(p.city,2,80),p_venue:str(p.venue,2,80),p_format:num(p.defaultPlayersPerTeam??cl.default_players_per_team,5,11),p_caption:str(p.caption??cl.caption??'',0,180),p_primary:color(p.jerseyPrimary??cl.jersey_primary),p_secondary:color(p.jerseySecondary??cl.jersey_secondary),p_showcase:bool(p.publicShowcase??cl.public_showcase),p_capacity:num(cl.roster_capacity,1,100),p_reason:'Edit profil klub'});
 }
 if(p.action==='day.create'||p.action==='day.edit'){
  const create=p.action==='day.create',a=create?null:get(c.agendas,p.dayId,club);
  fields(p,['dayId','date','time','venue','capacity','goalkeeperCap','waitlistEnabled','playerFee','goalkeeperFee','external','agendaPlan','preparation','agendaFormat','agendaTeams','agendaDuration','agendaCount','agendaLegs']);
  need(!p.agendaPlan&&!p.preparation,'ATOMIC_PLAN_NOT_MAPPED');need(p.agendaPlan!==null||a?.plan_teams==null,'ATOMIC_PLAN_NOT_MAPPED');
  const ext=p.external===undefined?(a?.kind==='EXTERNAL_MATCH'?{opponent:a.opponent_name,playersPerTeam:a.external_players_per_team}:null):p.external;
  if(ext)plain(ext,['opponent','playersPerTeam']);
  const cap=num(p.capacity,2,100),gk=p.goalkeeperCap===undefined?a?.goalkeeper_capacity??null:p.goalkeeperCap;
  return out('save_club_agenda',{p_club:club,p_agenda:create?request:id(a.id),p_expected_revision:create?-1:rev(a.revision),p_kind:ext?'EXTERNAL_MATCH':a?.kind??'INTERNAL_MATCH',p_starts_at:stamp(p.date,p.time),p_venue:str(p.venue,1,160),p_capacity:cap,p_goalkeeper_capacity:gk===null?null:num(gk,0,cap),p_waitlist_enabled:bool(p.waitlistEnabled??a?.waitlist_enabled??true),p_player_fee:num(p.playerFee??a?.player_fee_idr??0,0,10000000),p_goalkeeper_fee:num(p.goalkeeperFee??a?.goalkeeper_fee_idr??0,0,10000000),p_opponent:ext?str(ext.opponent,2,80):null,p_external_players:ext?num(ext.playersPerTeam,5,11):null});
 }
 if(['season.create','season.edit','season.admission'].includes(p.action)){
  const create=p.action==='season.create',admit=p.action==='season.admission',s=create?null:get(c.seasons,p.seasonId,club);
  fields(p,create?['name','start','end','cap','registrationOpen','admission','leaguePlan','preparation']:admit?['seasonId','admission']:['seasonId','name','start','end','cap','reason']);
  need(!p.leaguePlan&&!p.preparation,'ATOMIC_PLAN_NOT_MAPPED');
  const ad=p.admission===undefined?null:plain(p.admission,['registrationStart','registrationEnd','goalkeeperCap']);
  const cap=num(admit?s.capacity:p.cap,2,100),gk=ad?ad.goalkeeperCap:s?.goalkeeper_capacity??null;
  return out('save_club_season',{p_club:club,p_season:create?request:id(s.id),p_revision:create?-1:rev(s.revision),p_name:str(admit?s.name:p.name,1,100),p_start:date(admit?s.starts_on:p.start),p_end:date(admit?s.ends_on:p.end),p_capacity:cap,p_open:bool(create?p.registrationOpen??true:s.registration_open),p_reg_start:ad?date(ad.registrationStart):s?.registration_starts_on??null,p_reg_end:ad?date(ad.registrationEnd):s?.registration_ends_on??null,p_gk:gk===null?null:num(gk,0,cap-1),p_reason:create?'':admit?'Atur pendaftaran liga':str(p.reason,3,180)});
 }
 if(p.action.startsWith('match.')||p.action.startsWith('competition.')){
  const comp=get(c.competitions,p.compId,club),base={p_club:club,p_competition:id(comp.id)};
  const belongs=(rows,key)=>{const z=get(rows,key,club);need(z.competition_id===comp.id,'FORBIDDEN');return z};
  if(p.action==='competition.teams'){
   fields(p,['compId','teams']);const pool=(c.teams||[]).filter(t=>t.club_id===club&&t.competition_id===comp.id);need(Array.isArray(p.teams)&&p.teams.length===pool.length&&pool.length>=2&&new Set(p.teams.map(t=>t.id)).size===pool.length);const teams=p.teams.map(t=>{plain(t,['id','label','color']);return {id:id(belongs(c.teams,t.id).id),label:str(t.label,2,40),color:color(t.color)}});need(new Set(teams.map(t=>t.label.toLowerCase())).size===teams.length);
   return out('edit_club_competition_teams',{...base,p_revision:rev(comp.revision),p_action:'IDENTITY',p_teams:teams,p_reason:'Ubah nama dan jersey skuad'});
  }
  if(p.action.startsWith('competition.')){
   const action=({'competition.reschedule':'RESCHEDULE','competition.swap':'SWAP','competition.addFixture':'ADD','competition.removeFixture':'REMOVE'})[p.action];need(action);
   fields(p,action==='ADD'?['compId','date','time','home','away']:action==='RESCHEDULE'?['compId','fixtureId','date','time']:action==='SWAP'?['compId','fixtureId','otherId']:['compId','fixtureId','reason']);
   const f=action==='ADD'?null:belongs(c.fixtures,p.fixtureId);const args={...base,p_revision:rev(comp.revision),p_action:action,p_fixture:f?id(f.id):request,p_reason:action==='REMOVE'?str(p.reason,3,180):'Penyesuaian jadwal laga'};
   if(action==='ADD'||action==='RESCHEDULE')args.p_start=stamp(p.date,p.time);
   if(action==='ADD'){need(p.home!==p.away);args.p_home=id(belongs(c.teams,p.home).id);args.p_away=id(belongs(c.teams,p.away).id)}
   if(action==='SWAP'){need(p.otherId!==p.fixtureId);args.p_other=id(belongs(c.fixtures,p.otherId).id)}
   return out('edit_club_fixture_schedule',args);
  }
  const f=belongs(c.fixtures,p.fixtureId),fb={...base,p_fixture:id(f.id),p_revision:rev(f.revision)};
  const participant=key=>{const allowed=new Set((c.fixtureParticipants||[]).filter(z=>z.club_id===club&&z.competition_id===comp.id&&z.fixture_id===f.id).map(z=>z.participant_id));const rows=(c.participants||[]).filter(z=>z.club_id===club&&z.competition_id===comp.id&&allowed.has(z.id)&&z.player_id===key);need(rows.length===1,'FORBIDDEN');return id(rows[0].id)};
  const event=key=>{const e=belongs(c.events,key);need(e.fixture_id===f.id&&!e.voided_at,'FORBIDDEN');return e};
  if(p.action==='match.clock'){fields(p,['compId','fixtureId','command']);need(['START','PAUSE','RESET'].includes(p.command));return out('manage_club_matchday',{...fb,p_action:p.command})}
  if(p.action==='match.void'){fields(p,['compId','fixtureId','eventId']);return out('manage_club_matchday',{...fb,p_action:'VOID',p_event:id(event(p.eventId).id),p_reason:'Batalkan aktivitas laga'})}
  if(p.action==='match.event'||p.action==='match.edit'){
   const editing=p.action==='match.edit';fields(p,editing?['compId','fixtureId','eventId','expected','event']:['compId','fixtureId','event']);const e=plain(p.event,['kind','memberId','assistId','minute','note']);need(['GOAL','OWN_GOAL','SAVE'].includes(e.kind));need(!e.assistId||e.kind==='GOAL'&&e.assistId!==e.memberId);
   if(editing){const old=event(p.eventId),expected=plain(p.expected,['id','kind','memberId','teamId','assistId','minute','note']);need(expected.id===old.id&&expected.kind===old.event_type&&participant(expected.memberId)===old.participant_id&&(!expected.assistId?null:participant(expected.assistId))===(old.assist_participant_id??null)&&expected.minute===old.minute&&(expected.note??'')===(old.note??''),'STALE')}
   return out('manage_club_matchday',{...fb,p_action:editing?'EDIT':'ADD',p_event:editing?id(p.eventId):request,p_kind:e.kind,p_participant:participant(e.memberId),p_assist:e.assistId?participant(e.assistId):null,p_minute:e.minute==null?null:num(e.minute,0,180),p_note:str(e.note??'',0,180),...(editing?{p_reason:'Koreksi aktivitas laga'}:{})});
  }
  if(p.action==='match.reopen'){fields(p,['compId','fixtureId','reason']);need(cl.role==='OWNER','FORBIDDEN');return out('finalize_club_match',{...fb,p_action:'REOPEN',p_reason:str(p.reason,3,180)})}
  fields(p,['compId','fixtureId','played','motm','cleanSheets','careerCounting']);need(p.action==='match.finish'&&Array.isArray(p.played)&&p.played.length>=2&&new Set(p.played).size===p.played.length);const keepers=p.cleanSheets??[];need(Array.isArray(keepers)&&keepers.length<=2&&keepers.every(k=>p.played.includes(k))&&(!p.motm||p.played.includes(p.motm)));const k=p.careerCounting===undefined?null:plain(p.careerCounting,['goals','assists']);
  return out('finalize_club_match',{...fb,p_action:'FINISH',p_played:p.played.map(participant),p_motm:p.motm?participant(p.motm):null,p_keepers:keepers.map(participant),p_goals:k?bool(k.goals):null,p_assists:k?bool(k.assists):null});
 }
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
 return compile(p,{legacyRev:epoch,userId:d.userId,profile:d.profile?{...d.profile,user_id:d.userId}:null,club:cl?{...cl,legacyId:cl.id,workspace_kind:cl.demo===false?'REGULAR':'DEMO'}:null,players:map(d.players),agendas:map(d.agendas),seasons:map(d.seasons),attendance:d.attendance,competitions:map(d.competitions||[]),teams:map(d.teams||[]),fixtures:map(d.fixtures||[]),events:map(d.events||[]),participants:d.participants||[],fixtureParticipants:d.fixtureParticipants||[]});
}
return Object.freeze({compile,compileSnapshot,inventory,actions});

});
