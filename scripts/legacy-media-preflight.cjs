'use strict';
// Read-only media inventory. No uploads, no raw identifiers or image bytes in report.
function inventory({namespace,state,rows,accountIds}){
 const need=(v,c)=>{if(!v)throw Error(c)};
 need(['regular','demo'].includes(namespace),'NAMESPACE');need(Array.isArray(rows)&&JSON.stringify(rows[0])===JSON.stringify(['key','part1','part2','updated_at']),'HEADER');
 need(Array.isArray(accountIds)&&Number.isSafeInteger(state?.rev)&&state.rev>=0&&['profiles','clubs','members','seasons','days','comps'].every(k=>Array.isArray(state[k])),'SOURCE_SHAPE');
 const issues={},add=k=>{issues[k]=(issues[k]||0)+1};const seen=new Set(),expected=new Map();
 const accounts=new Set(accountIds),profiles=new Set([...state.profiles.map(x=>x.uid),...state.members.filter(x=>x.playerOnly!==true).map(x=>x.uid)]);
 const clubs=new Set(state.clubs.map(x=>x.id));
 for(const [scope,items] of [['S',state.seasons],['D',state.days],['C',state.comps]])for(const x of items){
  for(const [team,version] of Object.entries(x.squadLogos||{})){
   const comp=scope==='C'?x:state.comps.find(c=>scope==='S'?c.seasonId===x.id:c.dayId===x.id);
   const plan=scope==='S'?x.leaguePlan:x.agendaPlan;
   const validTeams=comp?(comp.teams||[]).map(t=>t.id):Number.isInteger(plan?.n)&&plan.n>=2&&plan.n<=8?Array.from({length:plan.n},(_,i)=>'T'+(i+1)):[];
   const key='SQUAD:'+scope+'|'+x.id+'|'+team;
   if(expected.has(key)||!clubs.has(x.clubId)||!/^T[1-8]$/.test(team)||!validTeams.includes(team)||typeof version!=='string'||!/^[A-Za-z0-9-]{16,80}$/.test(version)||scope==='C'&&(x.seasonId||x.dayId))add('INVALID_SQUAD_REFERENCE');
   expected.set(key,'SQUAD');
  }
 }
 for(const x of state.content?.assets||[]){if(typeof x.id!=='string'||!x.id||expected.has('CMS:'+x.id))add('INVALID_CMS_REFERENCE');else expected.set('CMS:'+x.id,'CMS')}
 const report={namespace,sourceRevision:state.rev,rows:0,active:0,tombstones:0,decodedBytes:0,byKind:{PROFILE:0,CLUB:0,SQUAD:0,CMS:0},issues,importAuthorized:false};
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
 function jpeg(s,wide){
  if(s.length>53336||s.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))throw Error('INVALID_BASE64');
  const b=[];for(let i=0;i<s.length;i+=4){const a=alphabet.indexOf(s[i]),c=alphabet.indexOf(s[i+1]),d=s[i+2]==='='?0:alphabet.indexOf(s[i+2]),e=s[i+3]==='='?0:alphabet.indexOf(s[i+3]);b.push((a<<2)|(c>>4));if(s[i+2]!=='=')b.push(((c&15)<<4)|(d>>2));if(s[i+3]!=='=')b.push(((d&3)<<6)|e);if(s[i+2]==='='&&(c&15)||s[i+3]==='='&&s[i+2]!=='='&&(d&3))throw Error('INVALID_BASE64')}
  if(b.length<20||b.length>40000||b[0]!==255||b[1]!==216||b.at(-2)!==255||b.at(-1)!==217)throw Error('INVALID_JPEG');
  let i=2,found=false;while(i<b.length-2){if(b[i++]!==255)throw Error('INVALID_JPEG');while(i<b.length&&b[i]===255)i++;const m=b[i++];if(i+1>=b.length)throw Error('INVALID_JPEG');const len=b[i]*256+b[i+1];if(len<2||i+len>b.length-2)throw Error('INVALID_JPEG');if(m===192||m===194){if(len<11||b[i+2]!==8)throw Error('INVALID_JPEG');const h=b[i+3]*256+b[i+4],w=b[i+5]*256+b[i+6];if(wide?!(w>=64&&h>=64&&w<=1280&&h<=1280):!(w===256&&h===256))throw Error('INVALID_DIMENSIONS');found=true}if(m===218){if(!found)throw Error('INVALID_JPEG');return b.length}if(m<192||m>254||m===216||m===217)throw Error('INVALID_JPEG');i+=len}throw Error('INVALID_JPEG')
 }
 for(const row of rows.slice(1)){
  if(!row.some(x=>x!==''&&x!=null))continue;
  report.rows++;const [key,p1='',p2='',stamp]=row; if(typeof key!=='string'||!key||key.length>300||seen.has(key)){add('INVALID_OR_DUPLICATE_KEY');continue}seen.add(key);
  const colon=key.indexOf(':'),kind=key.slice(0,colon),subject=key.slice(colon+1);
  if(!Object.hasOwn(report.byKind,kind)||!subject){add('UNKNOWN_MEDIA_KIND');continue}
  report.byKind[kind]++;
  if(kind==='PROFILE'&&(!accounts.has(subject)||!profiles.has(subject)))add('PROFILE_REFERENCE_REVIEW');
  if(kind==='CLUB'&&!clubs.has(subject))add('CLUB_REFERENCE_REVIEW');
  if((kind==='CMS'||kind==='SQUAD')&&!expected.delete(key))add('UNEXPECTED_REFERENCED_MEDIA');
  if(typeof stamp!=='string'||!Number.isFinite(Date.parse(stamp)))add('INVALID_TIMESTAMP');
  if(typeof p1!=='string'||typeof p2!=='string'||p1.length>28000||p2.length>28000||(p2&&p1.length!==28000)){add('INVALID_CHUNKS');continue}
  if(!p1&&!p2){report.tombstones++;if(kind==='CMS'||kind==='SQUAD')add('MISSING_REFERENCED_IMAGE');continue}
  try{report.decodedBytes+=jpeg(p1+p2,kind==='CMS');report.active++}catch(e){add(e.message)}
 }
 if(report.rows>160)add('MEDIA_CAPACITY');for(const kind of expected.values())add('MISSING_'+kind+'_MEDIA');
 report.status=Object.keys(issues).length?'REVIEW_REQUIRED':'STRUCTURE_PASS';return report
}
module.exports={inventory};
