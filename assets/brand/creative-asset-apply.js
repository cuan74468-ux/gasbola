/* Apply only reviewed private media to existing asset destinations. No AI or publication action. */
(function(root){'use strict';
const need=v=>{if(!v)throw Error('CREATIVE_ASSET_APPLY_INVALID')};
const jpeg=x=>typeof x==='string'&&x.length>=28&&x.length<=53336&&/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(x);
const identity=x=>!!(x&&Number.isSafeInteger(x.revision)&&x.revision>=0&&x.revision<2147483647&&(x.jpeg===null||jpeg(x.jpeg)));
const webp=x=>x instanceof Blob&&x.type==='image/webp'&&x.size>=20&&x.size<=1572864;
const slotOK=x=>['primary','secondary'].includes(x);
async function sameBlob(a,b){if(!webp(a)||!webp(b)||a.size!==b.size)return false;const x=new Uint8Array(await a.arrayBuffer()),y=new Uint8Array(await b.arrayBuffer());return x.every((v,i)=>v===y[i])}
async function applyLogo({target,previous,prepared,current,verifySource,confirmed}){
 need(identity(previous)&&jpeg(prepared)&&current()&&confirmed()===true&&target.current());
 await verifySource();need(current()&&confirmed()===true&&target.current());
 const fresh=await target.read();need(current()&&confirmed()===true&&target.current()&&identity(fresh)&&fresh.revision===previous.revision&&fresh.jpeg===previous.jpeg);
 const saved=await target.save(previous.revision,prepared);need(current()&&target.current()&&identity(saved)&&saved.revision===previous.revision+1&&saved.jpeg===prepared);return saved;
}
async function applyJersey({target,slot,file,current,verifySource,confirmed}){
 need(slotOK(slot)&&webp(file)&&current()&&confirmed()===true&&target.current());
 await verifySource();need(current()&&confirmed()===true&&target.current());
 need(await target.read(slot)===null);need(current()&&confirmed()===true&&target.current());
 // Storage create is insert-only. A concurrent upload must be rejected, never overwritten.
 const saved=await target.create(slot,file);need(current()&&target.current()&&await sameBlob(saved,file)&&current()&&target.current());return saved;
}
function mount({root:host,target,file,current,canWork,run,verifySource}){
 need(host&&target&&['logo','profile','jersey'].includes(target.kind));host.replaceChildren();host.classList.add('gb-creative-asset-apply');
 const el=(tag,t,parent=host)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;parent.append(n);return n};
 const active=()=>host.isConnected&&current()&&target.current();
 const isIdentity=target.kind==='logo'||target.kind==='profile',personal=target.kind==='profile',label=personal?'foto profil':'logo klub';
 el('h4',isIdentity?'Terapkan ke '+label:'Simpan tampak depan jersey ke slot kosong');
 el('p',isIdentity?'Aset resmi menggunakan JPEG 256 × 256. Tinjau versi akhir yang benar-benar akan disimpan.':'Hanya slot kosong. Tampak belakang tetap tersedia untuk diunduh; penggantian aset existing dilakukan melalui Profil klub.');
 const prepare=el('button','Siapkan penerapan');prepare.type='button';const msg=el('p');msg.setAttribute('role','status');const out=el('section');
 prepare.onclick=()=>{if(!active()||!canWork()){msg.textContent='Tinjau dan setujui gambar terlebih dahulu.';return}run(async()=>{
  out.replaceChildren();msg.textContent='Memeriksa aset tujuan…';try{
   if(isIdentity){
    const previous=await target.read();need(active()&&identity(previous));const prepared=await target.prepare(file);need(active()&&jpeg(prepared));
    el('p',previous.jpeg?'Aset existing akan diganti setelah persetujuan.':'Belum ada aset tersimpan.',out);
    if(previous.jpeg){const old=el('img',undefined,out);old.alt='Aset tersimpan';old.src='data:image/jpeg;base64,'+previous.jpeg}
    const img=el('img',undefined,out);img.alt='Pratinjau '+label+' yang akan disimpan';img.src='data:image/jpeg;base64,'+prepared;
    const l=el('label','Saya menyetujui gambar persis seperti pratinjau ini sebagai '+label+'.',out),check=el('input',undefined,l);check.type='checkbox';const save=el('button','Simpan '+label,out);save.type='button';save.disabled=true;check.onchange=()=>{save.disabled=!check.checked};save.onclick=()=>{if(!active()||!check.checked||!canWork()||!save.isConnected)return;run(async()=>{try{const saved=await applyLogo({target,previous,prepared,current:()=>active()&&save.isConnected,verifySource,confirmed:()=>check.checked});if(active()){out.replaceChildren();msg.textContent='Aset tersimpan dan terverifikasi.';target.refresh?.(saved.jpeg)}}catch{if(active()){out.replaceChildren();msg.textContent='Penyimpanan belum terkonfirmasi atau aset berubah. Periksa profil sebelum mencoba lagi.'}}})};
   }else{
    need(webp(file));const choices=[];for(const slot of ['primary','secondary']){const existing=await target.read(slot);need(active()&&(existing===null||webp(existing)));if(existing===null)choices.push(slot)}
    if(!choices.length){el('p','Kedua slot sudah berisi aset. Unduh hasil dan kelola penggantian di Profil klub.',out);msg.textContent='Tidak ada aset yang diubah.';return}
    const l=el('label','Slot jersey kosong',out),select=el('select',undefined,l);for(const slot of choices){const o=el('option',slot==='primary'?'Jersey utama':'Jersey cadangan',select);o.value=slot}
    const permission=el('label','Saya menyetujui tampak depan yang ditinjau untuk slot ini.',out),check=el('input',undefined,permission);check.type='checkbox';const save=el('button','Simpan pada slot kosong',out);save.type='button';save.disabled=true;check.onchange=()=>{save.disabled=!check.checked};select.onchange=()=>{check.checked=false;save.disabled=true};
    save.onclick=()=>{if(!active()||!check.checked||!canWork()||!save.isConnected)return;const slot=select.value;run(async()=>{try{await applyJersey({target,slot,file,current:()=>active()&&save.isConnected,verifySource,confirmed:()=>check.checked&&select.value===slot});if(active()){out.replaceChildren();msg.textContent='Jersey tersimpan dan terverifikasi.';target.refresh?.()}}catch{if(active()){out.replaceChildren();msg.textContent='Slot tidak kosong atau penyimpanan belum terkonfirmasi. Periksa profil sebelum mencoba lagi.'}}})};
   }
   msg.textContent='Tujuan siap ditinjau. Belum ada perubahan aset.';
  }catch{if(active()){out.replaceChildren();msg.textContent='Aset tujuan belum dapat diverifikasi.'}}
 })};
}
const api=Object.freeze({identity,jpeg,webp,sameBlob,applyLogo,applyJersey,mount});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBCreativeAssetApply=api;
})(typeof globalThis!=='undefined'?globalThis:this);
