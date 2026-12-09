/* V4 competition candidate. Pure domain; actor authorization and atomic storage are mandatory at server boundary. */
(function(root){'use strict';
const ok=(v,m)=>{if(!v)throw Error(m)},int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b,copy=x=>JSON.parse(JSON.stringify(x)),day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s,clock=s=>typeof s==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s),minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3)),fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'),name=s=>{ok(typeof s==='string'&&s.trim().length>=2&&s.trim().length<=80,'Nama tidak valid');return s.trim()};
function season(p){ok(day(p.start)&&day(p.end)&&p.start<=p.end&&int(p.cap,2,100),'Periode atau kuota tidak valid');return {id:p.id,clubId:p.clubId,name:name(p.name),start:p.start,end:p.end,cap:p.cap,entries:[],open:true}}
function enroll(s,m,t){ok(s.open&&day(t)&&t<=s.end,'Pendaftaran ditutup');ok(m&&m.clubId===s.clubId&&m.active&&m.status==='APPROVED','Anggota tidak memenuhi syarat');if(s.entries.some(x=>x.memberId===m.id))return false;ok(s.entries.length<s.cap,'Kuota season penuh');s.entries.push({memberId:m.id,order:s.entries.length+1,date:t});return true}

// Official formats use complete round-robin cycles. No alphabetical tie-break for champions.
const formats=['FRIENDLY','TROFEO','FOURFEO','TOURNAMENT','LEAGUE_TABLE'];
function plan(format,n,legs=1){ok(formats.includes(format)&&int(n,2,8)&&int(legs,1,2),'FORMAT_INVALID');if(format==='FRIENDLY')ok(n===2&&legs===1,'FORMAT_INVALID');if(format==='TROFEO')ok(n===3&&legs===1,'FORMAT_INVALID');if(format==='FOURFEO')ok(n===4&&legs===1,'FORMAT_INVALID');if(format==='TOURNAMENT')ok(n>=3&&legs===1,'FORMAT_INVALID');return {format,n,legs,count:n*(n-1)/2*legs}}
function roundRobin(ids){const ring=ids.slice(),out=[];if(ring.length%2)ring.push(null);for(let r=0;r<ring.length-1;r++){for(let i=0;i<ring.length/2;i++){const a=ring[i],b=ring[ring.length-1-i];if(a&&b)out.push(r%2?[b,a]:[a,b])}ring.splice(1,0,ring.pop())}return out}
function result(c){const rows=standings(c),done=c.fixtures.filter(f=>f.status==='FINISHED').length,total=c.fixtures.length;if(!c.format||c.format==='FRIENDLY')return {status:'NOT_RANKED',done,total,leaders:[]};if(done!==total||!total)return {status:'IN_PROGRESS',done,total,leaders:[]};const top=rows[0];const leaders=rows.filter(r=>r.points===top.points&&r.gf-r.ga===top.gf-top.ga&&r.gf===top.gf).map(r=>({id:r.id,label:r.label}));return {status:leaders.length===1?'CHAMPION':'TIED',done,total,leaders}}

function build(p){ok(['SINGLE','LEAGUE'].includes(p.kind),'Jenis jadwal tidak valid');ok(Array.isArray(p.teams)&&int(p.teams.length,2,8)&&new Set(p.teams.map(t=>t.id)).size===p.teams.length,'Jumlah tim tidak valid');const ids=p.teams.flatMap(t=>t.players.map(x=>x.id));ok(p.teams.every(t=>t.players.length>0)&&new Set(ids).size===ids.length&&ids.length<=100,'Skuad tidak valid');ok(Array.isArray(p.days)&&int(p.days.length,1,31)&&(p.kind!=='SINGLE'||p.days.length===1)&&new Set(p.days.map(d=>d.date)).size===p.days.length,'Tanggal tidak valid');ok(p.days.every(d=>day(d.date)&&clock(d.time))&&int(p.count,p.days.length,240)&&int(p.duration,5,180),'Jumlah laga atau durasi tidak valid');const days=p.days.slice().sort((a,b)=>a.date.localeCompare(b.date));const official=p.format?plan(p.format,p.teams.length,p.legs):null;if(official)ok(p.count===official.count,'FORMAT_INVALID');let pairs=[];if(official)pairs=roundRobin(p.teams.map(t=>t.id));else for(let i=0;i<p.teams.length;i++)for(let j=i+1;j<p.teams.length;j++)pairs.push([p.teams[i].id,p.teams[j].id]);const f=[];for(let i=0;i<p.count;i++){const ix=i%pairs.length,pair=pairs[ix],reverse=Math.floor(i/pairs.length)%2===1,dayIndex=official?Math.min(days.length-1,Math.floor(i*days.length/p.count)):i%days.length,d=days[dayIndex],slot=official?i-Math.ceil(dayIndex*p.count/days.length):Math.floor(i/days.length),start=minutes(d.time)+slot*p.duration;ok(start+p.duration<=1440,'Jadwal melewati tengah malam');f.push({id:p.id+'-F'+(i+1),date:d.date,time:fmt(start),home:pair[reverse?1:0],away:pair[reverse?0:1],status:'SCHEDULED',events:[],played:[],motm:null})}f.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));return {id:p.id,clubId:p.clubId,seasonId:p.seasonId||null,name:name(p.name),kind:p.kind,venue:name(p.venue),duration:p.duration,teams:copy(p.teams),fixtures:f,openMabar:false,...(official?{format:official.format,legs:official.legs}:{})}}
function teams(players,n){ok(int(n,2,8)&&players.length>=n,'Peserta kurang');ok(new Set(players.map(x=>x.id)).size===players.length,'Peserta ganda');const colors=['#db3030','#2864d8','#d9a500','#14804b','#9b4ccd','#e77925','#333333','#888888'];const ts=Array.from({length:n},(_,i)=>({id:'T'+(i+1),label:'Tim '+String.fromCharCode(65+i),color:colors[i],players:[]}));const pool=players.slice().sort((a,b)=>Number(b.position==='GK')-Number(a.position==='GK'));pool.forEach((m,i)=>ts[i%n].players.push(copy(m)));return ts}
function participants(c,f){return c.teams.filter(t=>[f.home,f.away].includes(t.id)).flatMap(t=>t.players.map(m=>({...((f.replacements||[]).find(r=>r.outId===m.id&&r.teamId===t.id)?.player||m),teamId:t.id})))}
function event(c,f,p){ok(c.fixtures.includes(f)&&f.status==='SCHEDULED','Laga tidak dapat diubah');ok(['GOAL','OWN_GOAL','SAVE'].includes(p.kind)&&typeof p.id==='string'&&p.id.length>=8,'Aktivitas tidak valid');const ps=participants(c,f),m=ps.find(x=>x.id===p.memberId),a=ps.find(x=>x.id===p.assistId);ok(m,'Pemain tidak terdaftar pada laga');ok(!p.assistId||(p.kind==='GOAL'&&a&&a.teamId===m.teamId&&a.id!==m.id),'Assist tidak valid');ok(p.minute==null||int(p.minute,0,c.duration),'Menit tidak valid');ok(typeof(p.note||'')==='string'&&(p.note||'').length<=180,'Catatan terlalu panjang');const e={id:p.id,kind:p.kind,memberId:m.id,teamId:m.teamId,assistId:p.assistId||null,minute:p.minute??null,note:p.note||''};const old=c.fixtures.flatMap(x=>x.events.map(y=>({f:x,e:y}))).find(x=>x.e.id===e.id);if(old){ok(old.f===f&&JSON.stringify(old.e)===JSON.stringify(e),'Permintaan ganda berbeda');return false}f.events.push(e);return true}
function score(f){let home=0,away=0;for(const e of f.events){if(!['GOAL','OWN_GOAL'].includes(e.kind))continue;const h=e.kind==='GOAL'?e.teamId===f.home:e.teamId===f.away;if(h)home++;else away++}return {home,away}}
function eligibleKeepers(c,f,played){
  const goals=score(f);
  return participants(c,f).filter(p=>p.position==='GK' && played.includes(p.id) &&
    (p.teamId===f.home ? goals.away===0 : goals.home===0));
}
function validCleanSheets(c,f,played,ids){
  if(!Array.isArray(ids)||ids.length>2||new Set(ids).size!==ids.length)return false;
  const eligible=eligibleKeepers(c,f,played).filter(p=>ids.includes(p.id));
  return eligible.length===ids.length && new Set(eligible.map(p=>p.teamId)).size===ids.length;
}
function finish(c,f,played,motm,keepers=[]){ok(c.fixtures.includes(f)&&f.status==='SCHEDULED','Laga sudah selesai');const ps=participants(c,f);ok(Array.isArray(played)&&played.length>=2&&new Set(played).size===played.length&&played.every(id=>ps.some(m=>m.id===id))&&[f.home,f.away].every(t=>ps.some(m=>m.teamId===t&&played.includes(m.id))),'Konfirmasi peserta kedua tim');ok(f.events.every(e=>played.includes(e.memberId)&&(!e.assistId||played.includes(e.assistId))&&(!e.incomingId||played.includes(e.incomingId)))&&(!motm||played.includes(motm)),'Aktivitas atau MOTM bukan peserta aktual');ok(validCleanSheets(c,f,played,keepers),'Kiper clean sheet harus bermain dan timnya tidak kebobolan');if(keepers.length)f.cleanSheets=keepers.slice();f.played=played.slice();f.motm=motm||null;f.status='FINISHED'}
function discipline(c,f){
 const dismissed=new Set(),secondYellowEvents=new Set(),yellow=new Map();
 if(!c.disciplinePolicy)return {dismissed,secondYellowEvents};
 for(const e of f.events){if(e.kind==='RED_CARD')dismissed.add(e.memberId);if(e.kind==='YELLOW_CARD'){const n=(yellow.get(e.memberId)||0)+1;yellow.set(e.memberId,n);if(c.disciplinePolicy.secondYellow&&n===2&&!dismissed.has(e.memberId)){dismissed.add(e.memberId);secondYellowEvents.add(e.id)}}}
 return {dismissed,secondYellowEvents};
}
function stats(cs,id,career=false){const out={main:0,goals:0,assists:0,saves:0,ownGoals:0,motm:0};if(!id)return out;for(const c of cs)for(const f of c.fixtures){if(f.status!=='FINISHED')continue;if(f.played.includes(id))out.main++;if(f.cleanSheets?.includes(id))out.cleanSheets=(out.cleanSheets||0)+1;if(f.motm===id)out.motm++;const second=discipline(c,f).secondYellowEvents;for(const e of f.events){if(e.memberId===id&&(e.kind!=='GOAL'||!career||f.careerCounting?.goals!==false)){const key=({GOAL:'goals',SAVE:'saves',OWN_GOAL:'ownGoals',ASSIST:'assists',YELLOW_CARD:'yellowCards',RED_CARD:'redCards',FOUL:'fouls'})[e.kind];if(key)out[key]=(out[key]||0)+1;if(second.has(e.id))out.secondYellowDismissals=(out.secondYellowDismissals||0)+1;}if(e.assistId===id&&(!career||f.careerCounting?.assists!==false))out.assists++}}return out}
function standings(c){const r=c.teams.map(t=>({id:t.id,label:t.label,main:0,gf:0,ga:0,win:0,draw:0,loss:0,points:0}));for(const f of c.fixtures.filter(x=>x.status==='FINISHED')){const a=r.find(x=>x.id===f.home),b=r.find(x=>x.id===f.away),v=score(f);a.main++;b.main++;a.gf+=v.home;a.ga+=v.away;b.gf+=v.away;b.ga+=v.home;if(v.home===v.away){a.draw++;b.draw++;a.points++;b.points++}else{const w=v.home>v.away?a:b,l=w===a?b:a;w.win++;l.loss++;w.points+=3}}return r.sort((a,b)=>b.points-a.points||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||a.label.localeCompare(b.label))}
// Canonical display stage; selecting a panel is not an operational transition.
function matchdayStage(day,competitions,today){
 if(day.archivedAt||day.status==='CANCELLED')return 'inactive';
 const locked=competitions.length>0;
 if(day.externalResult||locked&&competitions.every(c=>c.fixtures.length>0&&c.fixtures.every(f=>f.status==='FINISHED')))return 'results';
 if(locked)return 'play';
 if(!day.external&&day.date<today)return 'inactive';
 if(day.status==='CLOSED')return day.external?'play':'teams';
 return 'attendance';
}
// Display only: backend admission and finalization remain authoritative.
function seasonProgress(q,competitions,today){
 const total=competitions.reduce((n,c)=>n+c.fixtures.length,0),done=competitions.reduce((n,c)=>n+c.fixtures.filter(f=>f.status==='FINISHED').length,0);
 let stage,label;
 if(q.archivedAt){stage='archived';label='Diarsipkan'}
 else if(q.cancelledAt){stage='cancelled';label='Dibatalkan'}
 else if(competitions.length){if(total>0&&competitions.every(c=>c.fixtures.length>0)&&done===total){stage='results';label='Seluruh laga selesai'}else{stage='competition';label=done?'Kompetisi berjalan · '+done+'/'+total+' laga selesai':'Pertandingan disusun'}}
 else if(today>q.end){stage='expired';label='Periode season berakhir'}
 else if(!q.open){stage='closed';label='Pendaftaran ditutup'}
 else if(today<(q.registrationStart||'0000-00-00')){stage='upcoming';label='Pendaftaran belum dibuka'}
 else if(today>(q.registrationEnd||q.end)){stage='expired';label='Pendaftaran berakhir'}
 else if(q.entries.length>=q.cap){stage='full';label='Kuota peserta penuh'}
 else{stage='registration';label='Pendaftaran terbuka'}
 return {stage,label,total,done};
}
// Local factual projection only. Never grant access or execute a blocked skill.
function fixturePublication(c,f){
 if(!c.fixtures.includes(f)||!['SCHEDULED','FINISHED'].includes(f.status))return null;
 const home=c.teams.find(t=>t.id===f.home)?.label,away=c.teams.find(t=>t.id===f.away)?.label;
 if(!home||!away)return null;
 const final=f.status==='FINISHED',timerStarted=!!f.clock&&(Number.isFinite(f.clock.end)&&f.clock.end>0||Number.isFinite(f.clock.left)&&Number.isFinite(c.duration)&&c.duration>0&&f.clock.left>=0&&f.clock.left<c.duration*60000),started=timerStarted||f.events.length>0;
 const facts=[c.name,f.date+' · '+f.time+' WIB',c.venue,home+' vs '+away];
 const stage=final?'final':started?'temporary':'scheduled';
 let brief=null;
 if(final||started){const v=score(f);facts.push(home+' '+v.home+' : '+v.away+' '+away,final?'Hasil akhir':'Skor sementara');if(final)brief={task:'competition.report',input:{home,away,score:v.home+' : '+v.away,matchFacts:facts.join('\n')}}}
 else{facts.push('Terjadwal · hasil belum tercatat');brief={task:'competition.preview',input:{home,away,date:f.date,time:f.time,venue:c.venue,context:c.name}}}
 return {stage,facts:facts.join('\n'),brief};
}
const api={discipline,seasonProgress,fixturePublication,matchdayStage,season,enroll,teams,build,participants,event,score,eligibleKeepers,validCleanSheets,finish,stats,standings,plan,roundRobin,result};if(typeof module==='object'&&module.exports)module.exports=api;else root.GBCompetition=api})(globalThis);