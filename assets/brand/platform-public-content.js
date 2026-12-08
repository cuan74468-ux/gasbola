'use strict';(()=>{
 const cfg=window.GASBOLA_SUPABASE_PREVIEW;
 if(cfg?.originalPlatformPublicContentCandidate!==true||cfg.projectUrl!=='https://vtguqdxzexxztocspakr.supabase.co'||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(cfg.publishableKey||''))return;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);
 const url=cfg.projectUrl+'/rest/v1/platform_content_publications?select=kind,title,body,revision,published_at&order=published_at.desc,id.asc&limit=50';
 const make=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
 fetch(url,{headers:{apikey:cfg.publishableKey},credentials:'omit',cache:'no-store',signal:controller.signal}).then(r=>{if(!r.ok)throw Error('PUBLIC_CONTENT_UNAVAILABLE');return r.json()}).then(rows=>{
  if(!Array.isArray(rows)||rows.length>50||rows.some(d=>!d||!['HERO','CLOSING','FAQ','ANNOUNCEMENT','OTHER'].includes(d.kind)||typeof d.title!=='string'||d.title.length>120||typeof d.body!=='string'||d.body.length>1200))return;
  const set=(selector,text)=>{const n=document.querySelector(selector);if(n)n.textContent=text};
  let notes=null;for(const d of rows){
   if(d.kind==='HERO'){set('#heroTitle',d.title);set('.hero-copy>p',d.body)}
   else if(d.kind==='CLOSING'){set('.closing h2',d.title);set('.closing p',d.body)}
   else if(d.kind==='FAQ'){const faq=document.querySelector('#faq');if(faq){const e=document.createElement('details');e.append(make('summary',d.title),make('p',d.body));faq.append(e)}}
   else{if(!notes){notes=document.createElement('section');notes.className='cms-public-note';notes.setAttribute('aria-label','Informasi resmi GASBOLA');document.querySelector('.availability')?.after(notes)}const article=document.createElement('article');article.append(make('h2',d.title),make('p',d.body));notes.append(article)}
  }
 }).catch(()=>{}).finally(()=>clearTimeout(timer));
})();
