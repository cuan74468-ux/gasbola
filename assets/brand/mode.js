'use strict';(()=>{
 const root=document.documentElement,key='gb.theme.v1';let dark=false;
 try{dark=localStorage.getItem(key)==='dark'}catch{}
 function apply(){
  root.dataset.theme=dark?'dark':'light';const meta=document.querySelector('meta[name=theme-color]');if(meta)meta.content=dark?'#141414':'#F5F7F3';
  const b=document.getElementById('gbThemeToggle');if(!b)return;
  const profile=document.body?.classList.contains('brand-app');
  b.textContent=profile?(dark?'Aktif':'Nonaktif'):(dark?'☀':'☾');
  b.setAttribute('aria-label',profile?'Mode gelap':dark?'Gunakan mode terang':'Gunakan mode gelap');
  b.title=profile?'Mode gelap':b.getAttribute('aria-label');b.setAttribute('aria-pressed',String(dark));
 }
 function toggle(){dark=!dark;try{localStorage.setItem(key,dark?'dark':'light')}catch{}apply()}
 apply();
 document.addEventListener('DOMContentLoaded',()=>{
  if(document.body.classList.contains('brand-app')){
   document.addEventListener('click',e=>{if(e.target.closest('#screen #gbThemeToggle'))toggle()});
   return;
  }
  const host=(document.body.classList.contains('landing-reference')?document.querySelector('footer .theme-host'):null)||document.querySelector('.site-header .theme-host')||document.querySelector('.brand-admin .admin-theme-host')||document.querySelector('.entry-actions,.head-actions,header');if(!host)return;
  const b=document.createElement('button');b.type='button';b.id='gbThemeToggle';b.className='theme-toggle';b.onclick=toggle;host.append(b);apply();
 },{once:true});
})();
