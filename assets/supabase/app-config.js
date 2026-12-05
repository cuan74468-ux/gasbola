/* Explicit read-only UAT entry; normal app remains legacy. Not a backend authorization boundary. */
(()=>{const u=new URL(location.href);const v=u.searchParams.getAll('uat'),mode=v.length===1&&v[0]==='original'?'supabase-original-read':v.length===1&&v[0]==='read'?'supabase-read':'legacy';window.GASBOLA_APP_BACKEND=Object.freeze({mode});})();
