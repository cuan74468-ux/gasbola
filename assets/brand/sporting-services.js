/* Local finished outputs, not a user-facing canvas editor. No network or mutation. */
(function(root){'use strict';
const need=v=>{if(!v)throw Error('SPORTING_OUTPUT_INVALID')};
const clean=(x,max=160)=>{need(typeof x==='string');const s=x.trim();need(s.length>0&&s.length<=max&&!/[\x00-\x1f\x7f]/.test(s));return s};
const optional=x=>typeof x==='string'&&x.trim()?clean(x):'';
const num=x=>{need(Number.isSafeInteger(x)&&x>=0&&x<=1000000);return x};
const date=x=>{need(typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x));const d=new Date(x+'T00:00:00Z');need(Number.isFinite(+d)&&d.toISOString().slice(0,10)===x);return x};
const when=(d,t)=>{need(typeof t==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t));return new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date(d)+'T00:00:00Z'))+' · '+t+' WIB'};
const make=(kind,id,title,owner,detail,rows,extra={})=>({kind,id,title,owner,detail,rows,...extra});
function player(m){need(m&&Array.isArray(m.stats)&&m.stats.length===6);return make('player-card','self','KARTU PEMAIN',clean(m.name),optional(m.identity),['Main','Gol','Assist','Save','Own goal','MOTM'].map((k,i)=>[k,String(num(m.stats[i]))]),{context:clean(m.scope),accent:'#1b6741'})}
function collect(kind,club,days,comps,today,score,eligible){
 need(['matchday','match-result','mabar'].includes(kind));const out=[],c=clean(club.name),accent=/^#[0-9a-f]{6}$/i.test(club.color)?club.color:'#1b6741',now=date(today),byId=new Map(days.filter(d=>d.clubId===club.id).map(d=>[d.id,d]));
 const add=fn=>{try{out.push(fn())}catch{/* incomplete facts are not eligible */}};
 for(const d of byId.values()){
  if(d.archivedAt||d.status==='CANCELLED')continue;
  const ext={date:d.date,time:d.time,accent,context:'LAGA EKSTERNAL'};
  if(kind==='mabar'){if(d.status==='OPEN'&&d.openGuest===true&&eligible(d)&&d.date>=now&&!d.externalResult)add(()=>{need(num(d.guestCap)>0);return make(kind,'day:'+clean(d.id),'OPEN MABAR',c,when(d.date,d.time),[['Lokasi',clean(d.venue)],['Biaya',clean(d.guestCost)],['Kuota tamu',d.guestCap+' orang (total)'],['Pendaftaran','Ajukan lewat GASBOLA · persetujuan pengurus']],{...ext,context:'KEGIATAN TERBUKA'})});continue}
  if(!d.external?.opponent)continue;
  if(kind==='matchday'&&['OPEN','CLOSED'].includes(d.status)&&d.date>=now&&!d.externalResult)add(()=>make(kind,'day:'+clean(d.id),'MATCHDAY',c,when(d.date,d.time),[['Lokasi',clean(d.venue)]],{...ext,home:c,away:clean(d.external.opponent),marker:'VS'}));
  if(kind==='match-result'&&d.externalResult)add(()=>make(kind,'day:'+clean(d.id),'HASIL AKHIR',c,when(d.date,d.time),[['Lokasi',optional(d.venue)||'Tidak tercatat']],{...ext,home:c,away:clean(d.external.opponent),marker:num(d.externalResult.scoreFor)+' : '+num(d.externalResult.scoreAgainst)}));
 }
 if(kind!=='mabar')for(const comp of comps){
  if(comp.clubId!==club.id||!Array.isArray(comp.fixtures)||!Array.isArray(comp.teams))continue;
  const d=byId.get(comp.dayId);if(d?.archivedAt||d?.status==='CANCELLED'||comp.dayId&&!d)continue;
  for(const f of comp.fixtures){
   const planned=kind==='matchday';
   if(planned?f.status!=='SCHEDULED'||f.date<now||!Array.isArray(f.events)||f.events.length>0||f.clock&&(f.clock.end!==0||f.clock.left!==comp.duration*60000):f.status!=='FINISHED')continue;
   add(()=>{const home=clean(comp.teams.find(t=>t.id===f.home)?.label),away=clean(comp.teams.find(t=>t.id===f.away)?.label),marker=planned?'VS':score(f);need(f.home!==f.away&&(planned||/^\d+ : \d+$/.test(marker)));const venue=optional(d?.venue||f.venue||comp.venue||'');return make(kind,'fixture:'+clean(comp.id)+':'+clean(f.id),planned?'MATCHDAY':'HASIL AKHIR',c,when(f.date,f.time),[['Kompetisi',clean(comp.name)],...(venue?[['Lokasi',venue]]:[])],{home,away,marker,date:f.date,time:f.time,accent,context:'PERTANDINGAN INTERNAL'})})
  }
 }
 const ids=new Set();return out.filter(x=>{if(ids.has(x.id))return false;ids.add(x.id);return true}).sort((a,b)=>kind==='match-result'?(b.date+b.time).localeCompare(a.date+a.time):(a.date+a.time).localeCompare(b.date+b.time));
}
function advanced(kind,club,days,comps,{score,rank,participants,today}){
 need(['lineup','motm','standings'].includes(kind));const out=[],owner=clean(club.name),accent=/^#[0-9a-f]{6}$/i.test(club.color)?club.color:'#1b6741',now=date(today);
 const byId=new Map(days.filter(d=>d.clubId===club.id).map(d=>[d.id,d]));
 const add=fn=>{try{out.push(fn())}catch{/* No inferred starter, award or ranking. */}};
 for(const c of comps){
  if(c.clubId!==club.id||!Array.isArray(c.fixtures)||!Array.isArray(c.teams))continue;
  const d=byId.get(c.dayId);if(d?.archivedAt||d?.status==='CANCELLED'||c.dayId&&!d)continue;
  if(kind==='standings'){
   if(!c.format||c.format==='FRIENDLY'||!c.fixtures.some(f=>f.status==='FINISHED'))continue;
   add(()=>{const rows=rank(c);need(Array.isArray(rows)&&rows.length>=2&&rows.length<=8&&rows.length===c.teams.length&&new Set(rows.map(x=>x.id)).size===rows.length&&rows.every(x=>c.teams.some(t=>t.id===x.id)&&Number.isSafeInteger(x.sportingRank)&&x.sportingRank>=1&&x.sportingRank<=rows.length));const table=rows.map(x=>[String(x.sportingRank),clean(x.label),String(num(x.main)),String(num(x.win)),String(num(x.draw)),String(num(x.loss)),String(num(x.gf))+'–'+String(num(x.ga)),String(num(x.points))]);const done=c.fixtures.filter(f=>f.status==='FINISHED').length;return make(kind,'comp:'+clean(c.id),'KLASEMEN',owner,clean(c.name),[['Laga final',done+' / '+c.fixtures.length],['Aturan','Poin 3/1/0 · SG · gol memasukkan']],{accent,context:'KOMPETISI RESMI',table,headers:['#','Tim','Main','M','S','K','GM–GK','Poin']})});continue
  }
  for(const f of c.fixtures){
   const home=c.teams.find(t=>t.id===f.home),away=c.teams.find(t=>t.id===f.away);if(!home||!away||home.id===away.id)continue;
   const base=()=>({accent,context:'PERTANDINGAN INTERNAL',date:f.date,time:f.time,home:clean(home.label),away:clean(away.label)});
   if(kind==='lineup'){
    const line=f.startingLineup;
    if(!line||!Array.isArray(f.fixtureLineup)||!['SCHEDULED','FINISHED'].includes(f.status)||f.status==='SCHEDULED'&&f.date<now&&!f.lineupLockedAt)continue;
    // Historical lineups are admitted only if the original stored starters can be resolved exactly.
    for(const [team,ids] of [[home,line.home],[away,line.away]])add(()=>{
     need(Number.isSafeInteger(line.size)&&line.size>=1&&line.size<=11&&Array.isArray(ids)&&ids.length===line.size&&new Set(ids).size===ids.length);
     const starters=ids.map(id=>{const matches=f.fixtureLineup.filter(p=>p.id===id&&p.teamId===team.id);need(matches.length===1);const p=matches[0];return [clean(p.name),optional(p.position)||'—']});
     const b=base();return make(kind,'fixture:'+clean(c.id)+':'+clean(f.id)+':'+clean(team.id),'STARTING LINEUP',owner,when(f.date,f.time),[['Tim',clean(team.label)],['Status',f.lineupLockedAt?'Starter terkunci saat kickoff':'Starter tersimpan · belum terkunci']],{...b,marker:'VS',table:starters.map(([name,pos],i)=>[String(i+1),name,pos]),headers:['#','Pemain','Posisi'],selectionLabel:team.label+' · '+home.label+' vs '+away.label})
    });
   }else if(f.status==='FINISHED'&&f.motm&&Array.isArray(f.played)&&f.played.includes(f.motm))add(()=>{
    const matches=participants(c,f).filter(p=>p.id===f.motm&&[home.id,away.id].includes(p.teamId));need(matches.length===1);const p=matches[0],b=base(),marker=score(f);need(/^\d+ : \d+$/.test(marker));return make(kind,'fixture:'+clean(c.id)+':'+clean(f.id),'MAN OF THE MATCH',owner,when(f.date,f.time),[['Penghargaan',clean(p.name)],['Tim',clean(c.teams.find(t=>t.id===p.teamId)?.label)]],{...b,marker,selectionLabel:p.name+' · '+home.label+' vs '+away.label})
   });
  }
 }
 if(kind==='motm')for(const d of byId.values()){
  const x=d.externalResult;if(d.archivedAt||d.status==='CANCELLED'||!x?.motm||!Array.isArray(x.players)||!d.external?.opponent)continue;
  add(()=>{const p=x.players.filter(p=>p.id===x.motm);need(p.length===1);const name=clean(p[0].name);return make(kind,'day:'+clean(d.id),'MAN OF THE MATCH',owner,when(d.date,d.time),[['Penghargaan',name],['Tim',owner]],{accent,context:'LAGA EKSTERNAL',home:owner,away:clean(d.external.opponent),marker:num(x.scoreFor)+' : '+num(x.scoreAgainst),date:d.date,time:d.time,selectionLabel:name+' · '+owner+' vs '+d.external.opponent})});
 }
 const ids=new Set();return out.filter(x=>{if(ids.has(x.id))return false;ids.add(x.id);return true}).sort((a,b)=>kind==='standings'?a.detail.localeCompare(b.detail):kind==='motm'?(b.date+b.time).localeCompare(a.date+a.time):(a.date+a.time).localeCompare(b.date+b.time));
}
function recruitment(club,snapshot){
 if(!snapshot||snapshot.demo||snapshot.club?.name!==club.name||!Number.isSafeInteger(snapshot.available)||snapshot.available<=0||!['OPEN','INVITE'].includes(snapshot.club.admission))return [];
 const c=snapshot.club,owner=clean(club.name),open=c.admission==='OPEN',accent=/^#[0-9a-f]{6}$/i.test(club.color)?club.color:'#1b6741';
 const rows=[['Homebase',optional(c.venue)||'Belum dicantumkan'],['Slot anggota',String(num(snapshot.available))],['Pendaftaran',open?'Cari klub di GASBOLA':'Hubungi pengurus untuk undangan'],['Ketentuan','Pengajuan ditinjau pengurus']];
 return [make('recruitment','club:'+clean(club.id),open?'REKRUTMEN PEMAIN':'KEANGGOTAAN UNDANGAN',owner,[({FOOTBALL:'Sepak bola',FUTSAL:'Futsal',MINI_SOCCER:'Mini soccer'})[c.sport]||clean(c.sport),optional(c.city)].filter(Boolean).join(' · '),rows,{accent,context:'PENGEMBANGAN KLUB'})];
}
// Only roster introductions: no inference of transfer date, debut, or achievement.
function announcement(club,members){
 need(Array.isArray(members));const owner=clean(club.name),accent=/^#[0-9a-f]{6}$/i.test(club.color)?club.color:'#1b6741',out=[],ids=new Set();
 for(const m of members){if(m.clubId!==club.id||m.status!=='APPROVED'||ids.has(m.id))continue;
  try{const name=clean(m.name),position=optional(m.position);need(typeof m.id==='string'&&m.id.length>0);const rows=[['Pemain',name],...(position?[['Posisi',position]]:[]),...(Number.isSafeInteger(m.jersey)&&m.jersey>=1&&m.jersey<=99?[['Nomor punggung',String(m.jersey)]]:[]),['Status','Tercatat sebagai anggota aktif']];
   out.push(make('player-announcement','member:'+clean(m.id),'PERKENALAN PEMAIN',owner,'Skuad klub',rows,{accent,context:'IDENTITAS SKUAD',selectionLabel:name}));ids.add(m.id)
  }catch{/* No invented or incomplete identity. */}
 }
 return out.sort((a,b)=>a.selectionLabel.localeCompare(b.selectionLabel,'id'));
}
function caption(m){return [m.title,m.owner,m.context,m.home?m.home+' '+m.marker+' '+m.away:'',m.detail,...m.rows.map(([k,v])=>k+': '+v),...(m.table?[m.headers.join(' | '),...m.table.map(r=>r.join(' | '))]:[])].filter(Boolean).join('\n')}
function paint(canvas,m,image=null,background=null,practice=false){
 canvas.width=1080;canvas.height=1350;const g=canvas.getContext('2d');need(g);g.textBaseline='middle';
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const txt=(t,x,y,w,size,weight=600,c='#f3f7f3')=>{g.fillStyle=c;g.font=weight+' '+size+'px system-ui,sans-serif';while(size>23&&g.measureText(t).width>w)g.font=weight+' '+(--size)+'px system-ui,sans-serif';g.fillText(t,x,y,w)};
 const pic=(x,y,w,h)=>{if(image){const k=Math.min(w/image.naturalWidth,h/image.naturalHeight);g.drawImage(image,x+(w-image.naturalWidth*k)/2,y+(h-image.naturalHeight*k)/2,image.naturalWidth*k,image.naturalHeight*k)}};
 rect(0,0,1080,1350,'#0b1812');
 if(background){
  need(['matchday','match-result'].includes(m.kind)&&background.naturalWidth>0&&background.naturalHeight>0&&background.naturalWidth*5===background.naturalHeight*4);
  g.drawImage(background,0,0,1080,1350);rect(0,0,1080,1350,'rgba(5,17,14,.67)');
 }
 rect(0,0,18,1350,m.accent);rect(65,65,950,7,m.accent);
 txt('GASBOLA / '+m.context,65,120,950,28,700,'#b6c5b9');txt(m.title,65,225,950,92,900);
 if(m.table){
  txt(m.owner,65,320,950,50,800);txt(m.detail,65,385,950,35,500,'#c1cdc4');
  const isLineup=m.kind==='lineup',head=isLineup?[42,700,160]:[48,340,84,66,66,66,120,112],xs=[];let left=70;for(const w of head){xs.push(left);left+=w}const rowH=isLineup?48:66;
  const headerY=470;rect(65,headerY-29,950,58,'#344a3c');m.headers.forEach((v,i)=>txt(v,xs[i]+4,headerY,head[i]-8,isLineup?30:24,700));
  m.table.forEach((row,j)=>{const y=headerY+rowH*(j+1);rect(65,y-rowH/2,950,rowH-3,j%2?'#192c22':'#22392b');row.forEach((v,i)=>txt(v,xs[i]+4,y,head[i]-8,isLineup?32:26,i===1?700:500))});
  m.rows.forEach(([k,v],i)=>{const y=1100+i*48;txt(k+': '+v,65,y,950,30,600,'#c1cdc4')});
 }else if(m.kind==='player-card'){
  rect(65,315,950,380,'#192c22');pic(90,335,340,340);txt(m.owner,image?460:95,460,image?520:875,64,800);txt(m.detail,image?460:95,545,image?520:875,37,500,'#d1dbd3');
  m.rows.forEach(([k,v],i)=>{const x=65+(i%3)*325,y=735+Math.floor(i/3)*205;rect(x,y,300,180,'#192c22');txt(v,x+24,y+65,252,66,800);txt(k,x+24,y+132,252,32,500,'#becac1')});
 }else{
  if(image){rect(65,298,136,136,'#f0f4ef');pic(75,308,116,116)}
  txt(m.owner,image?225:65,365,image?790:950,55,800);txt(m.detail,65,466,950,38,500,'#c1cdc4');
  if(m.home){rect(65,535,950,330,'#192c22');txt(m.home,98,600,875,55,750);txt(m.marker,98,700,875,93,900,'#d9f76b');txt(m.away,98,800,875,55,750)}
  m.rows.forEach(([k,v],i)=>{const y=(m.home?910:555)+i*(m.home?125:145);txt(k.toUpperCase(),65,y,950,27,500,'#adbfaf');txt(v,65,y+49,950,46,650)});
 }
 rect(65,1223,950,3,'#344a3c');txt(practice?'GASBOLA · LATIHAN · DATA FIKTIF':'GASBOLA · Data tercatat · Tinjau sebelum dibagikan',65,1272,950,27,500,'#b6c5b9');return canvas;
}
function mount({root:host,rows,current,fresh,photo,share,practice=false,initialBackground=null}){
 host.replaceChildren();host.classList.add('gb-sporting-service');const el=(tag,t,parent=host)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;parent.append(n);return n};
 el('p','Pilih data resmi untuk membuat materi siap ditinjau, tanpa editor manual atau kredit AI.');if(rows.some(m=>m.kind==='player-announcement'))el('p','Perkenalan skuad, bukan pengumuman transfer atau prestasi baru. Pastikan pemain memberi izin publikasi identitas. Foto anggota privat tidak digunakan.');
 if(!rows.length){el('p','Belum ada data yang memenuhi syarat. Lengkapi data pada modul asal.');return}
 const label=el('label','Pilih data'),select=el('select',undefined,label);for(const m of rows){const o=el('option',m.selectionLabel?m.selectionLabel+' · '+m.detail:m.home?m.home+' '+m.marker+' '+m.away+' · '+m.detail:m.owner+' · '+m.detail,select);o.value=m.id}
 let usePhoto=null;if(photo&&!rows.some(m=>m.table)){const l=el('label',rows.some(m=>m.kind==='player-announcement')?'Sertakan logo klub berizin (bukan foto pemain)':'Sertakan foto profil atau logo klub tersimpan (jika berizin)');usePhoto=el('input',undefined,l);usePhoto.type='checkbox'}
 let bg=null,permission=null,chosen=initialBackground;
 if(rows.every(r=>['matchday','match-result'].includes(r.kind))&&root.GBAIProduction?.reviewImage){
  const l=el('label','Latar 4:5 tanpa tulisan (opsional, dari perangkat)');
  bg=el('input',undefined,l);bg.type='file';bg.accept='image/png,image/jpeg,image/webp';
  const allowed=el('label','Saya berhak memakai latar ini dan sudah memeriksa isinya.');
  permission=el('input',undefined,allowed);permission.type='checkbox';allowed.hidden=!chosen;
  bg.onchange=()=>{chosen=bg.files[0]||null;allowed.hidden=!chosen;permission.checked=false;clear()};
  permission.onchange=()=>clear();
  const remove=el('button','Hapus latar');remove.type='button';remove.onclick=()=>{bg.value='';bg.onchange()};
 }
 const status=el('p');status.setAttribute('role','status');const preview=el('section'),actions=el('div');let revision=0,busy=false;
 const active=()=>current()&&host.isConnected;
 const clear=()=>{revision++;preview.replaceChildren();actions.replaceChildren();status.textContent='Buat ulang pratinjau setelah mengubah pilihan.'};
 select.onchange=clear;if(usePhoto)usePhoto.onchange=clear;
 const create=el('button','Buat pratinjau');create.type='button';
 create.onclick=async()=>{if(!active()||busy)return;clear();const seq=revision,id=select.value;busy=true;create.disabled=select.disabled=true;if(usePhoto)usePhoto.disabled=true;
  try{const m=fresh(id);need(m);const key=JSON.stringify(m);let image=null;
   if(usePhoto?.checked){const jpeg=await photo();need(typeof jpeg==='string'&&jpeg.length<=53336&&/^[A-Za-z0-9+/]+={0,2}$/.test(jpeg));image=new Image();image.src='data:image/jpeg;base64,'+jpeg;await image.decode();need(image.naturalWidth>0&&image.naturalHeight>0)}
   if(!active()||seq!==revision)return;need(JSON.stringify(fresh(id))===key);
   let background=null;
   if(chosen){
    if(!permission?.checked){status.textContent='Setujui izin latar atau pilih Hapus latar.';return}
    const {file:clean}=await root.GBAIProduction.reviewImage(chosen,'poster'),u=URL.createObjectURL(clean);
    try{background=new Image();background.src=u;await background.decode()}finally{URL.revokeObjectURL(u)}
    if(!active()||seq!==revision||!permission.checked)return;
    need(JSON.stringify(fresh(id))===key);
   }
   const canvas=paint(document.createElement('canvas'),m,image,background,practice);canvas.setAttribute('role','img');canvas.setAttribute('aria-label',caption(m));
   const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('ENCODE_FAILED')),'image/png'));if(!active()||seq!==revision)return;need(JSON.stringify(fresh(id))===key);
   preview.append(canvas);const filename=(practice?'latihan-gasbola-':'gasbola-')+m.kind+'.png',file=new File([blob],filename,{type:'image/png'});
   const valid=()=>{try{return active()&&seq===revision&&JSON.stringify(fresh(id))===key}catch{return false}};
   const download=()=>{if(!valid()||!check.checked)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}};
   const l=el('label',m.kind==='player-announcement'?'Saya telah mendapat izin pemain untuk publikasi identitasnya dan memeriksa materi.':'Saya sudah memeriksa data dan berhak membagikan materi ini.',actions),check=el('input',undefined,l);check.type='checkbox';const output=el('div',undefined,actions);
   check.onchange=()=>{output.replaceChildren();if(!check.checked)return;if(!valid()){check.checked=false;status.textContent='Data berubah. Buat ulang pratinjau.';return}if(!practice&&typeof share==='function')share(output,{text:caption(m),title:m.title,file,active:()=>check.checked&&valid(),download});else{const b=el('button','Unduh PNG',output);b.type='button';b.onclick=()=>{if(check.checked&&valid())download();else{clear();status.textContent='Data berubah. Buat ulang pratinjau.'}}}};
   status.textContent='Pratinjau PNG siap ditinjau. Tidak ada publikasi otomatis.'+(image?'':' Foto/logo tidak disertakan.');
  }catch{if(active()&&seq===revision){preview.replaceChildren();actions.replaceChildren();status.textContent='Materi belum dapat dibuat. Periksa data, ukuran latar 4:5 dan izin foto atau logo.'}}finally{busy=false;if(active()){create.disabled=select.disabled=false;if(usePhoto)usePhoto.disabled=false}}
 };
}
const api=Object.freeze({player,collect,advanced,recruitment,announcement,caption,paint,mount});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBSportingServices=api;
})(typeof globalThis!=='undefined'?globalThis:this);
