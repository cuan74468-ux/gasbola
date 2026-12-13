/* Private, local reference preparation. This is not identity.photo AI execution. */
(function(root){'use strict';
const MAX_FILE=5*1024*1024,MAX_PIXELS=1800*1800;
const need=v=>{if(!v)throw Error('PHOTO_REFERENCE_INVALID')};
const validFile=f=>!!(f&&['image/jpeg','image/png','image/webp'].includes(f.type)&&Number.isSafeInteger(f.size)&&f.size>0&&f.size<=MAX_FILE);
const validData=s=>typeof s==='string'&&s.length<=12*1024*1024&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(s);
const validDimensions=(w,h)=>Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&w>0&&h>0&&w<=1800&&h<=1800&&w*h<=MAX_PIXELS;
function mount({root:host,current,prepare}){
 need(host&&typeof current==='function'&&typeof prepare==='function');host.replaceChildren();host.classList.add('gb-player-photo-prep');
 const el=(tag,t,parent=host)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;parent.append(n);return n};
 el('h3','Siapkan foto pribadi');el('p','Pilih foto diri sendiri. Sistem menormalkan foto menjadi JPEG lokal tanpa metadata asli. Tidak ada perubahan wajah, penggantian latar, pengiriman ke AIport, penyimpanan cloud atau perubahan foto profil.');
 const l=el('label','Foto JPG, PNG atau WebP · maksimal 5 MB'),file=el('input',undefined,l);file.type='file';file.accept='image/jpeg,image/png,image/webp';
 const consent=el('label','Foto ini menampilkan diri saya dan saya berhak menggunakannya.'),check=el('input',undefined,consent);check.type='checkbox';
 const build=el('button','Siapkan referensi');build.type='button';build.disabled=true;
 const status=el('p');status.setAttribute('role','status');const out=el('section');
 let selected=null,rev=0,busy=false;const active=()=>current()&&host.isConnected;
 const reset=()=>{rev++;out.replaceChildren();status.textContent='';build.disabled=busy||!selected||!check.checked};
 file.onchange=()=>{selected=validFile(file.files?.[0])?file.files[0]:null;reset();if(!selected)status.textContent='Pilih foto yang valid (maksimal 5 MB).'};
 check.onchange=reset;
 build.onclick=async()=>{if(!active()||busy||!check.checked||!validFile(selected))return;const seq=++rev,chosen=selected;busy=true;build.disabled=file.disabled=check.disabled=true;out.replaceChildren();status.textContent='Memeriksa dan menyiapkan foto…';
  try{const src=await prepare(chosen);if(!active()||seq!==rev)return;need(validData(src));const img=new Image();img.src=src;await img.decode();if(!active()||seq!==rev)return;need(validDimensions(img.naturalWidth,img.naturalHeight));img.alt='Pratinjau foto pribadi yang dinormalisasi';out.append(img);
   el('p',img.naturalWidth+' × '+img.naturalHeight+' piksel · JPEG lokal · bukan hasil AI',out);
   const label=el('label','Saya sudah meninjau foto referensi ini.',out),review=el('input',undefined,label);review.type='checkbox';
   const b=el('button','Unduh foto referensi'),valid=()=>active()&&seq===rev&&check.checked&&review.checked&&b.isConnected;b.type='button';b.disabled=true;out.append(b);review.onchange=()=>{b.disabled=!valid()};
   b.onclick=()=>{if(!valid())return;try{const raw=atob(src.split(',')[1]),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);const blob=new Blob([bytes],{type:'image/jpeg'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='gasbola-photo-reference.jpg';document.body.append(a);try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}}catch{if(active())status.textContent='Foto belum dapat diunduh.'}};
   el('p','Editing AI profesional belum tersedia. Referensi dapat digunakan kembali ketika adapter aset pribadi dan persetujuan transfer selesai diverifikasi.',out);status.textContent='Foto referensi siap ditinjau.';
  }catch{if(active()&&seq===rev){out.replaceChildren();status.textContent='Foto belum dapat disiapkan. Gunakan berkas foto yang valid.'}}
  finally{busy=false;if(active()){file.disabled=check.disabled=false;build.disabled=!selected||!check.checked}}
 };
}
const api=Object.freeze({validFile,validData,validDimensions,mount});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBPlayerPhotoPreparation=api;
})(typeof globalThis!=='undefined'?globalThis:this);
