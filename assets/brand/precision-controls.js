/* Preserve native field values, constraints, event handlers, and FormData contract. */
(function(root){'use strict';
const toggleNames=new Set(['waitlistEnabled','gkFree','registrationOpen','waitlist','goalkeeperFree']);
const countNames=new Set(['memberCap','agendaCap','seasonCap','teams','duration','capacity','goalkeeperCap','agendaTeams','agendaDuration','agendaCount','agendaLegs','cap']);
function button(label,cls){const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;return b}
function emit(el){el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}
function enhance(form){
 if(!form)return;
 for(const el of form.querySelectorAll('select[name]')){
  if(!toggleNames.has(el.name)||el.dataset.gbEnhanced||el.options.length!==2||![...el.options].every(o=>['true','false'].includes(o.value))||!['true','false'].includes(el.value))continue;
  const label=el.closest('label');if(!label)continue;
  const name=label.textContent.replace([...el.options].map(x=>x.textContent).join(''),'').trim()||el.name;
  el.dataset.gbEnhanced='switch';el.classList.add('gb-switch-source');el.setAttribute('aria-hidden','true');el.tabIndex=-1;
  const sw=button('','gb-game-switch');sw.setAttribute('role','switch');sw.setAttribute('aria-label',name);
  const track=document.createElement('span');track.className='gb-switch-track';track.setAttribute('aria-hidden','true');
  const state=document.createElement('span');state.className='gb-switch-value';state.setAttribute('aria-hidden','true');sw.append(track,state);el.after(sw);
  function sync(){sw.setAttribute('aria-checked',String(el.value==='true'));state.textContent=el.value==='true'?'ON · Aktif':'OFF · Nonaktif';sw.disabled=el.disabled}
  sw.addEventListener('click',()=>{if(el.disabled)return;el.value=el.value==='true'?'false':'true';emit(el);sync()});
  el.addEventListener('input',sync);el.addEventListener('change',sync);sync();
 }
 for(const el of form.querySelectorAll('input[type=number][name]')){
  if(!countNames.has(el.name)||el.dataset.gbEnhanced||el.min===''||el.max===''||!Number.isFinite(Number(el.min))||!Number.isFinite(Number(el.max))||Number(el.max)>180||Number(el.max)<=Number(el.min))continue;
  el.dataset.gbEnhanced='stepper';const label=el.closest('label'),name=label?.textContent.trim()||el.name;const wrap=document.createElement('span');wrap.className='gb-number-stepper';const minus=button('−','gb-step'),plus=button('+','gb-step');minus.setAttribute('aria-label','Kurangi '+name);plus.setAttribute('aria-label','Tambah '+name);el.before(wrap);wrap.append(minus,el,plus);
  const sync=()=>{minus.disabled=el.disabled||el.readOnly||el.value!==''&&Number(el.value)<=Number(el.min);plus.disabled=el.disabled||el.readOnly||el.value!==''&&Number(el.value)>=Number(el.max)};
  const step=delta=>{if(el.disabled||el.readOnly)return;try{delta>0?el.stepUp():el.stepDown();emit(el)}catch{}sync()};minus.onclick=()=>step(-1);plus.onclick=()=>step(1);el.addEventListener('input',sync);el.addEventListener('change',sync);
  // Duration has a bounded range as a complementary quick control; the number stays editable.
  if(['duration','agendaDuration'].includes(el.name)){const slider=document.createElement('input');slider.type='range';slider.className='gb-duration-slider';slider.min=el.min;slider.max=el.max;slider.step=el.step==='any'||!el.step?'1':el.step;slider.setAttribute('aria-label','Geser '+name);wrap.after(slider);const reflect=()=>{slider.value=el.value||el.min;slider.disabled=el.disabled||el.readOnly};slider.addEventListener('input',()=>{if(el.disabled||el.readOnly)return;el.value=slider.value;emit(el)});el.addEventListener('input',reflect);el.addEventListener('change',reflect);reflect()}
  sync();
 }
}
root.GBPrecision={enhance};
})(globalThis);
