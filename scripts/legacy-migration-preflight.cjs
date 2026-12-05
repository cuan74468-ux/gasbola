'use strict';
// Read-only migration preflight. Never imports, prints identifiers or writes to DB.
// Input must remain private; do not commit real account/snapshot files.
const REQUIRED=['profiles','clubs','members','requests','seasons','days','attendance','comps','cycles','dues','cash','audit','receipts','sparring','guests'];
const str=v=>typeof v==='string'&&v.trim()===v&&v.length>0;
function parseChunks(rows){
 if(!Array.isArray(rows)||rows.length!==21||rows[0][0]!=='chunk'||rows[0][1]!=='json')throw Error('INVALID_CHUNK_HEADER_OR_COUNT');
 let raw='';
 for(let i=1;i<=20;i++){const row=rows[i];if(!Array.isArray(row)||row[0]!==i||typeof (row[1]??'')!=='string'||(row[1]??'').length>30000)throw Error('INVALID_CHUNK_SEQUENCE');raw+=row[1]??''}
 const state=JSON.parse(raw);if(!Number.isSafeInteger(state.rev)||state.rev<0||REQUIRED.some(k=>!Array.isArray(state[k])))throw Error('INVALID_STATE_SCHEMA');
 return {state,raw}
}
function audit({accounts,state,identities}){
 if(!Array.isArray(accounts)||!Array.isArray(identities)||!state||REQUIRED.some(k=>!Array.isArray(state[k]))||!Number.isSafeInteger(state.rev))throw Error('INVALID_INPUT');
 const issues=[];const block=(code,count=1)=>{if(count)issues.push({code,count})};
 const uniq=(arr,key)=>arr.length-new Set(arr.map(key)).size;
 const accountIds=new Set(accounts.map(a=>a.uid)),bySubject=new Map(),byUid=new Map();
 block('INVALID_ACCOUNT',accounts.filter(a=>!str(a.uid)||!str(a.subject)||typeof a.status!=='string').length);
 block('DUPLICATE_LEGACY_UID',uniq(accounts,a=>a.uid));block('DUPLICATE_GOOGLE_SUBJECT',uniq(accounts,a=>a.subject));
 block('DUPLICATE_TARGET_SUBJECT',uniq(identities,a=>a.subject));block('DUPLICATE_TARGET_UID',uniq(identities,a=>a.uid));
 for(const a of accounts){bySubject.set(a.subject,a);byUid.set(a.uid,a)}
 const links=new Map();
 for(const i of identities){const a=bySubject.get(i.subject);if(i.provider!=='google'||i.verified!==true||!str(i.uid)||!str(i.subject)||!a||a.status!=='ACTIVE')continue;if(accounts.filter(x=>x.subject===i.subject).length===1&&identities.filter(x=>x.subject===i.subject||x.uid===i.uid).length===1)links.set(a.uid,i.uid)}
 const clubs=new Set(state.clubs.map(c=>c.id)),members=new Map(state.members.map(m=>[m.id,m])),seasons=new Map(state.seasons.map(s=>[s.id,s])),days=new Map(state.days.map(d=>[d.id,d]));
 for(const key of ['clubs','members','seasons','days','comps','cycles','dues','cash']){block('DUPLICATE_'+key.toUpperCase(),uniq(state[key],x=>x.id));block('INVALID_ID_'+key.toUpperCase(),state[key].filter(x=>!str(x.id)).length)}
 block('DUPLICATE_PROFILE',uniq(state.profiles,p=>p.uid));block('PROFILE_WITHOUT_ACCOUNT',state.profiles.filter(p=>!accountIds.has(p.uid)).length);
 block('MEMBER_WITHOUT_CLUB',state.members.filter(m=>!clubs.has(m.clubId)).length);
 block('MEMBER_WITHOUT_ACCOUNT',state.members.filter(m=>m.playerOnly!==true&&!accountIds.has(m.uid)).length);
 block('OWNER_MEMBERSHIP_MISMATCH',state.clubs.filter(c=>state.members.filter(m=>m.clubId===c.id&&m.role==='OWNER'&&m.uid===c.requestedBy&&m.status===c.status).length!==1).length);
 block('CLUB_OWNER_NOT_VERIFIED',state.clubs.filter(c=>['APPROVED','PENDING'].includes(c.status)&&!links.has(c.requestedBy)).length);
 block('PROFILE_NOT_VERIFIED',state.profiles.filter(p=>!links.has(p.uid)).length);
 block('LINKED_MEMBER_NOT_VERIFIED',state.members.filter(m=>m.playerOnly!==true&&['APPROVED','PENDING'].includes(m.status)&&!links.has(m.uid)).length);
 block('SEASON_WITHOUT_CLUB',state.seasons.filter(s=>!clubs.has(s.clubId)).length);
 block('DAY_WITHOUT_CLUB',state.days.filter(d=>!clubs.has(d.clubId)).length);
 let entries=0,badEntries=0;for(const s of state.seasons){if(!Array.isArray(s.entries)){badEntries++;continue}entries+=s.entries.length;badEntries+=s.entries.filter(e=>members.get(e.memberId)?.clubId!==s.clubId).length;badEntries+=uniq(s.entries,e=>e.memberId)}
 block('SEASON_ENTRY_REFERENCE',badEntries);
 block('ATTENDANCE_REFERENCE',state.attendance.filter(a=>days.get(a.dayId)?.clubId!==a.clubId||members.get(a.memberId)?.clubId!==a.clubId).length);
 block('COMPETITION_SOURCE_REFERENCE',state.comps.filter(c=>!clubs.has(c.clubId)||!!c.seasonId===!!c.dayId||(c.seasonId&&seasons.get(c.seasonId)?.clubId!==c.clubId)||(c.dayId&&days.get(c.dayId)?.clubId!==c.clubId)).length);
 const cycles=new Map(state.cycles.map(x=>[x.id,x]));block('DUES_REFERENCE',state.dues.filter(x=>cycles.get(x.cycleId)?.clubId!==x.clubId||members.get(x.memberId)?.clubId!==x.clubId).length);
 const openByClub=new Map();for(const s of state.seasons)if(s.open===true&&!s.archivedAt&&!s.cancelledAt)openByClub.set(s.clubId,(openByClub.get(s.clubId)||0)+1);block('MULTIPLE_OPEN_SEASONS',Array.from(openByClub.values()).filter(n=>n>1).length);
 const counts=Object.fromEntries(REQUIRED.map(k=>[k,state[k].length]));
 const unsupported=Object.keys(state).filter(k=>k!=='rev'&&!REQUIRED.includes(k)&&state[k]!=null&&(!Array.isArray(state[k])||state[k].length>0));
 block('ADDITIONAL_STATE_MODULE_REVIEW',unsupported.length);
 // These are still separate migration adapters/gates, not permission to drop records.
 const pendingModules=['cycles','dues','cash','audit','receipts'].filter(k=>counts[k]>0);
 return {sourceRevision:state.rev,accounts:accounts.length,verifiedGoogleMatches:links.size,profilesMatched:state.profiles.filter(p=>links.has(p.uid)).length,approvedClubs:state.clubs.filter(c=>c.status==='APPROVED').length,approvedOwnersMatched:state.clubs.filter(c=>c.status==='APPROVED'&&links.has(c.requestedBy)).length,counts,seasonEntries:entries,pendingModules,additionalModules:unsupported,issues,identityGate:issues.length?'BLOCKED':'REVIEW_REQUIRED',importAuthorized:false}
}
module.exports={parseChunks,audit};
if(require.main===module){const fs=require('node:fs'),crypto=require('node:crypto');try{const input=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));const {state,raw}=parseChunks(input.chunks);const report=audit({accounts:input.accounts,state,identities:input.identities});report.sourceSha256=crypto.createHash('sha256').update(raw,'utf8').digest('hex');console.log(JSON.stringify(report,null,2));process.exitCode=report.issues.length?2:0}catch(e){console.error('MIGRATION_PREFLIGHT_FAILED');process.exitCode=2}}
