(function(root,factory){const v=factory();if(typeof module==='object'&&module.exports)module.exports=v;else root.GasbolaLegacyBridge=v})(globalThis,function(){
'use strict';
// Compatibility compiler. NOT a security boundary; every RPC checks authorization.
// It translates original form commands into existing authorized normalized RPCs.
// Revisions and UUIDs must come from the verified canonical read projection,
// never from a user-supplied role or a guessed legacy ID.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const actions=Object.freeze(['profile.save','roster.add','roster.rename','roster.status','day.adminRsvp','day.rsvp','day.close','day.reopen','day.cancel','day.archive','day.restore','season.close','season.reopen','season.cancel','season.archive','season.unarchive','season.add','season.absence','season.replace','season.restore','season.join','season.leave','day.create','day.edit','season.create','season.edit','season.admission','club.edit','club.admission','club.careerDefaults','match.clock','match.event','match.edit','match.void','match.finish','match.reopen','competition.teams','competition.formation','competition.disciplinePolicy','match.formation','match.starters','competition.reschedule','competition.swap','competition.addFixture','competition.removeFixture','season.plan','season.fixturePlan','day.fixturePlan','plan.configure','plan.formation','plan.formationClear','competition.create','competition.roster','match.replace','match.replace.undo','guest.configure','member.identity','cycle.create','due.add','due.pay','due.reverse','cash.expense','cash.reverseExpense','cash.income','cash.reverseIncome','member.review','member.status','member.withdraw','external.result','match.sessionMotm','guest.review','guest.remove','season.clearPlan','club.request','club.join','club.withdraw','club.review','role.request','role.withdraw','role.review','club.invite.rotate','guest.apply','guest.withdraw']);
const extensionActions=Object.freeze(["profile.bio","profile.social","club.settings","club.social","club.businessDraft","club.setup.enable","formation.save","sparring.create","sparring.challenge","sparring.review","sparring.cancel","platform.club.edit","platform.club.status","member.photoVisibility"]);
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
const socialRules={INSTAGRAM:/^https:\/\/(?:www\.)?instagram\.com\/[A-Za-z0-9_.]{1,30}\/?$/,FACEBOOK:/^https:\/\/(?:www\.)?facebook\.com\/(?:[A-Za-z0-9.]{1,100}\/?|profile\.php\?id=[0-9]{1,24})$/,TIKTOK:/^https:\/\/(?:www\.)?tiktok\.com\/@[A-Za-z0-9_.]{1,30}\/?$/,YOUTUBE:/^https:\/\/(?:www\.)?youtube\.com\/(?:@[A-Za-z0-9_.-]{1,100}|(?:channel|c|user)\/[A-Za-z0-9_.-]{1,100})\/?$/,X:/^https:\/\/(?:www\.)?(?:x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/?$/,THREADS:/^https:\/\/(?:www\.)?threads\.(?:net|com)\/@[A-Za-z0-9_.]{1,30}\/?$/,TELEGRAM:/^https:\/\/t\.me\/[A-Za-z0-9_]{5,32}\/?$/,WHATSAPP:/^https:\/\/whatsapp\.com\/channel\/[A-Za-z0-9]{10,80}\/?$/,LINKEDIN:/^https:\/\/(?:www\.)?linkedin\.com\/(?:in|company)\/[A-Za-z0-9_-]{1,100}\/?$/};
function socialValid(v){return Array.isArray(v)&&v.length<=9&&new Set(v.map(x=>x?.platform)).size===v.length&&v.every(x=>x&&Object.keys(x).length===3&&Object.prototype.hasOwnProperty.call(socialRules,x.platform)&&typeof x.url==='string'&&x.url.length<=220&&x.url===x.url.trim()&&socialRules[x.platform].test(x.url)&&!/(?:^|\/)\.{1,2}(?:\/|$)/.test(x.url)&&!/^https:\/\/(?:www\.)?(?:instagram\.com\/(?:accounts|explore|direct|reels|stories|p)|facebook\.com\/(?:login|share|sharer|dialog|settings|help|watch|reel|groups)|(?:x|twitter)\.com\/(?:home|login|logout|settings|intent|search|explore|compose|i)|t\.me\/(?:joinchat|share|proxy|login|socks|addstickers))(?:\/|$)/i.test(x.url)&&typeof x.visible==='boolean')}
function compile(p,c,options={}){
 need(p&&c&&typeof p==='object'&&typeof c==='object');need(actions.includes(p.action)||extensionActions.includes(p.action),'LEGACY_ACTION_NOT_MAPPED');need(p.rev===c.legacyRev&&Number.isSafeInteger(c.legacyRev),'STALE');
 const request=id(p.requestId),actor=id(c.userId);
 const out=(name,args)=>Object.freeze({name,args:Object.freeze({...args,p_request:request})});
 if(['profile.social','club.social'].includes(p.action)&&options.canonicalSocial===true){
  fields(p,['social']);need(socialValid(p.social));const cl=c.club,isClub=p.action==='club.social';
  if(isClub)need(cl&&cl.role==='OWNER'&&cl.status==='APPROVED'&&cl.member_status==='APPROVED'&&cl.workspace_kind==='REGULAR','FORBIDDEN');else need(c.profile&&c.profile.user_id===actor,'FORBIDDEN');
  return out('save_canonical_social',{p_club:isClub?id(cl.id):null,p_revision:rev(isClub?cl.revision:c.profile.revision),p_links:p.social.map(x=>({...x}))});
 }
 if(p.action==='profile.bio'&&options.canonicalBio===true){
  need(c.profile&&c.profile.user_id===actor,'FORBIDDEN');fields(p,['bio']);const z=plain(p.bio,['age','heightCm','foot','playingStyle','bio']);need(['','LEFT','RIGHT','BOTH'].includes(z.foot));
  return out('save_canonical_player_bio',{p_revision:rev(c.profile.revision),p_bio:{age:z.age===null?null:num(z.age,13,100),heightCm:z.heightCm===null?null:num(z.heightCm,100,250),foot:z.foot,playingStyle:str(z.playingStyle,0,100),bio:str(z.bio,0,500)}});
 }
 if(p.action==='club.settings'&&options.canonicalSettings===true){
  const cl=c.club;need(cl&&cl.role==='OWNER'&&cl.status==='APPROVED'&&cl.member_status==='APPROVED'&&cl.workspace_kind==='REGULAR','FORBIDDEN');
  fields(p,['settings']);const z=plain(p.settings,["rules","agendaCap","waitlistEnabled","playerFee","goalkeeperFee","seasonCap","teams","duration","cycleFee","gkFree"]);const settings={rules:str(z.rules,0,1500),waitlistEnabled:bool(z.waitlistEnabled),gkFree:bool(z.gkFree),agendaCap:num(z.agendaCap,2,100),playerFee:num(z.playerFee,0,10000000),goalkeeperFee:num(z.goalkeeperFee,0,10000000),seasonCap:num(z.seasonCap,2,100),teams:num(z.teams,2,8),duration:num(z.duration,5,180),cycleFee:num(z.cycleFee,0,10000000)};
  return out('save_canonical_club_defaults',{p_club:id(cl.id),p_revision:rev(cl.revision),p_settings:settings});
 }
 if(extensionActions.includes(p.action)){
  const ext=c.extension;need(ext?.contract==='GASBOLA_ORIGINAL_EXTENSION_V1'&&ext.userId===actor&&ext.paymentEnabled===false,'EXTENSION_NOT_READY');
  const send=(club,subject,revision,payload)=>out('write_original_extension',{p_action:p.action,p_club:club,p_subject:subject,p_revision:rev(revision),p_payload:payload});
  const social=v=>{need(Array.isArray(v)&&v.length<=9&&new Set(v.map(x=>x?.platform)).size===v.length);return v.map(z=>{plain(z,['platform','url','visible']);need(['INSTAGRAM','FACEBOOK','TIKTOK','YOUTUBE','X','THREADS','TELEGRAM','WHATSAPP','LINKEDIN'].includes(z.platform));const url=str(z.url,1,220);need(url.startsWith('https://'));return {platform:z.platform,url,visible:bool(z.visible)}})};
  if(p.action==='profile.bio'||p.action==='profile.social'){
   need(c.profile&&c.profile.user_id===actor,'FORBIDDEN');
   if(p.action==='profile.social'){fields(p,['social']);return send(null,null,c.profile.revision,{social:social(p.social)})}
   fields(p,['bio']);const z=plain(p.bio,['age','heightCm','foot','playingStyle','bio']);need(['','LEFT','RIGHT','BOTH'].includes(z.foot));return send(null,null,c.profile.revision,{bio:{age:z.age===null?null:num(z.age,13,100),heightCm:z.heightCm===null?null:num(z.heightCm,100,250),foot:z.foot,playingStyle:str(z.playingStyle,0,100),bio:str(z.bio,0,500)}});
  }
  if(p.action==='platform.club.edit'||p.action==='platform.club.status'){
   need(c.platform===true&&ext.platform===true,'FORBIDDEN');const z=(ext.adminClubs||[]).find(a=>a.id===p.clubId);need(z,'FORBIDDEN');
   if(p.action==='platform.club.status'){fields(p,['active','reason']);const active=bool(p.active);need(z.status===(active?'SUSPENDED':'APPROVED'),'INVALID_STATE');return send(id(z.id),null,z.revision,{active,reason:str(p.reason,3,180)})}
   fields(p,['name','city','venue','reason']);need(['APPROVED','PENDING','SUSPENDED'].includes(z.status),'FORBIDDEN');return send(id(z.id),null,z.revision,{name:str(p.name,2,80),city:str(p.city,2,80),venue:str(p.venue,2,80),reason:str(p.reason,3,180)});
  }
  const cl=c.club;need(cl&&cl.legacyId===p.clubId&&cl.workspace_kind==='REGULAR'&&['APPROVED','PENDING'].includes(cl.status)&&cl.member_status===cl.status,'FORBIDDEN');const club=id(cl.id);
  if(p.action==='member.photoVisibility'){
   fields(p,['memberId','visible']);const m=get(c.players,p.memberId,club),own=(c.memberships||[]).find(z=>z.id===cl.membership_id&&z.club_id===club&&z.status==='APPROVED');
   need(cl.status==='APPROVED'&&own&&m.membership_id===own.id&&m.status==='APPROVED','FORBIDDEN');return send(club,id(m.id),own.revision,{visible:bool(p.visible)});
  }
  if(p.action==='formation.save'){
   need(cl.status==='APPROVED'&&['OWNER','MATCH_ADMIN'].includes(cl.role),'FORBIDDEN');fields(p,['compId','teamId','points']);const comp=get(c.competitions,p.compId,club),team=get(c.teams,p.teamId,club);need(team.competition_id===comp.id,'FORBIDDEN');const pool=(c.participants||[]).filter(z=>z.club_id===club&&z.competition_id===comp.id&&z.team_id===team.id&&!z.is_replacement);need(pool.length&&Array.isArray(p.points)&&p.points.length===pool.length&&new Set(p.points.map(z=>z.id)).size===pool.length);
   const points=p.points.map(z=>{plain(z,['id','x','y']);const rows=pool.filter(t=>(t.player_id??t.guest_id)===z.id);need(rows.length===1,'FORBIDDEN');const coordinate=v=>{need(typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100);return Math.round(v*10)/10};return {id:id(rows[0].id),x:coordinate(z.x),y:coordinate(z.y)}});
   return send(club,id(comp.id),comp.revision,{teamId:id(team.id),points});
  }
  need(cl.role==='OWNER','FORBIDDEN');
  if(p.action==='club.setup.enable'){fields(p,[]);need(cl.status==='PENDING','INVALID_STATE');return send(club,null,cl.revision,{})}
  if(p.action==='club.settings'){fields(p,['settings']);const z=plain(p.settings,['memberCap','admission','rules','agendaCap','waitlistEnabled','playerFee','goalkeeperFee','seasonCap','teams','duration','cycleFee','gkFree']);need(['OPEN','INVITE','CLOSED'].includes(z.admission));const settings={memberCap:num(z.memberCap,1,100),admission:z.admission,rules:str(z.rules,0,1500),agendaCap:num(z.agendaCap,2,100),waitlistEnabled:bool(z.waitlistEnabled),playerFee:num(z.playerFee,0,10000000),goalkeeperFee:num(z.goalkeeperFee,0,10000000),seasonCap:num(z.seasonCap,2,100),teams:num(z.teams,2,8),duration:num(z.duration,5,180),cycleFee:num(z.cycleFee,0,10000000),gkFree:bool(z.gkFree)};return send(club,null,cl.revision,{settings})}
  if(p.action==='club.social'){fields(p,['social']);return send(club,null,cl.revision,{social:social(p.social)})}
  if(p.action==='club.businessDraft'){fields(p,['draft']);const z=plain(p.draft,['payment','offers']);need(['UNDECIDED','DANA','EXISTING_QRIS','TRANSFER'].includes(z.payment)&&Array.isArray(z.offers)&&z.offers.length<=8&&new Set(z.offers.map(a=>a.category)).size===z.offers.length);return send(club,null,cl.revision,{draft:{payment:z.payment,offers:z.offers.map(a=>{plain(a,['category','title','price']);need(['MEMBERSHIP','MABAR','SEASON','TOURNAMENT','SPONSOR','MERCHANDISE','ACADEMY','VENUE'].includes(a.category));return {category:a.category,title:str(a.title,2,80),price:num(a.price,0,10000000)}})}})}
  need(cl.status==='APPROVED','FORBIDDEN');
  if(p.action==='sparring.create'){fields(p,['date','time','venue','cost','caption']);stamp(p.date,p.time);return send(club,request,-1,{date:p.date,time:p.time,venue:str(p.venue,2,80),cost:str(p.cost,2,100),caption:str(p.caption??'',0,180)})}
  fields(p,['sparringId','approve']);const z=(ext.sparring||[]).find(a=>a.id===p.sparringId);need(z,'FORBIDDEN');
  if(p.action==='sparring.challenge'){need(z.host_id!==club&&z.status==='OPEN'&&z.sport===cl.sport,'FORBIDDEN');return send(club,id(z.id),z.revision,{})}
  if(p.action==='sparring.review'){need(z.host_id===club&&z.status==='PENDING_ACC','FORBIDDEN');return send(club,id(z.id),z.revision,{approve:bool(p.approve)})}
  need(p.action==='sparring.cancel'&&z.host_id===club&&['OPEN','PENDING_ACC'].includes(z.status),'FORBIDDEN');return send(club,id(z.id),z.revision,{});
 }
 if(p.action==='profile.save'){
  fields(p,['name','city','position','jersey','username']);
  need(!c.profile||c.profile.user_id===actor,'FORBIDDEN');
  let username=p.username===undefined?c.profile?.username??null:p.username;
  if(username!==null){username=str(username,3,24).toLowerCase();need(/^[a-z0-9_]{3,24}$/.test(username))}
  return out('save_my_profile',{p_revision:rev(c.profile?.revision??-1),p_name:str(p.name,2,60),p_city:str(p.city??'',0,80),p_position:pos(p.position),p_jersey:jersey(p.jersey),p_username:username});
 }
 if(p.action==='guest.apply'||p.action==='guest.withdraw'){
  const own=c.ownGuests||[];
  if(p.action==='guest.withdraw'){fields(p,['guestId']);const g=own.find(z=>z.id===p.guestId&&['APPROVED','PENDING'].includes(z.status));need(g,'FORBIDDEN');return out('manage_club_agenda_guest',{p_club:id(g.club_id),p_agenda:id(g.agenda_id),p_guest:id(g.id),p_action:'WITHDRAW',p_expected_revision:rev(g.revision)})}
  fields(p,['dayId','position']);const a=(c.guestOffers||[]).find(z=>z.id===p.dayId&&z.guest_open===true&&z.status==='OPEN');need(a,'FORBIDDEN');const g=own.find(z=>z.club_id===a.club_id&&z.agenda_id===a.id);need(!g||['WITHDRAWN','REJECTED'].includes(g.status),'REQUEST_EXISTS');return out('manage_club_agenda_guest',{p_club:id(a.club_id),p_agenda:id(a.id),p_action:'APPLY',p_expected_revision:rev(g?.revision??-1),p_position:pos(p.position??c.profile?.position)});
 }
 if(p.action==='club.request'){
  fields(p,['name','sport','city','venue','caption','jerseyPrimary','jerseySecondary','defaultPlayersPerTeam','privateSetup','publicShowcase']);need(p.privateSetup!==true&&p.publicShowcase!==true,'CLUB_SETUP_NOT_MAPPED');need(['FUTSAL','MINI_SOCCER','FOOTBALL'].includes(p.sport));const format=num(p.defaultPlayersPerTeam??(p.sport==='FUTSAL'?5:p.sport==='FOOTBALL'?11:7),5,11);need(p.sport==='FUTSAL'?format===5:p.sport==='FOOTBALL'?format===11:format<=10);
  need(c.profile&&!(c.allClubs||[]).some(z=>z.role==='OWNER'&&['PENDING','APPROVED'].includes(z.member_status)),'REQUEST_EXISTS');
  return out('request_my_club',{p_club:request,p_name:str(p.name,2,80),p_sport:p.sport,p_city:str(p.city,2,80),p_venue:str(p.venue,2,80),p_format:format,p_caption:str(p.caption??'',0,180),p_primary:color(p.jerseyPrimary??'#175b37'),p_secondary:color(p.jerseySecondary??'#ffffff')});
 }
 if(p.action==='club.join'){
  fields(p,['code','position','jersey']);const position=pos(p.position??c.profile?.position),j=jersey(p.jersey),target=p.clubId||null;
  if(p.code){const code=str(p.code,32,32).toUpperCase();need(/^[A-F0-9]{32}$/.test(code),'INVITE_INVALID');const m=target?(c.ownMemberships||[]).find(z=>z.club_id===target):null;need(!m||m.status==='REJECTED'&&m.role==='MEMBER','REQUEST_EXISTS');return out('join_club_by_invite',{p_code:code,p_club:target?id(target):null,p_revision:rev(m?.revision??-1),p_position:position,p_jersey:j})}
  const dir=(c.directory||[]).find(z=>z.club_id===target&&z.admission_mode==='OPEN');need(dir,'FORBIDDEN');const m=(c.ownMemberships||[]).find(z=>z.club_id===target);need(!m||m.status==='REJECTED'&&m.role==='MEMBER','REQUEST_EXISTS');
  return out('manage_club_membership',{p_club:id(target),p_action:'JOIN',p_expected_revision:rev(m?.revision??-1),p_position:position,p_jersey:j});
 }
 if(p.action==='club.review'||p.action==='role.review'){
  need(c.platform===true,'FORBIDDEN');
  if(p.action==='club.review'){fields(p,['approve']);const cl=(c.reviewClubs||[]).find(z=>z.club_id===p.clubId);need(cl,'FORBIDDEN');return out('review_club_request',{p_club:id(cl.club_id),p_revision:rev(cl.revision),p_approve:bool(p.approve),p_reason:'Keputusan verifikasi klub'})}
  fields(p,['roleRequestId','approve']);const r=(c.roleRequests||[]).find(z=>z.id===p.roleRequestId&&z.status==='PENDING');need(r,'FORBIDDEN');return out('manage_club_role_request',{p_club:id(r.club_id),p_id:id(r.id),p_revision:rev(r.revision),p_action:'REVIEW',p_approve:bool(p.approve),p_reason:'Keputusan pengajuan peran'});
 }
 if(p.action==='club.withdraw'){
  fields(p,['reason']);const cl=c.club;need(cl&&cl.legacyId===p.clubId&&cl.workspace_kind==='REGULAR'&&cl.role==='OWNER'&&cl.status==='PENDING'&&cl.member_status==='PENDING','FORBIDDEN');
  return out('manage_club_identity',{p_club:id(cl.id),p_revision:rev(cl.revision),p_action:'WITHDRAW',p_reason:str(p.reason,3,180)});
 }
 if(p.action==='club.edit'){
  const cl=c.club;need(cl&&cl.legacyId===p.clubId&&cl.workspace_kind==='REGULAR'&&cl.role==='OWNER'&&['APPROVED','PENDING'].includes(cl.status)&&cl.member_status===cl.status,'FORBIDDEN');const club=id(cl.id);
  fields(p,['name','city','venue','caption','jerseyPrimary','jerseySecondary','defaultPlayersPerTeam','publicShowcase']);
  return out('manage_club_identity',{p_club:club,p_revision:rev(cl.revision),p_action:'EDIT',p_name:str(p.name,2,80),p_city:str(p.city,2,80),p_venue:str(p.venue,2,80),p_format:num(p.defaultPlayersPerTeam??cl.default_players_per_team,5,11),p_caption:str(p.caption??cl.caption??'',0,180),p_primary:color(p.jerseyPrimary??cl.jersey_primary),p_secondary:color(p.jerseySecondary??cl.jersey_secondary),p_showcase:bool(p.publicShowcase??cl.public_showcase),p_capacity:num(cl.roster_capacity,1,100),p_reason:'Edit profil klub'});
 }
 if(p.action==='member.withdraw'){
  fields(p,['memberId','reason']);const cl=c.club;need(cl&&cl.workspace_kind==='REGULAR'&&cl.status==='APPROVED'&&cl.member_status==='PENDING'&&cl.role==='MEMBER','FORBIDDEN');const club=id(cl.id);const player=get(c.players,p.memberId,club);const target=(c.ownMemberships||[]).find(m=>m.id===cl.membership_id&&m.club_id===club&&m.status==='PENDING'&&m.role==='MEMBER');need(target&&player.membership_id===target.id,'FORBIDDEN');return out('manage_club_membership',{p_club:club,p_member:id(target.id),p_expected_revision:rev(target.revision),p_action:'WITHDRAW',p_reason:str(p.reason??'Batalkan pengajuan anggota',3,180)});
 }
 const cl=c.club;need(cl&&cl.legacyId===p.clubId&&cl.workspace_kind==='REGULAR'&&cl.status==='APPROVED'&&cl.member_status==='APPROVED','FORBIDDEN');const club=id(cl.id);
 if(p.action==='club.admission'){fields(p,['mode']);need(cl.role==='OWNER'&&['OPEN','CLOSED'].includes(p.mode),'FORBIDDEN');return out('manage_club_membership',{p_club:club,p_action:'CONFIGURE',p_expected_revision:rev(cl.revision),p_mode:p.mode})}
 const match=['OWNER','MATCH_ADMIN'].includes(cl.role);
 if(p.action==='club.invite.rotate'){fields(p,['mode']);const mode=p.mode??cl.admission_mode;need(cl.role==='OWNER'&&['OPEN','INVITE'].includes(mode),'FORBIDDEN');return out('rotate_club_invite',{p_club:club,p_revision:rev(cl.revision),p_mode:mode})}
 if(p.action==='role.request'||p.action==='role.withdraw'){
  need(cl.role==='OWNER','FORBIDDEN');
  if(p.action==='role.request'){fields(p,['memberId','role']);const m=get(c.players,p.memberId,club),target=(c.memberships||[]).find(z=>z.id===m.membership_id&&z.club_id===club&&z.status==='APPROVED');need(target&&target.role!=='OWNER'&&target.role!==p.role&&['MEMBER','MATCH_ADMIN','TREASURER'].includes(p.role),'FORBIDDEN');return out('manage_club_role_request',{p_club:club,p_id:request,p_revision:-1,p_action:'REQUEST',p_member:id(target.id),p_role:p.role,p_reason:'Pengajuan peran pengurus klub'})}
  fields(p,['roleRequestId','reason']);const r=(c.roleRequests||[]).find(z=>z.id===p.roleRequestId&&z.club_id===club&&z.status==='PENDING');need(r,'FORBIDDEN');return out('manage_club_role_request',{p_club:club,p_id:id(r.id),p_revision:rev(r.revision),p_action:'CANCEL',p_reason:str(p.reason,3,180)});
 }
 // Self-enrollment must resolve the actor's approved player by membership, never accept a caller-supplied player ID.
 if(p.action==='day.rsvp'){
  fields(p,['dayId','status']);const a=get(c.agendas,p.dayId,club);need(cl.membership_id,'FORBIDDEN');const own=(c.players||[]).filter(x=>x.club_id===club&&x.membership_id===cl.membership_id&&x.status==='APPROVED');need(own.length===1,'FORBIDDEN');need(['PRESENT','ABSENT','MAYBE'].includes(p.status));const rows=(c.attendance||[]).filter(x=>x.club_id===club&&x.agenda_id===a.id&&x.player_id===own[0].id);need(rows.length<=1,'INTEGRITY');return out('set_agenda_attendance',{p_club:club,p_agenda:id(a.id),p_player:id(own[0].id),p_status:p.status,p_expected_revision:rev(rows[0]?.revision??-1),p_reason:''});
 }
 if(p.action==='season.join'||p.action==='season.leave'){
  fields(p,['seasonId']);const s=get(c.seasons,p.seasonId,club);need(cl.membership_id,'FORBIDDEN');
  const own=(c.players||[]).filter(x=>x.club_id===club&&x.membership_id===cl.membership_id&&x.status==='APPROVED');need(own.length===1,'FORBIDDEN');
  return out('manage_club_season_entry',{p_club:club,p_season:id(s.id),p_player:id(own[0].id),p_action:p.action==='season.join'?'JOIN':'LEAVE',p_revision:rev(s.revision),p_reason:''});
 }
 if(['cycle.create','due.add','due.pay','due.reverse','cash.expense','cash.reverseExpense','cash.income','cash.reverseIncome'].includes(p.action)){
  need(['OWNER','TREASURER'].includes(cl.role),'FORBIDDEN');
  const finance=(action,payload)=>out('manage_club_finance',{p_club:club,p_action:action,p_payload:payload});
  if(p.action==='cycle.create'){fields(p,['start','end','fee','gkFree']);const start=date(p.start),end=date(p.end);need(start<=end&&!(c.cycles||[]).some(z=>z.club_id===club&&z.starts_on<=end&&z.ends_on>=start),'CYCLE_INVALID_OR_OVERLAP');return finance('CREATE_CYCLE',{start,end,fee:num(p.fee,0,10000000),goalkeeperFree:bool(p.gkFree)})}
  if(p.action==='due.add'){fields(p,['cycleId','memberId']);const cycle=get(c.cycles,p.cycleId,club),pl=get(c.players,p.memberId,club);need(pl.status==='APPROVED'&&pl.membership_id!==null,'FORBIDDEN');need(!(c.dues||[]).some(z=>z.club_id===club&&z.cycle_id===cycle.id&&z.player_id===pl.id),'DUE_EXISTS');return finance('ADD_DUE',{cycle:id(cycle.id),player:id(pl.id)})}
  if(p.action==='due.pay'){fields(p,p.amount===undefined?['dueId','paid']:['dueId','paid','amount','expectedPaid']);const d=get(c.dues,p.dueId,club);need(p.paid===true&&d.paid===false&&d.amount_idr>0,'DUE_ALREADY_PAID_OR_FREE');const received=d.paid_amount_idr??0;
  if(p.amount===undefined){need(received===0,'STALE');return finance('PAY_DUE',{due:id(d.id)})}
  need(p.expectedPaid===received,'STALE');
  return finance('PAY_DUE',{due:id(d.id),amount:num(p.amount,1,d.amount_idr-received),expectedPaid:num(received,0,d.amount_idr)})}
  if(['cash.expense','cash.income'].includes(p.action)){fields(p,['cycleId','title','amount']);const cycle=get(c.cycles,p.cycleId,club);return finance(p.action==='cash.income'?'INCOME':'EXPENSE',{cycle:id(cycle.id),amount:num(p.amount,1,10000000),title:str(p.title,1,180)})}
  const cash=(c.cash||[]).filter(z=>z.club_id===club),reversed=new Set(cash.filter(z=>z.reversal_of).map(z=>z.reversal_of));let entry;
  if(p.action==='due.reverse'){fields(p,p.entryId===undefined?['dueId','reason']:['dueId','entryId','reason']);const due=get(c.dues,p.dueId,club);need((p.entryId!==undefined||due.paid===true)&&due.amount_idr>0,'INVALID_STATE');const matches=cash.filter(z=>(p.entryId===undefined||z.id===p.entryId)&&z.due_id===due.id&&z.entry_kind==='DUES_PAYMENT'&&z.direction==='IN'&&!reversed.has(z.id));need(matches.length===1,'LEDGER_REVIEW');entry=matches[0]}
  else{fields(p,['cashId','reason']);entry=get(c.cash,p.cashId,club);need((p.action==='cash.reverseIncome'?entry.entry_kind==='MANUAL_INCOME'&&entry.direction==='IN':entry.entry_kind==='EXPENSE'&&entry.direction==='OUT')&&entry.due_id===null&&!reversed.has(entry.id)&&!entry.reversal_of,'INVALID_STATE')}
  return finance('REVERSE',{entry:id(entry.id),reason:str(p.reason,3,160)});
 }
 if(['member.identity','member.review','member.status','member.withdraw'].includes(p.action)){
  const m=get(c.players,p.memberId,club);
  if(m.membership_id===null){need(p.action==='member.identity'&&cl.role==='OWNER'&&m.status==='APPROVED','FORBIDDEN');fields(p,['memberId','position','jersey']);return out('manage_club_manual_roster',{p_club:club,p_player:id(m.id),p_action:'IDENTITY',p_expected_revision:rev(m.revision),p_position:pos(p.position),p_jersey:jersey(p.jersey)})}
  const rows=(c.memberships||[]).filter(z=>z.club_id===club&&z.id===m.membership_id&&z.status===m.status);need(rows.length===1,'MEMBERSHIP_REVISION_REQUIRED');const target=rows[0],self=target.id===cl.membership_id,base={p_club:club,p_member:id(target.id),p_expected_revision:rev(target.revision)};
  if(p.action==='member.identity'){fields(p,['memberId','position','jersey']);need((self||cl.role==='OWNER')&&['APPROVED','PENDING'].includes(m.status),'FORBIDDEN');return out('manage_club_membership',{...base,p_action:'IDENTITY',p_position:pos(p.position),p_jersey:jersey(p.jersey)})}
  if(p.action==='member.review'){fields(p,['memberId','approve']);need(match&&!self&&target.role==='MEMBER'&&m.status==='PENDING','FORBIDDEN');return out('manage_club_membership',{...base,p_action:bool(p.approve)?'APPROVE':'REJECT'})}
  if(p.action==='member.withdraw'){fields(p,['memberId','reason']);need(self&&target.role==='MEMBER'&&m.status==='PENDING','FORBIDDEN');return out('manage_club_membership',{...base,p_action:'WITHDRAW',p_reason:str(p.reason??'Batalkan pengajuan anggota',3,180)})}
  fields(p,['memberId','active','reason']);need(cl.role==='OWNER'&&!self&&target.role!=='OWNER'&&m.status===(bool(p.active)?'INACTIVE':'APPROVED'),'FORBIDDEN');return out('manage_club_membership',{...base,p_action:p.active?'REACTIVATE':'RETIRE',p_reason:str(p.reason,3,180)});
 }
 need(match,'FORBIDDEN');
 if(p.action==='external.result'){
  fields(p,['dayId','scoreFor','scoreAgainst','players','motm','cleanSheet','careerCounting','reason']);const ag=get(c.agendas,p.dayId,club);need(ag.kind==='EXTERNAL_MATCH','INVALID_STATE');
  const old=(c.externalResults||[]).find(z=>z.club_id===club&&z.agenda_id===ag.id);if(old)need(cl.role==='OWNER','FORBIDDEN');
  const eligible=new Set([...(c.attendance||[]).filter(z=>z.club_id===club&&z.agenda_id===ag.id&&z.status==='PRESENT').map(z=>z.player_id),...(c.guests||[]).filter(z=>z.club_id===club&&z.agenda_id===ag.id&&z.status==='APPROVED').map(z=>z.id),...(c.externalPlayers||[]).filter(z=>z.club_id===club&&z.agenda_id===ag.id).map(z=>z.identity_id)]);
  need(Array.isArray(p.players)&&p.players.length>=1&&p.players.length<=100&&new Set(p.players.map(z=>z.id)).size===p.players.length);
  const players=p.players.map(z=>{plain(z,['id','goals','assists','saves','ownGoals']);need(eligible.has(z.id),'FORBIDDEN');return {id:id(z.id),goals:num(z.goals,0,99),assists:num(z.assists,0,99),saves:num(z.saves,0,999),own_goals:num(z.ownGoals,0,99)}});
  need([p.motm,p.cleanSheet].every(z=>!z||players.some(y=>y.id===z)));const k=p.careerCounting===undefined?null:plain(p.careerCounting,['goals','assists']);
  return out('record_club_external_match',{p_club:club,p_agenda:id(ag.id),p_revision:rev(ag.revision),p_for:num(p.scoreFor,0,99),p_against:num(p.scoreAgainst,0,99),p_players:players,p_motm:p.motm?id(p.motm):null,p_clean_sheet:p.cleanSheet?id(p.cleanSheet):null,p_goals:k?bool(k.goals):null,p_assists:k?bool(k.assists):null,p_reason:old?str(p.reason,3,180):str(p.reason??'',0,180)});
 }
 if(p.action==='guest.review'||p.action==='guest.remove'){
  need(match,'FORBIDDEN');fields(p,['guestId','approve']);const g=get(c.guests,p.guestId,club),a=(c.agendas||[]).find(z=>z.club_id===club&&z.id===g.agenda_id);need(a,'FORBIDDEN');
  const remove=p.action==='guest.remove';need(g.status===(remove?'APPROVED':'PENDING'),'INVALID_STATE');
  return out('manage_club_agenda_guest',{p_club:club,p_agenda:id(a.id),p_guest:id(g.id),p_expected_revision:rev(g.revision),p_action:remove?'REMOVE':bool(p.approve)?'APPROVE':'REJECT'});
 }
 if(p.action==='season.clearPlan'){
  fields(p,['seasonId','reason']);const s=get(c.seasons,p.seasonId,club);str(p.reason,3,180);need(s.plan_teams!=null,'PLAN_REQUIRED');need(!(c.formationDrafts||[]).some(z=>z.club_id===club&&z.season_id===s.id),'DRAFT_RECONCILIATION_REQUIRED');
  return out('save_club_season_plan',{p_club:club,p_season:id(s.id),p_revision:rev(s.revision),p_teams:null,p_duration:null,p_count:null,p_format:null,p_legs:null,p_days:null,p_venue:null,p_preparation:null});
 }
 if(p.action==='guest.configure'){
  need(match,'FORBIDDEN');fields(p,['dayId','open','cap','cost','caption']);const a=get(c.agendas,p.dayId,club),open=bool(p.open);
  if(!open)need(p.cap===undefined&&p.cost===undefined&&p.caption===undefined);
  return out('manage_club_agenda_guest',{p_club:club,p_agenda:id(a.id),p_action:'CONFIGURE',p_expected_revision:rev(a.revision),p_open:open,...(open?{p_cap:num(p.cap,1,a.capacity),p_caption:str(p.caption??'',0,180),p_cost:str(p.cost,1,100)}:{})});
 }
 if(['season.plan','season.fixturePlan','day.fixturePlan','plan.configure','plan.formation','plan.formationClear','competition.create'].includes(p.action)){
  const isSeason=Boolean(p.seasonId);need(isSeason!==Boolean(p.dayId));const parent=get(isSeason?c.seasons:c.agendas,isSeason?p.seasonId:p.dayId,club),parentId=id(parent.id),revision=rev(parent.revision);
  const n=parent.plan_teams,format=v=>{const z=v==='CUSTOM'?'':v;need(['','FRIENDLY','TROFEO','FOURFEO','TOURNAMENT','LEAGUE_TABLE'].includes(z));return z};
  const cleanDays=days=>{need(Array.isArray(days)&&days.length>=1&&days.length<=31);const v=days.map(d=>{plain(d,['date','time','matches','resetMatches']);stamp(d.date,d.time);const out={date:d.date,time:d.time};if(d.matches!==undefined){need(Array.isArray(d.matches)&&d.matches.length>=1&&d.matches.length<=120);out.matches=d.matches.map(m=>{need(Array.isArray(m)&&m.length===3&&m[0]!==m[1]);stamp(d.date,m[2]);return [num(m[0],1,8),num(m[1],1,8),m[2]]}).sort((a,b)=>a[2].localeCompare(b[2]));need(out.matches[0][2]===d.time)}if(d.resetMatches!==undefined){need(d.resetMatches===true&&d.matches===undefined);out.resetMatches=true}return out});need(new Set(v.map(d=>d.date)).size===v.length&&v.reduce((n,d)=>n+(d.matches?.length||0),0)<=120);return v.sort((a,b)=>a.date.localeCompare(b.date))};
  const prep=(v,count)=>{if(v==null)return null;plain(v,isSeason?['playersPerTeam','teams']:['playersPerTeam','teams','matches','resetMatches']);need(Array.isArray(v.teams)&&v.teams.length===count);const teams=v.teams.map(t=>{plain(t,['label','color']);return {label:str(t.label,2,40),color:color(t.color)}});need(new Set(teams.map(t=>t.label.toLowerCase())).size===teams.length);const result={playersPerTeam:num(v.playersPerTeam,5,11),teams};if(v.matches!==undefined){need(!isSeason&&Array.isArray(v.matches)&&v.matches.length>=1&&v.matches.length<=120);result.matches=v.matches.map(m=>{need(Array.isArray(m)&&m.length===3&&m[0]!==m[1]);stamp('2027-01-01',m[2]);return [num(m[0],1,count),num(m[1],1,count),m[2]]}).sort((a,b)=>a[2].localeCompare(b[2]))}if(v.resetMatches!==undefined){need(!isSeason&&v.resetMatches===true&&!v.matches);result.resetMatches=true}return result};
  const oldDays=isSeason?parent.plan_days:null;
  const planArgs=(q,preparation)=>({p_teams:num(q.n,2,8),p_duration:num(q.duration,5,180),p_count:num(q.count,1,120),p_format:format(q.format??''),p_legs:num(q.legs??1,1,2),p_preparation:prep(preparation,q.n)});
  const existing={n,duration:parent.plan_duration_minutes,count:parent.plan_match_count,format:parent.plan_format,legs:parent.plan_legs};
  const save=(q,preparation)=>{const args=planArgs(q,preparation);return isSeason?out('save_club_season_plan',{p_club:club,p_season:parentId,p_revision:revision,...args,p_days:cleanDays(q.days),p_venue:str(q.venue,1,160)}):out('save_club_agenda_plan',{p_club:club,p_agenda:parentId,p_expected_revision:revision,...args})};
  if(p.action==='day.fixturePlan'){
   need(!isSeason&&n!=null,'PLAN_REQUIRED');fields(p,['dayId','count','matches','resetMatches','preparation']);const count=num(p.count,1,120),prior=parent.team_preparation;
   need((p.resetMatches===true&&p.matches===undefined&&Array.isArray(prior?.matches)&&count===existing.count)||(p.resetMatches===undefined&&Array.isArray(p.matches)&&p.matches.length===count),'INVALID_INPUT');
   need(format(existing.format)===''||count===existing.count,'FORMAT_INVALID');const base=prior??p.preparation;
   need(base&&(!prior||p.preparation===undefined),'PLAN_REQUIRED');
   return save({...existing,count}, {playersPerTeam:base.playersPerTeam,teams:base.teams,...(p.resetMatches===true?{resetMatches:true}:{matches:p.matches})});
  }
  if(p.action==='season.fixturePlan'){
   need(isSeason&&n!=null,'PLAN_REQUIRED');fields(p,['seasonId','days','count']);const days=cleanDays(p.days),count=num(p.count,1,120),manual=days.every(d=>Array.isArray(d.matches)),reset=days[0].resetMatches===true&&days.every((d,i)=>!d.matches&&(i===0||!d.resetMatches));
   need(manual!==reset&&(manual?days.reduce((n,d)=>n+d.matches.length,0)===count:count===existing.count),'INVALID_INPUT');
   need(format(existing.format)===''||count===existing.count,'FORMAT_INVALID');
   return save({...existing,count,days,venue:parent.plan_venue},parent.team_preparation??null);
  }
  if(p.action==='season.plan'){
   need(isSeason);fields(p,['seasonId','leaguePlan','preparation']);const q=plain(p.leaguePlan,['n','duration','count','format','legs','days','venue','name']);
   if(q.name!==undefined)need(q.name===parent.name,'UNMAPPED_LEGACY_FIELD');
   const old=parent.team_preparation;
   if(old&&old.teams.length!==q.n){
    need(p.preparation&&p.preparation.playersPerTeam===old.playersPerTeam,'DRAFT_RECONCILIATION_REQUIRED');const next=prep(p.preparation,q.n);
    need(old.teams.slice(0,q.n).every((t,i)=>t.label===next.teams[i].label&&t.color===next.teams[i].color),'DRAFT_RECONCILIATION_REQUIRED');
    need(!(c.formationDrafts||[]).some(z=>z.club_id===club&&z.season_id===parent.id&&z.team_slot>q.n),'DRAFT_RECONCILIATION_REQUIRED');
    return save(q,next);
   }
   need(p.preparation===undefined,'UNMAPPED_LEGACY_FIELD');return save(q,old??null);
  }
  if(p.action==='plan.configure'){
   fields(p,['seasonId','dayId','preparation']);need(n!=null,'PLAN_REQUIRED');return save({...existing,days:oldDays,venue:parent.plan_venue},!isSeason&&parent.team_preparation?.matches?{...p.preparation,matches:parent.team_preparation.matches}:p.preparation);
  }
  if(p.action==='plan.formationClear'){
   fields(p,['seasonId','dayId','teamId','reason']);need(/^T[1-8]$/.test(p.teamId),'INVALID_INPUT');const slot=Number(p.teamId.slice(1));need((c.formationDrafts||[]).some(z=>z.club_id===club&&(isSeason?z.season_id===parentId:z.agenda_id===parentId)&&z.team_slot===slot),'DRAFT_NOT_FOUND');return out('manage_club_formation_draft',{p_club:club,p_season:isSeason?parentId:null,p_agenda:isSeason?null:parentId,p_revision:revision,p_slot:slot,p_action:'CLEAR',p_points:null,p_reason:str(p.reason,3,180)});
  }
  if(p.action==='plan.formation'){
   fields(p,['seasonId','dayId','teamId','points']);need(/^T[1-8]$/.test(p.teamId)&&Number(p.teamId.slice(1))<=n&&parent.team_preparation,'PLAN_REQUIRED');
   need(Array.isArray(p.points)&&p.points.length===parent.team_preparation.playersPerTeam);const points=p.points.map(z=>{plain(z,['x','y']);return {x:num(z.x,5,95),y:num(z.y,5,95)}});
   return out('manage_club_formation_draft',{p_club:club,p_season:isSeason?parentId:null,p_agenda:isSeason?null:parentId,p_revision:revision,p_slot:Number(p.teamId.slice(1)),p_action:'SAVE',p_points:points});
  }
  fields(p,['seasonId','dayId','name','venue','kind','days','n','count','duration','format','legs']);
  need(n!=null,'PLAN_REQUIRED');need(p.n===n&&p.count===existing.count&&p.duration===existing.duration&&format(p.format??'')===format(existing.format)&&(p.legs??1)===existing.legs,'PLAN_MISMATCH');
  let days,name,venue;if(isSeason){days=cleanDays(oldDays);name=parent.name;venue=parent.plan_venue}else{const local=new Date(Date.parse(parent.starts_at)+25200000).toISOString(),day=local.slice(0,10);days=[{date:day,time:local.slice(11,16)}];name='Mabar '+day.split('-').reverse().join('-');venue=parent.venue}
  need(JSON.stringify(cleanDays(p.days))===JSON.stringify(days)&&p.venue===venue&&(p.name===undefined||p.name===name),'PLAN_MISMATCH');
  return out('generate_club_competition',{p_club:club,p_season:isSeason?parentId:null,p_agenda:isSeason?null:parentId,p_competition:request,p_revision:revision});
 }
 if(p.action==='club.careerDefaults'){
  need(cl.role==='OWNER','FORBIDDEN');fields(p,['counting']);const k=plain(p.counting,['goals','assists']);return out('set_club_career_defaults',{p_club:club,p_revision:rev(cl.revision),p_goals:bool(k.goals),p_assists:bool(k.assists)});
 }
 if(p.action==='day.create'||p.action==='day.edit'){
  const create=p.action==='day.create',a=create?null:get(c.agendas,p.dayId,club);
  fields(p,['dayId','date','time','venue','capacity','goalkeeperCap','waitlistEnabled','playerFee','goalkeeperFee','external','agendaPlan','preparation','agendaFormat','agendaTeams','agendaDuration','agendaCount','agendaLegs']);
  if(create&&p.agendaPlan&&options.atomicGame===true){
   need(!p.external,'INVALID_INPUT');const q=plain(p.agendaPlan,['n','duration','count','format','legs']);
   const n=num(q.n,2,8),cap=num(p.capacity,2,100),gk=p.goalkeeperCap??null,fmt=q.format??'';
   need(n<=cap&&['','CUSTOM','FRIENDLY','TROFEO','FOURFEO','TOURNAMENT','LEAGUE_TABLE'].includes(fmt));
   let preparation=null;
   if(p.preparation!=null){const z=plain(p.preparation,['playersPerTeam','teams']);need(Array.isArray(z.teams)&&z.teams.length===n);
    const teams=z.teams.map(t=>{plain(t,['label','color']);return {label:str(t.label,2,40),color:color(t.color)}});
    need(new Set(teams.map(t=>t.label.toLowerCase())).size===n);preparation={playersPerTeam:num(z.playersPerTeam,5,11),teams};
   }
   return out('create_club_internal_game_atomic',{p_club:club,p_starts_at:stamp(p.date,p.time),p_venue:str(p.venue,1,160),p_capacity:cap,p_goalkeeper_capacity:gk===null?null:num(gk,0,cap),p_waitlist_enabled:bool(p.waitlistEnabled??true),p_player_fee:num(p.playerFee??0,0,10000000),p_goalkeeper_fee:num(p.goalkeeperFee??0,0,10000000),p_teams:n,p_duration:num(q.duration,5,180),p_count:num(q.count,1,120),p_format:fmt,p_legs:num(q.legs??1,1,2),p_preparation:preparation});
  }
  if(!create&&a.kind==='INTERNAL_MATCH'&&p.agendaPlan!==undefined&&options.atomicEdit===true){
   need(!a.team_preparation?.matches,'MANUAL_PLAN_REQUIRES_EDITOR');
   need(!p.external,'INVALID_INPUT');const cap=num(p.capacity,2,100),gk=p.goalkeeperCap===undefined?a.goalkeeper_capacity??null:p.goalkeeperCap;
   let plan={p_teams:null,p_duration:null,p_count:null,p_format:null,p_legs:null,p_preparation:null};
   if(p.agendaPlan!==null){
    const q=plain(p.agendaPlan,['n','duration','count','format','legs']),n=num(q.n,2,8),fmt=q.format??'';
    need(n<=cap&&['','CUSTOM','FRIENDLY','TROFEO','FOURFEO','TOURNAMENT','LEAGUE_TABLE'].includes(fmt));
    const z=p.preparation===undefined?a.team_preparation??null:p.preparation;let preparation=null;
    if(z!=null){plain(z,['playersPerTeam','teams']);need(Array.isArray(z.teams)&&z.teams.length===n,'DRAFT_RECONCILIATION_REQUIRED');
     const teams=z.teams.map(t=>{plain(t,['label','color']);return {label:str(t.label,2,40),color:color(t.color)}});
     need(new Set(teams.map(t=>t.label.toLowerCase())).size===n);preparation={playersPerTeam:num(z.playersPerTeam,5,11),teams};
    }
    plan={p_teams:n,p_duration:num(q.duration,5,180),p_count:num(q.count,1,120),p_format:fmt,p_legs:num(q.legs??1,1,2),p_preparation:preparation};
   }else need(p.preparation==null,'INVALID_INPUT');
   return out('edit_club_internal_game_atomic',{p_club:club,p_agenda:id(a.id),p_expected_revision:rev(a.revision),p_starts_at:stamp(p.date,p.time),p_venue:str(p.venue,1,160),p_capacity:cap,p_goalkeeper_capacity:gk===null?null:num(gk,0,cap),p_waitlist_enabled:bool(p.waitlistEnabled??a.waitlist_enabled??true),p_player_fee:num(p.playerFee??a.player_fee_idr??0,0,10000000),p_goalkeeper_fee:num(p.goalkeeperFee??a.goalkeeper_fee_idr??0,0,10000000),...plan});
  }
  need(!p.agendaPlan&&!p.preparation,'ATOMIC_PLAN_NOT_MAPPED');need(p.agendaPlan!==null||a?.plan_teams==null,'ATOMIC_PLAN_NOT_MAPPED');
  const ext=p.external===undefined?(a?.kind==='EXTERNAL_MATCH'?{opponent:a.opponent_name,playersPerTeam:a.external_players_per_team}:null):p.external;
  if(ext)plain(ext,['opponent','playersPerTeam']);
  const cap=num(p.capacity,2,100),gk=p.goalkeeperCap===undefined?a?.goalkeeper_capacity??null:p.goalkeeperCap;
  return out('save_club_agenda',{p_club:club,p_agenda:create?request:id(a.id),p_expected_revision:create?-1:rev(a.revision),p_kind:ext?'EXTERNAL_MATCH':a?.kind??'INTERNAL_MATCH',p_starts_at:stamp(p.date,p.time),p_venue:str(p.venue,1,160),p_capacity:cap,p_goalkeeper_capacity:gk===null?null:num(gk,0,cap),p_waitlist_enabled:bool(p.waitlistEnabled??a?.waitlist_enabled??true),p_player_fee:num(p.playerFee??a?.player_fee_idr??0,0,10000000),p_goalkeeper_fee:num(p.goalkeeperFee??a?.goalkeeper_fee_idr??0,0,10000000),p_opponent:ext?str(ext.opponent,2,80):null,p_external_players:ext?num(ext.playersPerTeam,5,11):null});
 }
 if(['season.create','season.edit','season.admission'].includes(p.action)){
  const create=p.action==='season.create',admit=p.action==='season.admission',s=create?null:get(c.seasons,p.seasonId,club);
  fields(p,create?['name','start','end','cap','registrationOpen','admission','leaguePlan','preparation']:admit?['seasonId','admission']:['seasonId','name','start','end','cap','reason']);
  if(create&&p.leaguePlan&&options.atomicSeason===true){
   const q=plain(p.leaguePlan,['n','duration','count','format','legs','days','venue','name']);
   const name=str(p.name,1,100),cap=num(p.cap,2,100),n=num(q.n,2,8),fmt=q.format??'';
   need(n<=cap&&['','CUSTOM','FRIENDLY','TROFEO','FOURFEO','TOURNAMENT','LEAGUE_TABLE'].includes(fmt));
   need(q.name===undefined||q.name===name,'UNMAPPED_LEGACY_FIELD');
   need(Array.isArray(q.days)&&q.days.length>=1&&q.days.length<=31);
   const days=q.days.map(d=>{plain(d,['date','time']);stamp(d.date,d.time);return {date:d.date,time:d.time}}).sort((a,b)=>a.date.localeCompare(b.date));
   need(new Set(days.map(d=>d.date)).size===days.length);
   const ad=p.admission===undefined?null:plain(p.admission,['registrationStart','registrationEnd','goalkeeperCap']);
   const gk=ad?.goalkeeperCap??null;
   let preparation=null;
   if(p.preparation!=null){const z=plain(p.preparation,['playersPerTeam','teams']);need(Array.isArray(z.teams)&&z.teams.length===n);
    const teams=z.teams.map(t=>{plain(t,['label','color']);return {label:str(t.label,2,40),color:color(t.color)}});
    need(new Set(teams.map(t=>t.label.toLowerCase())).size===n);preparation={playersPerTeam:num(z.playersPerTeam,5,11),teams};
   }
   return out('create_club_season_atomic',{p_club:club,p_name:name,p_start:date(p.start),p_end:date(p.end),p_capacity:cap,p_open:bool(p.registrationOpen??true),p_reg_start:ad?date(ad.registrationStart):null,p_reg_end:ad?date(ad.registrationEnd):null,p_gk:gk===null?null:num(gk,0,cap-1),p_teams:n,p_duration:num(q.duration,5,180),p_count:num(q.count,1,120),p_format:fmt,p_legs:num(q.legs??1,1,2),p_days:days,p_venue:str(q.venue,1,80),p_preparation:preparation});
  }
  need(!p.leaguePlan&&!p.preparation,'ATOMIC_PLAN_NOT_MAPPED');
  const ad=p.admission===undefined?null:plain(p.admission,['registrationStart','registrationEnd','goalkeeperCap']);
  const cap=num(admit?s.capacity:p.cap,2,100),gk=ad?ad.goalkeeperCap:s?.goalkeeper_capacity??null;
  return out('save_club_season',{p_club:club,p_season:create?request:id(s.id),p_revision:create?-1:rev(s.revision),p_name:str(admit?s.name:p.name,1,100),p_start:date(admit?s.starts_on:p.start),p_end:date(admit?s.ends_on:p.end),p_capacity:cap,p_open:bool(create?p.registrationOpen??true:s.registration_open),p_reg_start:ad?date(ad.registrationStart):s?.registration_starts_on??null,p_reg_end:ad?date(ad.registrationEnd):s?.registration_ends_on??null,p_gk:gk===null?null:num(gk,0,cap-1),p_reason:create?'':admit?'Atur pendaftaran liga':str(p.reason,3,180)});
 }
 if(p.action.startsWith('match.')||p.action.startsWith('competition.')){
  const comp=get(c.competitions,p.compId,club),base={p_club:club,p_competition:id(comp.id)};
  const belongs=(rows,key)=>{const z=get(rows,key,club);need(z.competition_id===comp.id,'FORBIDDEN');return z};
  if(p.action==='competition.disciplinePolicy'){
   fields(p,['compId','policy']);need(cl.role==='OWNER','FORBIDDEN');let policy=null;
   if(p.policy!==null){plain(p.policy,['secondYellow','redBan','yellowLimit','yellowBan']);policy={secondYellow:bool(p.policy.secondYellow),redBan:num(p.policy.redBan,0,5),yellowLimit:num(p.policy.yellowLimit,0,10),yellowBan:num(p.policy.yellowBan,0,5)};need(policy.yellowLimit===0?policy.yellowBan===0:policy.yellowLimit>=2&&policy.yellowBan>=1);}
   return out('edit_club_competition_teams',{...base,p_revision:rev(comp.revision),p_action:'DISCIPLINE_POLICY',p_teams:[{policy}],p_reason:'Atur regulasi kartu'});
  }
  if(p.action==='match.starters'){
   fields(p,['compId','fixtureId','lineup']);const f=belongs(c.fixtures,p.fixtureId);need(f.status==='SCHEDULED'&&!f.lineup_locked_at,'FORBIDDEN');
   if(p.lineup===null){need(f.starting_lineup,'INVALID_STARTING_LINEUP');return out('edit_club_competition_teams',{...base,p_revision:rev(comp.revision),p_action:'FIXTURE_STARTERS',p_teams:[{fixture:id(f.id),lineup:null}],p_reason:'Batalkan susunan starter'});}
   const l=plain(p.lineup,['size','home','away','limit','reentry','dismissalReplacement']);
   const size=num(l.size,1,11),eligible=new Set((c.fixtureParticipants||[]).filter(z=>z.club_id===club&&z.competition_id===comp.id&&z.fixture_id===f.id).map(z=>z.participant_id)),suspended=new Set(f.suspended_participant_ids||[]);
   const map=(ids,tid)=>{need(Array.isArray(ids)&&ids.length===size&&new Set(ids).size===size);return ids.map(k=>{const found=(c.participants||[]).filter(z=>z.club_id===club&&z.competition_id===comp.id&&z.team_id===tid&&eligible.has(z.id)&&!suspended.has(z.id)&&(z.player_id??z.guest_id)===k);need(found.length===1,'FORBIDDEN');return id(found[0].id)})};
   const lineup={size,home:map(l.home,f.home_team_id),away:map(l.away,f.away_team_id),limit:l.limit===null?null:num(l.limit,0,100),reentry:bool(l.reentry),...(l.dismissalReplacement===undefined?{}:{dismissalReplacement:bool(l.dismissalReplacement)})};
   return out('edit_club_competition_teams',{...base,p_revision:rev(comp.revision),p_action:'FIXTURE_STARTERS',p_teams:[{fixture:id(f.id),lineup}],p_reason:'Simpan starter laga'});
  }
  if(p.action==='match.formation'){
   fields(p,['compId','fixtureId','teamId','points']);const f=belongs(c.fixtures,p.fixtureId),team=belongs(c.teams,p.teamId);need(f.status==='SCHEDULED'&&[f.home_team_id,f.away_team_id].includes(team.id),'FORBIDDEN');
   const eligible=new Set((c.fixtureParticipants||[]).filter(z=>z.club_id===club&&z.competition_id===comp.id&&z.fixture_id===f.id).map(z=>z.participant_id));
   const suspended=new Set(f.formation_eligible_only===true?(f.suspended_participant_ids||[]):[]);
   const pool=(c.participants||[]).filter(z=>z.club_id===club&&z.competition_id===comp.id&&z.team_id===team.id&&eligible.has(z.id)&&!suspended.has(z.id));
   need(pool.length>0&&pool.length<=100&&Array.isArray(p.points)&&p.points.length===pool.length&&new Set(p.points.map(z=>z?.id)).size===pool.length);
   const points=p.points.map(z=>{plain(z,['id','x','y']);const found=pool.filter(t=>(t.player_id??t.guest_id)===z.id);need(found.length===1,'FORBIDDEN');return {id:id(found[0].id),x:num(z.x,5,95),y:num(z.y,5,95)}});
   return out('edit_club_competition_teams',{...base,p_revision:rev(comp.revision),p_action:'FIXTURE_FORMATION',p_teams:[{fixture:id(f.id),id:id(team.id),points}],p_reason:'Simpan formasi laga'});
  }
  if(p.action==='competition.formation'){
   fields(p,['compId','teamId','points']);const team=belongs(c.teams,p.teamId),pool=(c.participants||[]).filter(z=>z.club_id===club&&z.competition_id===comp.id&&z.team_id===team.id&&!z.is_replacement);
   need(pool.length>0&&pool.length<=100&&Array.isArray(p.points)&&p.points.length===pool.length&&new Set(p.points.map(z=>z?.id)).size===pool.length);
   const points=p.points.map(z=>{plain(z,['id','x','y']);const rows=pool.filter(t=>(t.player_id??t.guest_id)===z.id);need(rows.length===1,'FORBIDDEN');return {id:id(rows[0].id),x:num(z.x,5,95),y:num(z.y,5,95)}});
   return out('edit_club_competition_teams',{...base,p_revision:rev(comp.revision),p_action:'FORMATION',p_teams:[{id:id(team.id),points}],p_reason:'Simpan formasi skuad'});
  }
  if(p.action==='competition.roster'){
   fields(p,['compId','teams']);const pool=(c.teams||[]).filter(t=>t.club_id===club&&t.competition_id===comp.id),players=(c.participants||[]).filter(t=>t.club_id===club&&t.competition_id===comp.id&&!t.is_replacement);need(Array.isArray(p.teams)&&p.teams.length===pool.length&&pool.length>=2&&new Set(p.teams.map(t=>t.id)).size===pool.length);const seen=new Set(),teams=p.teams.map(t=>{plain(t,['id','playerIds']);need(Array.isArray(t.playerIds)&&t.playerIds.length>0);return {id:id(belongs(c.teams,t.id).id),participant_ids:t.playerIds.map(key=>{const found=players.filter(p=>(p.player_id??p.guest_id)===key);need(found.length===1&&!seen.has(found[0].id),'FORBIDDEN');seen.add(found[0].id);return id(found[0].id)})}});need(seen.size===players.length,'INVALID_INPUT');return out('edit_club_competition_teams',{...base,p_revision:rev(comp.revision),p_action:'ROSTER',p_teams:teams,p_reason:'Atur ulang pembagian pemain'});
  }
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
  if(p.action==='match.sessionMotm'){
   fields(p,['compId','date','memberId']);const day=date(p.date),fixtures=(c.fixtures||[]).filter(z=>z.club_id===club&&z.competition_id===comp.id&&new Date(Date.parse(z.starts_at)+25200000).toISOString().slice(0,10)===day);need(fixtures.length&&fixtures.every(z=>z.status==='FINISHED'),'SESSION_NOT_FINISHED');
   const eligible=new Set((c.fixtureParticipants||[]).filter(z=>z.club_id===club&&z.competition_id===comp.id&&z.played===true&&fixtures.some(f=>f.id===z.fixture_id)).map(z=>z.participant_id));const players=(c.participants||[]).filter(z=>z.club_id===club&&z.competition_id===comp.id&&eligible.has(z.id)&&(z.player_id??z.guest_id)===p.memberId);need(players.length===1,'FORBIDDEN');
   return out('set_club_session_motm',{...base,p_date:day,p_participant:id(players[0].id),p_revision:rev(comp.revision),p_reason:'Tetapkan pemain terbaik sesi'});
  }
  const f=belongs(c.fixtures,p.fixtureId),fb={...base,p_fixture:id(f.id),p_revision:rev(f.revision)};
  const participant=key=>{const allowed=new Set((c.fixtureParticipants||[]).filter(z=>z.club_id===club&&z.competition_id===comp.id&&z.fixture_id===f.id).map(z=>z.participant_id));const rows=(c.participants||[]).filter(z=>z.club_id===club&&z.competition_id===comp.id&&allowed.has(z.id)&&(z.player_id??z.guest_id)===key);need(rows.length===1,'FORBIDDEN');return id(rows[0].id)};
  const event=key=>{const e=belongs(c.events,key);need(e.fixture_id===f.id&&!e.voided_at,'FORBIDDEN');return e};
  if(p.action==='match.replace'||p.action==='match.replace.undo'){
   const undo=p.action.endsWith('.undo');fields(p,undo?['compId','fixtureId','memberId','reason']:['compId','fixtureId','memberId','replacementId','reason']);
   const orig=(c.participants||[]).filter(z=>z.club_id===club&&z.competition_id===comp.id&&!z.is_replacement&&z.player_id===p.memberId&&[f.home_team_id,f.away_team_id].includes(z.team_id));need(orig.length===1,'FORBIDDEN');
   const repl=undo?null:get(c.players,p.replacementId,club);if(repl)need(repl.status==='APPROVED'&&repl.id!==orig[0].player_id,'FORBIDDEN');
   return out('manage_club_fixture_replacement',{...fb,p_original:id(orig[0].id),p_action:undo?'UNDO':'REPLACE',p_player:repl?id(repl.id):null,p_reason:str(p.reason,3,180)});
  }
  if(p.action==='match.clock'){fields(p,['compId','fixtureId','command']);need(['START','PAUSE','RESET'].includes(p.command));return out('manage_club_matchday',{...fb,p_action:p.command})}
  if(p.action==='match.void'){fields(p,['compId','fixtureId','eventId']);return out('manage_club_matchday',{...fb,p_action:'VOID',p_event:id(event(p.eventId).id),p_reason:'Batalkan aktivitas laga'})}
  if(p.action==='match.event'||p.action==='match.edit'){
   const editing=p.action==='match.edit';fields(p,editing?['compId','fixtureId','eventId','expected','event']:['compId','fixtureId','event']);const e=plain(p.event,['kind','memberId','assistId','incomingId','minute','note']);need(['GOAL','OWN_GOAL','SAVE','YELLOW_CARD','RED_CARD','FOUL','SUBSTITUTION','DISMISSAL_REPLACEMENT'].includes(e.kind));need(!e.assistId||e.kind==='GOAL'&&e.assistId!==e.memberId);need(['SUBSTITUTION','DISMISSAL_REPLACEMENT'].includes(e.kind)?!!e.incomingId&&e.incomingId!==e.memberId&&e.minute!=null:!e.incomingId);
   if(editing){const old=event(p.eventId),expected=plain(p.expected,['id','kind','memberId','teamId','assistId','incomingId','minute','note']);need((!['SUBSTITUTION','DISMISSAL_REPLACEMENT'].includes(old.event_type)&&!['SUBSTITUTION','DISMISSAL_REPLACEMENT'].includes(e.kind)||old.event_type===e.kind)&&expected.id===old.id&&expected.kind===old.event_type&&participant(expected.memberId)===old.participant_id&&(!expected.assistId?null:participant(expected.assistId))===(old.assist_participant_id??null)&&(!expected.incomingId?null:participant(expected.incomingId))===(old.incoming_participant_id??null)&&expected.minute===old.minute&&(expected.note??'')===(old.note??''),'STALE')}
   const second=['SUBSTITUTION','DISMISSAL_REPLACEMENT'].includes(e.kind)?e.incomingId:e.assistId;if(e.kind==='DISMISSAL_REPLACEMENT')need(f.lineup_locked_at&&f.starting_lineup?.dismissalReplacement===true&&typeof e.note==='string'&&e.note.trim().length>=3,'FORBIDDEN');
   if(['SUBSTITUTION','DISMISSAL_REPLACEMENT'].includes(e.kind)){const outId=participant(e.memberId),inId=participant(e.incomingId),outPlayer=c.participants.find(x=>x.id===outId),inPlayer=c.participants.find(x=>x.id===inId);need(outPlayer?.team_id===inPlayer?.team_id&&!((f.suspended_participant_ids||[]).some(id=>id===outId||id===inId)),'FORBIDDEN')}
   return out('manage_club_matchday',{...fb,p_action:editing?'EDIT':'ADD',p_event:editing?id(p.eventId):request,p_kind:e.kind,p_participant:participant(e.memberId),p_assist:second?participant(second):null,p_minute:e.minute==null?null:num(e.minute,0,180),p_note:str(e.note??'',0,180),...(editing?{p_reason:'Koreksi aktivitas laga'}:{})});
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
  fields(p,['dayId','memberId','status','reason']);const player=get(c.players,p.memberId,club);need(player.status==='APPROVED'&&['PRESENT','ABSENT','MAYBE'].includes(p.status));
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
 return {commands,transport,compiled:commands.filter(a=>actions.includes(a)),extensionCandidate:commands.filter(a=>extensionActions.includes(a)),unmapped:commands.filter(a=>!actions.includes(a)&&!extensionActions.includes(a)),fullParity:false};
}
// Raw snapshot only: user-facing IDs are canonical UUIDs, never original GAS IDs.
function compileSnapshot(p,d,epoch,options={}){
 need(d?.contract==='GASBOLA_ORIGINAL_ROWS_V1'&&d.readOnly===true&&d.demo===false,'FORBIDDEN');
 need(['clubs','players','agendas','seasons','attendance'].every(k=>Array.isArray(d[k])),'INVALID_WORKSPACE_RESPONSE');
 const clubs=d.clubs.filter(x=>x.id===p.clubId);need(clubs.length<=1,'INTEGRITY');
 const cl=clubs[0], map=rows=>rows.map(x=>({...x,legacyId:x.id}));
 return compile(p,{legacyRev:epoch,userId:d.userId,extension:d.extension,allClubs:d.clubs,ownMemberships:d.ownMemberships||[],ownGuests:d.ownGuests||[],guestOffers:d.guestOffers||[],directory:d.directory||[],platform:d.platform===true,reviewClubs:d.reviewClubs||[],roleRequests:d.roleRequests||[],profile:d.profile?{...d.profile,user_id:d.userId}:null,club:cl?{...cl,legacyId:cl.id,workspace_kind:cl.demo===false?'REGULAR':'DEMO'}:null,players:map(d.players),agendas:map(d.agendas),seasons:map(d.seasons),attendance:d.attendance,cycles:map(d.cycles||[]),dues:map(d.dues||[]),cash:map(d.cash||[]),memberships:d.memberships||[],guests:map(d.guests||[]),externalResults:d.externalResults||[],externalPlayers:d.externalPlayers||[],formationDrafts:d.formationDrafts||[],competitions:map(d.competitions||[]),teams:map(d.teams||[]),fixtures:map(d.fixtures||[]),events:map(d.events||[]),participants:d.participants||[],fixtureParticipants:d.fixtureParticipants||[]},options);
}
return Object.freeze({compile,compileSnapshot,inventory,actions,extensionActions});

});
