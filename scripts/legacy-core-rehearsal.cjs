'use strict';
// Private input only. Generates rollback-only SQL, never a deploy/import transaction.
// Never write input or generated SQL to Git, logs or public artifacts.
const {audit}=require('./legacy-migration-preflight.cjs');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const POSITION=new Set(['GK','DF','MF','FW']);
const STATUS=new Set(['PENDING','APPROVED','REJECTED','INACTIVE']);
const ROLE=new Set(['OWNER','MATCH_ADMIN','TREASURER','MEMBER']);
const CORE=['profiles','clubs','members','seasons','days'];
const allowedKeys={
 profiles:['uid','name','city','position','jersey','username'],
 clubs:['id','name','city','venue','sport','status','requestedBy','caption','jerseyPrimary','jerseySecondary','defaultPlayersPerTeam','publicShowcase'],
 members:['id','clubId','uid','name','position','jersey','status','role','playerOnly'],
 seasons:['id','clubId','name','start','end','cap','entries','open','leaguePlan','registrationStart','registrationEnd','goalkeeperCap','cancelledAt','archivedAt','preparation'],
 days:['id','clubId','date','time','venue','capacity','status','openGuest','archivedAt']
};
function requireValid(ok,code){if(!ok)throw Error(code)}
function literal(v){if(v===null||v===undefined)return 'null';if(typeof v==='number'){requireValid(Number.isFinite(v),'INVALID_NUMBER');return String(v)}if(typeof v==='boolean')return String(v);const s=typeof v==='object'?JSON.stringify(v):String(v);requireValid(!s.includes('\u0000'),'INVALID_NUL');return "'"+s.replaceAll("'","''")+"'";}
function stableId(kind,id){requireValid(typeof id==='string'&&id.length>0&&id.length<=256,'INVALID_LEGACY_ID');return 'md5('+literal('gasbola:regular:'+kind+':'+id)+')::uuid'}
function build({accounts,state,identities},{shapeOnly=false}={}){
 const report=audit({accounts,state,identities});
 const identityIssues=new Set(['CLUB_OWNER_NOT_VERIFIED','PROFILE_NOT_VERIFIED','LINKED_MEMBER_NOT_VERIFIED']);
 requireValid(!report.issues.some(x=>!shapeOnly||!identityIssues.has(x.code)),'PREFLIGHT_BLOCKED');
 const links=new Map();
 for(const a of accounts){const matches=identities.filter(i=>i.provider==='google'&&i.verified===true&&i.subject===a.subject);if(a.status==='ACTIVE'&&matches.length===1&&UUID.test(matches[0].uid))links.set(a.uid,{uid:matches[0].uid,subject:a.subject})}
 const loss=new Map(),record=(path)=>loss.set(path,(loss.get(path)||0)+1);
 for(const key of CORE)for(const row of state[key])for(const k of Object.keys(row))if(!allowedKeys[key].includes(k)&&row[k]!==null&&row[k]!==undefined)record(key+'.'+k);
 for(const key of Object.keys(report.counts))if(!CORE.includes(key)&&report.counts[key])record('module.'+key);
 for(const key of report.additionalModules)record('module.'+key);
 const out=['begin;','set local standard_conforming_strings=on;',"set local statement_timeout='30s';"];
 const tables=['profiles','clubs','club_memberships','club_players','club_seasons','season_entries','club_agendas'];
 out.push('lock table '+tables.map(x=>'public.'+x).join(', ')+', gasbola_private.legacy_identity_map, gasbola_private.migration_batches in share row exclusive mode;');
 out.push("do $$ begin if "+tables.map(x=>'exists(select 1 from public.'+x+')').concat(['exists(select 1 from gasbola_private.legacy_identity_map)','exists(select 1 from gasbola_private.migration_batches)']).join(' or ')+" then raise exception 'TARGET_NOT_EMPTY'; end if; end $$;");
 const counts=Object.fromEntries(tables.map(t=>[t,0]));
 function insert(table,cols,values){requireValid(cols.length===values.length,'COLUMN_COUNT');out.push('insert into public.'+table+' ('+cols.join(',')+') values ('+values.join(',')+');');counts[table]++}
 // Re-check database-owned provider identity inside the transaction; no email matching.
 for(const link of links.values())out.push("do $$ begin if (select count(*) from auth.identities i join auth.users u on u.id=i.user_id where i.provider='google' and i.user_id="+literal(link.uid)+"::uuid and i.provider_id="+literal(link.subject)+" and i.identity_data->>'sub'="+literal(link.subject)+" and i.identity_data->>'email_verified'='true' and not u.is_anonymous)<>1 then raise exception 'AUTH_IDENTITY_CHANGED'; end if; end $$;");
 for(const x of state.profiles){const link=links.get(x.uid);if(!link){requireValid(shapeOnly,'PROFILE_UNVERIFIED');continue}requireValid(POSITION.has(x.position),'PROFILE_POSITION');insert('profiles',['user_id','display_name','city','position','jersey_number','username'],[link.uid,x.name,x.city??'',x.position,x.jersey??null,x.username??null].map(literal))}
 for(const c of state.clubs){
  requireValid(['PENDING','APPROVED','REJECTED','ARCHIVED'].includes(c.status),'CLUB_STATUS');
  if(c.inviteCode)record('transform.invite_disabled');
  if(!c.jerseyPrimary||!c.jerseySecondary)record('transform.missing_jersey_colors');
  insert('clubs',['id','name','sport','status','city','venue','caption','jersey_primary','jersey_secondary','default_players_per_team','public_showcase','admission_mode'],[stableId('club',c.id),...[c.name,c.sport,c.status,c.city??'',c.venue??'',c.caption??'',c.jerseyPrimary??'#171717',c.jerseySecondary??'#ffffff',c.defaultPlayersPerTeam??null,c.publicShowcase??false,'CLOSED'].map(literal)]);
 }
 const numbers=new Map();let unresolved=0;
 for(const m of state.members){
  requireValid(STATUS.has(m.status)&&POSITION.has(m.position),'MEMBER_STATE');
  const link=m.playerOnly===true?null:links.get(m.uid);let mid='null';
  if(link){requireValid(ROLE.has(m.role),'MEMBER_ROLE');mid=stableId('membership',m.id);insert('club_memberships',['id','club_id','user_id','role','status'],[mid,stableId('club',m.clubId),...[link.uid,m.role,m.status].map(literal)])}
  else if(m.playerOnly!==true){requireValid(shapeOnly,'MEMBER_UNVERIFIED');unresolved++}
  const n=(numbers.get(m.clubId)||0)+1;numbers.set(m.clubId,n);
  record('transform.roster_number_assigned');
  insert('club_players',['id','club_id','membership_id','display_name','player_number','jersey_number','position','status'],[stableId('player',m.id),stableId('club',m.clubId),mid,...[m.name,n,m.jersey??null,m.position,m.status].map(literal)])
 }
 for(const s of state.seasons){const l=s.leaguePlan;for(const k of Object.keys(l||{}))if(!['n','duration','count','format','legs','days','venue'].includes(k))record('seasons.leaguePlan.'+k);
  insert('club_seasons',['id','club_id','name','starts_on','ends_on','capacity','registration_open','archived_at','cancelled_at','registration_starts_on','registration_ends_on','goalkeeper_capacity','plan_teams','plan_duration_minutes','plan_match_count','plan_format','plan_legs','plan_days','plan_venue','team_preparation'],[stableId('season',s.id),stableId('club',s.clubId),...[s.name,s.start,s.end,s.cap,s.open===true,s.archivedAt??null,s.cancelledAt??null,s.registrationStart??null,s.registrationEnd??null,s.goalkeeperCap??null,l?.n??null,l?.duration??null,l?.count??null,l?.format??null,l?.legs??null,l?.days??null,l?.venue??null,s.preparation??null].map(literal)]);
  for(const e of s.entries){const m=state.members.find(x=>x.id===e.memberId&&x.clubId===s.clubId);requireValid(m&&!e.absent&&!e.replacedBy&&(!e.status||e.status==='ACTIVE'),'UNSUPPORTED_ENTRY_STATE');for(const k of Object.keys(e))if(!['memberId','order','status'].includes(k))record('seasons.entries.'+k);record('transform.entry_position_from_roster');
   insert('season_entries',['club_id','season_id','player_id','position','entry_order','status'],[stableId('club',s.clubId),stableId('season',s.id),stableId('player',e.memberId),...[m.position,e.order,'ACTIVE'].map(literal)])
  }
 }
 for(const d of state.days){requireValid(!d.external&&!d.agendaPlan&&!d.preparation&&!d.openGuest,'UNSUPPORTED_AGENDA_DETAIL');record('transform.legacy_agenda_internal_match');insert('club_agendas',['id','club_id','kind','starts_at','venue','capacity','status','archived_at','guest_open','guest_capacity'],[stableId('agenda',d.id),stableId('club',d.clubId),...['INTERNAL_MATCH',d.date+'T'+d.time+':00+07:00',d.venue,d.capacity,d.status,d.archivedAt??null,false,0].map(literal)])}
 out.push("do $$ begin if "+Object.entries(counts).map(([t,n])=>'(select count(*) from public.'+t+')<>'+n).join(' or ')+" then raise exception 'RECONCILIATION_COUNT_MISMATCH'; end if; end $$;");
 out.push("select 'PASS: reusable legacy core rollback rehearsal' as result;","rollback;");
 return {sql:out.join('\n'),statements:out.slice(5,-3),report:{sourceRevision:state.rev,mode:shapeOnly?'STRUCTURE_ONLY':'VERIFIED_IDENTITY_ONLY',counts,unresolvedMemberships:unresolved,reconciliation:Array.from(loss,([path,count])=>({path,count})).sort((a,b)=>a.path.localeCompare(b.path)),importAuthorized:false}};
}
module.exports={build};
