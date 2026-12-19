'use strict';(()=>{
const $=id=>document.getElementById(id),cfg=window.GASBOLA_SUPABASE_PREVIEW;
const uid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const sports={FOOTBALL:'Sepak bola',FUTSAL:'Futsal',MINI_SOCCER:'Mini soccer'};
const status=$('clubStatus'),content=$('clubContent'),photos=$('clubPhotos');
function unavailable(reason){content.hidden=true;photos.replaceChildren();status.hidden=false;status.textContent=reason==='link'?'Tautan profil klub tidak lengkap atau tidak sah. Minta tautan resmi dari pengurus klub, atau kembali ke beranda untuk mencari klub.':'Profil klub ini belum dipublikasikan, atau tidak dapat dimuat saat ini. Jika Anda pengurus klub, aktifkan publikasi klub di Pengaturan klub.';const back=document.createElement('a');back.href='./';back.textContent='Kembali ke beranda';back.style.cssText='display:inline-flex;align-items:center;min-height:44px;padding:0 4px;font-weight:650';status.append(document.createElement('br'),back)}
const ids=new URL(location.href).searchParams.getAll('club');
if(cfg?.originalPublicClubCandidate!==true||cfg.enabled!==true||ids.length!==1||!uid(ids[0])||!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(cfg.projectUrl)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(cfg.publishableKey)){unavailable('link');return}
const club=ids[0].toLowerCase();
function validPhoto(x){if(!exact(x,['id','caption','jpeg'])||!uid(x.id)||typeof x.caption!=='string'||x.caption.length>160||typeof x.jpeg!=='string'||x.jpeg.length>133336||!/^[A-Za-z0-9+/]+={0,2}$/.test(x.jpeg))return false;try{const b=atob(x.jpeg);return b.length>=20&&b.length<=100000&&b.charCodeAt(0)===255&&b.charCodeAt(1)===216&&b.charCodeAt(b.length-2)===255&&b.charCodeAt(b.length-1)===217}catch{return false}}
let epoch=0;
async function load(){const ticket=++epoch;content.hidden=true;photos.replaceChildren();status.hidden=false;status.textContent='Memeriksa ketersediaan profil klub…';
try{
const r=await fetch(cfg.projectUrl+'/rest/v1/rpc/get_public_club_profile',{method:'POST',headers:{apikey:cfg.publishableKey,'Content-Type':'application/json'},body:JSON.stringify({p_club:club}),credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
if(!r.ok)throw Error('UNAVAILABLE');const d=await r.json(),c=d?.club;
if(!exact(d,['contract','club','photos'])||d.contract!=='GASBOLA_PUBLIC_CLUB_V1'||!exact(c,['id','name','sport','city','caption'])||c.id!==club||typeof c.name!=='string'||c.name.length>80||!Object.hasOwn(sports,c.sport)||typeof c.city!=='string'||c.city.length>80||typeof c.caption!=='string'||c.caption.length>180||!Array.isArray(d.photos)||d.photos.length>12||!d.photos.every(validPhoto)||new Set(d.photos.map(x=>x.id)).size!==d.photos.length)throw Error('UNAVAILABLE');
const grid=document.createDocumentFragment();
for(const p of d.photos){const figure=document.createElement('figure'),img=document.createElement('img'),cap=document.createElement('figcaption');img.alt=p.caption||'Foto klub';img.src='data:image/jpeg;base64,'+p.jpeg;try{await img.decode()}catch{continue}cap.textContent=p.caption;figure.append(img,cap);grid.append(figure)}
if(ticket!==epoch)return;
$('clubName').textContent=c.name;$('clubMeta').textContent=[sports[c.sport],c.city].filter(Boolean).join(' · ');$('clubCaption').textContent=c.caption;
if(!grid.childNodes.length){const p=document.createElement('p');p.textContent='Belum ada foto yang dipublikasikan.';grid.append(p)}
photos.replaceChildren(grid);content.hidden=false;status.hidden=true;
}catch{if(ticket===epoch)unavailable()}}
window.addEventListener('pagehide',()=>{epoch++;unavailable()});window.addEventListener('pageshow',e=>{if(e.persisted)load()});document.addEventListener('visibilitychange',()=>{if(document.hidden){epoch++;unavailable()}else load()});load();
})();