'use strict';
(()=>{
 const cfg=window.GASBOLA_SUPABASE_PREVIEW;
 if(cfg?.authEntry!==true)return;
 const $=id=>document.getElementById(id),status=t=>{$('status').textContent=t};
 // Match the workspace routing prerequisites before initiating OAuth.
 if(typeof window.GASBOLA_RELEASE_POLICY?.supabaseOnly!=='boolean'||typeof window.GASBOLA_RELEASE_GATE?.ready!=='function'){$('google').disabled=true;status('Layanan masuk belum tersedia. Coba muat ulang halaman.');return}
 const project='https://vtguqdxzexxztocspakr.supabase.co';
 const ready=window.GASBOLA_RELEASE_GATE?.ready(cfg)===true;
 const adminIntent=()=>{try{const t=Number(sessionStorage.getItem('gb.admin.intent'));return t>0&&Date.now()>=t&&Date.now()-t<1800000}catch{return false}};
 const workspace=ready?'app.html?uat=original-write#home':'app.html?uat=original#home';
 // Direct callback is enabled only after the exact dashboard URL is allowlisted in Supabase Auth.
 // Write-candidate OAuth must return through the existing verified callback, which selects the candidate route after authentication.
 const redirectTo=cfg.directDashboardOAuth===true&&!ready&&!adminIntent()?new URL('app.html?uat=original',location.href).href:cfg.redirectTo;
 const switchAccount=new URLSearchParams(location.search).get('switch')==='1';
 let client=null,busy=false;
 const signedOut=t=>{$('profile').hidden=true;$('google').hidden=false;$('google').disabled=!client;$('googleLabel').textContent='Masuk dengan Google';$('name').textContent='';$('email').textContent='';status(t)};
 function show(user){if(!user?.id||user.is_anonymous||!user.email_confirmed_at){signedOut('Gunakan akun Google yang terverifikasi.');return}
  $('google').hidden=true;status('Membuka GASBOLA…');let destination=workspace;if(adminIntent()){try{sessionStorage.removeItem('gb.admin.intent')}catch{}destination=workspace.replace('#home','#platform')}location.replace(destination);
 }
 $('google').onclick=async()=>{if(!client||busy)return;busy=true;$('google').disabled=true;$('googleLabel').textContent='Menghubungkan…';status('Menghubungkan ke Google…');try{const r=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo,scopes:'openid email profile',queryParams:{prompt:'select_account'}}});if(r.error)throw r.error}catch{busy=false;signedOut('Belum berhasil masuk. Silakan coba lagi.')}};
 $('logout').onclick=async()=>{if(!client||busy)return;busy=true;$('logout').disabled=true;try{const r=await client.auth.signOut({scope:'local'});if(r.error)throw r.error;signedOut('Anda sudah keluar.')}catch{status('Sesi belum berhasil dicabut. Coba keluar kembali.')}finally{busy=false;$('logout').disabled=false}};
 async function boot(){
  const expected=new URL('supabase-preview.html',location.href).href;
  if(cfg.enabled!==true||cfg.projectUrl!==project||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(cfg.publishableKey||'')||cfg.redirectTo!==expected)throw Error('CONFIG');
  if(!window.supabase)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';s.integrity='sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';s.crossOrigin='anonymous';s.onload=resolve;s.onerror=reject;document.head.append(s)});
  client=window.supabase.createClient(project,cfg.publishableKey,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'gb.supabase.preview.auth.v1',storage:sessionStorage}});
  const params=new URLSearchParams(location.search);if(params.has('error')||params.has('error_code')){history.replaceState(null,'',location.pathname);signedOut('Proses masuk belum berhasil. Pilih akun Google untuk mencoba kembali.');return}
  if(switchAccount){history.replaceState(null,'',location.pathname);signedOut('Pilih akun Google yang ingin digunakan.');return}
  const r=await client.auth.getUser();if(r.error||!r.data?.user){signedOut('Pilih Masuk dengan Google untuk melanjutkan.');return}show(r.data.user);
 }
 boot().catch(()=>signedOut('Layanan masuk belum tersedia. Coba muat ulang halaman.'));
})();
