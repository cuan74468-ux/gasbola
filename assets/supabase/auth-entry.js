'use strict';
(()=>{
 const cfg=window.GASBOLA_SUPABASE_PREVIEW;
 if(cfg?.authEntry!==true)return;
 const $=id=>document.getElementById(id),status=t=>{$('status').textContent=t},project='https://vtguqdxzexxztocspakr.supabase.co';
 const workspace=cfg.originalWriteCandidate===true?'app.html?uat=original-write#home':'app.html?uat=original#home';
 let client=null,busy=false;
 const signedOut=t=>{$('profile').hidden=true;$('google').hidden=false;$('google').disabled=!client;$('googleLabel').textContent='Masuk dengan Google';$('name').textContent='';$('email').textContent='';status(t)};
 function show(user){if(!user?.id||user.is_anonymous||!user.email_confirmed_at){signedOut('Gunakan akun Google yang terverifikasi.');return}
  $('name').textContent=user.user_metadata?.full_name||user.user_metadata?.name||'Akun Google';
  $('email').textContent=user.email||'';$('profile').hidden=false;$('google').hidden=true;const link=$('profile').querySelector('a');link.href=workspace;link.textContent='Buka GASBOLA';status(sessionStorage.getItem('gb.admin.intent')?'Akun terhubung. Panel pengelola Supabase belum tersedia.':'Akun terhubung.');
 }
 $('google').onclick=async()=>{if(!client||busy)return;busy=true;$('google').disabled=true;$('googleLabel').textContent='Menghubungkan…';status('Menghubungkan ke Google…');try{const r=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:cfg.redirectTo,scopes:'openid email profile'}});if(r.error)throw r.error}catch{busy=false;signedOut('Belum berhasil masuk. Silakan coba lagi.')}};
 $('logout').onclick=async()=>{if(!client||busy)return;busy=true;$('logout').disabled=true;try{const r=await client.auth.signOut({scope:'local'});if(r.error)throw r.error;signedOut('Anda sudah keluar.')}catch{status('Sesi belum berhasil dicabut. Coba keluar kembali.')}finally{busy=false;$('logout').disabled=false}};
 async function boot(){
  const expected=new URL('supabase-preview.html',location.href).href;
  if(cfg.enabled!==true||cfg.projectUrl!==project||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(cfg.publishableKey||'')||cfg.redirectTo!==expected)throw Error('CONFIG');
  if(!window.supabase)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';s.integrity='sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';s.crossOrigin='anonymous';s.onload=resolve;s.onerror=reject;document.head.append(s)});
  client=window.supabase.createClient(project,cfg.publishableKey,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'gb.supabase.preview.auth.v1',storage:sessionStorage}});
  const r=await client.auth.getUser();if(r.error||!r.data?.user){signedOut('Pilih Masuk dengan Google untuk melanjutkan.');return}show(r.data.user);
 }
 boot().catch(()=>signedOut('Layanan masuk belum tersedia. Coba muat ulang halaman.'));
})();
