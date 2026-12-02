'use strict';
(()=> {
 const stage=document.getElementById('clubRing');if(!stage)return;
 const orbit=stage.querySelector('.ring-orbit'),detail=document.getElementById('clubDetail'),status=document.getElementById('ringStatus'),pause=document.getElementById('ringPause'),prev=document.getElementById('ringPrev'),next=document.getElementById('ringNext'),media=matchMedia('(prefers-reduced-motion: reduce)'),examples=[{"name":"Garuda Selatan FC","logo":"assets/brand/example-0.svg","example":true},{"name":"Bintang Lapangan FC","logo":"assets/brand/example-1.svg","example":true},{"name":"Tunas Arena FC","logo":"assets/brand/example-2.svg","example":true},{"name":"Satria Muda FC","logo":"assets/brand/example-3.svg","example":true},{"name":"Nusantara United FC","logo":"assets/brand/example-4.svg","example":true}];
 // Concave 3D ring adapted from the owner's portfolio: continuous angular velocity,
 // time-based damping, and curved perspective rather than integer slot jumps.
 let items=[],cards=[],selected=0,logical=-1,angle=0,velocity=0,target=null,step=24,radius=541,depth=227,raf=0,last=0,visible=false,paused=media.matches,hover=false,focused=false,drag=null,lastFetch=0,fetching=false,signature='',suppressClick=false;
 const validJpeg=x=>typeof x==='string'&&x.length<=53336&&x.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(x);
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const mod=(x,n)=>((x%n)+n)%n,wrap=x=>mod(x+180,360)-180;
 function showDetail(i){if(!items.length||logical===i)return;logical=i;const item=items[i];detail.replaceChildren(make('h3',item.name),make('p',item.example?'Klub contoh · ilustrasi, bukan anggota terdaftar.':'Klub disetujui platform · izin publikasi aktif.'))}
 function size(){const w=stage.clientWidth;if(!w)return;const cw=Math.max(142,Math.min(252,w*.23));radius=Math.max(360,w*.81);depth=radius*.42;stage.style.setProperty('--card-w',cw+'px');stage.style.setProperty('--card-h',Math.round(cw*1.24)+'px');stage.style.setProperty('--ring-p',radius+'px');const crest=stage.querySelector('.ring-character');if(crest&&crest.offsetHeight)stage.style.setProperty('--orbit-y',(crest.offsetTop+crest.offsetHeight/2)+'px');draw()}
 function draw(){if(!cards.length)return;const nearest=mod(Math.round(-angle/step),cards.length);selected=mod(nearest,items.length);
  for(let i=0;i<cards.length;i++){const c=cards[i],theta=wrap(angle+i*step),a=Math.abs(theta);const hidden=a>83;
   if(c.dataset.offscreen!==String(hidden))c.dataset.offscreen=String(hidden);
   if(hidden){c.tabIndex=-1;c.setAttribute('aria-hidden','true');continue;}
   c.style.transform='translateZ('+(radius-depth)+'px) rotateY('+(-theta)+'deg) translateZ('+(-radius)+'px)';
   c.style.opacity=a>63?String(Math.max(0,1-(a-63)/20)):'1';
   const active=nearest===i;if(c.getAttribute('aria-pressed')!==String(active))c.setAttribute('aria-pressed',String(active));
   // All controls are available through previous/next; only original, visible cards enter the tab order.
   const accessible=i<items.length&&a<65;c.tabIndex=accessible?0:-1;c.setAttribute('aria-hidden',String(!accessible));
  }
  showDetail(selected);
 }
 function active(){return visible&&!document.hidden}
 function auto(){return active()&&!paused&&!hover&&!focused&&!media.matches&&!drag}
 function sync(){stage.dataset.motion=auto()||target!==null||drag?'running':'paused';detail.setAttribute('aria-live',paused||media.matches?'polite':'off');if(!active()){if(raf)cancelAnimationFrame(raf);raf=0;last=0;return}if(!raf&&(auto()||target!==null||drag||Math.abs(velocity)>.02)){last=0;raf=requestAnimationFrame(tick)}}
 function tick(now){raf=0;if(!active()){last=0;return}const dt=last?Math.min(.05,(now-last)/1000):0;last=now;
  if(!drag){if(target!==null){const diff=target-angle;angle+=diff*(1-Math.exp(-dt*9));velocity=0;if(Math.abs(diff)<.045){angle=target;target=null}}else{const goal=auto()?-7:0;velocity+=(goal-velocity)*(1-Math.exp(-dt*4));angle+=velocity*dt;if(Math.abs(velocity)<.02&&!auto())velocity=0}}
  draw();if(active()&&(auto()||target!==null||drag||Math.abs(velocity)>.02))raf=requestAnimationFrame(tick);else{last=0;stage.dataset.motion='paused'}
 }
 function selectPhysical(i){const nearest=Math.round(-angle/step),delta=mod(i-mod(nearest,cards.length)+cards.length/2,cards.length)-cards.length/2;moveTo(-(nearest+delta)*step)}
 function moveTo(a){paused=true;velocity=0;if(media.matches){angle=a;target=null;draw()}else target=a;setPause(true)}
 function turn(dir){const base=target===null?angle:target;moveTo((Math.round(base/step)-dir)*step)}
 function setPause(v){paused=v;if(!v)target=null;pause.textContent=v?'Putar galeri':'Jeda putaran';pause.setAttribute('aria-pressed',String(v));if(v&&target===null)velocity=0;sync()}
 function render(real,available){const nextItems=real.concat(examples.slice(0,Math.max(0,5-real.length))),sig=JSON.stringify(nextItems);
  status.textContent=available?'Klub berizin tampil otomatis; slot contoh hanya pelengkap.':'Galeri contoh · daftar klub belum tersedia.';
  if(sig===signature)return;signature=sig;const previous=items[selected]?.example&&real.length&&!items.some(x=>!x.example)?null:items[selected]?.name;focused=false;drag=null;const position=nextItems.findIndex(x=>x.name===previous);items=nextItems;const copies=Math.max(2,Math.ceil(15/items.length));step=360/(copies*items.length);angle=-(position<0?0:position)*step;velocity=0;target=null;logical=-1;orbit.replaceChildren();
  cards=Array.from({length:copies*items.length},(_,i)=>{const item=items[i%items.length],b=make('button',undefined,'ring-card');b.type='button';b.dataset.primary=String(i<items.length);b.setAttribute('aria-controls','clubDetail');b.setAttribute('aria-label',item.name+(item.example?', klub contoh':', klub disetujui'));const img=make('img');img.alt='';img.width=128;img.height=128;img.draggable=false;img.src=item.logo||'assets/gasbola-icon-192.png';img.onerror=()=>{img.onerror=null;img.src='assets/gasbola-icon-192.png'};b.append(img,make('strong',item.name),make('span',item.example?'CONTOH':'KLUB DISETUJUI','ring-badge'));b.onclick=e=>{if(suppressClick||e.detail!==0)return;selectPhysical(i)};b.addEventListener('focus',()=>{if(b.matches(':focus-visible')){focused=true;selectPhysical(i)}});orbit.append(b);return b});
  stage.classList.add('ready');size();sync();
 }
 async function refresh(){if(fetching||Date.now()-lastFetch<30000)return;lastFetch=Date.now();fetching=true;const endpoint=window.GASBOLA_AUTH_ENDPOINT;if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint||'')){fetching=false;return}const c=new AbortController(),t=setTimeout(()=>c.abort(),8000);try{const r=await fetch(endpoint+'?view=public_club_ring',{credentials:'omit',signal:c.signal});const x=await r.json();if(!r.ok||x.ok!==true||!Array.isArray(x.data?.clubs)||x.data.clubs.length>10)throw Error('UNAVAILABLE');const real=x.data.clubs.filter(v=>v&&typeof v.name==='string'&&v.name.trim().length>0&&v.name.length<=80).map(v=>({name:v.name,example:false,logo:validJpeg(v.jpeg)?'data:image/jpeg;base64,'+v.jpeg:null}));render(real,true)}catch{render([],false)}finally{clearTimeout(t);fetching=false}}
 render([],false);setPause(paused);
 if('IntersectionObserver'in window)new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()},{threshold:.05}).observe(stage);else{visible=true;sync()}
 stage.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;sync()}});
 stage.addEventListener('pointerleave',()=>{hover=false;sync()});
 stage.addEventListener('focusin',()=>{focused=true;sync()});
 stage.addEventListener('focusout',()=>queueMicrotask(()=>{focused=stage.contains(document.activeElement);sync()}));
 stage.addEventListener('pointerdown',e=>{if(e.button!==0||drag)return;const card=e.target.closest('.ring-card');drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,at:performance.now(),card};target=null;velocity=0;sync()});
 stage.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y,travelX=e.clientX-drag.startX,travelY=e.clientY-drag.startY;if(!drag.moved&&Math.abs(travelX)>8&&Math.abs(travelX)>Math.abs(travelY)){drag.moved=true;stage.classList.add('dragging');try{stage.setPointerCapture(e.pointerId)}catch{}}if(drag.moved){const now=performance.now(),d=dx*90/Math.max(stage.clientWidth,1);angle+=d;velocity=velocity*.6+d/Math.max(.008,(now-drag.at)/1000)*.4;drag.at=now;draw()}drag.x=e.clientX;drag.y=e.clientY});
 function release(e){if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;stage.classList.remove('dragging');if(e.type==='pointerup'&&d.moved){const v=Math.max(-110,Math.min(110,velocity));moveTo(Math.round((angle+v*.15)/step)*step)}else if(e.type==='pointerup'&&d.card&&cards.includes(d.card)&&Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<8){selectPhysical(cards.indexOf(d.card))}else velocity=0;sync()}
 window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);
 prev.onclick=()=>turn(-1);next.onclick=()=>turn(1);pause.onclick=()=>setPause(!paused);
 media.addEventListener('change',()=>{if(media.matches){target=null;velocity=0;angle=Math.round(angle/step)*step;draw()}setPause(media.matches)});
 window.addEventListener('resize',size,{passive:true});if('ResizeObserver'in window)new ResizeObserver(size).observe(stage);
 document.addEventListener('visibilitychange',()=>{sync();if(!document.hidden)refresh()});window.addEventListener('focus',refresh);refresh();
})();