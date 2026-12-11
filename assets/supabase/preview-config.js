/* Owner-approved sporting, onboarding, manual finance, Open Mabar, integration policy drafts, club defaults and private biography; consent-scoped social links, private business drafts and Super Admin AI controls; no permanent cutover or provider execution. */
(()=>{
const cfg={
  "enabled": true,
  "projectUrl": "https://vtguqdxzexxztocspakr.supabase.co",
  "publishableKey": "sb_publishable_X4kPhMV8Qy6iwRLt6_JQqg_W0dHWvNN",
  "redirectTo": "https://cuan74468-ux.github.io/gasbola/supabase-preview.html",
  "migrationReadOnly": true,
  "workspaceEntry": true,
  "authEntry": true,
  "directDashboardOAuth": true,
  "originalJerseyAssets": true,
  "originalClubCoverCandidate": false,
  "originalClubCoverUat": true,
  "originalIdentityMediaCandidate": true,
  "originalWriteCandidate": true,
  "originalMatchdayPilot": true,
  "originalServerRecoveryCandidate": true,
  "originalOfficialFormationCandidate": true,
  "originalFixtureFormationCandidate": true,
  "originalDisciplinePolicyCandidate": true,
  "originalLiveSubstitutionCandidate": true,
  "originalStartingLineupCandidate": true,
  "originalDismissalReplacementCandidate": true,
  "originalManualSeasonFixturesCandidate": true,
  "originalSquadLogoCandidate": true,
  "originalDisciplineCandidate": true,
  "originalRequestStatus": true,
  "originalAtomicGameCandidate": true,
  "originalAtomicEditCandidate": true,
  "originalAtomicSeasonCandidate": true,
  "originalOnboardingCandidate": true,
  "originalInviteCandidate": true,
  "originalFinanceCandidate": true,
  "originalGuestCandidate": true,
  "originalIntegrationControlCandidate": true,
  "originalClubDefaultsCandidate": true,
  "originalPlayerBioCandidate": true,
  "originalSocialCandidate": true,
  "originalAIGatewayControlCandidate": true,
  "originalBusinessDraftCandidate": true,
  "originalCreativeProjectsCandidate": true,
  "originalPlatformConsoleCandidate": true,
  "originalPlatformClubEditCandidate": false,
  "originalPlatformClubLifecycleCandidate": false,
  "originalSuspendedHistoryCandidate": false,
  "originalPlatformPublicContentCandidate": false,
  "originalAIDefaultSetupCandidate": true
};
// Explicit per-tab trial only; never grants identity, membership or mutation rights.
let coverTrial=false;
try{if(typeof location!=='undefined'&&cfg.originalClubCoverUat===true){const u=new URL(location.href),v=u.searchParams.getAll('coverUat');coverTrial=u.pathname.endsWith('/app.html')&&v.length===1&&v[0]==='1'}}catch{}
window.GASBOLA_SUPABASE_PREVIEW=Object.freeze({...cfg,originalClubCoverCandidate:cfg.originalClubCoverCandidate===true||coverTrial});
})();
