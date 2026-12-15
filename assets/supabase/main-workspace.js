'use strict';
// Read-only candidate in app.html, not a new public page.
(()=>{
const $=id=>document.getElementById(id),routes=new Set(['home','team','schedule','profile']);
const labels={OWNER:'Owner',MATCH_ADMIN:'Pengurus pertandingan',TREASURER:'Bendahara',MEMBER:'Anggota',APPROVED:'Aktif',PENDING:'Menunggu persetujuan',REJECTED:'Ditolak',INACTIVE:'Nonaktif',OPEN:'Terbuka',CLOSED:'Ditutup',CANCELLED:'Dibatalkan',PRESENT:'Hadir',MAYBE:'Ragu',ABSENT:'Tidak hadir',WAITING:'Antrean',SCHEDULED:'Terjadwal',FINISHED:'Selesai',TRAINING:'Latihan',INTERNAL_MATCH:'Pertandingan internal',EXTERNAL_MATCH:'Sparring'};
const label=x=>labels[x]||String(x??'—');
const date=x=>{const d=new Date(x);return x&&Number.isFinite(d.getTime())?new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(d)+' WIB':'—'};
function node(tag,value,cls){const el=document.createElement(tag);if(value!==undefined)el.textContent=String(value);if(cls)el.className=cls;return el}
function section(title){const s=node('section',undefined,'card');s.append(node('h2',title));return s}
function record(parent,title,detail){const r=node('div',undefined,'row');r.append(node('strong',title),node('p',detail,'muted'));parent.append(r)}
function list(title,items,format){const s=section(title);if(!items.length)s.append(node('p','Tidak ada data yang dapat ditampilkan.','muted'));else for(const x of items){const [a,b]=format(x);record(s,a,b)}return s}
function button(text,handler){const b=node('button',text);b.type='button';b.onclick=handler;return b}
async function start(){
 const mode=window.GASBOLA_APP_BACKEND?.mode;
 if(!['supabase-read','supabase-uat'].includes(mode))return;
 const writable=mode==='supabase-uat';
 let api=null,snapshot=null,selected=null,epoch=0,leaving=false,saving=false,tab=routes.has(location.hash.slice(1))?location.hash.slice(1):'home';
 const screen=$('screen'),nav=$('nav'),logout=$('signout'),dialog=$('dialog'),dialogBody=$('body'),dialogTitle=$('title'),dialogClose=$('close');screen.classList.add('gb-supa-workspace');
 let attendancePanel=null,attendanceUnknown=false,scheduleTab='agenda',editorOpen=false,editorTrigger=null;const pages=new Map();
 function closeEditor(restore=false){if(!editorOpen)return;editorOpen=false;dialog.close();dialog.classList.remove('gb-config-page','gb-supa-config');dialogBody.replaceChildren();if(restore&&editorTrigger?.isConnected)editorTrigger.focus();editorTrigger=null;}
 dialogClose.onclick=()=>{if(!saving)closeEditor(true)};
 dialog.addEventListener('cancel',e=>{if(editorOpen){e.preventDefault();if(!saving)closeEditor(true)}});
 const mediaUrls=new Set();const clearMedia=()=>{for(const url of mediaUrls)URL.revokeObjectURL(url);mediaUrls.clear()};
 window.addEventListener('pagehide',clearMedia);
 const clear=()=>{attendancePanel=null;attendanceUnknown=false;closeEditor();clearMedia();pages.clear();epoch++;snapshot=null;selected=null;screen.replaceChildren();nav.hidden=true;logout.hidden=true};
 function unavailable(message,login=false,code=null){clear();const p=section('Ruang kerja GASBOLA');p.append(node('p',message));if(code)p.append(node('small','Kode pemeriksaan: '+code,'muted'));if(login){const a=node('a','Verifikasi akun Google');a.href='auth.html?recover=1';p.append(a)}if(!leaving)p.append(button('Coba lagi',()=>api?refresh(null):location.reload()));screen.append(p)}
 function safeReadError(e,stage){const v=e?.message||'';if(['SESSION_REQUIRED','AUTH_REQUIRED','SESSION_CHANGED','42501','session_not_found','refresh_token_not_found','Auth session missing!'].includes(v)||e?.name==='AuthSessionMissingError')return {code:'SESSION',login:true,text:'Sesi atau akses akun belum tersedia. Verifikasi Google pada tab ini.'};if(stage==='RENDER')return {code:'RENDER',login:false,text:'Data diterima, tetapi tampilan belum berhasil dibangun.'};const allowed=['WORKSPACE_CHANGED','INVALID_WORKSPACE_RESPONSE','PGRST202','PGRST301','PGRST116','57014','SDK_UNAVAILABLE'];return {code:allowed.includes(v)?v:'READ',login:false,text:'Data belum dapat dibaca. Tidak ada perpindahan ke server lama.'}}
 function createForm(kind){
  const form=node('form');form.id=kind==='player'?'gbCandidatePlayer':kind==='season'?'gbCandidateSeason':'gbCandidateAgenda';
  const field=(labelText,name,type,values)=>{const l=node('label',labelText),e=node(type==='select'?'select':'input');e.name=name;e.required=true;if(type==='select'){for(const [v,t] of values){const o=node('option',t);o.value=v;e.append(o)}}else e.type=type;l.append(e);form.append(l);return e};
  const status=node('p');status.setAttribute('role','status');
  let read;
  if(kind==='player'){const n=field('Nama pemain','name','text'),p=field('Posisi','position','select',[['GK','Kiper'],['DF','Bek'],['MF','Gelandang'],['FW','Penyerang']]);n.maxLength=60;read=()=>({name:n.value.trim(),position:p.value})}
  else if(kind==='season'){
   const n=field('Nama season','name','text'),start=field('Tanggal mulai','start','date'),end=field('Tanggal akhir','end','date'),cap=field('Kapasitas pemain','capacity','number'),gk=field('Kuota kiper (opsional)','gk','number'),open=field('Pendaftaran','open','select',[['false','Tutup dulu'],['true','Buka pendaftaran']]);n.maxLength=100;cap.min=2;cap.max=100;cap.step=1;cap.value=14;gk.required=false;gk.min=0;gk.max=99;gk.step=1;read=()=>({name:n.value.trim(),start:start.value,end:end.value,capacity:Number(cap.value),open:open.value==='true',gk:gk.value===''?null:Number(gk.value)});
  }
  else{const k=field('Jenis agenda','kind','select',[['TRAINING','Latihan'],['INTERNAL_MATCH','Pertandingan internal']]),t=field('Waktu WIB','starts','datetime-local'),v=field('Lapangan','venue','text'),cap=field('Kapasitas','capacity','number');v.maxLength=160;cap.min=2;cap.max=500;cap.step=1;cap.value=14;read=()=>({kind:k.value,starts:t.value,venue:v.value.trim(),capacity:Number(cap.value)})}
  const b=node('button',kind==='player'?'Tambah pemain':kind==='season'?'Buat season':'Buat agenda');b.type='submit';form.append(b,status);
  form.onsubmit=async e=>{e.preventDefault();if(saving||leaving||!snapshot||!form.reportValidity())return;
   saving=true;const ticket=epoch,club=selected;const value=read();for(const el of form.elements)el.disabled=true;
   try{await api.createWorkspaceItem(kind,value);if(ticket!==epoch||leaving)return;saving=false;closeEditor();await refresh(club)}
   catch{if(ticket!==epoch||leaving)return;status.textContent='Penyimpanan belum terkonfirmasi. Coba lagi dengan data yang sama; jangan membuat pengajuan baru.'}
   finally{saving=false;if(form.isConnected)for(const el of form.elements)el.disabled=false}
  };
  return form;
 }
 function openEditor(kind,trigger){
  if(saving||leaving||attendanceUnknown||!snapshot||editorOpen)return;
  const labels={player:['Tambah pemain','Tambahkan anggota roster tanpa mewajibkan akun Google.'],agenda:['Buat agenda','Tentukan jenis kegiatan, waktu, lokasi dan kapasitas.'],season:['Buat season','Atur periode kompetisi dan pendaftaran pemain.']};
  const meta=labels[kind];if(!meta)return;
  editorTrigger=trigger;editorOpen=true;dialog.classList.add('gb-config-page','gb-supa-config');dialogTitle.textContent=meta[0];dialogBody.replaceChildren();
  const rail=node('aside',undefined,'gb-config-rail');rail.append(node('small','GASBOLA / GAME PLAN','gb-config-eyebrow'),node('h3',meta[0]),node('p',meta[1]),node('p',snapshot.clubs.find(c=>c.id===selected)?.name||'Klub'));
  const form=createForm(kind);form.classList.add('gb-supa-editor-form');dialogBody.append(rail,form);dialog.show();window.scrollTo(0,0);form.querySelector('input,select')?.focus();
 }
 function editorButton(kind,title){const b=button(title,()=>openEditor(kind,b));b.classList.add('gb-supa-create-button');return b}
 function reasonForm(title,handler){
  const form=node('form'),l=node('label','Alasan'),r=node('input');r.required=true;r.minLength=3;r.maxLength=180;l.append(r);const b=node('button',title);b.type='submit';form.append(l,b);form.onsubmit=e=>{e.preventDefault();if(form.reportValidity())handler(r.value.trim())};return form;
 }
 async function runManagement(kind,input,msg){
  if(saving||leaving||!snapshot)return;
  saving=true;const ticket=epoch,club=selected;
  try{await api.createWorkspaceItem(kind,input);if(ticket!==epoch||leaving)return;saving=false;await refresh(club)}
  catch(e){if(ticket!==epoch||leaving)return;if(['40001','22023','42501','55000'].includes(e?.message)){msg.textContent='Perubahan ditolak server. Segarkan data sebelum mencoba lagi.'}else msg.textContent='Penyimpanan belum terkonfirmasi. Ulangi tindakan yang sama.'}
  finally{saving=false}
 }
 function manualControls(players){
  const area=section('Kelola pemain tanpa akun'),panel=node('div'),msg=node('p');msg.setAttribute('role','status');
  area.append(button('Buka pengelolaan pemain',async()=>{
   if(saving||leaving||!snapshot)return;const ticket=epoch;panel.replaceChildren(node('p','Memuat pemain…'));
   try{const ids=new Set(await api.readManualPlayers());if(ticket!==epoch||!area.isConnected)return;panel.replaceChildren();
    for(const p of players.filter(p=>ids.has(p.id)&&['APPROVED','INACTIVE'].includes(p.status))){
     const d=node('details');d.append(node('summary',p.display_name+' · '+label(p.status)));
     const command=(action,extra)=>runManagement('player-manage',{player:p.id,action,...extra},msg);
     if(p.status==='APPROVED'){
      const rename=node('form'),n=node('input');n.value=p.display_name;n.required=true;n.maxLength=60;n.setAttribute('aria-label','Nama pemain');const rb=node('button','Simpan nama');rb.type='submit';rename.append(n,rb);rename.onsubmit=e=>{e.preventDefault();if(rename.reportValidity())command('RENAME',{name:n.value.trim()})};d.append(rename);
      const identity=node('form'),pos=node('select'),jersey=node('input');pos.setAttribute('aria-label','Posisi');for(const v of ['GK','DF','MF','FW']){const o=node('option',v);o.value=v;pos.append(o)}pos.value=p.position;jersey.type='number';jersey.min=1;jersey.max=99;jersey.step=1;jersey.value=p.jersey_number??'';jersey.setAttribute('aria-label','Nomor punggung');const ib=node('button','Simpan posisi dan nomor');ib.type='submit';identity.append(pos,jersey,ib);identity.onsubmit=e=>{e.preventDefault();if(identity.reportValidity())command('IDENTITY',{position:pos.value,jersey:jersey.value===''?null:Number(jersey.value)})};d.append(identity);
     }
     d.append(reasonForm(p.status==='APPROVED'?'Nonaktifkan pemain':'Aktifkan kembali pemain',reason=>command(p.status==='APPROVED'?'RETIRE':'REACTIVATE',{reason})));panel.append(d);
    }
    if(!panel.children.length)panel.append(node('p','Tidak ada pemain manual yang dapat dikelola.'));
   }catch{if(ticket===epoch&&area.isConnected)panel.replaceChildren(node('p','Data pemain berubah atau tidak tersedia. Segarkan data klub.'))}
  }),panel,msg);return area;
 }
 function formationControls(s,plan,context='season'){
  const area=node('details'),panel=node('div'),msg=node('p');area.classList.add('gb-formation-editor');area.append(node('summary','Papan formasi'));msg.setAttribute('role','status');
  const kind=context==='agenda'?'agenda-formation':'formation',parent=context==='agenda'?{agenda:s.id}:{season:s.id};
  const command=async(input)=>{
   if(saving||leaving||attendanceUnknown||!snapshot)return;saving=true;const version=epoch,club=selected;msg.textContent='Menyimpan formasi…';
   try{await api.createWorkspaceItem(kind,{...parent,...input});if(version!==epoch||leaving)return;saving=false;await refresh(club);
    if(context==='agenda'&&tab==='schedule'&&selected===club)document.getElementById('agenda-plan-'+s.id)?.click();
   }catch(e){if(version===epoch&&area.isConnected)msg.textContent=['40001','22023','42501','55000','INVALID_INPUT'].includes(e?.message)?'Formasi ditolak atau data berubah. Periksa rencana dan segarkan.':'Simpan belum terkonfirmasi. Ulangi dengan formasi yang sama.'}
   finally{saving=false}
  };
  const load=button('Muat papan formasi',async()=>{
   if(saving||leaving||attendanceUnknown||!snapshot)return;const version=epoch;saving=true;panel.replaceChildren(node('p','Memuat formasi…'));
   try{const drafts=await (context==='agenda'?api.readAgendaFormationDrafts(s.id):api.readFormationDrafts(s.id));if(version!==epoch||!area.isConnected)return;panel.replaceChildren();
    const pp=plan.team_preparation?.playersPerTeam,n=plan.plan_teams;if(!Number.isInteger(pp)||pp<5||pp>11||!Number.isInteger(n)||n<2||n>8){panel.append(node('p','Simpan rencana tim terlebih dahulu.'));return}
    const teamSelect=node('select'),host=node('div');teamSelect.setAttribute('aria-label','Pilih tim untuk formasi');
    for(let slot=1;slot<=n;slot++){const o=node('option',plan.team_preparation.teams?.[slot-1]?.label||'Tim '+slot);o.value=String(slot);teamSelect.append(o)}
    const forms=new Map();panel.append(teamSelect,host);const build=slot=>{
     const d=drafts.find(x=>x.team_slot===slot),form=node('form'),pitch=node('div',undefined,'gb-supa-pitch'),field=node('div',undefined,'gb-supa-pitch-markings');field.setAttribute('aria-hidden','true');pitch.append(field);
     const instructions=node('p','Geser nomor posisi pada lapangan, atau gunakan tombol panah saat posisi dipilih. Ini rancangan posisi, belum susunan pemain resmi.');
     form.append(instructions,pitch);const advanced=node('details');advanced.append(node('summary','Atur koordinat manual'));const fields=[];
     const clamp=v=>Math.max(5,Math.min(95,Math.round(v)));
     const base=Array.from({length:pp},(_,i)=>({x:i===0?50:20+(i-1)%3*30,y:i===0?90:65-Math.floor((i-1)/3)*20}));
     const color=plan.team_preparation.teams?.[slot-1]?.color;
     for(let i=0;i<pp;i++){const value=d?.points?.[i]??base[i],dot=button(String(i+1),()=>{}),line=node('div',undefined,'gb-supa-coordinate'),x=node('input'),y=node('input');
      dot.classList.add('gb-supa-position');dot.setAttribute('aria-label','Posisi '+(i+1));if(typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color))dot.style.borderColor=color;
      for(const [input,key] of [[x,'x'],[y,'y']]){input.type='number';input.min=5;input.max=95;input.step=1;input.required=true;input.value=value[key];input.setAttribute('aria-label','Posisi '+(i+1)+' '+key)}
      const redraw=()=>{dot.style.left=clamp(Number(x.value))+'%';dot.style.top=clamp(Number(y.value))+'%';dot.setAttribute('aria-label','Posisi '+(i+1)+', X '+x.value+', Y '+y.value)};
      const move=(vx,vy)=>{x.value=clamp(vx);y.value=clamp(vy);redraw()};const pointer=e=>{const rect=pitch.getBoundingClientRect();if(rect.width&&rect.height)move((e.clientX-rect.left)*100/rect.width,(e.clientY-rect.top)*100/rect.height)};
      dot.addEventListener('pointerdown',e=>{if(saving||e.button!==0)return;e.preventDefault();dot.focus();dot.setPointerCapture(e.pointerId)});
      dot.addEventListener('pointermove',e=>{if(!saving&&dot.hasPointerCapture(e.pointerId))pointer(e)});
      dot.addEventListener('pointerup',e=>{if(dot.hasPointerCapture(e.pointerId))dot.releasePointerCapture(e.pointerId)});
      dot.addEventListener('keydown',e=>{const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!dir||saving)return;e.preventDefault();move(Number(x.value)+dir[0]*(e.shiftKey?5:1),Number(y.value)+dir[1]*(e.shiftKey?5:1))});
      x.oninput=y.oninput=redraw;redraw();pitch.append(dot);line.append(node('span','Posisi '+(i+1)),x,y);advanced.append(line);fields.push({x,y,move})
     }
     const controls=node('div',undefined,'gb-supa-formation-actions');controls.append(button('Reset posisi lokal',()=>{if(!saving)fields.forEach((p,i)=>p.move(base[i].x,base[i].y))}));const save=node('button','Simpan formasi');save.type='submit';controls.append(save);form.append(advanced,controls);
     form.onsubmit=e=>{e.preventDefault();if(form.reportValidity())command({slot,action:'SAVE',points:fields.map(p=>({x:Number(p.x.value),y:Number(p.y.value)}))})};
     const wrapper=node('div');wrapper.append(node('p',d?'Draft tersimpan':'Rancangan awal · belum tersimpan'),form);if(d)wrapper.append(reasonForm('Hapus draft',reason=>command({slot,action:'CLEAR',reason})));return wrapper;
    };
    const show=()=>{if(saving&&host.children.length)return;const slot=Number(teamSelect.value);if(!forms.has(slot))forms.set(slot,build(slot));host.replaceChildren(forms.get(slot))};teamSelect.onchange=show;show();
   }catch{if(version===epoch&&area.isConnected)panel.replaceChildren(node('p','Formasi tidak tersedia. Segarkan data.'))}
   finally{saving=false}
  });area.append(load,panel,msg);return area;
 }
 function leagueControls(s){
  const area=node('details'),panel=node('div'),msg=node('p');area.append(node('summary','Konfigurasi liga dan undian tim'));msg.setAttribute('role','status');
  area.append(button('Muat konfigurasi liga',async()=>{
   if(saving||leaving||!snapshot)return;const version=epoch;panel.replaceChildren(node('p','Memuat konfigurasi…'));
   try{
    const plan=await api.readLeaguePlan(s.id);if(version!==epoch||!area.isConnected)return;
    panel.replaceChildren();if(plan.plan_teams!=null&&plan.plan_format!=='LEAGUE_TABLE'){panel.append(node('p','Konfigurasi format lama dipertahankan. Editor format ini belum tersedia pada kandidat.'));return}const form=node('form');
    const field=(title,type,value,min,max)=>{const l=node('label',title),i=node('input');i.type=type;i.value=value??'';i.required=true;if(min!==undefined)i.min=min;if(max!==undefined)i.max=max;l.append(i);form.append(l);return i};
    const teams=field('Jumlah tim','number',plan.plan_teams??2,2,8),dur=field('Menit per pertandingan','number',plan.plan_duration_minutes??20,5,180),legs=field('Putaran liga','number',plan.plan_legs??1,1,2),pp=field('Pemain per tim','number',plan.team_preparation?.playersPerTeam??5,5,11),venue=field('Lapangan','text',plan.plan_venue??'');venue.maxLength=80;
    const labels=node('div'),days=node('div'),count=node('p');let names=[],dayFields=[];
    const refreshNames=()=>{const n=Number(teams.value);if(!Number.isInteger(n)||n<2||n>8)return;const old=names.map(x=>x.value);labels.replaceChildren();names=Array.from({length:n},(_,k)=>{const l=node('label','Tim '+(k+1)),i=node('input');i.required=true;i.minLength=2;i.maxLength=40;i.value=old[k]??plan.team_preparation?.teams?.[k]?.label??('Tim '+String.fromCharCode(65+k));l.append(i);labels.append(l);return i});count.textContent='Jumlah pertandingan: '+(n*(n-1)/2*Number(legs.value))};
    const addDay=(value={})=>{if(dayFields.length>=31)return;const row=node('div'),d=node('input'),t=node('input');d.type='date';d.required=true;d.min=s.starts_on;d.max=s.ends_on;d.value=value.date??s.starts_on;t.type='time';t.required=true;t.value=value.time??'18:00';d.setAttribute('aria-label','Tanggal pertandingan');t.setAttribute('aria-label','Jam WIB');const pair={d,t};const remove=button('Hapus hari',()=>{if(dayFields.length>1){dayFields=dayFields.filter(x=>x!==pair);row.remove()}});row.append(d,t,remove);days.append(row);dayFields.push(pair)};
    teams.onchange=refreshNames;legs.onchange=refreshNames;refreshNames();for(const d of plan.plan_days?.length?plan.plan_days:[{}])addDay(d);
    form.append(count,labels,days,button('Tambah hari',()=>addDay()));const submit=node('button','Simpan konfigurasi liga');submit.type='submit';form.append(submit);
    form.onsubmit=e=>{e.preventDefault();if(form.reportValidity())runManagement('league-plan',{season:s.id,teams:Number(teams.value),duration:Number(dur.value),legs:Number(legs.value),playersPerTeam:Number(pp.value),venue:venue.value.trim(),labels:names.map(x=>x.value.trim()),days:dayFields.map(x=>({date:x.d.value,time:x.t.value}))},msg)};
    panel.append(form);if(plan.plan_teams!=null&&plan.team_preparation)panel.append(formationControls(s,plan));
    if(plan.plan_teams!=null&&s.registration_open===false){const note=node('p','Undian menggunakan konfigurasi yang sudah tersimpan dan mengunci peserta. Simpan perubahan konfigurasi terlebih dahulu.');panel.append(note,button('Bentuk kompetisi dan jadwal',()=>{if(window.confirm('Bentuk kompetisi dari konfigurasi tersimpan dan kunci peserta?'))runManagement('league-generate',{season:s.id},msg)}))}
    else if(plan.plan_teams!=null)panel.append(node('p','Tutup pendaftaran sebelum membentuk kompetisi.'));
   }catch{if(version===epoch&&area.isConnected)panel.replaceChildren(node('p','Konfigurasi tidak tersedia. Segarkan data season.'))}
  }),panel,msg);return area;
 }
 function seasonControls(s,players,competitions){
  const area=node('div'),panel=node('div'),msg=node('p');msg.setAttribute('role','status');let ticket=0;
  const linked=competitions.some(c=>c.season_id===s.id);
  const load=button('Peserta season',async()=>{
   if(saving||leaving||!snapshot)return;
   const version=epoch,t=++ticket;panel.replaceChildren(node('p','Memuat peserta…'));
   try{
    const rows=await api.readSeasonEntries(s.id);
    if(version!==epoch||ticket!==t||!area.isConnected)return;
    panel.replaceChildren();
    const names=new Map(players.map(p=>[p.id,p.display_name])),byId=new Map(rows.map(x=>[x.player_id,x.status]));
    panel.append(node('p',rows.filter(x=>x.status==='ACTIVE').length+' / '+s.capacity+' peserta aktif','muted'));
    for(const r of rows)record(panel,names.get(r.player_id)||'Pemain historis',r.position+' · '+({ACTIVE:'Aktif',ABSENT:'Berhalangan',WITHDRAWN:'Mengundurkan diri',REPLACED:'Diganti'}[r.status]));
    const candidates=players.filter(p=>p.status==='APPROVED'&&(!byId.has(p.id)||byId.get(p.id)==='WITHDRAWN'));
    if(!s.archived_at&&!s.cancelled_at&&!linked&&candidates.length){
     const form=node('form'),sel=node('select');sel.required=true;sel.setAttribute('aria-label','Pilih peserta');
     for(const p of candidates){const o=node('option',p.display_name);o.value=p.id;sel.append(o)}
     const reason=node('input');reason.required=true;reason.minLength=3;reason.maxLength=180;reason.setAttribute('aria-label','Alasan pendaftaran');
     const b=node('button','Daftarkan pemain');b.type='submit';form.append(sel,reason,b);
     form.onsubmit=e=>{e.preventDefault();if(form.reportValidity())runManagement('season-entry',{season:s.id,player:sel.value,reason:reason.value.trim()},msg)};
     panel.append(form);
    }
   }catch{if(version===epoch&&ticket===t&&area.isConnected)panel.replaceChildren(node('p','Peserta belum dapat dibaca. Segarkan data.'))}
  });
  area.append(load,panel);
  if(!s.archived_at&&!s.cancelled_at&&(s.registration_open||!linked))area.append(button(s.registration_open?'Tutup pendaftaran':'Buka pendaftaran',()=>runManagement('season-state',{season:s.id,action:s.registration_open?'CLOSE':'REOPEN'},msg)));
  const more=node('details');more.append(node('summary','Pengelolaan season'));
  if(!s.archived_at&&!s.cancelled_at&&!linked)more.append(reasonForm('Batalkan season',reason=>runManagement('season-state',{season:s.id,action:'CANCEL',reason},msg)));
  if(!s.archived_at)more.append(reasonForm('Arsipkan season',reason=>runManagement('season-state',{season:s.id,action:'ARCHIVE',reason},msg)));
  if(s.archived_at||s.cancelled_at)more.append(reasonForm('Pulihkan season (pendaftaran tetap tutup)',reason=>runManagement('season-state',{season:s.id,action:'UNARCHIVE',reason},msg)));
  if(more.children.length>1)area.append(more);if(!linked&&!s.archived_at&&!s.cancelled_at)area.append(leagueControls(s));area.append(msg);return area;
 }
 function agendaCompetition(a,canManage){
  const d=snapshot,c=d.competitions.find(x=>x.agenda_id===a.id),area=node('div',undefined,'gb-supa-agenda-flow');
  if(c){
   const teams=new Map(d.teams.map(t=>[t.id,t.label])),fixtures=d.fixtures.filter(f=>f.competition_id===c.id);
   area.append(node('p','Tim dan jadwal terbentuk · kehadiran terkunci','workflow-note'));
   if(canManage)area.append(teamEditor(c));
   area.append(paged('Matchday · '+c.name,fixtures,(p,f)=>{record(p,(teams.get(f.home_team_id)||'Tim')+' vs '+(teams.get(f.away_team_id)||'Tim'),date(f.starts_at)+' · '+(f.status==='FINISHED'?f.home_score+' – '+f.away_score:label(f.status)));if(canManage){p.append(matchControls(f,teams,d.clubs.find(x=>x.id===d.selectedClubId)?.role==='OWNER'));if(f.status==='SCHEDULED')p.append(fixtureSchedule(f,fixtures,teams))}if(f.status==='FINISHED')p.append(fixtureRecap(f,c,teams))}));
   area.append(resultControls(c));return area;
  }
  if(!canManage||a.kind!=='INTERNAL_MATCH'||a.archived_at||!['OPEN','CLOSED'].includes(a.status))return area;
  const panel=node('div'),msg=node('p');msg.setAttribute('role','status');
  const load=button('Bagi tim dan atur laga',async()=>{
   if(saving||leaving||attendanceUnknown||!snapshot)return;const version=epoch;panel.replaceChildren(node('p','Memeriksa peserta…'));saving=true;
   try{
    const data=await api.readAgendaPlan(a.id);if(version!==epoch||!area.isConnected)return;
    const p=data.plan,n=data.present+data.guests;panel.replaceChildren();msg.textContent='';
    const formats={FRIENDLY:'Dua tim · satu laga',TROFEO:'Tiga tim · trofeo',FOURFEO:'Empat tim · fourfeo',LEAGUE_TABLE:'Liga / semua bertemu'};
    record(panel,'Peserta yang sah',data.present+' pemain hadir + '+data.guests+' tamu disetujui');
    record(panel,'Kuota maksimum',String(p.capacity));
    if(p.plan_teams!=null&&!Object.hasOwn(formats,p.plan_format)){panel.append(node('p','Format existing dipertahankan. Editor kandidat belum mendukung format ini.'));return}
    const command=async(kind,input)=>{if(saving||leaving||attendanceUnknown)return;saving=true;try{await api.createWorkspaceItem(kind,input);if(version!==epoch||!area.isConnected)return;saving=false;await refresh(selected);if(kind==='agenda-plan')document.getElementById('agenda-plan-'+a.id)?.click()}catch(e){if(version===epoch&&area.isConnected)msg.textContent=['40001','22023','42501','55000','INVALID_INPUT'].includes(e?.message)?'Perubahan ditolak. Muat ulang data dan periksa peserta atau jadwal.':'Belum terkonfirmasi. Ulangi tindakan yang sama.'}finally{saving=false}};
    if(p.plan_teams!=null){
     const min=p.plan_teams,target=p.plan_teams*(p.team_preparation?.playersPerTeam??5),enough=n>=min&&n<=100;
     record(panel,'Rencana tersimpan',p.plan_teams+' tim · '+p.plan_match_count+' laga · '+p.plan_duration_minutes+' menit');
     panel.append(node('p','Peserta '+n+' · minimum sistem '+min+' · target susunan '+target+'. Kuota maksimum bukan syarat undian.'));
     if(n<target)panel.append(node('p','Susunan belum mencapai target pemain per tim. Periksa aturan komunitas sebelum melanjutkan.'));
     if(p.status==='OPEN')panel.append(formationControls(a,p,'agenda'));
     const generate=button('Undi tim dan buat pertandingan',()=>{if(window.confirm('Buat pertandingan resmi dari '+n+' peserta sah? Kehadiran akan dikunci dan tamu pending ditolak.'))command('agenda-generate',{agenda:a.id})});
     generate.disabled=!enough;panel.append(generate);if(!enough)panel.append(node('p',n<min?'Tambahkan peserta hadir hingga minimal '+min+'.':'Jumlah peserta melampaui batas undian sistem (100).'));
    }
    if(p.status==='OPEN'){
     const edit=node('details'),form=node('form');edit.append(node('summary',p.plan_teams==null?'Atur format pertandingan':'Ubah rencana'));
     if(p.plan_teams==null)edit.open=true;
     const field=(label,input)=>{const l=node('label',label);l.append(input);form.append(l);return input};
     const select=(opts,value)=>{const el=node('select');for(const [v,t] of opts){const o=node('option',t);o.value=v;el.append(o)}el.value=String(value);return el};
     const number=(value,min,max)=>{const el=node('input');el.type='number';el.required=true;el.min=min;el.max=max;el.step=1;el.value=value;return el};
     const format=field('Format',select(Object.entries(formats),p.plan_format??'FRIENDLY')),teams=field('Jumlah tim',number(p.plan_teams??2,2,Math.min(8,p.capacity))),duration=field('Durasi per laga (menit)',number(p.plan_duration_minutes??20,5,180)),legs=field('Putaran',select([[1,'Satu'],[2,'Dua']],p.plan_legs??1));
     const club=snapshot.clubs.find(x=>x.id===snapshot.selectedClubId),sport=club?.sport;
     const options=sport==='FUTSAL'?[5]:[5,6,7,8,9,10,11];
     const pp=field('Target pemain per tim',select(options.map(x=>[x,x+'v'+x]),p.team_preparation?.playersPerTeam??(options.includes(7)?7:5)));
     const names=node('div',undefined,'gb-supa-team-labels'),estimate=node('p');let entries=[];const colors=['#db3030','#2864d8','#d9a500','#14804b','#9b4ccd','#e77925','#333333','#888888'];
     const update=()=>{const fixed={FRIENDLY:2,TROFEO:3,FOURFEO:4}[format.value];if(fixed){teams.value=fixed;legs.value='1'}teams.readOnly=!!fixed;legs.disabled=!!fixed;const count=Number(teams.value);if(!Number.isInteger(count)||count<2||count>8)return;
      const old=entries.map(x=>({label:x.label.value,color:x.color.value}));names.replaceChildren();entries=Array.from({length:count},(_,i)=>{const row=node('div'),label=node('input'),color=node('input');label.required=true;label.minLength=2;label.maxLength=40;label.setAttribute('aria-label','Nama tim '+(i+1));label.value=old[i]?.label??p.team_preparation?.teams?.[i]?.label??('Tim '+String.fromCharCode(65+i));color.type='color';color.setAttribute('aria-label','Warna tim '+(i+1));color.value=old[i]?.color??p.team_preparation?.teams?.[i]?.color??colors[i];row.append(label,color);names.append(row);return {label,color}});estimate.textContent=count*(count-1)/2*Number(legs.value)+' pertandingan · target '+count*Number(pp.value)+' pemain'};
     format.onchange=teams.onchange=legs.onchange=pp.onchange=update;form.append(names,estimate);update();const save=node('button','Simpan rencana tim');save.type='submit';form.append(save);form.onsubmit=e=>{e.preventDefault();if(form.reportValidity())command('agenda-plan',{agenda:a.id,format:format.value,teams:Number(teams.value),duration:Number(duration.value),legs:Number(legs.value),playersPerTeam:Number(pp.value),labels:entries.map(x=>x.label.value.trim()),colors:entries.map(x=>x.color.value)})};edit.append(form);panel.append(edit);
    }else if(p.plan_teams==null)panel.append(node('p','Buka kembali agenda untuk menyusun rencana.'));
   }catch{if(version===epoch&&area.isConnected)panel.replaceChildren(node('p','Rencana tidak tersedia. Segarkan data.'))}finally{saving=false}
  });load.id='agenda-plan-'+a.id;area.append(load,panel,msg);return area;
 }
 function agendaControls(a,players){
  const area=node('div'),msg=node('p');msg.setAttribute('role','status');
  let retryInput=null;const retry=button('Ulangi pencatatan yang sama',()=>{if(retryInput)command(retryInput.kind,retryInput.input)});retry.hidden=true;
  let loadTicket=0,loaded=false,rowsById=new Map(),rowNodes=new Map(),unresolved=null,localPlayers=players,localAgenda=a;
  const current=()=>area.isConnected&&!leaving;
  const statusText={PRESENT:'Hadir',MAYBE:'Ragu',ABSENT:'Tidak hadir',WAITING:'Antrean'};
  const panel=node('div',undefined,'gb-supa-attendance-panel'),search=node('input'),list=node('div'),summary=node('p'),add=node('form'),name=node('input'),position=node('select'),submit=node('button','Tambah dan catat hadir');
  search.type='search';search.placeholder='Cari nama / nomor pemain';search.setAttribute('aria-label','Cari pemain');name.placeholder='Nama pemain baru';name.maxLength=60;name.required=true;name.setAttribute('aria-label','Nama pemain baru');position.setAttribute('aria-label','Posisi pemain baru');
  for(const [v,label] of [['FW','Penyerang'],['MF','Gelandang'],['DF','Bek'],['GK','Kiper']]){const o=node('option',label);o.value=v;position.append(o)}submit.type='submit';add.append(name,position,submit);add.hidden=true;
  const show=()=>{const q=search.value.trim().toLocaleLowerCase('id-ID');let count=0;for(const [id,r] of rowNodes){const p=localPlayers.find(x=>x.id===id);r.hidden=!p||!(p.display_name+' '+(p.player_number??'')+' '+(p.jersey_number??'')).toLocaleLowerCase('id-ID').includes(q);if(!r.hidden)count++}summary.textContent=rowsById.size?'Hadir '+[...rowsById.values()].filter(r=>r.status==='PRESENT').length+' · Antrean '+[...rowsById.values()].filter(r=>r.status==='WAITING').length+' · '+count+' pemain ditampilkan':count+' pemain ditampilkan'};
  search.oninput=show;
  function draw(rows){
   rowsById=new Map(rows.map(r=>[r.player_id,r]));
   const active=localPlayers.filter(p=>p.status==='APPROVED'),ids=new Set(active.map(p=>p.id));
   for(const [id,r] of rowNodes)if(!ids.has(id)){r.remove();rowNodes.delete(id)}
   for(const p of active){let r=rowNodes.get(p.id);const state=rowsById.get(p.id)?.status;
    if(!r){r=node('div',undefined,'row gb-supa-attendance-row');const title=node('strong'),status=node('p',undefined,'muted'),actions=node('div',undefined,'gb-supa-attendance-actions');r.append(title,status,actions);r._title=title;r._status=status;r._actions=actions;r._buttons=[];
     for(const [value,text] of [['PRESENT','Hadir'],['MAYBE','Ragu'],['ABSENT','Tidak hadir']]){const b=button(text,()=>command('attendance',{agenda:a.id,player:p.id,status:value}));b.dataset.attendance=value;actions.append(b);r._buttons.push(b)}rowNodes.set(p.id,r);list.append(r)}
    r._title.textContent=p.display_name+(p.player_number!=null?' · #'+p.player_number:'')+' · '+(p.position||'—');r._status.textContent=statusText[state]||'Belum dicatat';r._actions.hidden=localAgenda.status!=='OPEN';for(const b of r._buttons){b.disabled=state===b.dataset.attendance;b.setAttribute('aria-pressed',String(state===b.dataset.attendance))}
   }
   add.hidden=localAgenda.status!=='OPEN';show();
  }
  const reread=async()=>{const d=await api.readWorkspace(selected);if(!current()||d.selectedClubId!==selected)throw Error('WORKSPACE_CHANGED');const next=d.agendas.find(x=>x.id===a.id);const club=d.clubs.find(x=>x.id===d.selectedClubId);if(!next||next.archived_at||!['OPEN','CLOSED'].includes(next.status)||club?.status!=='APPROVED'||club?.member_status!=='APPROVED'||!['OWNER','MATCH_ADMIN'].includes(club?.role))throw Error('WORKSPACE_CHANGED');snapshot=d;localAgenda=next;localPlayers=d.players;return api.readAgendaAttendance(a.id)};
  const command=async(kind,input)=>{
   if(saving||leaving||!snapshot)return;
   if(kind==='agenda-state'){if(attendanceUnknown){msg.textContent='Selesaikan pencatatan yang belum terkonfirmasi terlebih dahulu.';return}saving=true;try{await api.createWorkspaceItem(kind,input);saving=false;await refresh(selected)}catch{msg.textContent='Perubahan agenda belum terkonfirmasi. Periksa data.'}finally{saving=false}return}
   if(!loaded||attendancePanel!==area)return;
   const key=JSON.stringify([kind,input]);if(unresolved&&unresolved!==key){msg.textContent='Ulangi tindakan yang belum terkonfirmasi terlebih dahulu.';return}
   saving=true;const version=epoch;let committed=false;msg.textContent='Menyimpan…';
   try{await api.createWorkspaceItem(kind,input);committed=true;unresolved=null;attendanceUnknown=false;retryInput=null;retry.hidden=true;if(kind==='player-attendance')name.value='';
    if(version!==epoch||!current())return;
    const rows=await reread();if(version!==epoch||!current())return;draw(rows);msg.textContent='Tersimpan.'; 
   }catch(e){if(version!==epoch||!current())return;if(committed){loaded=false;msg.textContent='Server mengonfirmasi simpan. Muat daftar hadir untuk memperbarui tampilan.'}
    else if(['40001','22023','42501','55000'].includes(e?.message)){unresolved=null;attendanceUnknown=false;retryInput=null;retry.hidden=true;loaded=false;msg.textContent='Perubahan ditolak server. Muat daftar hadir kembali.'}
    else{unresolved=key;attendanceUnknown=true;retryInput={kind,input:{...input}};retry.hidden=false;msg.textContent='Belum terkonfirmasi. Ulangi tindakan yang sama, jangan buat pemain baru lagi.'}
   }finally{saving=false}
  };
  if(['OPEN','CLOSED'].includes(a.status)&&!a.archived_at){
   area.append(button(a.status==='OPEN'?'Tutup agenda':'Buka kembali agenda',()=>command('agenda-state',{agenda:a.id,action:a.status==='OPEN'?'CLOSE':'REOPEN'})));
   panel.hidden=true;panel.append(search,summary,list,add);
   add.onsubmit=e=>{e.preventDefault();if(add.reportValidity())command('player-attendance',{agenda:a.id,name:name.value.trim(),position:position.value})};
   const open=button('Daftar hadir',async()=>{if(saving||leaving||!snapshot)return;if(attendanceUnknown){msg.textContent='Selesaikan tindakan yang belum terkonfirmasi dahulu.';return}const ticket=++loadTicket,version=epoch;saving=true;msg.textContent='Memuat kehadiran…';
    try{const rows=await reread();if(ticket!==loadTicket||version!==epoch||!current())return;if(attendancePanel&&attendancePanel!==area){const old=attendancePanel.querySelector('.gb-supa-attendance-panel');if(old)old.hidden=true}attendancePanel=area;panel.hidden=false;loaded=true;draw(rows);msg.textContent=''}
    catch{loaded=false;msg.textContent='Kehadiran tidak tersedia. Pilih agenda lagi.'}finally{saving=false}
   });open.id='attendance-'+a.id;area.append(open,panel);
  }
  const actions=a.archived_at&&a.status==='CANCELLED'?[['RESTORE','Pulihkan dari arsip (tetap dibatalkan)']]:!a.archived_at&&['OPEN','CLOSED','CANCELLED'].includes(a.status)?[...(['OPEN','CLOSED'].includes(a.status)?[['CANCEL','Batalkan agenda']]:[]),['ARCHIVE','Arsipkan agenda']]:[];
  if(actions.length){const more=node('details');more.append(node('summary','Pengelolaan agenda'));for(const [action,title] of actions)more.append(reasonForm(title,reason=>{if(!attendanceUnknown)runManagement('agenda-state',{agenda:a.id,action,reason},msg)}));area.append(more)}
  area.append(msg,retry);return area;
 }
 function fixtureSchedule(f,fixtures,teams){
  const area=node('details'),msg=node('p');area.append(node('summary','Ubah jadwal pertandingan'));msg.setAttribute('role','status');
  const form=node('form'),start=node('input'),r=node('input');start.type='datetime-local';start.required=true;const stamp=Date.parse(f.starts_at);if(Number.isFinite(stamp))start.value=new Date(stamp+25200000).toISOString().slice(0,16);start.setAttribute('aria-label','Waktu baru WIB');r.required=true;r.minLength=3;r.maxLength=180;r.setAttribute('aria-label','Alasan perubahan jadwal');const b=node('button','Simpan jadwal');b.type='submit';form.append(start,r,b);form.onsubmit=e=>{e.preventDefault();if(form.reportValidity())runManagement('fixture-schedule',{fixture:f.id,action:'RESCHEDULE',starts:start.value,reason:r.value.trim()},msg)};area.append(form);
  const others=fixtures.filter(x=>x.id!==f.id&&x.competition_id===f.competition_id&&x.status==='SCHEDULED');
  if(others.length){const swap=node('form'),sel=node('select'),reason=node('input');sel.setAttribute('aria-label','Tukar dengan pertandingan');for(const x of others){const o=node('option',(teams.get(x.home_team_id)||'Tim')+' vs '+(teams.get(x.away_team_id)||'Tim')+' · '+date(x.starts_at));o.value=x.id;sel.append(o)}reason.required=true;reason.minLength=3;reason.maxLength=180;reason.setAttribute('aria-label','Alasan pertukaran');const sb=node('button','Tukar jadwal');sb.type='submit';swap.append(sel,reason,sb);swap.onsubmit=e=>{e.preventDefault();if(swap.reportValidity()&&window.confirm('Tukar waktu kedua pertandingan?'))runManagement('fixture-schedule',{fixture:f.id,action:'SWAP',other:sel.value,reason:reason.value.trim()},msg)};area.append(swap)}area.append(msg);return area;
 }
 function replacementControls(f,command,players){
  const area=node('details'),panel=node('div');area.append(node('summary','Penggantian pemain sebelum laga'));
  area.append(button('Muat opsi pengganti',async()=>{if(saving||leaving||!snapshot)return;const version=epoch;panel.replaceChildren(node('p','Memuat opsi…'));try{const d=await api.readReplacementOptions(f.id);if(version!==epoch||!area.isConnected)return;panel.replaceChildren();const names=new Map(players.map(x=>[x.id,x.display_name]));
    for(const o of d.originals){const part=node('details');part.append(node('summary',o.display_name+(o.replacement?' → '+(names.get(o.replacement)||'Pengganti') :'')));
     const candidates=d.candidates.filter(p=>(p.position==='GK')===(o.position==='GK'));if(candidates.length){const form=node('form'),sel=node('select'),r=node('input');sel.setAttribute('aria-label','Pemain pengganti');for(const p of candidates){const opt=node('option',p.id);opt.textContent=snapshot.players.find(x=>x.id===p.id)?.display_name||'Pemain';opt.value=p.id;sel.append(opt)}r.required=true;r.minLength=3;r.maxLength=180;r.setAttribute('aria-label','Alasan penggantian');const b=node('button','Simpan penggantian');b.type='submit';form.append(sel,r,b);form.onsubmit=e=>{e.preventDefault();if(form.reportValidity())command('fixture-replacement',{action:'REPLACE',original:o.id,player:sel.value,reason:r.value.trim()})};part.append(form)}
     if(o.replacement)part.append(reasonForm('Kembalikan pemain asli',reason=>command('fixture-replacement',{action:'UNDO',original:o.id,reason})));panel.append(part)
    }if(!d.originals.length)panel.append(node('p','Tidak ada pemain yang dapat diganti.'));
   }catch{if(version===epoch&&area.isConnected)panel.replaceChildren(node('p','Opsi pengganti tidak tersedia. Segarkan data.'))}}),panel);return area;
 }
 function matchControls(f,teams,owner){
  const area=node('details'),panel=node('div'),msg=node('p');area.append(node('summary','Kontrol pertandingan'));msg.setAttribute('role','status');let ticket=0;
  const command=async(kind,extra)=>{
   if(saving||leaving||!snapshot)return;saving=true;const version=epoch,club=selected;
   try{await api.createWorkspaceItem(kind,{fixture:f.id,...extra});if(version!==epoch||leaving)return;saving=false;await refresh(club);if(selected===club&&tab==='schedule'){const next=document.getElementById('match-'+f.id);if(next){next.closest('details').open=true;next.click()}}}
   catch(e){if(version===epoch&&!leaving)msg.textContent=['40001','22023','42501','55000','INVALID_INPUT'].includes(e?.message)?'Tindakan ditolak atau data berubah. Segarkan data sebelum mencoba lagi.':e?.message==='MATCH_RECOVERY_REQUIRED'?'Segarkan halaman dan gunakan Pulihkan catatan pertandingan. Jangan mencatat ulang.':'Penyimpanan belum terkonfirmasi. Segarkan halaman; periksa pemulihan dan histori sebelum mencoba lagi.'}
   finally{saving=false}
  };
  const load=button('Muat pertandingan',async()=>{
   if(saving||leaving||!snapshot)return;const version=epoch,t=++ticket;panel.replaceChildren(node('p','Memuat pertandingan…'));
   try{
    const d=await api.readMatch(f.id);if(version!==epoch||ticket!==t||!area.isConnected)return;
    const row=d.fixture,players=d.players;panel.replaceChildren();
    const score=node('h2',(teams.get(row.home_team_id)||'Tim A')+' '+(row.home_score??0)+' – '+(row.away_score??0)+' '+(teams.get(row.away_team_id)||'Tim B'));panel.append(score);
    const clock=node('p');panel.append(clock);
    const tick=()=>{if(!clock.isConnected)return false;const ms=row.clock_end_at?Math.max(0,Date.parse(row.clock_end_at)-Date.now()):row.clock_remaining_ms;const sec=Math.ceil(Math.max(0,ms??0)/1000);clock.textContent='Estimasi waktu: '+String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')+' · '+(row.status==='FINISHED'?'Selesai':row.clock_end_at&&sec>0?'Berjalan':'Berhenti');return true};tick();
    if(row.clock_end_at&&row.status==='SCHEDULED'){const timer=setInterval(()=>{if(!tick())clearInterval(timer)},500)}
    const names=new Map(players.map(p=>[p.id,p.display_name]));
    const opts=(sel,items,blank)=>{if(blank!==undefined){const o=node('option',blank);o.value='';sel.append(o)}for(const p of items){const o=node('option',p.display_name+' · '+(teams.get(p.team_id)||'Tim'));o.value=p.id;sel.append(o)}};
    if(row.status==='SCHEDULED'){
     if(snapshot.competitions.some(c=>c.id===f.competition_id&&c.season_id))panel.append(replacementControls(f,command,players));
     panel.append(row.clock_end_at?button('Jeda timer',()=>command('match-clock',{action:'PAUSE'})):button('Mulai / lanjutkan',()=>command('match-clock',{action:'START'})),button('Reset waktu',()=>{if(window.confirm('Reset waktu tanpa menghapus gol?'))command('match-clock',{action:'RESET'})}));
     const actions=node('div',undefined,'gb-supa-actions'),editor=node('div');
     for(const id of [row.home_team_id,row.away_team_id]){
      const open=button('+ Aktivitas '+teams.get(id),()=>{
       if(saving)return;
       editor.replaceChildren(eventForm(id));editor.querySelector('select')?.focus();
      });
      actions.append(open);
     }
     panel.append(actions,editor);
    }
    function eventForm(teamId,original=null){
     const form=node('form'),side=node('select'),type=node('select'),person=node('select'),assist=node('select'),minute=node('input');
     const field=(title,input)=>{const l=node('label',title);input.setAttribute('aria-label',title);l.append(input);form.append(l)};
     form.append(node('h3',original?'Koreksi kejadian':'Aktivitas '+teams.get(teamId)));
     const option=(select,value,title)=>{const o=node('option',title);o.value=value;select.append(o)};
     if(original){
      for(const id of [row.home_team_id,row.away_team_id])option(side,id,teams.get(id));
      side.value=teamId;field('Tim pemain',side);
     }
     for(const [kind,title] of [['GOAL','Gol'],['OWN_GOAL','Gol bunuh diri'],['SAVE','Penyelamatan']])option(type,kind,title);
     type.value=original?.event_type??'GOAL';
     const populateAssist=()=>{
      const previous=assist.value;
      const player=players.find(p=>p.id===person.value);
      assist.replaceChildren();opts(assist,type.value==='GOAL'&&player?players.filter(p=>p.team_id===player.team_id&&p.id!==player.id):[],'Tanpa assist');
      if([...assist.options].some(o=>o.value===previous))assist.value=previous;
      assist.disabled=type.value!=='GOAL'||!player;
     };
     const populatePlayers=()=>{
      person.replaceChildren();opts(person,players.filter(p=>p.team_id===(original?side.value:teamId)),'Pilih pemain');
      populateAssist();
     };
     person.required=true;side.onchange=populatePlayers;person.onchange=type.onchange=populateAssist;
     populatePlayers();if(original){person.value=original.participant_id;populateAssist();assist.value=original.assist_participant_id??''}
     minute.type='number';minute.min=0;minute.max=180;minute.step=1;minute.value=original?.minute??'';
     field('Kejadian',type);field('Pemain',person);field('Assist',assist);field('Menit',minute);
     if(!original)form.append(node('small','Kosongkan untuk memakai menit server saat timer berjalan.'));
     const reason=node('input');
     if(original){reason.required=true;reason.minLength=3;reason.maxLength=180;field('Alasan koreksi',reason)}
     const submit=node('button',original?'Simpan koreksi':'Catat kejadian');submit.type='submit';form.append(submit);
     form.onsubmit=e=>{
      e.preventDefault();if(!form.reportValidity())return;
      const input={action:original?'EDIT':'ADD',kind:type.value,participant:person.value,assist:assist.value||null,minute:minute.value===''?null:Number(minute.value)};
      if(original)Object.assign(input,{event:original.id,reason:reason.value.trim()});
      command('match-event',input);
     };
     return form;
    }
    const history=section('Peristiwa pertandingan');
    for(const e of d.events){
     const player=players.find(p=>p.id===e.participant_id);
     record(history,(e.event_type==='GOAL'?'Gol':e.event_type==='OWN_GOAL'?'Gol bunuh diri':'Penyelamatan')+' · '+names.get(e.participant_id),
      [teams.get(player.team_id),e.minute==null?'':e.minute+"'",e.assist_participant_id?'Assist '+names.get(e.assist_participant_id):'',e.voided_at?'Dibatalkan':''].filter(Boolean).join(' · '));
     if(row.status==='SCHEDULED'&&!e.voided_at){
      const correction=node('details'),cancel=node('details');
      correction.append(node('summary','Koreksi kejadian'));
      correction.ontoggle=()=>{if(correction.open&&!correction.querySelector('form'))correction.append(eventForm(player.team_id,e))};
      cancel.append(node('summary','Batalkan catatan'),reasonForm('Batalkan peristiwa',reason=>command('match-event',{action:'VOID',event:e.id,reason})));
      history.append(correction,cancel);
     }
    }
    panel.append(history);
    if(row.status==='SCHEDULED'){
     const fin=node('details');fin.append(node('summary','Finalisasi hasil'));const form=node('form'),checks=[],keepers=[],motm=node('select');
     form.append(node('p','Centang pemain yang benar-benar bermain. Pilih MOTM dan kiper clean sheet bila sesuai.'));
     for(const p of players){const l=node('label'),check=node('input');check.type='checkbox';l.append(check,node('span',p.display_name+' · '+(teams.get(p.team_id)||'Tim')));form.append(l);checks.push({id:p.id,check});if(p.position==='GK'){const kl=node('label'),k=node('input');k.type='checkbox';kl.append(k,node('span','Clean sheet '+p.display_name));form.append(kl);keepers.push({id:p.id,check:k})}}
     opts(motm,players,'Tanpa MOTM');motm.setAttribute('aria-label','MOTM');const b=node('button','Finalisasi skor');b.type='submit';form.append(motm,b);
     form.onsubmit=e=>{e.preventDefault();if(window.confirm('Finalisasi hasil pertandingan dan statistik resmi?'))command('match-finish',{played:checks.filter(x=>x.check.checked).map(x=>x.id),motm:motm.value||null,keepers:keepers.filter(x=>x.check.checked).map(x=>x.id)})};fin.append(form);panel.append(fin);
    }else if(owner)panel.append(reasonForm('Buka kembali hasil',reason=>command('match-reopen',{reason})));
   }catch{if(version===epoch&&ticket===t&&area.isConnected)panel.replaceChildren(node('p','Pertandingan belum dapat dibaca. Segarkan data klub.'))}
  });load.id='match-'+f.id;area.append(load,panel,msg);return area;
 }
 function teamEditor(c){
  const area=node('details'),panel=node('div'),msg=node('p');area.append(node('summary',c.name+' · Kelola tim'));msg.setAttribute('role','status');
  area.append(button('Muat susunan tim',async()=>{if(saving||leaving||!snapshot)return;const version=epoch;panel.replaceChildren(node('p','Memuat tim…'));
   try{const d=await api.readTeamEditor(c.id);if(version!==epoch||!area.isConnected)return;panel.replaceChildren();
    const identity=node('form'),fields=[];for(const t of d.teams){const l=node('label','Nama tim '+t.team_slot),name=node('input'),color=node('input');name.required=true;name.minLength=2;name.maxLength=40;name.value=t.label;color.type='color';color.value=t.color;color.setAttribute('aria-label','Warna '+t.label);l.append(name,color);identity.append(l);fields.push({id:t.id,name,color})}
    const reason=node('input');reason.required=true;reason.minLength=3;reason.maxLength=180;reason.setAttribute('aria-label','Alasan perubahan identitas');const b=node('button','Simpan nama dan warna');b.type='submit';identity.append(reason,b);
    identity.onsubmit=e=>{e.preventDefault();if(identity.reportValidity())runManagement('team-edit',{competition:c.id,action:'IDENTITY',reason:reason.value.trim(),teams:fields.map(t=>({id:t.id,label:t.name.value.trim(),color:t.color.value}))},msg)};panel.append(identity);
    const roster=node('form'),choices=[];roster.append(node('p','Pindahkan pemain sebelum pertandingan. Perubahan susunan tim dapat mereset formasi tim terdampak.'));
    for(const p of d.players.filter(p=>!p.is_replacement)){const l=node('label',p.display_name+' · '+p.position),sel=node('select');for(const t of d.teams){const o=node('option',t.label);o.value=t.id;sel.append(o)}sel.value=p.team_id;l.append(sel);roster.append(l);choices.push({id:p.id,sel})}
    const r=node('input');r.required=true;r.minLength=3;r.maxLength=180;r.setAttribute('aria-label','Alasan perubahan susunan');const rb=node('button','Simpan susunan tim');rb.type='submit';roster.append(r,rb);roster.onsubmit=e=>{e.preventDefault();if(roster.reportValidity()&&window.confirm('Simpan susunan dan reset formasi tim yang berubah?'))runManagement('team-edit',{competition:c.id,action:'ROSTER',reason:r.value.trim(),teams:d.teams.map(t=>({id:t.id,participant_ids:choices.filter(p=>p.sel.value===t.id).map(p=>p.id)}))},msg)};panel.append(roster);
   }catch{if(version===epoch&&area.isConnected)panel.replaceChildren(node('p','Susunan tidak tersedia. Segarkan data.'))}
  }),panel,msg);return area;
 }
 function resultControls(c){
  const area=node('section'),panel=node('div'),open=button('Klasemen dan statistik · '+c.name,async()=>{
   if(saving||leaving||!snapshot||open.disabled)return;
   if(panel.childElementCount&&!panel.hidden&&open.getAttribute('aria-expanded')==='true'){
    panel.hidden=true;open.setAttribute('aria-expanded','false');return;
   }
   const version=epoch;panel.hidden=false;open.disabled=true;open.setAttribute('aria-expanded','true');
   panel.replaceChildren(node('p','Memuat hasil resmi…'));
   try{
    const results=await api.readCompetitionResults(c.id);if(version!==epoch||!area.isConnected)return;
    const standings=list('Klasemen',results.standings,t=>[t.ranking+'. '+t.team_label,
     t.points+' poin · '+t.played+' main · '+t.won+' menang · '+t.drawn+' seri · '+t.lost+' kalah · '+t.goals_for+' gol masuk · '+t.goals_against+' kebobolan · selisih '+t.goal_difference]);
    const statistics=paged('Statistik pemain · '+c.name,results.players,(parent,p)=>{
     record(parent,p.display_name,[p.played+' main',p.wins+' menang',p.draws+' seri',p.losses+' kalah',p.goals+' gol',p.assists+' assist',p.saves+' penyelamatan',p.own_goals+' gol bunuh diri',p.clean_sheets+' clean sheet',p.motm+' MOTM'].join(' · '));
    },c.id);
    panel.replaceChildren(standings,statistics);
   }catch{if(version===epoch&&area.isConnected){open.setAttribute('aria-expanded','false');panel.replaceChildren(node('p','Hasil belum dapat dimuat. Segarkan data klub lalu coba lagi.'))}}
   finally{open.disabled=false}
  });
  open.setAttribute('aria-expanded','false');area.append(open,panel);return area;
 }
 function fixtureRecap(f,c,teams){
  const area=node('section'),panel=node('div'),open=button('Pratinjau rekap hasil',async()=>{
   if(saving||leaving||!snapshot||open.disabled)return;const version=epoch;
   open.disabled=true;panel.replaceChildren(node('p','Memeriksa hasil resmi…'));
   try{
    const fixture=await api.readOfficialFixture(f.id);
    if(version!==epoch||!area.isConnected)return;
    const home=teams.get(fixture.home_team_id),away=teams.get(fixture.away_team_id);
    if(fixture.status!=='FINISHED'||!home||!away||![fixture.home_score,fixture.away_score].every(n=>Number.isInteger(n)&&n>=0))throw Error('INVALID_RESULT');
    const club=snapshot.clubs.find(x=>x.id===selected);
    const content=[club.name,c.name,date(f.starts_at),home+' '+fixture.home_score+' – '+fixture.away_score+' '+away,'Hasil resmi'].join('\n');
    const download=node('a','Unduh rekap (.txt)'),url=URL.createObjectURL(new Blob([content+'\n'],{type:'text/plain;charset=utf-8'}));
    if(area.dataset.downloadUrl){URL.revokeObjectURL(area.dataset.downloadUrl);mediaUrls.delete(area.dataset.downloadUrl)}
    area.dataset.downloadUrl=url;mediaUrls.add(url);download.href=url;download.download='rekap-'+f.id+'.txt';
    panel.replaceChildren(node('pre',content,'gb-supa-recap'),download);
   }catch{if(version===epoch&&area.isConnected)panel.replaceChildren(node('p','Hasil berubah atau tidak tersedia. Segarkan jadwal sebelum membuat rekap.'))}
   finally{open.disabled=false}
  });area.append(open,panel);return area;
 }
 function businessCenter(club){
  const area=section('Business Center · Kas dan iuran'),panel=node('div'),msg=node('p');msg.setAttribute('role','status');let loading=false;
  const rp=v=>'Rp '+new Intl.NumberFormat('id-ID').format(v);
  const load=button('Buka kas dan iuran',async()=>{
   if(loading||saving||leaving||!snapshot)return;loading=true;load.disabled=true;const version=epoch;
   const current=()=>version===epoch&&area.isConnected&&!leaving;
   panel.replaceChildren(node('p','Memuat keuangan…'));msg.textContent='';
   try{
    const d=await api.readFinance();if(!current())return;panel.replaceChildren();
    const s=d.summary;record(panel,'Total iuran',rp(s.invoiceIdr));record(panel,'Sudah diterima',rp(s.paidIdr));record(panel,'Belum diterima',rp(s.unpaidIdr));record(panel,'Iuran gratis',String(s.freeCount));
    if(s.scope==='SELF'){for(const x of s.ownRecentDues)record(panel,x.starts_on+' – '+x.ends_on,rp(x.amount_idr)+' · '+({PAID:'Lunas',PARTIAL:'Sebagian · sisa '+rp(x.amount_idr-(x.paid_amount_idr||0)),UNPAID:'Belum lunas',FREE:'Gratis'}[x.payment_status]||x.payment_status));return}
    record(panel,'Saldo kas klub',rp(s.clubBalanceIdr));record(panel,'Kas masuk',rp(s.cash.inIdr));record(panel,'Kas keluar',rp(s.cash.outIdr));
    const canWrite=writable&&['OWNER','TREASURER'].includes(club.role);
    const command=async(action,payload,confirmation)=>{
     if(saving||leaving||!current()||!window.confirm(confirmation))return;saving=true;msg.textContent='Menyimpan catatan…';
     try{await api.saveFinance(action,payload);if(!current())return;msg.textContent='Catatan tersimpan.';saving=false;await load.onclick()}
     catch(e){if(current())msg.textContent=['INVALID_INPUT','40001','22023','42501','55000','23505'].includes(e?.message)?'Catatan ditolak. Periksa data dan segarkan.':'Hasil belum terkonfirmasi. Jangan ulangi dengan data berbeda; periksa histori sebelum mencoba lagi.'}
     finally{saving=false}
    };
    const names=new Map(snapshot.players.map(p=>[p.id,p.display_name])),cycleNames=new Map(d.cycles.map(c=>[c.id,c.starts_on+' – '+c.ends_on]));
    const page=(title,items,renderRow)=>{const details=node('details'),body=node('div');details.append(node('summary',title+' ('+items.length+')'));let i=0;const draw=()=>{body.replaceChildren();for(const item of items.slice(i,i+8))renderRow(body,item);if(!items.length)body.append(node('p','Belum ada data.'));if(items.length>8){const prev=button('Sebelumnya',()=>{i=Math.max(0,i-8);draw()}),next=button('Berikutnya',()=>{i+=8;draw()});prev.disabled=i===0;next.disabled=i+8>=items.length;body.append(prev,node('span',' '+(i/8+1)+' / '+Math.ceil(items.length/8)+' '),next)}};draw();details.append(body);panel.append(details)};
    page('Periode iuran',d.cycles,(p,x)=>record(p,cycleNames.get(x.id),rp(x.fee_idr)+(x.goalkeeper_free?' · Kiper gratis':'')));
    page('Tagihan pemain',d.dues,(p,x)=>{record(p,names.get(x.player_id)||'Pemain historis',cycleNames.get(x.cycle_id)+' · '+rp(x.amount_idr)+' · '+({PAID:'Lunas',PARTIAL:'Sebagian · sisa '+rp(x.amount_idr-(x.paid_amount_idr||0)),UNPAID:'Belum lunas',FREE:'Gratis'}[x.status]));if(canWrite&&['UNPAID','PARTIAL'].includes(x.status)){
     const remaining=x.amount_idr-(x.paid_amount_idr||0),input=document.createElement('input');
     input.type='number';input.inputMode='numeric';input.min='1';input.max=String(remaining);input.required=true;input.value=String(remaining);
     input.setAttribute('aria-label','Uang diterima untuk '+(names.get(x.player_id)||'pemain')+' (Rp)');
     p.append('Uang diterima (Rp)',input,button('Catat iuran diterima',()=>{
      if(!input.reportValidity())return;
      const amount=Number(input.value);
      return command('PAY_DUE',{due:x.id,amount,expectedPaid:x.paid_amount_idr||0},'Sudah menerima '+rp(amount)+'? Sisa tagihan '+rp(remaining-amount)+'. Hanya catatan kas manual.');
     }));
    }});
    page('Histori kas',d.entries,(p,x)=>{record(p,x.title,(x.direction==='IN'?'+ ':'− ')+rp(x.amount_idr)+' · '+date(x.recorded_at)+(x.reversed?' · Dikoreksi':''));if(canWrite&&!x.reversed&&x.entry_kind!=='REVERSAL')p.append(reasonForm('Koreksi catatan',reason=>command('REVERSE',{entry:x.id,reason},'Buat jurnal pembalik untuk catatan '+rp(x.amount_idr)+'? Histori asli tetap tersimpan.')))});
    if(canWrite){
     const box=node('details');box.append(node('summary','Buat periode iuran'));
     const form=node('form'),start=node('input'),end=node('input'),fee=node('input'),gk=node('input');start.type=end.type='date';start.required=end.required=true;fee.type='number';fee.min=0;fee.max=10000000;fee.step=1;fee.required=true;gk.type='checkbox';const field=(title,input)=>{const l=node('label',title);input.setAttribute('aria-label',title);l.append(input);form.append(l)};field('Mulai',start);field('Selesai',end);field('Iuran per pemain (Rp)',fee);field('Kiper gratis',gk);const b=node('button','Buat tagihan periode');b.type='submit';form.append(b);form.onsubmit=e=>{e.preventDefault();if(form.reportValidity())command('CREATE_CYCLE',{start:start.value,end:end.value,fee:Number(fee.value),goalkeeperFree:gk.checked},'Buat periode dan tagihan untuk anggota klub yang memenuhi syarat?')};box.append(form);panel.append(box);
     if(d.cycles.length){const cash=node('details');cash.append(node('summary','Catat pemasukan atau pengeluaran'));const form=node('form'),cycle=node('select'),type=node('select'),amount=node('input'),title=node('input');for(const x of d.cycles){const o=node('option',cycleNames.get(x.id));o.value=x.id;cycle.append(o)}for(const [v,n] of [['INCOME','Pemasukan'],['EXPENSE','Pengeluaran']]){const o=node('option',n);o.value=v;type.append(o)}cycle.setAttribute('aria-label','Periode kas');type.setAttribute('aria-label','Jenis catatan kas');amount.type='number';amount.min=1;amount.max=10000000;amount.step=1;amount.required=true;amount.setAttribute('aria-label','Jumlah rupiah');title.required=true;title.maxLength=180;title.setAttribute('aria-label','Keterangan kas');const b=node('button','Simpan catatan kas');b.type='submit';form.append(cycle,type,amount,title,b);form.onsubmit=e=>{e.preventDefault();if(form.reportValidity())command(type.value,{cycle:cycle.value,amount:Number(amount.value),title:title.value.trim()},'Catat '+rp(Number(amount.value))+' sebagai transaksi yang benar-benar terjadi? Tidak ada transfer otomatis.')};cash.append(form);panel.append(cash)}
    }
    if(d.merchant){const m=section('DANA Bisnis');record(m,'Status merchant',d.merchant.merchantStatus);record(m,'Status referral',d.merchant.referralStatus);m.append(node('p','Pendaftaran eksternal, verifikasi provider, pembayaran dan komisi belum diaktifkan.'));panel.append(m)}
   }catch(e){if(current())panel.replaceChildren(node('p',e?.message==='FINANCE_CHANGED'?'Data kas berubah. Muat ulang.':'Data keuangan tidak tersedia atau akses ditolak.'))}
   finally{loading=false;if(current())load.disabled=false}
  });area.append(load,panel,msg);return area;
 }
 function demoPanel(auto=false,view='all'){
  const area=section('Workspace demo'),panel=node('div');let loading=false;
  const load=button('Lihat demo hasil migrasi',async()=>{
   if(loading||leaving||!snapshot)return;loading=true;load.disabled=true;const version=epoch;panel.replaceChildren(node('p','Memeriksa akses demo…'));
   const current=()=>version===epoch&&area.isConnected&&!leaving;
   try{const d=await api.readMigratedDemo();if(!current())return;panel.replaceChildren();
    if(!d.available){panel.append(node('p','Akun ini belum memiliki akses klub reguler atau demo. Hubungi pengelola jika akses klub Anda belum sesuai.'));return}
    panel.append(node('h2',d.club.name),node('p','Workspace demo terisolasi · hanya baca · pembayaran nonaktif.'));
    if(d.profile&&['all','home','profile'].includes(view))record(panel,d.profile.display_name||'Profil demo',[d.profile.city,d.profile.position,d.profile.bio].filter(Boolean).join(' · '));
    const choices={UNDECIDED:'Belum ditentukan',DANA:'DANA',EXISTING_QRIS:'QRIS existing',TRANSFER:'Transfer'};
    if(d.paymentChoice&&['all','home'].includes(view))record(panel,'Pilihan pembayaran lama (draft)',choices[d.paymentChoice]);
    const teams=new Map(d.teams.map(t=>[t.id,t.label])),comps=new Map(d.competitions.map(c=>[c.id,c.name]));
    const paginate=(title,items,format)=>{const details=node('details'),body=node('div');details.append(node('summary',title+' ('+items.length+')'));let index=0;const renderPage=()=>{body.replaceChildren();for(const x of items.slice(index,index+8))record(body,...format(x));if(!items.length)body.append(node('p','Belum ada data.'));if(items.length>8){const prev=button('Sebelumnya',()=>{index=Math.max(0,index-8);renderPage()}),next=button('Berikutnya',()=>{index+=8;renderPage()});prev.disabled=index===0;next.disabled=index+8>=items.length;body.append(prev,node('span',' Halaman '+(index/8+1)+' / '+Math.ceil(items.length/8)+' '),next)}};renderPage();details.append(body);if(view==='team'||view==='schedule')details.open=true;panel.append(details)};
    if(['all','home','team'].includes(view))paginate('Pemain',d.players,p=>[p.display_name,[p.position,label(p.status)].filter(Boolean).join(' · ')]);
    if(['all','home','schedule'].includes(view))paginate('Agenda',d.agendas,a=>[a.venue||label(a.kind),date(a.starts_at)+' · '+label(a.status)]);
    if(['all','home','schedule'].includes(view))paginate('Season',d.seasons,s=>[s.name,s.starts_on+' – '+s.ends_on]);
    if(['all','home','schedule'].includes(view))paginate('Kompetisi',d.competitions,c=>[c.name,c.format]);
    if(['all','home','schedule'].includes(view))paginate('Pertandingan',d.fixtures,f=>[(teams.get(f.home_team_id)||'Tim')+' vs '+(teams.get(f.away_team_id)||'Tim'),[comps.get(f.competition_id),date(f.starts_at),f.status==='FINISHED'?f.home_score+' – '+f.away_score:label(f.status)].filter(Boolean).join(' · ')]);
   }catch{if(current())panel.replaceChildren(node('p','Data demo tidak tersedia atau akses ditolak.'))}finally{loading=false;if(current())load.disabled=false}
  });area.append(load,panel);if(auto)Promise.resolve().then(()=>{if(area.isConnected&&!leaving)load.onclick()});return area;
 }
 function migratedMedia(kind){
  const area=section(kind==='PROFILE'?'Foto profil lama':'Logo klub dan tim'),panel=node('div');let busy=false;
  const load=button('Tampilkan gambar tersimpan',async()=>{
   if(busy||leaving||!snapshot)return;busy=true;load.disabled=true;const version=epoch;panel.replaceChildren(node('p','Memuat gambar…'));
   const current=()=>version===epoch&&area.isConnected&&!leaving;
   try{const rows=(await api.readMigratedMedia()).filter(r=>kind==='PROFILE'?r.kind==='PROFILE':r.kind!=='PROFILE');if(!current())return;panel.replaceChildren();
    if(!rows.length)panel.append(node('p','Belum ada gambar hasil migrasi.'));
    for(const r of rows){if(!current())return;const blob=await api.downloadMigratedMedia(r.objectName);if(!current())return;const url=URL.createObjectURL(blob);mediaUrls.add(url);const img=node('img');img.src=url;img.alt=r.kind==='PROFILE'?'Foto profil':r.kind==='CLUB'?'Logo klub':'Logo tim '+r.teamSlot;img.width=88;img.height=88;img.style.objectFit='contain';img.style.borderRadius='8px';panel.append(img)}
   }catch{if(current())panel.replaceChildren(node('p','Gambar belum tersedia atau akses ditolak.'))}
   finally{busy=false;if(current())load.disabled=false}
  });area.append(load,panel);return area;
 }
 function migratedSetup(){
  const area=section('Draft persiapan klub'),panel=node('div');
  area.append(button('Lihat draft lama',async()=>{if(saving||leaving||!snapshot)return;const version=epoch;panel.replaceChildren(node('p','Memuat draft…'));try{
   const d=await api.readMigratedSetup();if(version!==epoch||!area.isConnected)return;panel.replaceChildren();
   if(d.sourceRevision===null){panel.append(node('p','Belum ada draft hasil migrasi.'));return}
   if(d.privateSetup)panel.append(node('p','Persiapan privat klub tetap tersimpan.'));
   if(d.hasDraft){const choice={UNDECIDED:'Belum ditentukan',DANA:'DANA',EXISTING_QRIS:'QRIS existing',TRANSFER:'Transfer'};record(panel,'Pilihan pembayaran (draft)',choice[d.paymentChoice]);for(const o of d.offers)record(panel,o.title,'Rp '+new Intl.NumberFormat('id-ID').format(o.price));if(!d.offers.length)panel.append(node('p','Belum ada draft penawaran.'))}
   else panel.append(node('p','Tidak ada draft penawaran.'));
   panel.append(node('p','Arsip revisi '+d.sourceRevision+' · hanya baca. Tidak mengaktifkan pembayaran atau penawaran.','workflow-note'));
  }catch{if(version===epoch&&area.isConnected)panel.replaceChildren(node('p','Draft tidak tersedia atau akses ditolak.'))}}),panel);return area;
 }
 function folded(title,body){const d=node('details',undefined,'gb-supa-fold');d.append(node('summary',title),body);return d}
 function navigate(next){if(saving||leaving||attendanceUnknown||!snapshot||!routes.has(next))return;tab=next;history.replaceState(null,'','#'+tab);render();window.scrollTo(0,0)}
 function paged(title,items,draw,scope=title){const s=section(title),body=node('div',undefined,'gb-supa-records');const key=selected+':'+tab+':'+scope;let index=Math.min(pages.get(key)||0,Math.max(0,Math.floor((items.length-1)/8)*8));
  const update=()=>{pages.set(key,index);body.replaceChildren();for(const item of items.slice(index,index+8)){const row=node('article',undefined,'gb-supa-item');draw(row,item);body.append(row)}if(!items.length)body.append(node('p','Belum ada data.','muted'));if(items.length>8){const controls=node('div',undefined,'gb-supa-pagination'),prev=button('Sebelumnya',()=>{if(saving||attendanceUnknown)return;index=Math.max(0,index-8);update()}),next=button('Berikutnya',()=>{if(saving||attendanceUnknown)return;index+=8;update()});prev.disabled=index===0;next.disabled=index+8>=items.length;controls.append(prev,node('span',String(index/8+1)+' / '+Math.ceil(items.length/8)),next);body.append(controls)}};update();s.append(body);return s;
 }
 function overview(d,club){
  const hero=node('section',undefined,'gb-supa-hero');hero.append(node('span','GASBOLA  /  RUANG KLUB','gb-supa-kicker'),node('h2',club.name),node('p','Bangun tim. Kelola pertandingan. Kembangkan klub.'),node('small',[club.city,club.sport,label(club.role),label(club.status)].filter(Boolean).join(' · ')));
  const actions=node('div',undefined,'gb-supa-actions'),schedule=button('Kelola jadwal',()=>navigate('schedule')),team=button('Kelola tim',()=>navigate('team'));schedule.classList.add('gb-supa-primary');actions.append(schedule,team);hero.append(actions);
  const metrics=node('div',undefined,'gb-supa-metrics');for(const [name,count] of [['Pemain',d.players.length],['Agenda',d.agendas.length],['Season',d.seasons.length],['Pertandingan',d.fixtures.length]]){const m=node('div');m.append(node('strong',count),node('span',name));metrics.append(m)}
  const upcoming=d.agendas.filter(a=>a.status==='OPEN'&&!a.archived_at&&Number.isFinite(Date.parse(a.starts_at))&&Date.parse(a.starts_at)>=Date.now()).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at))[0];
  const next=section('Agenda berikutnya');if(upcoming){record(next,upcoming.venue||label(upcoming.kind),date(upcoming.starts_at));next.append(button('Buka jadwal',()=>navigate('schedule')))}else{next.append(node('p','Belum ada agenda mendatang.','muted'),button('Buka jadwal',()=>navigate('schedule')))}
  screen.append(hero,metrics,next);
 }
 function matchRecoveryPanel(){
  const area=section('Pulihkan catatan pertandingan'),msg=node('p');msg.setAttribute('role','status');
  let item;try{item=api.getMatchRecovery()}catch{area.append(node('p','Status pemulihan tidak dapat dibaca. Jangan mencatat ulang; hubungi pengurus.'));return area}
  if(!item)return null;
  const fixture=snapshot.fixtures.find(f=>f.id===item.fixture),teams=new Map(snapshot.teams.map(t=>[t.id,t.label]));
  const matchName=fixture?[teams.get(fixture.home_team_id)||'Tim',teams.get(fixture.away_team_id)||'Tim'].join(' vs '):'Laga tidak tersedia pada daftar saat ini';
  area.append(node('p',matchName+' · '+({GOAL:'Gol',OWN_GOAL:'Own goal',SAVE:'Save'})[item.kind]),node('p','Respons server belum diterima. Pulihkan dengan ID pencatatan asli agar tidak membuat kejadian ganda.'),node('small','Referensi: '+item.request));
  const b=button('Periksa dan pulihkan',async()=>{
   if(saving||leaving||!snapshot||!fixture||!window.confirm('Periksa pencatatan asli. Jika belum tersimpan, server hanya dapat menyimpan pada revisi awal. Lanjutkan?'))return;
   saving=true;b.disabled=true;const ticket=epoch,club=selected;msg.textContent='Memeriksa transaksi asli…';
   try{await api.retryMatchRecovery();if(ticket!==epoch||leaving)return;saving=false;await refresh(club)}
   catch{if(ticket===epoch&&!leaving)msg.textContent='Belum terkonfirmasi. Jangan mencatat ulang. Periksa histori resmi bersama pengurus.'}
   finally{saving=false;if(b.isConnected)b.disabled=false}
  });b.disabled=!fixture;area.append(b,msg);return area;
 }
 function render(){
  attendancePanel=null;clearMedia();if(!snapshot||leaving)return;
  const d=snapshot,club=d.clubs.find(x=>x.id===d.selectedClubId);
  const toolbar=node('div',undefined,'gb-supa-toolbar'),title=node('div');title.append(node('small','GASBOLA · WORKSPACE','gb-supa-kicker'),node('h1',({home:'Dashboard',team:'Tim',schedule:'Jadwal',profile:'Profil'})[tab]));toolbar.append(title);
  const controls=node('div',undefined,'gb-supa-toolbar-controls');
  if(d.clubs.length>1){const sel=node('select');sel.setAttribute('aria-label','Pilih klub');sel.id='gbSupabaseClub';for(const c of d.clubs){const o=node('option',c.name+' · '+label(c.role));o.value=c.id;sel.append(o)}sel.value=d.selectedClubId;sel.onchange=()=>{if(!saving&&!attendanceUnknown)refresh(sel.value);else sel.value=selected};controls.append(sel)}
  const reload=button('↻',()=>refresh(selected));reload.setAttribute('aria-label','Segarkan data');reload.title='Segarkan data';controls.append(reload);toolbar.append(controls);
  screen.replaceChildren(toolbar);screen.dataset.page=tab;
  screen.append(node('p',writable?'Kandidat UAT · belum production':'Kandidat · hanya baca','gb-supa-status'));
  if(!club){screen.append(demoPanel(true,tab))}
  else{
   const canAdd=writable&&club.status==='APPROVED'&&club.member_status==='APPROVED'&&['OWNER','MATCH_ADMIN'].includes(club.role);
   if(canAdd){const recovery=matchRecoveryPanel();if(recovery)screen.append(recovery)}
   if(tab==='home'){
    overview(d,club);
    if(club.status==='PENDING')screen.append(node('p','Klub masih menunggu persetujuan; jadwal resmi belum tersedia.','workflow-note'));
    const group=node('div',undefined,'gb-supa-hub');
    if(club.status==='APPROVED'&&club.member_status==='APPROVED')group.append(folded('Business Center · kas dan iuran',businessCenter(club)));
    group.append(folded('Logo klub dan tim',migratedMedia('CLUB')));
    if(club.role==='OWNER')group.append(folded('Draft persiapan klub',migratedSetup()));
    group.append(folded('Workspace demo',demoPanel()));screen.append(group);
   }
   if(tab==='team'){
    const context=node('p',club.name+' · '+d.players.length+' pemain','gb-supa-context');screen.append(context);
    if(canAdd)screen.append(editorButton('player','+ Tambah pemain'));
    screen.append(paged('Daftar pemain',d.players,(p,x)=>record(p,x.display_name,[x.position,x.jersey_number==null?'':'No. '+x.jersey_number,label(x.status)].filter(Boolean).join(' · '))));
    if(canAdd&&club.role==='OWNER')screen.append(folded('Kelola identitas pemain',manualControls(d.players)));
   }
   if(tab==='schedule'){
    screen.append(node('p',club.name+' · '+d.agendas.length+' agenda · '+d.seasons.length+' season','gb-supa-context'));
    const tabs=node('div',undefined,'gb-supa-schedule-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Bagian jadwal');
    for(const [key,name,count] of [['agenda','Agenda',d.agendas.length],['season','Season',d.seasons.length],['match','Pertandingan',d.fixtures.length]]){const btn=button(name+' '+count,()=>{if(saving||attendanceUnknown)return;scheduleTab=key;render()});btn.setAttribute('aria-pressed',String(scheduleTab===key));tabs.append(btn)}screen.append(tabs);
    if(scheduleTab==='agenda'){
     if(canAdd)screen.append(editorButton('agenda','+ Buat agenda'));
     screen.append(paged('Agenda',d.agendas,(p,a)=>{record(p,a.venue||label(a.kind),date(a.starts_at)+' · '+(a.archived_at?'Arsip':label(a.status)));if(canAdd&&!d.competitions.some(c=>c.agenda_id===a.id))p.append(agendaControls(a,d.players));if(club.member_status==='APPROVED')p.append(agendaCompetition(a,canAdd))}));
    }else if(scheduleTab==='season'){
     if(canAdd)screen.append(editorButton('season','+ Buat season'));
     screen.append(paged('Season',d.seasons,(p,s)=>{record(p,s.name,s.starts_on+' – '+s.ends_on+' · '+(s.archived_at?'Arsip':s.cancelled_at?'Dibatalkan':s.registration_open?'Pendaftaran terbuka':'Pendaftaran ditutup'));if(canAdd)p.append(seasonControls(s,d.players,d.competitions))}));
    }else{
     const teams=new Map(d.teams.map(x=>[x.id,x.label])),comps=new Map(d.competitions.map(x=>[x.id,x.name]));
     screen.append(paged('Pertandingan',d.fixtures,(p,f)=>{record(p,(teams.get(f.home_team_id)||'Tim')+' vs '+(teams.get(f.away_team_id)||'Tim'),[comps.get(f.competition_id),date(f.starts_at),f.status==='FINISHED'&&f.home_score!=null&&f.away_score!=null?f.home_score+' – '+f.away_score:label(f.status)].filter(Boolean).join(' · '));if(canAdd){p.append(matchControls(f,teams,club.role==='OWNER'));if(f.status==='SCHEDULED')p.append(fixtureSchedule(f,d.fixtures,teams))}const c=d.competitions.find(x=>x.id===f.competition_id);if(c&&club.member_status==='APPROVED'&&f.status==='FINISHED')p.append(fixtureRecap(f,c,teams));}));
     if(club.member_status==='APPROVED'&&d.competitions.length)screen.append(paged('Kompetisi',d.competitions,(p,c)=>{if(canAdd)p.append(teamEditor(c));p.append(resultControls(c))}));
    }
   }
  }
  if(tab==='profile'&&club){const p=section('Profil akun');if(d.profile)record(p,d.profile.display_name,[d.profile.city,d.profile.position,d.profile.username].filter(Boolean).join(' · '));else p.append(node('p','Profil lama belum tersedia pada database tujuan.'));screen.append(p,folded('Foto profil',migratedMedia('PROFILE')))}
  nav.hidden=false;logout.hidden=false;for(const b of nav.querySelectorAll('[data-tab]')){b.hidden=!routes.has(b.dataset.tab);b.setAttribute('aria-current',b.dataset.tab===tab?'page':'false')}
 }
 let refreshFlight=null,queuedRefresh=null;
 async function readOnce(club){
  if(leaving||!api||saving||attendanceUnknown)return;clearMedia();const ticket=++epoch;snapshot=null;nav.hidden=true;const booting=document.body.classList.contains('gb-account-loading')&&!!screen.querySelector('.gb-loading-account');if(!booting)screen.replaceChildren(node('p','Memuat data Supabase…'));
  let stage='READ';try{const d=await api.readWorkspace(club,()=>{if(booting)window.GBAccountLoading?.advance(2)});if(ticket!==epoch||leaving)return;snapshot=d;selected=d.selectedClubId;stage='RENDER';if(booting)window.GBAccountLoading?.advance(3);render()}
  catch(e){if(ticket!==epoch||leaving)return;const err=safeReadError(e,stage);unavailable(err.text,err.login,err.code)}
 }
 function refresh(club){
  if(leaving||!api||saving||attendanceUnknown)return Promise.resolve();
  if(refreshFlight){queuedRefresh={club};return refreshFlight}
  refreshFlight=(async()=>{let next={club};while(next&&!leaving){queuedRefresh=null;await readOnce(next.club);next=queuedRefresh}})().finally(()=>{refreshFlight=null;queuedRefresh=null});
  return refreshFlight;
 }
 nav.addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(!b||!snapshot||saving||!routes.has(b.dataset.tab))return;navigate(b.dataset.tab)});
 window.addEventListener('popstate',()=>{if(snapshot&&!editorOpen&&!attendanceUnknown){tab=routes.has(location.hash.slice(1))?location.hash.slice(1):'home';render()}});
 window.addEventListener('pageshow',e=>{if(e.persisted&&!leaving)refresh(null)});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&api&&!leaving&&!editorOpen&&!refreshFlight)refresh(selected)});
 logout.onclick=async()=>{if(leaving||!api||saving)return;if(attendanceUnknown&&!window.confirm('Ada pencatatan belum terkonfirmasi. Jika keluar, periksa histori sebelum mencoba lagi. Tetap keluar?'))return;leaving=true;clear();try{await api.logout();unavailable('Anda sudah keluar dari sesi Supabase.',true)}catch{unavailable('Pencabutan sesi belum terkonfirmasi. Tutup tab sebelum masuk kembali.',true)}};
 try{
  const cfg=window.GASBOLA_SUPABASE_PREVIEW;
  if(!cfg||cfg.enabled!==true||!window.GasbolaSupabase)throw Error('PREVIEW_NOT_CONFIGURED');
  const appCfg={...cfg,redirectTo:location.origin+location.pathname,migrationReadOnly:true,workspaceReadOnly:true,workspaceWriteCandidate:writable};
  if(!window.supabase)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';s.integrity='sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';s.crossOrigin='anonymous';s.onload=resolve;s.onerror=()=>reject(Error('SDK_UNAVAILABLE'));document.head.append(s)});
  api=window.GasbolaSupabase.create({sdk:window.supabase,config:appCfg,url:location.href,storage:sessionStorage});
  window.GBAccountLoading?.advance(1);api.subscribe(event=>{if(leaving)return;const hadSnapshot=!!snapshot;clear();if(event==='SIGNED_OUT')unavailable(hadSnapshot?'Sesi berakhir. Verifikasi akun Google kembali.':'Masuk dengan Google untuk membuka ruang kerja.',true);else Promise.resolve().then(()=>refresh(null))});
  await refresh(null);
 }catch{unavailable('Koneksi Supabase kandidat belum tersedia. Aplikasi lama tidak dialihkan otomatis.',true)}
 finally{window.GBAccountLoading?.finish();document.body.classList.remove('gb-account-loading')}
}
window.GasbolaMainWorkspace=Object.freeze({start});
})();
