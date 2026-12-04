/* Motion is presentation only: no network calls, fabricated metrics or changes to canonical text. */
(function(){'use strict';
 const selector='#screen .demo-skill-list progress,#screen .gb-command-setup progress,#screen .matchday-capacity,#screen .gb-fixture-score,#screen .football-stats strong,#screen .career-grid strong,#screen .matchday-metrics strong,#screen .demo-skill-list strong,#screen .gb-squad-metrics strong,#dialog .demo-skill-list strong,#dialog .demo-skill-list progress,#dialog .football-stats strong';
 const seen=new WeakSet(),reduced=matchMedia('(prefers-reduced-motion: reduce)'),running=new Map(),observed=new Set(),scores=new Map(),scannedScores=new WeakSet();
 let observer;
 function clear(el){
  const active=running.get(el);if(!active)return;
  running.delete(el);active.anim.cancel();active.span.remove();el.removeAttribute('data-gb-counting');el.style.removeProperty('--gb-count-ink');
 }
 function count(el){
  if(el.children.length||!window.CSS?.registerProperty||typeof el.animate!=='function')return;
  const m=el.textContent.trim().match(/^(\d{1,5})(%?)$/);if(!m||Number(m[1])===0)return;
  const end=Number(m[1]),span=document.createElement('span');span.className='gb-count-visual';span.setAttribute('aria-hidden','true');span.dataset.suffix=m[2];span.style.setProperty('--gb-count',String(end));
  el.style.setProperty('--gb-count-ink',getComputedStyle(el).color);
  el.append(span);
  try{
   const a=span.animate([{'--gb-count':'0'},{'--gb-count':String(end)}],{duration:620,easing:'cubic-bezier(.15,.75,.25,1)',fill:'none'});
   running.set(el,{anim:a,span});el.dataset.gbCounting='1';a.onfinish=()=>clear(el);a.oncancel=()=>{if(running.has(el))clear(el)};
  }catch{span.remove();el.style.removeProperty('--gb-count-ink')}
 }
 function reveal(el){
  if(seen.has(el)||!el.isConnected)return;seen.add(el);
  if(reduced.matches)return;
  if(el.matches('strong:not(.gb-fixture-score)')){el.dataset.gbMotionNumber='1';count(el)}
  else el.dataset.gbMotionVisible='1';
 }
 function scan(){
  for(const el of document.querySelectorAll(selector)){
   if(el.matches('[data-gb-score-key]')&&!scannedScores.has(el)){scannedScores.add(el);const key=el.dataset.gbScoreKey,value=el.querySelector('.score')?.textContent;if(value!==undefined){if(scores.has(key)&&scores.get(key)!==value)el.dataset.gbScoreChanged='1';scores.delete(key);scores.set(key,value);if(scores.size>160)scores.delete(scores.keys().next().value)}}
   if(seen.has(el))continue;
   if(observer){if(!observed.has(el)){observed.add(el);observer.observe(el)}}else reveal(el);
  }
  for(const el of running.keys())if(!el.isConnected)clear(el);
  for(const el of observed)if(!el.isConnected){observer.unobserve(el);observed.delete(el)}
 }
 function start(){
  if(!document.body.classList.contains('brand-app'))return;
  if('IntersectionObserver'in window)observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);observed.delete(e.target);reveal(e.target)}},{threshold:.12});
  let queued=false;
  const schedule=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;scan()})};
  for(const id of ['screen','dialog']){const el=document.getElementById(id);if(el)new MutationObserver(schedule).observe(el,{subtree:true,childList:true})}
  reduced.addEventListener?.('change',()=>{if(reduced.matches)for(const el of running.keys())clear(el)});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const el of running.keys())clear(el)});
  scan();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
