'use strict';
(()=> {
 const stage=document.getElementById('clubRing');if(!stage)return;
 const orbit=stage.querySelector('.ring-orbit'),detail=document.getElementById('clubDetail'),status=document.getElementById('ringStatus'),media=matchMedia('(prefers-reduced-motion: reduce)'),examples=[{"name":"Garuda Selatan FC","logo":"assets/brand/example-0.svg","example":true},{"name":"Bintang Lapangan FC","logo":"assets/brand/example-1.svg","example":true},{"name":"Tunas Arena FC","logo":"assets/brand/example-2.svg","example":true},{"name":"Satria Muda FC","logo":"assets/brand/example-3.svg","example":true},{"name":"Nusantara United FC","logo":"assets/brand/example-4.svg","example":true}];
 // Concave 3D ring adapted from the owner's portfolio: continuous angular velocity,
 // time-based damping, and curved perspective rather than integer slot jumps.
 let galleryTimer=0;let items=[],cards=[],selected=0,logical=-1,angle=0,velocity=0,target=null,step=24,radius=541,depth=227,raf=0,last=0,visible=false,hover=false,focused=false,drag=null,lastFetch=0,fetching=false,signature='',suppressClick=false;
 const validJpeg=x=>typeof x==='string'&&x.length<=53336&&x.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(x);

 // JPEG is the legacy public API format. Only remove a near-uniform, edge-connected
 // backdrop when all four corners agree. Preserve complex artwork and original data.
 const logoCache=new Map(),fallbackLogo='assets/brand/club-placeholder.svg';
 function floatingLogo(src){
  if(!src||!src.startsWith('data:image/jpeg;base64,'))return Promise.resolve(src||fallbackLogo);
  if(logoCache.has(src))return logoCache.get(src);
  const task=(async()=>{try{
   const img=new Image();img.src=src;await img.decode();
   if(!img.naturalWidth||!img.naturalHeight)return fallbackLogo;
   if(img.naturalWidth>4096||img.naturalHeight>4096)return src;
   const scale=Math.min(1,256/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));
   if(w<24||h<24)return src;
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,w,h);
   const d=ctx.getImageData(0,0,w,h),p=d.data,at=(x,y)=>(y*w+x)*4;
   const corners=[at(1,1),at(w-2,1),at(1,h-2),at(w-2,h-2)],ref=[0,1,2].map(k=>Math.round(corners.reduce((s,i)=>s+p[i+k],0)/4));
   const distance=i=>Math.max(Math.abs(p[i]-ref[0]),Math.abs(p[i+1]-ref[1]),Math.abs(p[i+2]-ref[2]));
   if(corners.some(i=>distance(i)>14))return src;
   // Do not infer a background from saturated brand colors.
   if(Math.max(...ref)-Math.min(...ref)>32)return src;
   const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,tail=0;
   const add=n=>{if(seen[n])return;seen[n]=1;if(distance(n*4)<=24)queue[tail++]=n};
   for(let x=0;x<w;x++){add(x);add((h-1)*w+x)}
   for(let y=0;y<h;y++){add(y*w);add(y*w+w-1)}
   while(head<tail){const n=queue[head++],x=n%w,y=Math.floor(n/w);if(x>0)add(n-1);if(x<w-1)add(n+1);if(y>0)add(n-w);if(y<h-1)add(n+w)}
   if(tail<w*h*.08||tail>w*h*.78)return src;
   for(let n=0;n<tail;n++)p[queue[n]*4+3]=0;
   ctx.putImageData(d,0,0);return canvas.toDataURL('image/png');
  }catch{return src}})();
  if(logoCache.size>=20)logoCache.clear();logoCache.set(src,task);return task;
 }
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const mod=(x,n)=>((x%n)+n)%n,wrap=x=>mod(x+180,360)-180;
 function showDetail(i){if(!items.length||logical===i)return;logical=i;const item=items[i];
  const center=stage.querySelector('.ring-character');
  if(center){
   center.querySelector('.featured-club')?.remove();
   if(!item.example&&items.length>1){
    const mark=cards[i].firstElementChild?.cloneNode(true);
    if(mark){mark.classList.add('featured-club');center.append(mark)}
   }
  }
  detail.replaceChildren(make('h3',item.name),make('p',item.example?'Klub contoh · ilustrasi':'Klub terverifikasi · publikasi diizinkan'))}
 function size(){const w=stage.clientWidth;if(!w)return;const cw=Math.max(108,Math.min(204,w*.25));radius=Math.max(360,w*.81);depth=radius*.42;stage.style.setProperty('--card-w',cw+'px');stage.style.setProperty('--card-h',cw+'px');stage.style.setProperty('--ring-p',radius+'px');const crest=stage.querySelector('.ring-character');if(crest&&crest.offsetHeight)stage.style.setProperty('--orbit-y',(stage.clientHeight/2)+'px');draw()}
 function draw(){if(!cards.length)return;
  if(cards.length===1){selected=0;cards[0].tabIndex=0;cards[0].setAttribute('aria-pressed','true');showDetail(0);return}
  const nearest=mod(Math.round(-angle/step),cards.length);selected=mod(nearest,items.length);
  for(let i=0;i<cards.length;i++){const c=cards[i],theta=wrap(angle+i*step),a=Math.abs(theta);const hidden=a>83;
   if(c.dataset.offscreen!==String(hidden))c.dataset.offscreen=String(hidden);
   if(hidden){c.tabIndex=-1;c.setAttribute('aria-hidden','true');continue;}
   c.style.transform='translateZ('+(radius-depth)+'px) rotateY('+(-theta)+'deg) translateZ('+(-radius)+'px)';
   c.style.opacity=a>63?String(Math.max(0,1-(a-63)/20)):'1';
   const active=nearest===i;if(c.getAttribute('aria-pressed')!==String(active))c.setAttribute('aria-pressed',String(active));
   // Arrow-key navigation on the stage; only original visible cards enter the tab order.
   const accessible=i<items.length&&a<65;c.tabIndex=accessible?0:-1;c.setAttribute('aria-hidden',String(!accessible));
  }
  showDetail(selected);
 }
 function active(){return visible&&!document.hidden}
 function auto(){return cards.length>1&&active()&&!hover&&!focused&&!media.matches&&!drag}
 function sync(){stage.dataset.motion=auto()||target!==null||drag?'running':'paused';detail.setAttribute('aria-live',focused||media.matches?'polite':'off');if(!active()){if(raf)cancelAnimationFrame(raf);raf=0;last=0;return}if(!raf&&(auto()||target!==null||drag||Math.abs(velocity)>.02)){last=0;raf=requestAnimationFrame(tick)}}
 function tick(now){raf=0;if(!active()){last=0;return}const dt=last?Math.min(.05,(now-last)/1000):0;last=now;
  if(!drag){if(target!==null){const diff=target-angle;angle+=diff*(1-Math.exp(-dt*9));velocity=0;if(Math.abs(diff)<.045){angle=target;target=null}}else{const goal=auto()?-7:0;velocity+=(goal-velocity)*(1-Math.exp(-dt*4));angle+=velocity*dt;if(Math.abs(velocity)<.02&&!auto())velocity=0}}
  draw();if(active()&&(auto()||target!==null||drag||Math.abs(velocity)>.02))raf=requestAnimationFrame(tick);else{last=0;stage.dataset.motion='paused'}
 }
 function selectPhysical(i){const nearest=Math.round(-angle/step),delta=mod(i-mod(nearest,cards.length)+cards.length/2,cards.length)-cards.length/2;moveTo(-(nearest+delta)*step)}
 function moveTo(a){velocity=0;if(media.matches){angle=a;target=null;draw()}else target=a;sync()}
 function turn(dir){const base=target===null?angle:target;moveTo((Math.round(base/step)-dir)*step)}
 
 function render(real,available){const nextItems=real.length?(window.GASBOLA_RELEASE_POLICY?.supabaseOnly===false?[...real,...examples.slice(0,Math.max(0,5-real.length))]:real):examples,sig=JSON.stringify(nextItems);
  status.textContent=!available?'Contoh tampilan galeri klub.':real.length===1?(real[0].logo?'Logo resmi klub':'Logo belum diunggah. Inisial klub ditampilkan sementara.'):'Geser atau pilih logo untuk melihat nama klub.';
  if(sig===signature)return;signature=sig;const previous=items[selected]?.example&&real.length&&!items.some(x=>!x.example)?null:items[selected]?.name;focused=false;drag=null;const position=nextItems.findIndex(x=>x.name===previous);items=nextItems;stage.toggleAttribute('data-single',items.length===1);
  stage.tabIndex=items.length===1?-1:0;
  stage.setAttribute('aria-label',items.length===1?'Klub publik':'Galeri klub, gunakan panah kiri dan kanan');
  const copies=items.length===1?1:Math.max(2,Math.ceil(15/items.length));step=360/(copies*items.length);angle=-(position<0?0:position)*step;velocity=0;target=null;logical=-1;orbit.replaceChildren();
  cards=Array.from({length:copies*items.length},(_,i)=>{const item=items[i%items.length],b=make('button',undefined,'ring-logo');b.type='button';b.dataset.primary=String(i<items.length);b.dataset.example=String(item.example);b.style.setProperty('--gb-logo-phase',String(i%6));b.setAttribute('aria-controls','clubDetail');b.setAttribute('aria-label',item.name+(item.example?', klub contoh':', klub disetujui'));
   const initials=()=>{const words=item.name.trim().split(/\s+/u);const label=words.slice(0,2).map(w=>Array.from(w)[0]).join('').toLocaleUpperCase('id');b.replaceChildren(make('span',label,'club-initials'))};
   if(!item.logo&&window.GASBOLA_RELEASE_POLICY?.supabaseOnly!==false)initials();
   else{
    const img=make('img');img.alt='';img.width=128;img.height=128;img.draggable=false;
    img.onerror=initials;img.src=item.logo||fallbackLogo;b.append(img);
    if(window.GASBOLA_RELEASE_POLICY?.supabaseOnly===false)floatingLogo(item.logo).then(src=>{if(img.isConnected&&src!==img.src)img.src=src});
   }
   b.onclick=e=>{if(suppressClick||e.detail!==0)return;selectPhysical(i)};b.addEventListener('focus',()=>{if(b.matches(':focus-visible')){focused=true;selectPhysical(i)}});orbit.append(b);return b});
  stage.classList.add('ready');size();sync();
 }
 async function refreshLegacy(){if(window.GASBOLA_RELEASE_POLICY?.supabaseOnly!==false||typeof window.GASBOLA_RELEASE_GATE?.ready!=='function'){render([],false);return}if(fetching||Date.now()-lastFetch<30000)return;lastFetch=Date.now();fetching=true;const endpoint=window.GASBOLA_AUTH_ENDPOINT;if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint||'')){fetching=false;return}const c=new AbortController(),t=setTimeout(()=>c.abort(),8000);try{const r=await fetch(endpoint+'?view=public_club_ring',{credentials:'omit',cache:'no-store',signal:c.signal});const x=await r.json();if(!r.ok||x.ok!==true||!Array.isArray(x.data?.clubs)||x.data.clubs.length>10)throw Error('UNAVAILABLE');const real=x.data.clubs.filter(v=>v&&typeof v.name==='string'&&v.name.trim().length>0&&v.name.length<=80).map(v=>({name:v.name,example:false,logo:validJpeg(v.jpeg)?'data:image/jpeg;base64,'+v.jpeg:null}));if(window.GASBOLA_RELEASE_POLICY?.supabaseOnly===false&&typeof window.GASBOLA_RELEASE_GATE?.ready==='function')render(real,true);else render([],false)}catch{render([],false)}finally{clearTimeout(t);fetching=false}}
 async function refresh(){
 if(window.GASBOLA_RELEASE_POLICY?.supabaseOnly===false&&typeof window.GASBOLA_RELEASE_GATE?.ready==='function')return refreshLegacy();
 const cfg=window.GASBOLA_SUPABASE_PREVIEW;
 if(fetching||Date.now()-lastFetch<300000||cfg?.projectUrl!=='https://vtguqdxzexxztocspakr.supabase.co'||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(cfg.publishableKey||''))return;
 fetching=true;lastFetch=Date.now();const c=new AbortController(),t=setTimeout(()=>c.abort(),8000);
 try{const r=await fetch(cfg.projectUrl+'/rest/v1/rpc/landing_showcase_v1',{method:'GET',headers:{apikey:cfg.publishableKey},credentials:'omit',cache:'no-store',signal:c.signal});if(!r.ok)throw Error('UNAVAILABLE');const x=await r.json();if(!Array.isArray(x.clubs)||x.clubs.length>10||!Array.isArray(x.photos)||x.photos.length>12)throw Error('INVALID');
 const real=x.clubs.filter(v=>v&&typeof v.name==='string'&&v.name.trim()&&v.name.length<=120).map(v=>({name:v.name,example:false,logo:validJpeg(v.jpeg)?'data:image/jpeg;base64,'+v.jpeg:null}));render(real,real.length>0);
 const img=document.querySelector('.hero-media .hero-image');const photos=x.photos.filter(v=>v&&typeof v.jpeg==='string'&&v.jpeg.length<=400000&&/^[A-Za-z0-9+/]+={0,2}$/.test(v.jpeg));clearInterval(galleryTimer);galleryTimer=0;if(img&&photos.length){let i=0;const show=()=>{const p=photos[i];img.src='data:image/jpeg;base64,'+p.jpeg;img.alt=typeof p.caption==='string'?p.caption.slice(0,200):'Foto kegiatan klub';};show();if(photos.length>1){galleryTimer=setInterval(()=>{if(!document.hidden&&!media.matches&&!img.matches(':hover')){i=(i+1)%photos.length;show()}},5000)}}else if(img){img.src='assets/gasbola-community-banner.webp';img.alt='Ilustrasi kegiatan komunitas GASBOLA';}
 }catch{render([],false);status.textContent='Galeri klub belum bisa dimuat. Menampilkan contoh.'}finally{clearTimeout(t);fetching=false}
 }
 render([],false);sync();
 if('IntersectionObserver'in window)new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()},{threshold:.05}).observe(stage);else{visible=true;sync()}
 stage.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;sync()}});
 stage.addEventListener('pointerleave',()=>{hover=false;sync()});
 stage.addEventListener('focusin',e=>{focused=e.target.matches(':focus-visible');sync()});
 stage.addEventListener('focusout',()=>queueMicrotask(()=>{focused=stage.contains(document.activeElement)&&document.activeElement.matches(':focus-visible');sync()}));
 stage.addEventListener('pointerdown',e=>{if(cards.length<2||e.button!==0||drag)return;const card=e.target.closest('.ring-logo');drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,at:performance.now(),card};target=null;velocity=0;sync()});
 stage.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y,travelX=e.clientX-drag.startX,travelY=e.clientY-drag.startY;if(!drag.moved&&Math.abs(travelX)>8&&Math.abs(travelX)>Math.abs(travelY)){drag.moved=true;stage.classList.add('dragging');try{stage.setPointerCapture(e.pointerId)}catch{}}if(drag.moved){const now=performance.now(),d=dx*90/Math.max(stage.clientWidth,1);angle+=d;velocity=velocity*.6+d/Math.max(.008,(now-drag.at)/1000)*.4;drag.at=now;draw()}drag.x=e.clientX;drag.y=e.clientY});
 function release(e){if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;stage.classList.remove('dragging');if(e.type==='pointerup'&&d.moved){const v=Math.max(-110,Math.min(110,velocity));moveTo(Math.round((angle+v*.15)/step)*step)}else if(e.type==='pointerup'&&d.card&&cards.includes(d.card)&&Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<8){selectPhysical(cards.indexOf(d.card))}else velocity=0;if(e.pointerType==='touch'||e.pointerType==='pen'){hover=false;focused=false}sync()}
 window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);
 stage.addEventListener('keydown',e=>{if(cards.length<2)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turn(e.key==='ArrowLeft'?-1:1)}else if(e.key==='Escape'){stage.blur();document.activeElement?.blur();focused=false;hover=false;sync()}});
 media.addEventListener('change',()=>{if(media.matches){target=null;velocity=0;angle=Math.round(angle/step)*step;draw()}sync()});
 window.addEventListener('resize',size,{passive:true});if('ResizeObserver'in window)new ResizeObserver(size).observe(stage);
 document.addEventListener('visibilitychange',()=>{sync();if(!document.hidden)refresh()});window.addEventListener('focus',refresh);refresh();
})();