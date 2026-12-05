/* Explicit read-only UAT entry; normal app remains legacy. Not a backend authorization boundary. */
(()=>{const u=new URL(location.href);const optIn=u.searchParams.getAll('uat').length===1&&u.searchParams.get('uat')==='read';window.GASBOLA_APP_BACKEND=Object.freeze({mode:optIn?'supabase-read':'legacy'});})();
