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
function caption(m){return [m.title,m.owner,m.context,m.home?m.home+' '+m.marker+' '+m.away:'',m.detail,...m.rows.map(([k,v])=>k+': '+v)].filter(Boolean).join('\n')}
function paint(canvas,m,image=null){
 canvas.width=1080;canvas.height=1350;const g=canvas.getContext('2d');need(g);g.textBaseline='middle';
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const txt=(t,x,y,w,size,weight=600,c='#f3f7f3')=>{g.fillStyle=c;g.font=weight+' '+size+'px system-ui,sans-serif';while(size>23&&g.measureText(t).width>w)g.font=weight+' '+(--size)+'px system-ui,sans-serif';g.fillText(t,x,y,w)};
 const pic=(x,y,w,h)=>{if(image){const k=Math.min(w/image.naturalWidth,h/image.naturalHeight);g.drawImage(image,x+(w-image.naturalWidth*k)/2,y+(h-image.naturalHeight*k)/2,image.naturalWidth*k,image.naturalHeight*k)}};
 rect(0,0,1080,1350,'#0b1812');rect(0,0,18,1350,m.accent);rect(65,65,950,7,m.accent);
 txt('GASBOLA / '+m.context,65,120,950,28,700,'#b6c5b9');txt(m.title,65,225,950,92,900);
 if(m.kind==='player-card'){
  rect(65,315,950,380,'#192c22');pic(90,335,340,340);txt(m.owner,image?460:95,460,image?520:875,64,800);txt(m.detail,image?460:95,545,image?520:875,37,500,'#d1dbd3');
  m.rows.forEach(([k,v],i)=>{const x=65+(i%3)*325,y=735+Math.floor(i/3)*205;rect(x,y,300,180,'#192c22');txt(v,x+24,y+65,252,66,800);txt(k,x+24,y+132,252,32,500,'#becac1')});
 }else{
  if(image){rect(65,298,136,136,'#f0f4ef');pic(75,308,116,116)}
  txt(m.owner,image?225:65,365,image?790:950,55,800);txt(m.detail,65,466,950,38,500,'#c1cdc4');
  if(m.home){rect(65,535,950,330,'#192c22');txt(m.home,98,600,875,55,750);txt(m.marker,98,700,875,93,900,'#d9f76b');txt(m.away,98,800,875,55,750)}
  m.rows.forEach(([k,v],i)=>{const y=(m.home?910:555)+i*(m.home?125:145);txt(k.toUpperCase(),65,y,950,27,500,'#adbfaf');txt(v,65,y+49,950,46,650)});
 }
 rect(65,1223,950,3,'#344a3c');txt('GASBOLA · Data tercatat · Tinjau sebelum dibagikan',65,1272,950,27,500,'#b6c5b9');return canvas;
}
function mount({root:host,rows,current,fresh,photo,share}){
 host.replaceChildren();host.classList.add('gb-sporting-service');const el=(tag,t,parent=host)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;parent.append(n);return n};
 el('p','Pilih data resmi untuk membuat materi siap ditinjau, tanpa editor manual atau kredit AI.');
 if(!rows.length){el('p','Belum ada data yang memenuhi syarat. Lengkapi data pada modul asal.');return}
 const label=el('label','Pilih data'),select=el('select',undefined,label);for(const m of rows){const o=el('option',m.home?m.home+' '+m.marker+' '+m.away+' · '+m.detail:m.owner+' · '+m.detail,select);o.value=m.id}
 let usePhoto=null;if(photo){const l=el('label','Sertakan foto profil atau logo klub tersimpan (jika berizin)');usePhoto=el('input',undefined,l);usePhoto.type='checkbox'}
 const status=el('p');status.setAttribute('role','status');const preview=el('section'),actions=el('div');let revision=0,busy=false;
 const active=()=>current()&&host.isConnected;
 const clear=()=>{revision++;preview.replaceChildren();actions.replaceChildren();status.textContent='Buat ulang pratinjau setelah mengubah pilihan.'};
 select.onchange=clear;if(usePhoto)usePhoto.onchange=clear;
 const create=el('button','Buat pratinjau');create.type='button';
 create.onclick=async()=>{if(!active()||busy)return;clear();const seq=revision,id=select.value;busy=true;create.disabled=select.disabled=true;if(usePhoto)usePhoto.disabled=true;
  try{const m=fresh(id);need(m);const key=JSON.stringify(m);let image=null;
   if(usePhoto?.checked){const jpeg=await photo();need(typeof jpeg==='string'&&jpeg.length<=53336&&/^[A-Za-z0-9+/]+={0,2}$/.test(jpeg));image=new Image();image.src='data:image/jpeg;base64,'+jpeg;await image.decode();need(image.naturalWidth>0&&image.naturalHeight>0)}
   if(!active()||seq!==revision)return;need(JSON.stringify(fresh(id))===key);
   const canvas=paint(document.createElement('canvas'),m,image);canvas.setAttribute('role','img');canvas.setAttribute('aria-label',caption(m));preview.append(canvas);
   const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('ENCODE_FAILED')),'image/png'));if(!active()||seq!==revision)return;need(JSON.stringify(fresh(id))===key);
   const filename='gasbola-'+m.kind+'.png',file=new File([blob],filename,{type:'image/png'});
   const valid=()=>{try{return active()&&seq===revision&&JSON.stringify(fresh(id))===key}catch{return false}};
   const download=()=>{if(!valid())return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}};
   const l=el('label','Saya sudah memeriksa data dan berhak membagikan materi ini.',actions),check=el('input',undefined,l);check.type='checkbox';const output=el('div',undefined,actions);
   check.onchange=()=>{output.replaceChildren();if(!check.checked||!valid())return;if(typeof share==='function')share(output,{text:caption(m),title:m.title,file,active:()=>check.checked&&valid(),download});else{const b=el('button','Unduh PNG',output);b.type='button';b.onclick=()=>{if(check.checked&&valid())download()}}};
   status.textContent='Pratinjau PNG siap ditinjau. Tidak ada publikasi otomatis.'+(image?'':' Foto/logo tidak disertakan.');
  }catch{if(active()&&seq===revision){preview.replaceChildren();actions.replaceChildren();status.textContent='Materi belum dapat dibuat. Periksa data atau nonaktifkan pilihan foto/logo.'}}finally{busy=false;if(active()){create.disabled=select.disabled=false;if(usePhoto)usePhoto.disabled=false}}
 };
}
const api=Object.freeze({player,collect,caption,paint,mount});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBSportingServices=api;
})(typeof globalThis!=='undefined'?globalThis:this);
