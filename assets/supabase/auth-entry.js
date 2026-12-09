/* Single Google OAuth/PKCE entry and callback. No legacy transport or preview workspace. */
'use strict';
(()=>{
 const $=id=>document.getElementById(id),callback=!!$('oauthCallback'),status=t=>{$(callback?'notice':'status').textContent=t},google=$('google'),cfg=window.GASBOLA_SUPABASE_PREVIEW,gate=window.GASBOLA_RELEASE_GATE;
 const unavailable=()=>{google.disabled=true;if(callback)$('oauthCallback').hidden=false;status(callback?'Konfigurasi backend tidak tersedia. Coba muat ulang halaman.':'Layanan masuk belum tersedia. Coba muat ulang halaman.')};
 if(window.GASBOLA_RELEASE_POLICY?.supabaseOnly!==true||typeof gate?.ready!=='function'||typeof gate?.destination!=='function'||cfg?.authEntry!==true){unavailable();return}
 const project='https://vtguqdxzexxztocspakr.supabase.co',storageKey='gb.supabase.preview.auth.v1';
 let client=null,busy=false;
 const verified=u=>!!(u?.id&&!u.is_anonymous&&u.email_confirmed_at);
 function clearQuery(){try{history.replaceState(null,'',location.pathname)}catch{}}
 function signedOut(t){google.hidden=false;google.disabled=!client||busy;$('googleLabel').textContent='Masuk dengan Google';status(t)}
 function toAuth(error=false,switchAccount=false){const target=new URL('auth.html',location.href);if(error)target.searchParams.set('error','login_failed');if(switchAccount)target.searchParams.set('switch','1');location.replace(target.href)}
 function enter(user){if(!verified(user))throw Error('IDENTITY_REQUIRED');google.hidden=true;if(!callback)status('Membuka GASBOLA…');location.replace(gate.destination(cfg,sessionStorage))}
 async function start(){
  if(!client||busy||callback)return;busy=true;google.disabled=true;$('googleLabel').textContent='Menghubungkan…';status('Menghubungkan ke Google…');
  try{const r=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:cfg.redirectTo,scopes:'openid email profile',queryParams:{prompt:'select_account'}}});if(r.error)throw r.error}
  catch{busy=false;signedOut('Belum berhasil masuk. Silakan coba lagi.')}
 }
 async function boot(){
  const expected=new URL('supabase-preview.html',location.href).href;
  if(cfg.enabled!==true||cfg.projectUrl!==project||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(cfg.publishableKey||'')||cfg.redirectTo!==expected)throw Error('CONFIG');
  const params=new URLSearchParams(location.search),fragment=new URLSearchParams(location.hash.slice(1)),failed=params.has('error')||params.has('error_code')||fragment.has('error')||fragment.has('error_code');
  if(callback&&failed){toAuth(true);return}
  if(callback&&params.get('recover')==='1'){toAuth(false,true);return}
  if(callback&&!params.get('code')){toAuth();return}
  if(!window.supabase)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';s.integrity='sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';s.crossOrigin='anonymous';s.onload=resolve;s.onerror=reject;document.head.append(s)});
  client=window.supabase.createClient(project,cfg.publishableKey,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey,storage:sessionStorage}});
  if(callback){
   const code=params.get('code');
   // Explicit single-use exchange: never accept a previously authenticated account as a successful new callback.
   const exchanged=await client.auth.exchangeCodeForSession(code);clearQuery();
   if(exchanged.error||!exchanged.data?.session?.user?.id){toAuth(true);return}
   const current=await client.auth.getUser();
   if(current.error||!verified(current.data?.user)||current.data.user.id!==exchanged.data.session.user.id){toAuth(true);return}
   enter(current.data.user);return;
  }
  if(failed){clearQuery();signedOut('Proses masuk belum berhasil. Pilih akun Google untuk mencoba kembali.');return}
  if(params.get('switch')==='1'){clearQuery();signedOut('Pilih akun Google yang ingin digunakan.');return}
  const current=await client.auth.getUser();
  if(current.error||!verified(current.data?.user)){signedOut('Pilih Masuk dengan Google untuk melanjutkan.');return}
  enter(current.data.user);
 }
 if(!callback)google.onclick=start;
 boot().catch(()=>{if(callback&&client){clearQuery();toAuth(true)}else unavailable()});
})();
