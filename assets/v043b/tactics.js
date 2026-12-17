'use strict';(function(root){
const formats={
 FUTSAL:[['1-2-1 · Seimbang',[1,2,1]],['2-2 · Kotak',[2,2]],['3-1 · Bertahan',[3,1]],['1-3 · Menyerang',[1,3]],['2-1-1 · Rotasi',[2,1,1]]],
 MINI_SOCCER:[['2-3-1 · Seimbang',[2,3,1]],['3-2-1 · Bertahan',[3,2,1]],['2-2-2 · Menyerang',[2,2,2]],['3-1-2 · Serangan balik',[3,1,2]],['2-1-3 · Menekan',[2,1,3]]],
 FOOTBALL:[['4-3-3 · Menyerang',[4,3,3]],['4-4-2 · Seimbang',[4,4,2]],['3-5-2 · Tengah kuat',[3,5,2]],['4-2-3-1 · Fleksibel',[4,2,3,1]],['4-1-4-1 · Bertahan',[4,1,4,1]],['5-3-2 · Bertahan rapat',[5,3,2]],['3-4-3 · Menekan',[3,4,3]],['4-2-4 · Menyerang penuh',[4,2,4]]]
};
const maxPlayers={FUTSAL:5,MINI_SOCCER:7,FOOTBALL:11};
const scenarios={FUTSAL:{balanced:[0,0],attack:[3,2],defend:[2,3],counter:[1,3]},MINI_SOCCER:{balanced:[0,0],attack:[4,1],defend:[1,4],counter:[3,0]},FOOTBALL:{balanced:[1,1],attack:[0,5],defend:[5,0],counter:[3,6]}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function formation(sport,team,index=0,count=null){
 const fs=formats[sport]||formats.MINI_SOCCER,limit=maxPlayers[sport]||7;
 let lines=fs[index]?.[1]||fs[0][1];
 if(count!==null){const n=clamp(Number.isInteger(count)?count:limit,1,limit)-1;lines=n===0?[]:n<=3?[n]:[Math.ceil(n/3),Math.floor((n+1)/3),Math.floor(n/3)].filter(Boolean);}
 const flip=y=>team?100-y:y,players=[{team,n:1,x:50,y:flip(92),label:''}];let n=2;
 lines.forEach((size,i)=>{for(let j=0;j<size;j++)players.push({team,n:n++,x:12+(j+1)*76/(size+1),y:flip(78-i*26/Math.max(1,lines.length-1)),label:''})});
 return players;
}
function preset(sport,home=0,away=0){return [...formation(sport,0,home),...formation(sport,1,away)]}
const savedLayouts=new Map(); // anonymous layout, current page only; no private roster persistence
function open({sport,openPanel,saveCanvas,shareCanvas,roster=[]}){
 let mode='move',selected=-1,origin=null,arrows=[],players=[],ball={x:50,y:50},history=[],redoHistory=[],stable=null,drag=null,suppressClick=false;
 const $=id=>document.getElementById(id);
 const safeRoster=Array.isArray(roster)?roster.filter(m=>m&&typeof m.name==='string').slice(0,100):[];
 openPanel('Papan taktik virtual',`<p class="tactic-lead">Pilih template, geser pemain, lalu unduh. Simulasi ini tidak mengubah susunan tim resmi.</p>
 <div class="tactic-setup"><label>Jenis permainan<select id="tSport"><option value="FUTSAL">Futsal (5 pemain)</option><option value="MINI_SOCCER">Mini Soccer (7 pemain)</option><option value="FOOTBALL">Sepak bola (11 pemain)</option></select></label>
 <label>Template taktik<select id="tTemplate"><option value="balanced">Seimbang</option><option value="attack">Serangan &amp; pressing</option><option value="defend">Bertahan rapat</option><option value="counter">Serangan balik</option><option value="custom">Custom / susun sendiri</option><option value="saved">Template saya (sesi ini)</option></select></label>
 <label>Tampilan lapangan<select id="tView"><option value="both">Dua tim</option><option value="home">Tim Home saja</option><option value="away">Tim Away saja</option></select></label>
 <details id="tCustomize"><summary>Atur formasi &amp; jumlah pemain</summary><div class="tactic-grid"><label>Formasi Home<select id="tHome"></select></label><label>Formasi Away<select id="tAway"></select></label><label>Jumlah Home<select id="tHomeCount"></select></label><label>Jumlah Away<select id="tAwayCount"></select></label></div><p>Jumlah bebas sampai batas jenis permainan. Mengubah satu tim tidak mengatur ulang tim lain.</p></details></div>
 <div class="tactic-toolbar"><button id="tMove" aria-pressed="true">Pindah</button><button id="tArrow" aria-pressed="false">Panah</button><button id="tUndo">Hapus panah</button><button id="tUndoEdit">Urungkan</button><button id="tRedoEdit" disabled>Ulangi</button><button id="tReset">Reset</button></div>
 <p id="tHint" role="status">Geser pemain atau bola. Bisa juga pilih, lalu sentuh posisi tujuan.</p>
 <div id="tField" class="tactic-field"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="tHead" markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto"><path d="M0 0L4 2L0 4Z" fill="#ffe16e"/></marker></defs><g fill="none" stroke="#ffffffb8" stroke-width=".5"><rect x="5" y="4" width="90" height="92"/><path d="M5 50H95"/><ellipse cx="50" cy="50" rx="13" ry="8"/><rect x="27" y="4" width="46" height="13"/><rect x="27" y="83" width="46" height="13"/></g><g id="tLines"></g></svg><div id="tPlayers"></div></div>
 <p class="tactic-key"><span>● Home</span><span>● Away</span></p>
 <details id="tPlayerSettings"><summary>Edit nama &amp; nomor pemain</summary><label>Pilih pemain<select id="tPick"></select></label><div class="tactic-grid"><label>Nama singkat<input id="tName" maxlength="24" placeholder="Opsional"></label><label>Nomor punggung<input id="tNumber" type="number" min="1" max="99"></label></div><label>Ambil dari anggota klub<select id="tRoster"><option value="">Pilih anggota (opsional)</option></select></label><button id="tApplyName">Terapkan identitas</button><p>Nama hanya dipakai pada simulasi ini. Periksa sebelum membagikan.</p></details>
 <div class="tactic-actions"><button id="tSave">Simpan template saya</button><button id="tExport" class="primary">Unduh papan taktik PNG</button><button id="tShare" type="button">Bagikan papan taktik</button></div><p class="tactic-caption">Template tersimpan sementara selama halaman ini terbuka, tanpa menyimpan nama anggota.</p>`);
 $('tSport').value=formats[sport]?sport:'MINI_SOCCER';
 $('tRoster').innerHTML='<option value="">Pilih anggota (opsional)</option>'+safeRoster.map((m,i)=>'<option value="'+i+'">'+esc(m.name)+(m.jersey?' · #'+esc(m.jersey):'')+'</option>').join('');
 const field=$('tField'),visible=m=>$('tView').value==='both'||$('tView').value===(m.team?'away':'home');
 const clone=x=>JSON.parse(JSON.stringify(x));
 function snapshot(){return {sport:$('tSport').value,home:$('tHome').value,away:$('tAway').value,template:$('tTemplate').value,view:$('tView').value,players:clone(players),arrows:clone(arrows),ball:{...ball}}}
 function remember(){redoHistory=[];history.push(stable?clone(stable):snapshot());if(history.length>30)history.shift()}
 function custom(){ $('tTemplate').value='custom'; }
 function syncCount(){for(const [team,id] of [[0,'tHomeCount'],[1,'tAwayCount']])$(id).value=String(players.filter(p=>p.team===team).length)}
 function options(){const s=$('tSport').value,opts=formats[s].map(([name],i)=>'<option value="'+i+'">'+esc(name)+'</option>').join('')+'<option value="custom">Custom</option>'; $('tHome').innerHTML=opts;$('tAway').innerHTML=opts;const count=Array.from({length:maxPlayers[s]},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+' pemain</option>').join('');$('tHomeCount').innerHTML=count;$('tAwayCount').innerHTML=count;$('tTemplate').querySelector('[value=saved]').disabled=!savedLayouts.has(s)}
 function playerFields(){const idx=Number($('tPick').value),m=players[idx];$('tName').value=m?.label||'';$('tNumber').value=m?.n||'';$('tRoster').value='';}
 function render(){
  $('tPlayers').innerHTML=players.map((m,i)=>visible(m)?'<button type="button" class="tactic-marker '+(m.team?'away':'home')+(selected===i?' selected':'')+'" data-tactic="'+i+'" style="left:'+m.x+'%;top:'+m.y+'%" aria-label="'+(m.team?'Away ':'Home ')+m.n+'"><span>'+m.n+'</span>'+(m.label?'<small>'+esc(m.label)+'</small>':'')+'</button>':'').join('')+'<button type="button" class="tactic-ball'+(selected===players.length?' selected':'')+'" data-tactic="'+players.length+'" style="left:'+ball.x+'%;top:'+ball.y+'%" aria-label="Bola">⚽</button>';
  $('tLines').innerHTML=arrows.map(a=>'<line x1="'+a.x1+'" y1="'+a.y1+'" x2="'+a.x2+'" y2="'+a.y2+'" stroke="#ffe16e" stroke-width=".8" marker-end="url(#tHead)"/>').join('')+(origin?'<circle cx="'+origin.x+'" cy="'+origin.y+'" r="1.4" fill="#ffe16e"/>':'');
  const old=$('tPick').value; $('tPick').innerHTML=players.map((m,i)=>visible(m)?'<option value="'+i+'">'+(m.team?'Away ':'Home ')+m.n+(m.label?' · '+esc(m.label):'')+'</option>':'').join('');
  if(selected>=0&&selected<players.length&&visible(players[selected]))$('tPick').value=String(selected);else if(Array.from($('tPick').options).some(o=>o.value===old))$('tPick').value=old;
  playerFields();syncCount();$('tUndoEdit').disabled=!history.length;$('tRedoEdit').disabled=!redoHistory.length;$('tUndo').disabled=!arrows.length;stable=snapshot();
 }
 function restore(s){$('tSport').value=s.sport;options();$('tHome').value=s.home;$('tAway').value=s.away;$('tTemplate').value=s.template;$('tView').value=s.view;players=clone(s.players);arrows=clone(s.arrows);ball={...s.ball};selected=-1;origin=null;render()}
 function applyTemplate(name){const s=$('tSport').value;if(name==='custom'){$('tCustomize').open=true;return}if(name==='saved'){const v=savedLayouts.get(s);if(v)restore(v);$('tTemplate').value='saved';return}const indices=scenarios[s][name]||scenarios[s].balanced;$('tHome').value=String(indices[0]);$('tAway').value=String(indices[1]);players=preset(s,...indices);arrows=[];ball={x:50,y:50};selected=-1;origin=null;render()}
 function changeTeam(team,count=null){remember();const id=team?'tAway':'tHome',v=$(id).value;if(count!==null||v==='custom'){$(id).value='custom';count=count??players.filter(p=>p.team===team).length;}const prior=players.filter(p=>p.team===team),next=formation($('tSport').value,team,Number(v),count);next.forEach((m,i)=>{if(prior[i]){m.label=prior[i].label;m.n=prior[i].n}});const used=new Set();next.forEach(m=>{if(used.has(m.n)){let n=1;while(used.has(n))n++;m.n=n}used.add(m.n)});players=[...players.filter(p=>p.team!==team),...next].sort((a,b)=>a.team-b.team);selected=-1;origin=null;custom();render()}
 function setMode(m){mode=m;selected=-1;origin=null;$('tMove').setAttribute('aria-pressed',String(m==='move'));$('tArrow').setAttribute('aria-pressed',String(m==='arrow'));$('tHint').textContent=m==='move'?'Geser pemain atau bola. Bisa juga pilih, lalu sentuh posisi tujuan.':'Sentuh titik awal dan akhir untuk menggambar panah.';render()}
 function point(e){const r=field.getBoundingClientRect();return {x:clamp((e.clientX-r.left)/r.width*100,5,95),y:clamp((e.clientY-r.top)/r.height*100,4,96)}}
 $('tSport').onchange=()=>{history=[];redoHistory=[];options();$('tTemplate').value='balanced';applyTemplate('balanced')};
 $('tTemplate').onchange=()=>{const v=$('tTemplate').value;remember();applyTemplate(v);$('tTemplate').value=v};
 $('tHome').onchange=()=>changeTeam(0);$('tAway').onchange=()=>changeTeam(1);
 $('tHomeCount').onchange=()=>changeTeam(0,Number($('tHomeCount').value));$('tAwayCount').onchange=()=>changeTeam(1,Number($('tAwayCount').value));
 $('tView').onchange=()=>{selected=-1;render()};
 $('tReset').onclick=()=>{remember();$('tTemplate').value='balanced';applyTemplate('balanced')};
 $('tUndo').onclick=()=>{if(arrows.length){remember();arrows.pop()}origin=null;render()};
 $('tUndoEdit').onclick=()=>{const last=history.pop();if(last){redoHistory.push(snapshot());restore(last)}};
 $('tRedoEdit').onclick=()=>{const next=redoHistory.pop();if(next){history.push(snapshot());restore(next)}};
 $('tMove').onclick=()=>setMode('move');$('tArrow').onclick=()=>setMode('arrow');
 $('tPick').onchange=()=>{selected=Number($('tPick').value);render()};
 $('tRoster').onchange=()=>{if($('tRoster').value==='')return;const m=safeRoster[Number($('tRoster').value)];if(m){$('tName').value=m.name.slice(0,24);if(Number.isInteger(m.jersey)&&m.jersey>=1&&m.jersey<=99)$('tNumber').value=m.jersey}};
 $('tApplyName').onclick=()=>{const m=players[Number($('tPick').value)],n=Number($('tNumber').value);if(!m||!Number.isInteger(n)||n<1||n>99){$('tHint').textContent='Nomor punggung harus 1–99.';return}if(players.some(p=>p!==m&&p.team===m.team&&p.n===n)){$('tHint').textContent='Nomor sudah digunakan pada tim ini.';return}remember();m.n=n;m.label=$('tName').value.trim().slice(0,24);render();$('tHint').textContent='Identitas pemain diperbarui.'};
 $('tSave').onclick=()=>{const s=snapshot();s.players.forEach(p=>{p.label=''});s.template='saved';savedLayouts.set(s.sport,s);$('tTemplate').querySelector('[value=saved]').disabled=false;$('tTemplate').value='saved';stable=snapshot();$('tHint').textContent='Template posisi disimpan untuk sesi ini. Nama pemain tidak disimpan.'};
 field.onpointerdown=e=>{const marker=e.target.closest('[data-tactic]');if(mode!=='move'||!marker||e.button!==0)return;const i=Number(marker.dataset.tactic);drag={i,x:e.clientX,y:e.clientY,id:e.pointerId,old:snapshot(),moved:false,marker};field.setPointerCapture(e.pointerId)};
 field.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;drag.moved=true;const p=point(e);Object.assign(drag.i===players.length?ball:players[drag.i],p);drag.marker.style.left=p.x+'%';drag.marker.style.top=p.y+'%'};
 field.onpointerup=e=>{if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;if(field.hasPointerCapture(e.pointerId))field.releasePointerCapture(e.pointerId);if(d.moved){redoHistory=[];history.push(d.old);if(history.length>30)history.shift();selected=-1;custom();suppressClick=true;render()}else{selected=d.i;suppressClick=true;render()}setTimeout(()=>{suppressClick=false},0)};
 field.onpointercancel=()=>{if(drag){const old=drag.old;drag=null;restore(old)}};
 field.onclick=e=>{if(suppressClick)return;const p=point(e),marker=e.target.closest('[data-tactic]');if(mode==='arrow'){if(!origin){if(arrows.length>=40){$('tHint').textContent='Maksimal 40 panah.';return}origin=p}else{if(Math.hypot(p.x-origin.x,p.y-origin.y)>1){remember();arrows.push({x1:origin.x,y1:origin.y,x2:p.x,y2:p.y});custom()}origin=null}render();return}if(marker){selected=Number(marker.dataset.tactic);render();return}if(selected>=0){remember();Object.assign(selected===players.length?ball:players[selected],p);selected=-1;custom();render()}};
 // Keyboard: select marker, use arrows to nudge without drag.
 field.onkeydown=e=>{const marker=e.target.closest('[data-tactic]'),delta={ArrowUp:[0,-2],ArrowDown:[0,2],ArrowLeft:[-2,0],ArrowRight:[2,0]}[e.key];if(!marker||!delta)return;e.preventDefault();remember();const i=Number(marker.dataset.tactic),m=i===players.length?ball:players[i];m.x=clamp(m.x+delta[0],5,95);m.y=clamp(m.y+delta[1],4,96);selected=i;custom();render();field.querySelector('[data-tactic="'+i+'"]')?.focus()};
function exportBoard(share=false){const c=document.createElement('canvas');c.width=1000;c.height=1420;const g=c.getContext('2d'),X=x=>40+9.2*x,Y=y=>100+12.5*y;g.fillStyle='#183d2c';g.fillRect(0,0,1000,1420);g.fillStyle='white';g.font='bold 32px system-ui';g.fillText('GASBOLA • PAPAN TAKTIK',40,53);g.font='22px system-ui';g.fillText($('tSport').selectedOptions[0].text+' | '+$('tView').selectedOptions[0].text+' | Home '+players.filter(m=>m.team===0).length+' / Away '+players.filter(m=>m.team===1).length,40,82,920);g.fillStyle='#287442';g.fillRect(40,100,920,1250);g.strokeStyle='#ffffffcc';g.lineWidth=4;g.strokeRect(X(5),Y(4),X(95)-X(5),Y(96)-Y(4));g.beginPath();g.moveTo(X(5),Y(50));g.lineTo(X(95),Y(50));g.stroke();g.beginPath();g.ellipse(X(50),Y(50),119,100,0,0,Math.PI*2);g.stroke();g.strokeRect(X(27),Y(4),X(73)-X(27),Y(17)-Y(4));g.strokeRect(X(27),Y(83),X(73)-X(27),Y(96)-Y(83));for(const a of arrows){const x=X(a.x2),y=Y(a.y2),theta=Math.atan2(y-Y(a.y1),x-X(a.x1));g.strokeStyle='#ffe16e';g.fillStyle='#ffe16e';g.lineWidth=6;g.beginPath();g.moveTo(X(a.x1),Y(a.y1));g.lineTo(x,y);g.stroke();g.beginPath();g.moveTo(x,y);g.lineTo(x-24*Math.cos(theta-.5),y-24*Math.sin(theta-.5));g.lineTo(x-24*Math.cos(theta+.5),y-24*Math.sin(theta+.5));g.closePath();g.fill()}g.textAlign='center';g.textBaseline='middle';for(const m of players.filter(visible)){g.fillStyle=m.team?'#c94343':'#2463b5';g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();g.arc(X(m.x),Y(m.y),28,0,Math.PI*2);g.fill();g.stroke();g.fillStyle='white';g.font='bold 24px system-ui';g.fillText(m.n,X(m.x),Y(m.y));if(m.label){g.font='bold 19px system-ui';g.fillStyle='#10271c';g.fillRect(X(m.x)-78,Y(m.y)+33,156,25);g.fillStyle='white';g.fillText(m.label,X(m.x),Y(m.y)+45,150)}}g.fillStyle='white';g.beginPath();g.arc(X(ball.x),Y(ball.y),13,0,Math.PI*2);g.fill();g.strokeStyle='#172d20';g.stroke();g.textAlign='left';g.font='22px system-ui';g.fillText('Home: biru  •  Away: merah  •  Simulasi taktik',40,1390);(share&&shareCanvas?shareCanvas:saveCanvas)(c,'gasbola-papan-taktik.png')}
$('tExport').onclick=()=>exportBoard();$('tShare').onclick=()=>exportBoard(true);
 options();applyTemplate('balanced');
}
// The landing page reuses the board with an empty roster and a local PNG export.
function publicBoard(trigger,dialog){
 const panel=dialog.querySelector('#tryWorkspace');
 function download(canvas,filename){
  const hint=panel.querySelector('#tHint');
  canvas.toBlob(blob=>{
   if(!blob){hint.textContent='Gambar belum siap. Coba unduh lagi.';return}
   const link=document.createElement('a'),url=URL.createObjectURL(blob);
   link.download=filename;link.href=url;document.body.append(link);
   link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   hint.textContent='Unduhan dimulai. Periksa folder unduhan Anda.';
  },'image/png');
 }
 trigger.hidden=false;
 trigger.onclick=()=>{
  if(!panel.querySelector('#tField')){
   open({sport:'FUTSAL',saveCanvas:download,openPanel:(_,html)=>{
    panel.innerHTML=html;
    panel.querySelector('#tRoster').closest('label').hidden=true;
    panel.querySelector('#tShare').hidden=true;
    panel.querySelector('.tactic-lead').textContent='Langsung coba tanpa akun. Pilih permainan, geser pemain, lalu unduh gambar.';
    panel.querySelector('#tExport').textContent='Unduh PNG';
    panel.querySelector('#tSave').textContent='Simpan sementara';
    panel.querySelector('#tReset').textContent='Atur ulang';
    panel.querySelector('#tApplyName').textContent='Pakai nama dan nomor';
    panel.querySelector('#tTemplate').closest('label').firstChild.textContent='Gaya bermain';
    panel.querySelector('#tPlayerSettings').before(panel.querySelector('.tactic-actions'));
   }});
  }
  dialog.showModal();
 };
 dialog.querySelector('#tryClose').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>trigger.focus({preventScroll:true}));
}
if(typeof document!=='undefined'){
 const trigger=document.getElementById('tryTactics'),dialog=document.getElementById('tryBoard');
 if(trigger&&dialog)publicBoard(trigger,dialog);
}
const api={preset,formation,formats,scenarios,open};if(typeof module==='object'&&module.exports)module.exports=api;else root.GBTactics=api})(globalThis);
