/* Supabase-native release candidate. Routing is not a database authorization boundary. Production activation requires release approval. */
window.GASBOLA_RELEASE_POLICY=Object.freeze({supabaseOnly:true});
// One shared decision for login, callback and app. Routing alone does not grant DB access.
window.GASBOLA_RELEASE_GATE=Object.freeze({ready:cfg=>["enabled","authEntry","workspaceEntry","migrationReadOnly","originalWriteCandidate","originalMatchdayPilot","originalServerRecoveryCandidate","originalRequestStatus","originalAtomicGameCandidate","originalAtomicEditCandidate","originalAtomicSeasonCandidate"].every(k=>cfg?.[k]===true)});
