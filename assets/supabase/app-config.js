/* Canonical shared workspace: a Supabase session routing marker selects the same release gate as login; explicit historical read URLs remain read-only.
 * This is routing only; the adapter still verifies identity and authorization with the server. */
(()=>{const u=new URL(location.href),v=u.searchParams.getAll('uat');let hasSupabaseSession=false;
 try{hasSupabaseSession=typeof sessionStorage!=='undefined'&&!!sessionStorage.getItem('gb.supabase.preview.auth.v1')}catch{}
 const policy=window.GASBOLA_RELEASE_POLICY,cfg=window.GASBOLA_SUPABASE_PREVIEW;
 // Missing release policy or configuration is never permission to fall back to GAS.
 if(typeof policy?.supabaseOnly!=='boolean'||!cfg||typeof cfg!=='object'||Array.isArray(cfg)||typeof window.GASBOLA_RELEASE_GATE?.ready!=='function'){
  window.GASBOLA_APP_BACKEND=Object.freeze({mode:'invalid-config'});return;
 }
 const cutover=policy.supabaseOnly===true;
 const ready=window.GASBOLA_RELEASE_GATE?.ready(window.GASBOLA_SUPABASE_PREVIEW)===true;
 const mode=v.length===1&&v[0]==='original-write'?(ready?'supabase-original-write-candidate':'supabase-original-read'):v.length===1&&v[0]==='original'?'supabase-original-read':v.length===1&&v[0]==='read'?'supabase-original-read':v.length===0?(cutover||hasSupabaseSession?(ready?'supabase-original-write-candidate':'supabase-original-read'):'legacy'):'invalid-uat';
 window.GASBOLA_APP_BACKEND=Object.freeze({mode});
 if(mode==='supabase-original-read'||mode==='supabase-original-write-candidate'){
  const fragment=new URLSearchParams(u.hash.slice(1));
  if(u.searchParams.has('error')||u.searchParams.has('error_code')||fragment.has('error')||fragment.has('error_code')){location.replace('auth.html?error=login_failed');return}
  if(!v.length||v[0]==='read'||(v[0]==='original-write'&&!ready)){u.searchParams.set('uat',mode==='supabase-original-write-candidate'?'original-write':'original');try{history.replaceState(null,'',u.href)}catch{}}
 }
})();
