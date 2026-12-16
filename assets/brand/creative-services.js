/* Outcome contracts for the canonical Creative Services reconstruction.
 * Discovery only: no provider, storage, credit, or production authorization. */
(function(root){'use strict';
const phases=Object.freeze(['BUILD','MANAGE','GROW']);
const services=Object.freeze([["club-logo","BUILD","CLUB","Logo klub","PNG transparan dan versi profil","Nama klub, warna, simbol, referensi berizin","Profil klub","identity.logo"],["jersey","BUILD","CLUB","Desain jersey","Konsep depan dan belakang konsisten, dua kartu katalog 4:5","Logo klub, sponsor opsional, referensi desain, warna, kerah dan lengan","Jersey utama / cadangan","identity.jersey"],["club-cover","BUILD","CLUB","Banner klub","Banner berlogo sesuai ukuran profil dan kanal sosial","Identitas klub, logo, foto berizin","Profil klub",null],["branding-kit","BUILD","CLUB","Paket branding klub","Logo, banner, palet, tipografi dan pedoman identitas konsisten","Identitas, filosofi, warna dan referensi berizin","Profil klub / aset","identity.brandGuide"],["club-profile","BUILD","CLUB","Profil & filosofi klub","Profil profesional siap ditinjau","Biodata klub, visi, sejarah terverifikasi","Profil klub","identity.bio"],["player-photo","BUILD","SELF","Foto pemain profesional","Foto profil olahraga dengan identitas subjek terjaga","Foto pribadi berizin dan pilihan nuansa","Profil pemain","identity.photo"],["player-bio","BUILD","SELF","Biodata pemain","Biodata dan headline olahraga siap digunakan","Identitas, posisi, riwayat yang disetujui","Profil pemain","identity.playerBio"],["player-card","BUILD","SELF","Kartu pemain","Kartu foto dan statistik resmi yang terbaca","Foto berizin, identitas, statistik canonical","Profil pemain",null],["player-announcement","BUILD","CLUB","Pengumuman pemain","Poster kedatangan atau pencapaian terverifikasi","Peristiwa resmi, nama dan foto berizin","Skuad / publikasi",null],["member-guide","BUILD","CLUB","Panduan anggota baru","Panduan aktivitas, aturan dan prosedur anggota","Aturan dan agenda klub yang berlaku","Anggota","recruitment.onboarding"],["matchday","MANAGE","CLUB","Poster Matchday","Poster siap bagikan dengan lawan, waktu dan lokasi resmi","Fixture resmi, logo kedua tim berizin","Jadwal",null],["match-result","MANAGE","CLUB","Poster hasil pertandingan","Poster skor final dengan identitas kedua tim","Hasil final resmi, logo berizin","Hasil pertandingan",null],["lineup","MANAGE","CLUB","Starting Lineup","Visual formasi dan susunan pemain resmi","Formasi dan pemain yang ditetapkan","Match Center",null],["motm","MANAGE","CLUB","Man of the Match","Poster penghargaan dengan foto pemain","Penghargaan resmi dan foto berizin","Hasil pertandingan",null],["standings","MANAGE","CLUB","Klasemen & statistik","Infografis berdasarkan perhitungan resmi","Klasemen dan statistik canonical","Kompetisi",null],["match-report","MANAGE","CLUB","Laporan pertandingan","Narasi faktual, skor dan kejadian resmi","Fixture, hasil dan kejadian resmi","Riwayat pertandingan","competition.report"],["training","MANAGE","CLUB","Program latihan & taktik","Rencana latihan atau saran taktik yang dapat ditinjau","Kapasitas skuad, jadwal, tujuan latihan","Jadwal / skuad","agenda.training"],["club-bulletin","MANAGE","CLUB","Buletin & pengumuman","Materi editorial berdasarkan kegiatan klub","Agenda, hasil dan pengumuman resmi","Publikasi","media.bulletin"],["finance-report","MANAGE","OWNER","Laporan klub & keuangan","Narasi laporan berdasarkan angka resmi, tanpa transaksi baru","Laporan kas dan rekap kegiatan sesuai hak akses","Keuangan / laporan","finance.summary"],["career-highlight","MANAGE","SELF","Ringkasan performa pemain","Ringkasan pencapaian berdasarkan catatan karier resmi","Statistik pribadi dan periode","Profil pemain",null],["mabar","GROW","CLUB","Promosi Open Mabar","Poster, caption dan ajakan daftar berdasarkan agenda resmi","Agenda, tarif, kuota dan tautan pendaftaran canonical","Open Mabar","agenda.mabar"],["recruitment","GROW","CLUB","Kampanye rekrutmen","Poster dan caption dengan syarat serta cara daftar","Ketentuan rekrutmen, identitas klub","Rekrutmen","recruitment.caption"],["sponsorship","GROW","OWNER","Sponsorship Kit","Proposal sponsor, media kit dan penawaran manfaat","Profil, audiens terverifikasi, paket sponsor","Sponsor","sponsor.proposal"],["sponsor-relations","GROW","OWNER","Materi kerja sama sponsor","Pesan penawaran, draf kerja sama dan laporan pemenuhan","Penawaran, kewajiban dan bukti resmi","Sponsor","sponsor.outreach"],["merchandise","GROW","OWNER","Kampanye merchandise","Foto katalog, deskripsi dan materi promosi","Foto produk berizin, spesifikasi, harga dan stok resmi","Merchandise","merchandise.listing"],["membership","GROW","OWNER","Promosi membership & akademi","Materi penawaran dan pendaftaran","Manfaat, biaya, jadwal dan ketentuan resmi","Membership / akademi","membership.offer"],["venue","GROW","OWNER","Promosi venue & turnamen","Materi promosi berisi fasilitas, tarif atau jadwal resmi","Penawaran venue atau turnamen yang berlaku","Venue / kompetisi","venue.offer"],["social-content","GROW","CLUB","Konten & caption klub","Caption dan rencana konten siap ditinjau","Identitas, kegiatan aktual dan kanal publikasi","Publikasi","media.caption"],["growth-plan","GROW","OWNER","Rencana pertumbuhan klub","Prioritas bisnis dan tindakan terukur","Kondisi klub dan target yang disetujui","Bisnis klub","development.plan"],["promo-video","GROW","CLUB","Video promosi klub","Video promosi bermerek dengan informasi faktual","Identitas, referensi berizin, pesan dan CTA","Publikasi / promosi","media.video"],["player-promotion","GROW","SELF","Materi promosi profil pemain","Caption profil dan materi perkenalan pemain","Identitas, foto berizin dan pencapaian resmi","Profil pemain",null]].map(([id,phase,scope,title,output,inputs,destination,engineReference])=>Object.freeze({id,phase,scope,title,output,inputs,destination,engineReference,stage:'CONTRACT_ONLY',productionVerified:false})));
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function list({personal=false,owner=false}={}){
 return services.filter(s=>personal?s.scope==='SELF':s.scope==='CLUB'||owner&&s.scope==='OWNER');
}
const localIds=['player-card','matchday','match-result','mabar','lineup','motm','standings','recruitment','player-announcement'];
const guidedIds=['club-logo','branding-kit','club-profile','player-bio','member-guide','training','sponsorship','sponsor-relations','social-content','growth-plan','promo-video'];
const documentIds=['match-report','club-bulletin','finance-report','career-highlight','player-promotion','merchandise','membership','venue','club-cover'];
function availability(s,scope={}){
 if(!s||!list(scope).includes(s))return null;
 const has=(key,ids)=>ids.includes(s.id)&&Array.isArray(scope[key])&&scope[key].includes(s.id);
 if(has('readyOutputs',localIds))return {kind:'local',status:'Output lokal tersedia · tanpa kredit AI',action:'sportingServiceOpen',label:'Buat '+s.title.toLowerCase(),id:s.id};
 if(has('documentOutputs',documentIds))return {kind:'document',status:'Materi berbasis data · tanpa kredit AI',action:'creativeDocumentOpen',label:s.id==='club-cover'?'Buat banner':'Tinjau materi',id:s.id};
 if(s.id==='player-photo'&&scope.personal===true&&scope.photoPreparation===true)return {kind:'photo',status:scope.photoAI===true?'Foto profesional · akses dan kredit diperiksa':'Persiapan foto pribadi · editing AI belum tersedia',action:'playerPhotoPrepare',label:scope.photoAI===true?'Buka layanan foto':'Siapkan foto referensi',id:''};
 if(s.id==='jersey'&&scope.owner===true&&scope.personal!==true&&scope.jerseyPilot===true)return {kind:'pilot',status:'Pilot referensi · produksi mengikuti kebijakan server',action:'jerseyServiceOpen',label:'Siapkan desain jersey',id:''};
 if(has('guidedOutputs',guidedIds))return {kind:'pilot',status:'Pilot AI · produksi mengikuti kebijakan server',action:'guidedServiceOpen',label:'Siapkan '+s.title.toLowerCase(),id:s.id};
 return {kind:'unavailable',status:'Kontrak layanan · produksi belum tersedia'};
}
function renderPhase(phase,scope){
 if(!phases.includes(phase))throw Error('INVALID_PHASE');
 const rows=list(scope).filter(s=>s.phase===phase).map(s=>({s,route:availability(s,scope)}));
 rows.sort((a,b)=>Number(!!b.route.action)-Number(!!a.route.action));
 return '<div class="gb-creative-contracts">'+rows.map(({s,route})=>'<details class="gb-creative-contract" data-service-contract="'+escape(s.id)+'"><summary>'+escape(s.title)+'</summary><div><small>'+escape(route.status)+'</small><p><strong>Hasil yang dituju:</strong> '+escape(s.output)+'</p><p><strong>Data &amp; aset:</strong> '+escape(s.inputs)+'</p><p><strong>Tujuan:</strong> '+escape(s.destination)+'</p>'+(route.action?'<button type="button" data-a="'+escape(route.action)+'" data-id="'+escape(route.id)+'">'+escape(route.label)+'</button>':'')+'</div></details>').join('')+'</div>';
}
// Scoped workspace for the same 31 products. It has no network, credit or publication authority.
const studioNames={BUILD:'Identitas',MANAGE:'Pertandingan',GROW:'Promosi'};
const draftFields={
 'club-cover':['Judul banner','Lokasi','Slogan'],
 'player-photo':['Nama tampilan','Posisi','Catatan pencahayaan'],
 'player-card':['Nama tampilan','Posisi','Judul kartu'],
 'player-announcement':['Judul perkenalan','Nama yang disetujui','Pesan sambutan'],
 matchday:['Judul poster','Ajakan untuk pendukung','Catatan visual'],
 'match-result':['Judul poster','Pesan penutup','Catatan visual'],
 lineup:['Judul susunan','Pesan untuk tim','Catatan visual'],
 motm:['Judul penghargaan','Pesan apresiasi','Catatan visual'],
 standings:['Judul tabel','Periode','Keterangan'],
 'match-report':['Judul laporan','Ringkasan permainan','Evaluasi tim'],
 'club-bulletin':['Judul buletin','Kabar klub','Agenda berikutnya'],
 'finance-report':['Judul laporan','Periode','Catatan bendahara'],
 'career-highlight':['Judul ringkasan','Periode','Catatan pribadi'],
 mabar:['Judul ajakan','Cara bergabung','Ketentuan peserta'],
 recruitment:['Judul rekrutmen','Kriteria','Cara mendaftar'],
 merchandise:['Nama produk','Bahan dan ukuran','Cara pemesanan'],
 membership:['Nama program','Manfaat dan masa aktif','Cara mendaftar'],
 venue:['Nama lapangan atau turnamen','Fasilitas dan jadwal','Cara memesan'],
 'player-promotion':['Judul profil','Keahlian','Tujuan promosi']
};
const templateFor={'club-logo':'cover','player-photo':'player','player-card':'player','club-cover':'cover',
 jersey:'jersey',matchday:'matchday','match-result':'matchday',lineup:'lineup',motm:'motm',standings:'lineup',recruitment:'recruit',
 'player-announcement':'player',merchandise:'sponsor',membership:'sponsor',venue:'sponsor',mabar:'recruit'};
function studioSchema(id,guided=root.GBGuidedServices,jersey=root.GBJerseyService){
 if(id==='matchday')return [
  ['subject','Judul poster',100],['opponent','Tim lawan',70],['kickoff','Tanggal dan jam',90],['venue','Lokasi pertandingan',90],
  ['body','Ajakan untuk pendukung',600],['end','Catatan visual',600]
 ].map(([key,label,max])=>({key,label,max,required:['opponent','kickoff','venue'].includes(key)}));
 const d=guided?.get(id);
 if(d)return d.fields.map(f=>({...f,label:guided.fieldLabels[f.key]}));
 if(id==='jersey'&&jersey)return jersey.fields.map(([key,label,max,required,choices])=>({key,label,max,required,choices}));
 if(!Object.hasOwn(draftFields,id))throw Error('UNKNOWN_STUDIO_OUTPUT');
 return draftFields[id].map((label,i)=>({label,key:['subject','body','end'][i],max:i===0?100:600,required:i===0}));
}
function badge(g,x,y,r,mark,title,primary,accent,shape){
 g.save();g.translate(x,y);g.scale(r/300,r/300);
 const outer=new Path2D();
 if(shape==='Lingkaran')outer.arc(0,0,280,0,Math.PI*2);
 else if(shape==='Heksagon'){outer.moveTo(0,-285);for(let i=1;i<=6;i++)outer.lineTo(Math.sin(i*Math.PI/3)*285,-Math.cos(i*Math.PI/3)*285)}
 else{outer.moveTo(0,-272);outer.lineTo(251,-203);outer.lineTo(225,76);outer.quadraticCurveTo(212,187,0,289);outer.quadraticCurveTo(-212,187,-225,76);outer.lineTo(-251,-203);outer.closePath()}
 g.fillStyle=primary;g.fill(outer);g.lineWidth=12;g.strokeStyle=accent;g.stroke(outer);g.clip(outer);g.scale(.92,.92);g.lineWidth=3;g.stroke(outer);
 g.fillStyle=accent;g.textAlign='center';g.textBaseline='middle';g.font='900 160px system-ui';g.fillText(mark,0,-20,390);
 g.fillRect(-124,78,248,5);g.font='800 30px system-ui';g.fillText(title.toUpperCase(),0,127,310);
 g.beginPath();for(let j=0;j<10;j++){const a=j*Math.PI/5,r=j%2?13:29;g.lineTo(Math.sin(a)*r,-170-Math.cos(a)*r)}g.closePath();g.fill();g.restore();
}
function studioCanvas(canvas,id,state,asset,context,t=0){
 const d=state.fields,c=state.main,a=state.accent,name=context.name||context.displayName||'',mark=state.mark||name.split(/\s+/).map(s=>s[0]).join('').slice(0,3).toUpperCase();
 const logo=id==='club-logo',kit=id==='jersey',clip=id==='promo-video',cover=id==='club-cover';
 const w=kit||cover?1600:logo?1024:clip?720:1080,h=kit||cover?900:logo?1024:clip?1280:1350;
 if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
 const g=canvas.getContext('2d');g.clearRect(0,0,w,h);
 function rect(x,y,b,l,color){g.fillStyle=color;g.fillRect(x,y,b,l)}
 function draw(im,x,y,b,l,fill=false){
  if(!im)return;
  const s=fill?Math.max(b/im.width,l/im.height):Math.min(b/im.width,l/im.height);
  g.save();g.beginPath();g.rect(x,y,b,l);g.clip();g.drawImage(im,x+(b-im.width*s)/2,y+(l-im.height*s)/2,im.width*s,im.height*s);g.restore();
 }
 function text(value,x,y,width,size,color,weight=800){
  g.font=weight+' '+size+'px system-ui';g.fillStyle=color;g.fillText(String(value||''),x,y,width);
 }
 // Keep long poster copy legible. Never export cropped or horizontally squashed text.
 let fits=true;
 function block(value,x,y,width,height,size,min,color,weight=700){
  const words=String(value||'').trim().split(/\s+/);if(!words[0])return;
  for(let px=Math.round(size);;px=Math.max(min,px-4)){
   g.font=weight+' '+px+'px system-ui';
   const lines=[];let line='',overflow=false;
   for(const word of words){
    const next=line?line+' '+word:word;
    if(g.measureText(next).width<=width){line=next;continue}
    if(line)lines.push(line);
    line=word;
    if(g.measureText(word).width>width||(lines.length+1)*px*1.2>height){overflow=true;break}
   }
   if(overflow&&px>min)continue;
   if(overflow){fits=false;line='…'}
   if((lines.length+1)*px*1.2<=height)lines.push(line);
   g.fillStyle=color;
   lines.forEach((s,i)=>g.fillText(s,x,y+px*(1+i*1.2)));
   return;
  }
 }
 if(logo)badge(g,512,512,499,mark,d.name||name,c,a,d.shape);
 else if(kit){
  rect(0,0,w,h,'#edece7');rect(w/2,50,2,h-100,'#d4d3cd');
  for(const [side,x] of [400,1200].entries()){
   g.save();g.translate(x,440);
   const long=d.sleeve==='LONG',v=d.collar==='V_NECK';
   const shirt=new Path2D('M -94 -312 L -238 -247 L '+(long?'-330 205 L -235 220':'-330 -65 L -211 -6')+' L -182 -65 L -192 309 L 192 309 L 182 -65 L '+(long?'235 220 L 330 205':'211 -6 L 330 -65')+' L 238 -247 L 94 -312 '+(side?'Q 0 -286 -94 -312':v?'L 0 -200 Z':'Q 0 -209 -94 -312')+' Z');
   g.shadowColor='#09151250';g.shadowBlur=30;g.shadowOffsetY=18;g.fillStyle=c;g.fill(shirt);g.shadowColor='transparent';g.clip(shirt);
   g.globalAlpha=.28;
   if(d.style==='CLASSIC')for(let i=-350;i<350;i+=100)rect(i,-330,50,680,a);
   else if(d.style==='BOLD'){g.save();g.rotate(-.8);rect(-550,-105,1100,148,a);g.restore()}
   else if(d.style!=='MINIMAL')for(let i=-500;i<500;i+=60){g.save();g.rotate(-.45);rect(-560,i,1120,15,a);g.restore()}
   g.globalAlpha=1;
   const shade=g.createLinearGradient(-320,0,320,0);for(const [f,s] of [[0,'#0004'],[.22,'#fff1'],[.3,'#0003'],[.52,'#fff2'],[.7,'#0003'],[.87,'#fff1'],[1,'#0005']])shade.addColorStop(f,s);
   rect(-350,-330,700,660,shade);g.strokeStyle=a;g.lineWidth=18;g.stroke(shirt);rect(-212,284,424,8,a);
   if(!side){
    if(d.collar==='POLO'){g.fillStyle=a;g.fill(new Path2D('M-99 -305 L -136 -211 L -15 -257 Z M99 -305 L136 -211 L15 -257 Z'))}
    if(asset.crest)draw(asset.crest,51,-206,85,85);else badge(g,93,-163,42,mark,'',c,a,'Perisai');
    if(asset.sponsor)draw(asset.sponsor,-143,-89,286,104);
   }else if(state.number){g.textAlign='center';text(state.number,0,74,280,181,a,900)}
   g.restore();
  }
 }else{
  const grad=g.createLinearGradient(0,0,w,h);grad.addColorStop(0,c);grad.addColorStop(1,'#081a17');rect(0,0,w,h,grad);
  if(asset.visual){draw(asset.visual,0,0,w,h,true);rect(0,0,w,h,'#031813a6')}
  g.save();g.globalAlpha=.13;g.strokeStyle=a;g.lineWidth=w*.024;
  for(let j=0;j<8;j++){g.beginPath();g.arc(w*1.03,h*.82,w*(.18+j*.09)+t*12,0,7);g.stroke()}g.restore();
  rect(w*.08,h*.11,w*.115,12,a);text(name,w*.08,h*.185,w*.84,w*.033,'#fff');
  if(id==='matchday'){
   const ink=parseInt(a.slice(1,3),16)*.299+parseInt(a.slice(3,5),16)*.587+parseInt(a.slice(5,7),16)*.114<135?'#e5ff98':a;
   block(d.subject||'MATCHDAY',86,272,908,172,124,44,ink,900);
   rect(86,490,908,310,'#081914c9');rect(86,490,10,310,ink);
   block(name,125,510,826,102,68,32,'#ffffff',850);
   text('VS',125,674,150,38,ink,900);
   block(d.opponent,125,687,826,98,68,32,'#ffffff',850);
   block(d.kickoff,86,840,908,105,50,28,'#ffffff',800);
   block(d.venue,86,954,908,88,41,25,ink,650);
   rect(86,1060,908,3,'#ffffff6b');
   block(d.body,86,1083,908,124,38,25,'#fff',700);
   block(d.end,86,1210,908,74,28,20,'#ffffffcc',500);
  }else if(clip){
   const card=Math.min(2,Math.floor(t/2));const values=[d.concept,d.scene,state.call];
   text(['01   PEMBUKA','02   ADEGAN','03   AJAKAN'][card],60,490,580,28,a);
   block(values[card],60,528,600,478,58,31,'#fff',800);rect(60,1130,600,5,'#ffffff42');rect(60,1130,600*t/6,5,a);
  }else{
   const portrait=id==='player-photo'||id==='player-card';
   if(portrait&&asset.visual)draw(asset.visual,w*.08,h*.22,w*.84,h*.45);
   const compact=portrait&&asset.visual;
   block(d.subject||name,w*.08,h*(compact?.68:.29),w*.84,h*(compact?.10:.23),w*(compact?.057:.077),30,'#fff',900);
   block(d.body,w*.08,h*(compact?.79:.54),w*.84,h*(compact?.08:.23),w*.038,26,a);
   block(d.end,w*.08,h*(compact?.88:.8),w*.84,h*(compact?.07:.14),w*.027,22,'#fff',600);
  }
 }
 if(context.demo){rect(0,h-42,w,42,'#10241eec');g.textAlign='center';text('LATIHAN  /  DATA FIKTIF',w/2,h-13,w*.8,21,'#fff');g.textAlign='left'}
 return fits;
}
function mountWorkspace({host,scope,context={},current,launch,records,edit,onlyId='',caption=null}){
 if(!host||!current())return;
 const el=(parent,tag,label,cls)=>{const n=document.createElement(tag);if(label!==undefined)n.textContent=label;
  if(cls)n.className=cls;if(tag==='button')n.type='button';parent.append(n);return n};
 const put=(select,value,label)=>{const o=el(select,'option',label);o.value=value};
 const available=list(scope).filter(x=>!onlyId||onlyId===x.id);
 if(!available.length)return;
 const active=()=>host.isConnected&&current();
 let seq=0,turn=0,timer=0,activeId='',hasFiles=()=>false;
 const drafts=new Map(),pending=new Set();
 const updateDirty=()=>{host.dataset.unsaved=String(pending.size>0||hasFiles())};
 updateDirty();
 host.replaceChildren();host.classList.add('gb-maker');
 const top=el(host,'div',undefined,'gm-top'),selector=el(top,'label','Jenis karya'),picker=el(selector,'select');
 picker.setAttribute('aria-label','Jenis karya');
 for(const phase of phases){
  const group=el(picker,'optgroup');group.label=studioNames[phase];
  for(const s of available.filter(x=>x.phase===phase))put(group,s.id,s.title);
 }
 const load=el(top,'button','Buka draf','gm-secondary'),open=el(top,'input');open.type='file';open.hidden=true;open.accept='.json,application/json';
 if(onlyId){picker.disabled=true;selector.hidden=true;top.classList.add('gm-focused')}
 const shortcuts=el(host,'div',undefined,'gm-choices');
 if(!onlyId)for(const [value,label] of [['club-logo','Logo'],['jersey','Jersey'],['matchday','Matchday'],['social-content','Caption']]){
  if(!available.some(x=>x.id===value))continue;
  const b=el(shortcuts,'button',label);b.dataset.kind=value;
  if(value==='social-content'&&caption)el(b,'span','AI','gm-ai-tag');
  b.onclick=()=>{if(!active())return;if(activeId===value){go('work');return}picker.value=value;picker.onchange()};
 }
 if(!shortcuts.children.length)shortcuts.hidden=true;
 const tabs=el(host,'div',undefined,'gm-tabs');
 const body=el(host,'div',undefined,'gm-body');
 const message=el(host,'p','','gm-status');message.setAttribute('role','status');
 function go(step){
  host.dataset.step=step;
  for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.step===step));
  if(step==='work'||step==='review')body.querySelector('.gm-final')?.setAttribute('hidden','');
  else body.querySelector('.gm-final')?.removeAttribute('hidden');
 }
 function download(blob,name){
  if(!active())return;const url=URL.createObjectURL(blob),link=el(host,'a');link.href=url;link.download='gasbola-'+name;link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 function show(id,restore){
  const item=available.find(s=>s.id===id);if(!item||!active())return;
  const schema=studioSchema(id),route=availability(item,scope);
  const match=id==='matchday';
  const logo=id==='club-logo',jersey=id==='jersey',clip=id==='promo-video';
  const art=!!templateFor[id]||clip;
  const cols=/^#[a-f0-9]{6}$/i;
  const initial={main:cols.test(context.main)?context.main:'#103d31',accent:cols.test(context.accent)?context.accent:'#cbf573',
   mark:'',number:'',call:'',writing:'',record:'',fields:{}};
  for(const f of schema){
   const hint=f.choices?.[0]||'';
   const fallback={shape:'Perisai',colors:initial.main+' / '+initial.accent,subject:match?'MATCHDAY':art?item.title:'',channel:'Instagram'};
   const value=(typeof context[f.key]==='string'&&context[f.key])||fallback[f.key]||hint;
   initial.fields[f.key]=f.choices&&!f.choices.includes(value)?hint:value.slice(0,f.max);
  }
  if(restore){
   initial.needsSelection=true;
   initial.edited=restore.edited===true||!!restore.writing;
   if(match&&restore.fields&&Object.keys(restore.fields).sort().join(',')==='body,end,subject'){
    restore={...restore,fields:{...restore.fields,opponent:'',kickoff:'',venue:''}};
   }
   if(!restore.fields||Object.keys(restore.fields).length!==schema.length)throw Error();
   for(const f of schema){
    const v=restore.fields[f.key];
    if(typeof v!=='string'||v.length>f.max||f.choices&&!f.choices.includes(v))throw Error();
    if(!['name','displayName','clubProfile'].includes(f.key)||!context[f.key])initial.fields[f.key]=v;
   }
   for(const [k,len] of Object.entries({main:7,accent:7,number:2,mark:4,call:60,writing:12000})){
    if(typeof restore[k]!=='string'||restore[k].length>len)throw Error();initial[k]=restore[k];
   }
   if(logo&&!['Perisai','Lingkaran','Heksagon'].includes(initial.fields.shape))throw Error();
   if(!cols.test(initial.main)||!cols.test(initial.accent)||!/^\d{0,2}$/.test(initial.number))throw Error();
  }
  cancelAnimationFrame(timer);turn++;const token=++seq;
  const alive=()=>active()&&token===seq;
  const state=restore?initial:drafts.get(id)||initial;activeId=id;
  for(const b of shortcuts.children)b.setAttribute('aria-pressed',String(b.dataset.kind===id));
  const assets={},files={},inputs={};let loading=0,frame=0,layoutFits=true;
  hasFiles=()=>loading>0||Object.keys(files).length>0;drafts.set(id,state);picker.value=id;body.replaceChildren();tabs.replaceChildren();message.textContent='';
  const form=el(body,'div',undefined,'gm-form'),preview=el(body,'div',undefined,'gm-preview');
  const head=el(form,'div',undefined,'gm-heading'),title=el(head,'div');
  el(title,'small',context.demo?'LATIHAN DI PERANGKAT':'EDITOR GRATIS');
  el(title,'h2',item.title);
  const guide=el(title,'p',logo?'Pilih bentuk, inisial, dan warna lambang.':jersey?'Atur warna dan nomor. Lihat kedua sisi jersey.':clip?'Susun tiga adegan lalu putar video 6 detik.':art?'Ubah isi dan warna, lalu periksa hasil di pratinjau.':'Isi bahan di sini. Teks bisa langsung diubah di pratinjau.','gm-note');
  const zoom=art?el(head,'button',undefined,'gm-zoom'):null;
  const thumb=zoom?el(zoom,'canvas'):null;
  if(zoom){
   zoom.setAttribute('aria-label','Perbesar pratinjau '+item.title);
   zoom.onclick=()=>step('review');
   thumb.setAttribute('aria-hidden','true');
   el(zoom,'span','Lihat penuh');
  }
  const panel=el(preview,'div',undefined,'gm-sheet');
  const toolbar=el(panel,'div',undefined,'gm-row');el(toolbar,'strong',art?'Pratinjau':'Draf yang bisa diedit');
  const format=el(toolbar,'small',art?(logo?'PNG · 1:1':jersey?'PNG · 16:9':clip?'6 dtk · 9:16':id==='club-cover'?'16:9':'4:5'):'TEKS');
  const canvas=art?el(panel,'canvas'):null,writing=art?null:el(panel,'textarea');
  if(canvas){canvas.setAttribute('aria-label','Pratinjau '+item.title);canvas.dataset.model=id}
  if(writing){writing.rows=12;writing.maxLength=12000;writing.setAttribute('aria-label','Sunting draf')}
  const info=el(panel,'p','','gm-note');
  const final=el(preview,'div',undefined,'gm-final');
  const footer=el(form,'div',undefined,'gm-actions');
  const insert=(parent,tag,title)=>{const node=el(parent,tag,title);form.insertBefore(parent===form?node:parent,footer);return node};
  function field(label,key,max=120,choices=null,type='',group=form,optional=false){
   const l=group===form?insert(form,'label',label):el(group,'label',label);
   const n=el(l,choices?'select':max>160?'textarea':'input');n.dataset.brief=key;inputs[key]=n;
   if(choices)for(const value of choices)put(n,value,root.GBJerseyService?.labels[value]||value);
   else{n.maxLength=max;if(max>160)n.rows=3;else n.type=type||'text'}
   const data=Object.hasOwn(state.fields,key)?state.fields:state;
   if(['name','displayName','clubProfile'].includes(key)&&context[key])n.readOnly=true;
   if(key==='number')n.inputMode='numeric';
   if(optional&&!choices)n.placeholder='Opsional';
   n.value=data[key]||'';
   n.oninput=()=>{
    if(!alive())return;
    if(key==='number')n.value=n.value.replace(/\D/g,'').slice(0,2);
    data[key]=n.value;
    if(n.value.trim()){n.removeAttribute('aria-invalid');l.querySelector('.gm-error')?.remove()}
    if(['main','accent'].includes(key)&&inputs.colors){
     state.fields.colors=state.main+' / '+state.accent;inputs.colors.value=state.fields.colors;
    }
    changed();
   };
  }
  const official=route?.action==='sportingServiceOpen'&&typeof records==='function'&&['matchday','match-result','motm','lineup','standings','player-card','player-announcement','mabar','recruitment'].includes(id);
  let rows=[];
  if(official)try{rows=records(id)}catch{}
  // Never bind a manual draft to a new fixture, even if the club has added fixtures since it was saved.
  if(match){
   if(restore)state.source=restore.source==='club'?'club':'manual';
   if(!rows.length)state.source='manual';
   else if(!state.source)state.source='club';
   if(rows.length){
    const modes=insert(form,'div');modes.className='gm-source';
    modes.setAttribute('role','group');modes.setAttribute('aria-label','Sumber isi poster');
    for(const [source,label] of [['club','Jadwal klub'],['manual','Isi sendiri']]){
     const b=el(modes,'button',label);b.setAttribute('aria-pressed',String(state.source===source));
     b.onclick=()=>{
      if(!alive()||source===state.source||loading)return;
      if(hasFiles()&&!confirm('Ganti sumber poster? Isian tetap ada. Pilih ulang gambar setelah pindah.'))return;
      state.source=source;pending.add(id);show(id);body.querySelector('.gm-source [aria-pressed=true]')?.focus({preventScroll:true});
     };
    }
   }
  }
  const bound=!!(rows.length&&canvas&&(!match||state.source==='club'));
  const record=()=>bound?rows.find(m=>m.id===state.record):null;
  let pick=null;
  if(bound){
   const l=insert(form,'label',match?'Pilih pertandingan':'Pilih data resmi');pick=el(l,'select');
   if(state.record&&!record())state.needsSelection=true;
   if(state.needsSelection)put(pick,'',match?'Pilih kembali jadwal klub':'Pilih kembali data resmi');
   for(const r of rows)put(pick,r.id,[r.home,r.marker,r.away,r.selectionLabel||r.owner,r.detail].filter(Boolean).join(' · '));
   if(!record())state.record=state.needsSelection?'':rows[0].id;pick.value=state.record;
   pick.onchange=()=>{state.record=pick.value;state.needsSelection=!pick.value;pick.removeAttribute('aria-invalid');l.querySelector('.gm-error')?.remove();changed()};
   if(!match)insert(form,'p','Data mengikuti catatan klub. Perbaiki kesalahan di sumbernya.').className='gm-note';
  }
  if(official&&!rows.length&&!match){
   insert(form,'p','Buat draf di sini tanpa mengubah catatan klub.').className='gm-tip';
  }
  if(match)guide.textContent=bound?'Pilih laga untuk memakai data resmi. Pilih Isi sendiri untuk membuat poster terpisah.':'Isi lawan, waktu, dan lokasi. Poster ini tidak mengubah jadwal klub.';
  if(match&&!bound){
   for(const f of schema.slice(1,4)){field(f.label,f.key,f.max);inputs[f.key].required=true}
   inputs.kickoff.placeholder='Hari, tanggal, dan jam main';
   field(schema[0].label,'subject',schema[0].max);
  }
  if(art&&!bound){
   const group=insert(form,'div');group.className='gm-pair';
   field('Warna utama','main',7,null,'color',group);field('Warna aksen','accent',7,null,'color',group);
  }
  if(logo)field('Inisial lambang','mark',4);
  if(jersey)field('Nomor punggung','number',2,null,'',form,true);
  for(const f of schema){
   if(bound||match&&['subject','opponent','kickoff','venue'].includes(f.key))continue;
   if(art&&f.key==='colors'){const hidden=insert(form,'input');hidden.type='hidden';state.fields.colors=state.main+' / '+state.accent;hidden.value=state.fields.colors;inputs.colors=hidden;continue}
   const options=logo&&f.key==='shape'?['Perisai','Lingkaran','Heksagon']:f.choices;
   field(f.label,f.key,f.max,options,'',form,!f.required);
  }
  if(clip)field('Ajakan penutup','call',60);
  const addFile=(key,label)=>{
   const l=insert(form,'label',label),file=el(l,'input'),caption=el(l,'small','Hanya di perangkat');
   file.type='file';file.accept='image/jpeg,image/png,image/webp';file.dataset.asset=key;
   file.onchange=async()=>{
    if(!alive())return;
    delete files[key];delete assets[key];changed();const f=file.files[0];if(!f){caption.textContent='Belum ada gambar';return}
    file.disabled=true;loading++;
    try{
     const src=await root.GBCreativeStudio.imageAsset(f),img=new Image();img.src=src;await img.decode();
     if(!alive())return;
     if(bound&&img.width*5!==img.height*4){file.value='';caption.textContent='Gunakan latar 4:5, misalnya 1080 × 1350.';return}
     assets[key]=img;files[key]=f;caption.textContent=img.width+' × '+img.height+' piksel';
    }catch{file.value='';caption.textContent='Gambar tidak dapat dibuka. Periksa ukuran dan formatnya.'}
    finally{file.disabled=false;loading--;if(alive())changed()}
   };
  };
  if(jersey){addFile('crest','Logo klub');addFile('sponsor','Logo sponsor');addFile('reference','Referensi gaya jersey')}
  else if(art&&!logo&&(!bound||['matchday','match-result'].includes(id)))addFile('visual',bound?'Latar 4:5 tanpa tulisan':id==='player-photo'?'Foto berizin':'Gambar pendukung');
  const content=()=>{
   const v=state.fields;
   if(id==='social-content')return [v.subject,v.facts,v.cta].filter(Boolean).join('\n\n');
   if(id==='player-bio')return [v.displayName,v.position,v.experience,v.style].filter(Boolean).join('\n\n');
   if(id==='club-profile')return [v.name,[v.sport,v.city].filter(Boolean).join(' · '),v.vision,v.history,v.values].filter(Boolean).join('\n\n');
   return [item.title,...schema.map(f=>v[f.key]?f.label+'\n'+v[f.key]:'')].filter(Boolean).join('\n\n');
  };
  function paint(){
   if(!alive())return;
   const r=record();
   if(canvas){
    layoutFits=studioCanvas(canvas,id,state,assets,context,frame);
    info.textContent=clip?'Papan cerita tiga adegan. Periksa urutan sebelum membuat video.':jersey?'Konsep datar. Cocokkan motif, logo, posisi sponsor dan kedua sisi.':logo?'Lambang mengikuti inisial, bentuk, dan warna yang dipilih.':'Draf visual di perangkat. Periksa ejaan dan hak gambar.';
    if(bound&&(!r||!root.GBSportingServices)){
     canvas.hidden=true;zoom.hidden=true;layoutFits=false;info.textContent=match?'Pilih kembali pertandingan di langkah Isi.':'Pilih kembali data resmi di langkah Isi.';
     return;
    }
    canvas.hidden=false;if(zoom)zoom.hidden=false;
    if(r&&root.GBSportingServices){
     root.GBSportingServices.paint(canvas,r,null,assets.visual||null,!!context.demo);
     layoutFits=true;
     format.textContent='PNG · 4:5';info.textContent='Fakta mengikuti data resmi. Tinjau sebelum mengunduh.';
    }
    if(!layoutFits)info.textContent='Teks terlalu panjang untuk bidang ini. Ringkas isinya sebelum mengunduh.';
    // Scale the same composed artwork, with no file conversion or second render.
    if(!clip||frame===0||host.dataset.step==='work'){
     const scale=192/Math.max(canvas.width,canvas.height);
     thumb.width=Math.round(canvas.width*scale);thumb.height=Math.round(canvas.height*scale);
     thumb.getContext('2d').drawImage(canvas,0,0,thumb.width,thumb.height);
    }
   }else{
    writing.value=state.edited?state.writing:content();info.textContent=state.edited?'Suntingan dipertahankan saat bahan berubah. Susun ulang untuk memakai bahan terbaru.':'Tinjau dan sunting teks. Perubahan hanya berlaku pada draf ini.';
   }
  }
  const verified=el(final,'label','Saya sudah memeriksa isi dan izin penggunaan.','gm-confirm'),check=el(verified,'input');check.type='checkbox';
  const deliver=el(final,'button',art?clip?'Unduh bingkai PNG':'Unduh PNG':'Unduh teks','gm-primary');deliver.disabled=true;
  function changed(){
   pending.add(id);updateDirty();turn++;cancelAnimationFrame(timer);check.checked=false;deliver.disabled=true;check.dispatchEvent(new Event('change'));message.textContent='';paint();
  }
  const saveDraft=el(footer,'button','Simpan draf','gm-secondary');
  saveDraft.onclick=()=>{if(!alive())return;
   const json=JSON.stringify({format:'GASBOLA_STUDIO_BRIEF_V1',id,scope:item.scope,demo:!!context.demo,values:{...state,record:''}});
   download(new Blob([json],{type:'application/json'}),id+'-draf.json');pending.delete(id);updateDirty();
   message.textContent='Draf diunduh. Gambar dan persetujuan perlu dipilih kembali.'};
  function checkMatch(){
   if(writing&&!writing.value.trim()){
    go('review');writing.focus();message.textContent='Isi draf atau pilih Susun ulang dari bahan sebelum mengunduh.';return false;
   }
   if(!match&&!bound)return true;
   const missing=bound?(record()?[]:[[pick,match?'Pilih pertandingan untuk poster ini.':'Pilih kembali data resmi untuk karya ini.']]):
    schema.filter(f=>f.required&&!state.fields[f.key].trim()).map(f=>[inputs[f.key],'Isi '+f.label.toLowerCase()+'.']);
   if(!missing.length)return true;
   go('work');
   for(const [input,hint] of missing){
    input.setAttribute('aria-invalid','true');
    if(!input.parentElement.querySelector('.gm-error'))el(input.parentElement,'small',hint,'gm-error');
   }
   const first=missing[0][0];first.focus({preventScroll:true});first.scrollIntoView({block:'center',behavior:'instant'});
   return false;
  }
  const step=key=>{
   if(!alive()||key==='output'&&!checkMatch())return;
   go(key);
   const anchor=key==='output'?final:key==='review'?panel:head;
   anchor.scrollIntoView({block:'start',behavior:'instant'});
  };
  for(const [key,label] of [['work','1. Isi'],['review','2. Pratinjau'],['output','3. Unduh']]){
   const b=el(tabs,'button',label);b.dataset.step=key;b.onclick=()=>step(key);
  }
  const review=el(footer,'button','Tinjau karya','gm-primary');review.onclick=()=>step('review');
  const bar=el(panel,'div',undefined,'gm-actions');
  const back=el(bar,'button','Ubah bahan','gm-secondary');back.onclick=()=>step('work');
  const done=el(bar,'button','Lanjut ke unduhan','gm-primary');done.onclick=()=>step('output');
  if(writing||match&&!bound){
   const copy=el(bar,'button',writing?'Salin teks':'Salin caption','gm-secondary');
   copy.style.gridColumn='1 / -1';
   copy.onclick=async()=>{
    if(!alive()||!checkMatch())return;
    const v=state.fields;
    const text=writing?writing.value.trim():[
     [context.name||'Tim kami',v.opponent.trim()].join(' vs '),
     v.kickoff.trim(),v.venue.trim(),v.body.trim()
    ].filter(Boolean).join('\n');
    const value=(context.demo?'LATIHAN · DATA FIKTIF\n':'')+text;
    const revision=turn;
    try{
     await navigator.clipboard.writeText(value);
     if(alive()&&turn===revision)message.textContent='Teks disalin tanpa AI. Periksa lagi sebelum dibagikan.';
    }catch{
     if(!alive()||turn!==revision)return;
     const fallback=el(panel,'textarea');fallback.readOnly=true;fallback.value=value;fallback.rows=5;
     fallback.setAttribute('aria-label','Teks untuk disalin');fallback.onblur=()=>fallback.remove();
     fallback.focus();fallback.select();message.textContent='Teks dipilih. Gunakan menu Salin.';
    }
   };
  }
  if(writing){
   writing.oninput=()=>{state.edited=true;state.writing=writing.value;pending.add(id);updateDirty();turn++;check.checked=false;deliver.disabled=true};
   const reset=el(panel,'button','Susun ulang dari bahan','gm-secondary');reset.onclick=()=>{if(!state.writing||confirm('Ganti suntingan dengan bahan terbaru?')){state.edited=false;state.writing='';changed()}};
  }
  if(clip){
   const controls=el(panel,'div',undefined,'gm-actions');
   const play=el(controls,'button','Putar 6 detik','gm-secondary');
   play.onclick=()=>{if(!alive())return;cancelAnimationFrame(timer);const start=performance.now();
    const next=now=>{if(!alive())return;frame=Math.max(0,Math.min(6,(now-start)/1000));timeline.value=frame;paint();if(frame<6)timer=requestAnimationFrame(next)};
    timer=requestAnimationFrame(next)};
   const timeline=el(controls,'input');timeline.type='range';timeline.min=0;timeline.max=6;timeline.step=.05;timeline.value=0;timeline.setAttribute('aria-label','Waktu adegan');
   timeline.oninput=()=>{cancelAnimationFrame(timer);frame=Number(timeline.value);paint()};
   // Local concept clip only. It cannot be confused with a provider receipt or published automatically.
   if(typeof MediaRecorder==='function'&&canvas.captureStream&&MediaRecorder.isTypeSupported('video/webm;codecs=vp8')){
    const video=el(final,'button','Rekam konsep 6 detik (WebM)','gm-secondary');video.disabled=true;
    check.addEventListener('change',()=>{video.disabled=!check.checked});
    let recording=false;
    video.onclick=()=>{
     if(recording||!alive()||!check.checked||loading)return;
     for(const time of [0,2,4]){
      frame=time;paint();
      if(!layoutFits){timeline.value=time;message.textContent='Ringkas teks adegan '+(1+time/2)+' sebelum merekam.';return}
     }
     const generation=turn;let stream,recorder,timeout;const chunks=[];
     const ok=()=>alive()&&turn===generation&&check.checked;
     const clean=()=>{clearTimeout(timeout);stream?.getTracks().forEach(track=>track.stop());recording=false;
      if(alive()){video.disabled=!check.checked;play.disabled=false;timeline.disabled=false}};
     try{
      cancelAnimationFrame(timer);frame=0;paint();
      stream=canvas.captureStream(24);recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:2000000});
      let invalid=false;recording=true;video.disabled=play.disabled=timeline.disabled=true;
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      recorder.onerror=()=>{invalid=true;clean();if(alive())message.textContent='Perekaman tidak didukung pada perangkat ini.'};
      recorder.onstop=()=>{clean();if(!ok()||invalid||!chunks.length)return;
       download(new Blob(chunks,{type:'video/webm'}),'konsep-6-detik.webm');message.textContent='Konsep WebM diunduh. Periksa durasi dan isi sebelum digunakan.'};
      const start=performance.now();recorder.start();message.textContent='Merekam konsep. Biarkan halaman terbuka.';
      const tick=now=>{
       if(!ok()||recorder.state!=='recording'||document.hidden){invalid=true;if(recorder.state==='recording')recorder.stop();return}
       frame=Math.max(0,Math.min(6,(now-start)/1000));timeline.value=frame;paint();if(frame<6)timer=requestAnimationFrame(tick);
      };
      timer=requestAnimationFrame(tick);
      timeout=setTimeout(()=>{if(recorder.state==='recording'){if(frame<5.7||!ok()||document.hidden){invalid=true;if(alive())message.textContent='Perekaman terputus. Coba lagi dengan halaman terbuka.'}recorder.stop()}},6020);
     }catch{clean();if(alive())message.textContent='Perangkat belum mendukung rekaman ini.'}
    };
   }
  }
  check.onchange=()=>{deliver.disabled=!check.checked};
  const saveFile=async()=>{
   if(!checkMatch())throw Error('MATCH_FIELDS');
   if(!alive()||loading||!layoutFits)throw Error();
   const revision=turn;
   const fresh=()=>!bound||!!record()&&JSON.stringify(records(id).find(x=>x.id===state.record))===JSON.stringify(record());
   if(!fresh())throw Error();
   const file=canvas?await new Promise(resolve=>canvas.toBlob(resolve,'image/png')):new Blob([(context.demo?'LATIHAN · DATA FIKTIF\n':'')+writing.value],{type:'text/plain'});
   if(!file?.size||!alive()||revision!==turn||loading||!fresh())throw Error();
   return file;
  };
  deliver.onclick=async()=>{
   if(!check.checked||!alive())return;
   try{
    if((logo||jersey)&&state.main===state.accent)throw Error();
    if(writing&&!writing.value.trim())throw Error();
    const file=await saveFile();if(check.checked)download(file,(context.demo?'latihan-':'')+id+(art?'.png':'.txt'));
   }catch(e){message.textContent=e.message==='MATCH_FIELDS'?'Lengkapi tim lawan, tanggal dan jam, serta lokasi di langkah Isi.':'Periksa isi, kontras warna dan data terbaru sebelum mengunduh.'}
  };
  if(edit&&art&&!clip){
   const b=el(final,'button','Lanjut ke editor gambar','gm-secondary');
   b.onclick=async()=>{if(!check.checked){message.textContent='Tinjau isi dan centang persetujuan dahulu.';return}
    try{const file=await saveFile();if(check.checked)await edit(id,file,()=>alive()&&check.checked)}catch{message.textContent='Gambar belum siap dipindahkan.'}};
  }
  if(caption&&(id==='social-content'||match&&!bound)){
   const assist=insert(form,'div');assist.className='gm-assist';
   if(match)form.insertBefore(assist,inputs.body.parentElement.nextSibling);
   else form.insertBefore(assist,head.nextSibling);
   el(assist,'strong','Contoh AI untuk pemilik yang ditunjuk');
   el(assist,'p','Uji terbatas memakai contoh “Latihan hari Rabu”. Untuk memakai isian sendiri, pilih Tinjau karya lalu Salin ' + (match?'caption':'teks') + ' tanpa AI.','gm-note');
   const request=el(assist,'button','Uji caption BangunWeb','gm-secondary');
   request.onclick=async()=>{
    if(!alive()||request.disabled||loading)return;
    request.disabled=true;
    const target=writing||inputs.body;
    try{await caption(alive,target?value=>{
     if(!alive()||typeof value!=='string'||!value.trim()||value.length>target.maxLength)return false;
     if(target.value.trim()&&target.value!==value&&!confirm('Ganti teks draf dengan hasil yang sudah ditinjau?'))return 'cancelled';
     target.value=value;target.dispatchEvent(new Event('input',{bubbles:true}));step('review');return true;
    }:null)}catch{if(alive())message.textContent='Bantuan AI belum bisa dibuka. Draf Anda tetap ada.'}
    finally{request.disabled=false}
   };
  }
  if(route?.action&&launch&&(!official||rows.length)){
   const label={guidedServiceOpen:'Tinjau estimasi AI',jerseyServiceOpen:'Lanjut ke referensi AI',sportingServiceOpen:'Buka data resmi',playerPhotoPrepare:'Siapkan foto profil',creativeDocumentOpen:'Buka data tersimpan'}[route.action];
   const launchBtn=insert(form,'button',label||route.label);launchBtn.className='gm-secondary';
   if(match&&!bound)launchBtn.hidden=true;
   launchBtn.onclick=async()=>{
    if(!alive()||loading||launchBtn.disabled||match&&!checkMatch())return;
    launchBtn.disabled=true;
    try{
     if(route.action==='guidedServiceOpen')for(const f of schema)if(f.required&&!state.fields[f.key]?.trim()){
      inputs[f.key].focus();message.textContent='Lengkapi '+f.label.toLowerCase()+'.';return
     }
     await launch(id,{...state.fields},{...files});
    }catch{message.textContent='Akses atau data berubah. Buka kembali Studio.'}
    finally{launchBtn.disabled=false}
   };
  }
  if(restore)message.textContent=match&&bound?'Pilih ulang pertandingan untuk draf ini.':art?'Draf dibuka. Pilih kembali gambar berizin, lalu tinjau hasilnya.':'Draf dibuka. Tinjau kembali teksnya.';
  paint();go('work');updateDirty();
 }
 picker.onchange=()=>{
  if(hasFiles()&&!confirm('Ganti jenis karya? Isian disimpan selama halaman ini terbuka. Gambar perlu dipilih kembali.')){picker.value=activeId;return}
  show(picker.value);
 };
 load.onclick=()=>open.click();
 open.onchange=async()=>{
  const file=open.files[0],rev=turn;open.value='';if(!file||!active())return;
  try{
   if(file.size>131072)throw Error();const d=JSON.parse(await file.text());
   if(!active()||turn!==rev)return;
   if(d?.format!=='GASBOLA_STUDIO_BRIEF_V1'||!available.some(x=>x.id===d.id&&x.scope===d.scope)||d.demo!==!!context.demo||!d.values)throw Error();
   if((pending.has(d.id)||hasFiles())&&!confirm('Ganti draf aktif yang belum disimpan?'))return;
   show(d.id,d.values);pending.delete(d.id);updateDirty();
  }catch{message.textContent='Draf tidak sesuai dengan layanan atau ruang kerja ini.'}
 };
 show(available[0].id);
}
const api=Object.freeze({phases,services,list,availability,renderPhase,studioSchema,mountWorkspace});
if(typeof module==='object'&&module.exports)module.exports=api;else root.GBCreativeServices=api;
})(typeof globalThis!=='undefined'?globalThis:this);
