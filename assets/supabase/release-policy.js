/* Canonical production routing contract. Routing is not authorization. */
'use strict';
(()=>{
 const required=Object.freeze(["enabled","authEntry","workspaceEntry","migrationReadOnly","originalWriteCandidate","originalMatchdayPilot","originalServerRecoveryCandidate","originalRequestStatus","originalAtomicGameCandidate","originalAtomicEditCandidate","originalAtomicSeasonCandidate"]);
 const ready=cfg=>required.every(k=>cfg?.[k]===true);
 const mode=cfg=>ready(cfg)?'original-write':'original';
 function workspace(cfg,route='home'){return 'app.html?uat='+mode(cfg)+'#'+(route==='platform'?'platform':'home')}
 function hasAdminIntent(storage,now=Date.now()){try{const t=Number(storage.getItem('gb.admin.intent'));return t>0&&now>=t&&now-t<1800000}catch{return false}}
 function destination(cfg,storage){const admin=hasAdminIntent(storage);try{storage.removeItem('gb.admin.intent')}catch{}return workspace(cfg,admin?'platform':'home')}
 window.GASBOLA_RELEASE_POLICY=Object.freeze({supabaseOnly:true});
 window.GASBOLA_RELEASE_GATE=Object.freeze({ready,mode,workspace,hasAdminIntent,destination});
})();
