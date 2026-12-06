/* Routing policy only, not a database authorization boundary. Enable only after the cutover gate and owner approval. */
window.GASBOLA_RELEASE_POLICY=Object.freeze({supabaseOnly:false});
// One shared decision for login, callback and app. Routing alone does not grant DB access.
window.GASBOLA_RELEASE_GATE=Object.freeze({ready:cfg=>["enabled","authEntry","workspaceEntry","migrationReadOnly","originalWriteCandidate","originalMatchdayPilot","originalServerRecoveryCandidate","originalRequestStatus","originalAtomicGameCandidate","originalAtomicEditCandidate","originalAtomicSeasonCandidate"].every(k=>cfg?.[k]===true)});
