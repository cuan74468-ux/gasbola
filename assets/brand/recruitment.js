/* Recruitment material uses only selected, owner-reviewed club plans. No player IDs, private invites, ledger, or fabricated results. */
(function(root){'use strict';
function snapshot(state,clubId,today){
 const club=state.clubs.find(c=>c.id===clubId&&c.status==='APPROVED'),member=state.myMemberships.find(m=>m.clubId===clubId&&m.status==='APPROVED'&&m.role==='OWNER');
 if(!club||!member)throw Error('FORBIDDEN');
 const days=state.days.filter(d=>d.clubId===clubId&&!d.archivedAt&&d.status==='OPEN'&&d.date>=today).slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 const seasons=state.seasons.filter(q=>q.clubId===clubId&&q.open&&q.end>=today&&(q.registrationEnd||q.end)>=today).slice().sort((a,b)=>a.start.localeCompare(b.start));
 const active=state.members.filter(m=>m.clubId===clubId&&m.status==='APPROVED').length,cap=club.settings?.memberCap??100;
 return {club:{name:club.name,city:club.city,venue:club.venue,sport:club.sport,caption:club.caption||'',admission:club.settings?.admission||'OPEN',cap},active,available:Math.max(0,cap-active),demo:state.demo===true,days:days.map(d=>({id:d.id,date:d.date,time:d.time,venue:d.venue,capacity:d.capacity??100,goalkeeperCap:d.goalkeeperCap,playerFee:d.playerFee,goalkeeperFee:d.goalkeeperFee,plan:d.agendaPlan?{n:d.agendaPlan.n,count:d.agendaPlan.count,duration:d.agendaPlan.duration,format:d.agendaPlan.format}:null})),seasons:seasons.map(q=>({id:q.id,name:q.name,start:q.start,end:q.end,registrationStart:q.registrationStart,registrationEnd:q.registrationEnd,cap:q.cap,goalkeeperCap:q.goalkeeperCap,plan:q.leaguePlan?{n:q.leaguePlan.n,count:q.leaguePlan.count,duration:q.leaguePlan.duration,days:q.leaguePlan.days.map(d=>({date:d.date,time:d.time}))}:null}))};
}
const money=n=>'Rp'+Number(n).toLocaleString('id-ID');
function caption(m,{seasonId='',dayId='',identity=true}={}){
 const c=m.club,sp=({FUTSAL:'Futsal',MINI_SOCCER:'Mini soccer',FOOTBALL:'Sepak bola'})[c.sport]||c.sport,day=m.days.find(x=>x.id===dayId),q=m.seasons.find(x=>x.id===seasonId),open=c.admission==='OPEN'&&m.available>0;
 const a=[c.name,sp+' · '+c.city,'Homebase: '+c.venue];
 if(identity&&c.caption)a.push(c.caption);
 if(open)a.push('Rekrutmen pemain dibuka · '+m.available+' slot keanggotaan. Pengajuan ditinjau pengurus.');
 else if(c.admission==='INVITE'&&m.available>0)a.push('Keanggotaan melalui undangan pengurus.');
 else a.push('Pendaftaran anggota baru belum tersedia.');
 if(q){a.push('Rencana season: '+q.name+' ('+q.start+' — '+q.end+')','Kuota season: '+q.cap+(q.goalkeeperCap!=null?' · Kiper '+q.goalkeeperCap:'')+' pemain');if(q.registrationStart||q.registrationEnd)a.push('Pendaftaran season: '+(q.registrationStart||q.start)+' — '+(q.registrationEnd||q.end));if(q.plan)a.push('Rencana: '+q.plan.n+' tim · '+q.plan.count+' laga · '+q.plan.duration+' menit/laga',...q.plan.days.slice(0,5).map(d=>d.date+' · '+d.time+' WIB'),...(q.plan.days.length>5?['+ '+(q.plan.days.length-5)+' hari lain']:[]))}
 if(day){a.push('Agenda: '+day.date+' · '+day.time+' WIB','Lapangan: '+day.venue,'Kuota agenda: '+day.capacity+(day.goalkeeperCap!=null?' · Kiper '+day.goalkeeperCap:''));if(day.plan)a.push('Rencana: '+day.plan.n+' tim · '+day.plan.count+' laga · '+day.plan.duration+' menit/laga');if(day.playerFee!=null)a.push('Biaya kegiatan: pemain '+money(day.playerFee)+' · kiper '+money(day.goalkeeperFee??day.playerFee))}
 if(q||day)a.push('Rencana kegiatan; susunan pemain dan hasil belum ditetapkan.');
 if(!m.demo&&open)a.push('Masuk gratis ke GASBOLA, pilih Cari tim, lalu cari nama klub ini.','https://cuan74468-ux.github.io/gasbola/auth.html');
 return a.join('\n');
}
// Only public admission facts may be prefixed to a locked AI brief.
function admissionSummary(m){
 const mode=m.club.admission;
 const ready=m.available>0&&(mode==='OPEN'||mode==='INVITE');
 return {ready,label:mode==='CLOSED'?'Pendaftaran ditutup':!ready?'Pendaftaran belum tersedia':mode==='INVITE'?'Hanya melalui undangan':'Pendaftaran terbuka',description:ready?m.available+' slot keanggotaan · Pengajuan ditinjau pengurus.':'Tidak menerima pengajuan baru saat ini.'};
}
function aiBrief(m){
 if(m.demo||!admissionSummary(m).ready)return null;
 const name=String(m.club.name||'').slice(0,160);
 return {positions:'',criteria:'Pengajuan anggota ditinjau pengurus; posisi dan kriteria spesifik harus diisi oleh pengurus.',registration:m.club.admission==='OPEN'?'Cari klub '+name+' di GASBOLA; pengajuan wajib ditinjau pengurus.':'Hubungi pengurus klub '+name+' untuk undangan; pengajuan wajib ditinjau pengurus.'};
}
const api={snapshot,caption,admissionSummary,aiBrief};if(typeof module==='object'&&module.exports)module.exports=api;else root.GBRecruit=api;
})(globalThis);