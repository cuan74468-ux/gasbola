/* GASBOLA UI kit — peningkat kontrol. Idempotent; field asli tetap ada dan memicu event input/change. */
(function(root){'use strict';
const SEL='#screen,#dialog';
const emit=el=>{el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))};
const DANGER=/^(dayCancel|cancel|remove|delete|void)/i,QUIET=/^(dayCancel|dayArchive)$/;
const ICONS=new Set('present absent attendance guestManage shareAgenda editDay newComp matchdayFocus finish event clock shareMatch shareCompetition swapFixture editFixture reservePanel squadEditor editSquads pitch spinReveal addFixture dayCancel eventTeam chooseScheduleMode'.split(' '));

/* 1. Explicit short, stable choices only. Native selects remain authoritative. */
const staticChoice='select#mediaFit,select#gbLabKind,select[name=position],select[name=legs],select[name=agendaLegs],select[name=sport]';
const segments=new WeakMap();
const signature=el=>JSON.stringify([...el.options].map(o=>[o.value,o.textContent.trim(),o.disabled,o.hidden]));
function eligible(el){const opts=[...el.options];return !el.multiple&&!el.dataset.gbEnhanced&&!el.hidden&&!el.querySelector('optgroup')&&opts.length>=2&&opts.length<=4&&new Set(opts.map(o=>o.value)).size===opts.length&&opts.every(o=>o.value!==''&&!o.disabled&&!o.hidden)&&opts.reduce((n,o)=>n+o.textContent.trim().length,0)<=64&&opts.some(o=>o.value===el.value)}
function restore(el,old){old.wrap.remove();el.classList.remove('gb-seg-source');if(old.aria===null)el.removeAttribute('aria-hidden');else el.setAttribute('aria-hidden',old.aria);if(old.tab===null)el.removeAttribute('tabindex');else el.setAttribute('tabindex',old.tab);delete el.dataset.gbSeg;el.removeEventListener('input',old.sync);el.removeEventListener('change',old.sync);segments.delete(el)}
function segmented(scope){
 for(const el of scope.querySelectorAll('#screen select,#dialog select')){
  let old=segments.get(el);const sig=signature(el),valid=el.matches(staticChoice)&&eligible(el);
  if(old&&(!valid||old.sig!==sig)){restore(el,old);old=null}
  if(!valid)continue;if(old){old.sync();continue}
  const opts=[...el.options],wrap=document.createElement('div');wrap.className='gb-seg';wrap.setAttribute('role','radiogroup');
  const name=el.closest('label')?.firstChild?.textContent?.trim()||el.getAttribute('aria-label')||el.name||'Pilihan';wrap.setAttribute('aria-label',name);
  const btns=opts.map(o=>{const b=document.createElement('button');b.type='button';b.className='gb-seg-btn';b.setAttribute('role','radio');b.textContent=o.textContent.trim();b.dataset.v=o.value;
   b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(el.matches(':disabled')||el.value===o.value)return;el.value=o.value;emit(el);sync()});return b});
  const sync=()=>btns.forEach(b=>{const on=b.dataset.v===el.value,v=String(on),disabled=el.matches(':disabled');if(b.getAttribute('aria-checked')!==v)b.setAttribute('aria-checked',v);if(b.tabIndex!==(on?0:-1))b.tabIndex=on?0:-1;if(b.disabled!==disabled)b.disabled=disabled});
  wrap.addEventListener('keydown',e=>{const i=btns.findIndex(b=>b.dataset.v===el.value),d=e.key==='ArrowRight'||e.key==='ArrowDown'?1:e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:0;if(!d&&!['Home','End'].includes(e.key))return;e.preventDefault();if(el.matches(':disabled'))return;const n=btns[e.key==='Home'?0:e.key==='End'?btns.length-1:(i+d+btns.length)%btns.length];n.click();n.focus()});
  segments.set(el,{wrap,sync,sig,aria:el.getAttribute('aria-hidden'),tab:el.getAttribute('tabindex')});el.dataset.gbSeg='1';el.classList.add('gb-seg-source');el.setAttribute('aria-hidden','true');el.tabIndex=-1;wrap.append(...btns);el.after(wrap);el.addEventListener('input',sync);el.addEventListener('change',sync);sync();
 }
}

/* 2. Slider: isi jalur sesuai nilai */
function fill(r){const min=r.min===''?0:Number(r.min),max=r.max===''?100:Number(r.max),v=Number(r.value),p=(max>min?Math.max(0,Math.min(100,(v-min)/(max-min)*100)):0)+'%';if(r.style.getPropertyValue('--p')!==p)r.style.setProperty('--p',p)}
function sliders(scope){for(const r of scope.querySelectorAll('input[type=range]'))fill(r)}

/* 3. Dropzone unggah berkas */
const dropStates=new WeakMap();
function drops(scope){
 for(const el of scope.querySelectorAll('#screen input[type=file],#dialog input[type=file]')){
  if(dropStates.has(el)){dropStates.get(el)();continue}
  if(el.hidden||el.dataset.gbDrop)continue;
  el.dataset.gbDrop='1';const img=/image/.test(el.accept||'')||/foto|gambar|logo/i.test(el.closest('label')?.textContent||'');
  const zone=document.createElement('div');zone.className='gb-drop';
  const ico=document.createElement('span');ico.className='gb-drop-ico';ico.setAttribute('aria-hidden','true');
  const t=document.createElement('span');t.className='gb-drop-title';t.setAttribute('aria-hidden','true');t.textContent=img?'Pilih foto':'Pilih berkas';
  const s=document.createElement('span');s.className='gb-drop-sub';s.setAttribute('aria-live','polite');
  const idle=img?'Ketuk untuk membuka galeri atau kamera':'Ketuk untuk memilih berkas';s.textContent=idle;
  el.before(zone);zone.append(el,ico,t,s);
  const sync=()=>{const f=el.files&&el.files[0],title=f?'Berkas dipilih':(img?'Pilih foto':'Pilih berkas'),sub=f?f.name:idle;zone.classList.toggle('has-file',!!f);if(zone.hidden!==el.hidden)zone.hidden=el.hidden;if(t.textContent!==title)t.textContent=title;if(s.textContent!==sub)s.textContent=sub};
  dropStates.set(el,sync);el.addEventListener('change',sync);sync();
 }
}

/* 4. Grid aksi: peran tiap tombol */
function actions(scope){
 for(const box of scope.querySelectorAll('#screen .actions')){
  const visible=[...box.children].filter(x=>!x.hidden);
  const items=visible.filter(x=>x.matches('button,a')&&!x.matches('.gb-trash,.cms-remove,.remove-league-day'));
  for(const b of box.children){for(const k of ['data-gb-role','data-gb-span','data-gb-ico','data-gb-full','data-gb-narrow-full'])if(b.hasAttribute(k))b.removeAttribute(k)}
  box.removeAttribute('data-gb-balanced');
  const goals=box.classList.contains('gb-match-primary');
  const known=items.filter(x=>ICONS.has(x.dataset.a)).length;
  if(box.closest('form,.share-actions,.gb-command-actions,.gb-match-toolbar,.gb-match-event-tools')||!goals&&known<2){
   box.removeAttribute('data-gb-actions');
   if(!box.closest('form,.share-actions,.gb-command-actions,.gb-match-card')&&box.parentElement?.classList.contains('row')&&items.length>=2&&items.length<=4&&items.length===visible.length)box.dataset.gbBalanced='1';
   continue
  }
  box.dataset.gbActions='1';
  let run=[];
  const flush=()=>{const n=run.length,r=n%3;if(r===1)run[n-1].dataset.gbSpan='6';else if(r===2){run[n-1].dataset.gbSpan='3';run[n-2].dataset.gbSpan='3'}if(n%2)run[n-1].dataset.gbNarrowFull='1';run=[]};
  for(const b of visible){
   if(!items.includes(b)){flush();b.dataset.gbFull='1';continue}
   const a=b.dataset.a||'';let role='tile';if(ICONS.has(a))b.dataset.gbIco='1';
   if(goals){role='goal'}
   else if(a==='present'||a==='absent'){role='rsvp';b.setAttribute('aria-pressed',String(b.classList.contains('primary')))}
   else if(QUIET.test(a)||DANGER.test(a)){role='quiet';if(DANGER.test(a))b.classList.add('danger')}
   else if(b.classList.contains('primary')&&items.indexOf(b)===0&&items.length>2&&/^(matchdayFocus|chooseScheduleMode|finish)$/.test(a))role='lead';
   b.dataset.gbRole=role;
   if(role==='tile')run.push(b);else flush();
  }
  flush();
 }
}

/* 5. Keadaan kosong */
function empties(scope){for(const p of scope.querySelectorAll('#screen :is(.card,section,.row)>p:only-child,#screen .gb-match-team-events>p')){const empty=/^(belum|tidak ada)\b/i.test(p.textContent.trim())&&p.textContent.length<70;p.classList.toggle('gb-empty',empty)}}
function switchSemantics(scope){for(const el of scope.querySelectorAll('#screen label.check>input[type=checkbox],#dialog label.check>input[type=checkbox]')){if(el.name==='played')continue;if(el.getAttribute('role')!=='switch')el.setAttribute('role','switch')}}
function run(scope){if(!document.body?.classList.contains('brand-app'))return;switchSemantics(scope);segmented(scope);sliders(scope);drops(scope);actions(scope);empties(scope)}
let queued=false;
function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;run(document)})}
function boot(){
 run(document);
 const mo=new MutationObserver(schedule);
 for(const el of document.querySelectorAll(SEL))mo.observe(el,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','hidden','selected','value']});
 document.addEventListener('reset',schedule);
 document.addEventListener('input',e=>{if(e.target.matches?.('input[type=range]'))fill(e.target)});
 document.addEventListener('change',e=>{if(e.target.matches?.('input[type=range]'))fill(e.target)});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
root.GBUIKit={run};
})(globalThis);
