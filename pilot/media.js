/* Bounded JPEG media, kept separate from the business snapshot. */
(function(root){'use strict';
const ok=(x,m)=>{if(!x)throw Error(m)};
function squadTeamIds(s,type,source){
 if(!source)return [];
 const comp=type==='C'?source:s.comps.find(c=>type==='S'?c.seasonId===source.id:c.dayId===source.id);
 if(type==='C'&&(source.seasonId||source.dayId))return [];
 const plan=type==='S'?source.leaguePlan:source.agendaPlan;
 return comp?comp.teams.map(t=>t.id):Number.isInteger(plan?.n)&&plan.n>=2&&plan.n<=8?Array.from({length:plan.n},(_,i)=>'T'+(i+1)):[];
}
function squadSlot(s,actor,subject,write){
  const parts=typeof subject==='string'?subject.split('|'):[];
  const [type,id,teamId]=parts;
  ok(parts.length===3 && ['S','D','C'].includes(type) && /^T[1-8]$/.test(teamId),'INVALID_INPUT');
  const source=(type==='S'?s.seasons:type==='D'?s.days:s.comps).find(x=>x.id===id);
  const club=s.clubs.find(c=>c.id===source?.clubId && (c.status==='APPROVED'||c.status==='PENDING'&&c.privateSetup===true&&c.requestedBy===actor.uid));
  const membership=club && s.members.find(m=>m.clubId===club.id && m.uid===actor.uid && (m.status==='APPROVED'||club.status==='PENDING'&&m.status==='PENDING'&&m.role==='OWNER'));
  ok(membership && (!write || ['OWNER','MATCH_ADMIN'].includes(membership.role)),'FORBIDDEN');
  ok(type!=='C'||(!source.seasonId&&!source.dayId),'INVALID_INPUT');
  ok(squadTeamIds(s,type,source).includes(teamId),'NOT_FOUND');
  if(write)ok(!source.archivedAt&&!source.cancelledAt&&source.status!=='CANCELLED','INVALID_STATE');
  return {source,teamId,key:'SQUAD:'+subject};
}
function target(s,a,p,write){
 if(p?.kind==='MEMBER_PROFILE'){
  ok(!write,'ACTION_DENIED');
  const member=s.members.find(x=>x.id===p.subject);
  ok(member&&member.status==='APPROVED'&&member.playerOnly!==true&&typeof member.uid==='string'&&member.uid.length>0&&member.photoVisible===true,'FORBIDDEN');
  ok(s.clubs.some(c=>c.id===member.clubId&&c.status==='APPROVED')&&s.members.some(x=>x.clubId===member.clubId&&x.uid===a.uid&&x.playerOnly!==true&&x.status==='APPROVED'),'FORBIDDEN');
  return 'PROFILE:'+member.uid;
 }

  if(p?.kind==='SQUAD'){
    ok(!write,'ACTION_DENIED');
    return squadSlot(s,a,p.subject,false).key;
  }ok(p&&['PROFILE','CLUB'].includes(p.kind),'INVALID_INPUT');if(p.kind==='PROFILE'){ok(!p.subject||p.subject===a.uid,'FORBIDDEN');return 'PROFILE:'+a.uid}const c=s.clubs.find(x=>x.id===p.subject),draft=c?.status==='PENDING'&&c.privateSetup===true&&c.requestedBy===a.uid&&s.members.some(m=>m.clubId===c.id&&m.uid===a.uid&&m.role==='OWNER'&&m.status==='PENDING');ok(c&&(c.status==='APPROVED'||draft),'NOT_FOUND');if(write)ok(draft||s.members.some(m=>m.clubId===c.id&&m.uid===a.uid&&m.role==='OWNER'&&m.status==='APPROVED'),'FORBIDDEN');return 'CLUB:'+c.id}
function validate(b,wide=false){ok(Array.isArray(b)&&b.length>=20&&b.length<=40000,'MEDIA_SIZE');const at=i=>b[i]&255;ok(at(0)===255&&at(1)===216&&at(b.length-2)===255&&at(b.length-1)===217,'MEDIA_FORMAT');let i=2,found=false;while(i<b.length-2){ok(at(i++)===255,'MEDIA_FORMAT');while(i<b.length&&at(i)===255)i++;const m=at(i++);ok(i+1<b.length,'MEDIA_FORMAT');const len=at(i)*256+at(i+1);ok(len>=2&&i+len<=b.length-2,'MEDIA_FORMAT');if(m===192||m===194){ok(len>=11&&at(i+2)===8,'MEDIA_FORMAT');const h=at(i+3)*256+at(i+4),w=at(i+5)*256+at(i+6);ok(wide?w>=64&&h>=64&&w<=1280&&h<=1280:w===256&&h===256,'MEDIA_DIMENSIONS');found=true}if(m===218){ok(found,'MEDIA_FORMAT');return true}ok(m>=192&&m<=254&&m!==216&&m!==217,'MEDIA_FORMAT');i+=len}throw Error('MEDIA_FORMAT')}
const api={target,validate,squadSlot,squadTeamIds};if(typeof module==='object'&&module.exports)module.exports=api;else root.GBMedia=api})(globalThis);
