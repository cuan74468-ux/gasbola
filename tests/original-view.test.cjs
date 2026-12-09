'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),{project,applyCapabilities}=require('../assets/supabase/original-view.js'),F=require('../v4/competition.js');
const base=()=>({contract:'GASBOLA_ORIGINAL_ROWS_V1',userId:'u',readOnly:true,demo:false,clubs:[],playerRoles:[],profile:null,players:[],agendas:[],seasons:[],entries:[],attendance:[],competitions:[],teams:[],participants:[],fixtures:[],fixtureParticipants:[],events:[],replacements:[],cycles:[],dues:[],cash:[],cashTotals:[]});
test('original projection fails closed on cross-club rows and identity mismatch',()=>{const b=base();a.equal(project(b,{id:'u'},F).clubs.length,0);b.players.push({club_id:'other'});a.throws(()=>project(b,{id:'u'},F),/CROSS_SCOPE/);a.throws(()=>project(base(),{id:'other'},F),/ORIGINAL_CONTRACT_INVALID/);const d=base();d.demo=true;a.throws(()=>project(d,{id:'u'},F),/DEMO_OWNER_UNMAPPED/)});

test('canonical identity does not invent a playing position when profile is missing',()=>{const d=base();const v=project(d,{id:'u',name:'Owner'},F);a.equal(v.profile.position,'');a.equal(v.profile.name,'Owner');d.profile={display_name:'Player',position:'DF'};a.equal(project(d,{id:'u'},F).profile.position,'DF');});

test('shared capability contract separates local editing, canonical writes, role and demo',()=>{const flags={originalOnboardingCandidate:true,originalFinanceCandidate:true,originalServerRecoveryCandidate:true,originalIntegrationControlCandidate:true,originalAIGatewayControlCandidate:true,originalJerseyAssets:true};const rows={...base(),platform:true};const view=project(rows,{id:'u'},F);let s=applyCapabilities(view,rows,flags,true);a.equal(s.features.localCreative,true);a.equal(s.features.canonicalMediaWrite,false);a.equal(s.features.canonicalBusinessDraftWrite,false);a.equal(s.features.integrationControl,true);a.equal(s.features.aiGatewayControl,true);a.equal(s.features.profileExists,false);a.equal(s.features.originalFinance,true);a.equal(view.originalWriteCandidate,undefined);s=applyCapabilities(view,rows,flags,false);a.equal(s.features.integrationControl,false);a.equal(s.features.aiGatewayControl,false);a.equal(s.features.localCreative,true);s=applyCapabilities({...view,demo:true},{...rows,demo:true},flags,true);a.equal(s.originalWriteCandidate,false);a.equal(s.features.integrationControl,false);a.equal(s.features.aiGatewayControl,false);a.equal(s.features.jerseyAssets,false);s=applyCapabilities(view,{...rows,platform:false},flags,true);a.equal(s.features.aiGatewayControl,false);});

test('identity media capability is opt-in and cannot be enabled for demo or read-only',()=>{const rows=base(),view=project(rows,{id:'u'},F),cfg={originalIdentityMediaCandidate:true};a.equal(applyCapabilities(view,rows,cfg,true).features.canonicalMediaWrite,true);a.equal(applyCapabilities(view,rows,cfg,false).features.canonicalMediaWrite,false);a.equal(applyCapabilities({...view,demo:true},{...rows,demo:true},cfg,true).features.canonicalMediaWrite,false);});

test('business draft capability is explicitly opt-in, read-only and demo cannot write',()=>{const rows=base(),v=project(rows,{id:'u'},F);a.equal(applyCapabilities(v,rows,{},true).features.canonicalBusinessDraftWrite,false);a.equal(applyCapabilities(v,rows,{originalBusinessDraftCandidate:true},true).features.canonicalBusinessDraftWrite,true);a.equal(applyCapabilities(v,rows,{originalBusinessDraftCandidate:true},false).features.canonicalBusinessDraftWrite,false);a.equal(applyCapabilities({...v,demo:true},{...rows,demo:true},{originalBusinessDraftCandidate:true},true).features.canonicalBusinessDraftWrite,false)});

test('regular pilot accounts use capability flags independent of account identity, demo stays isolated',()=>{
 const cfg={originalOnboardingCandidate:true,originalFinanceCandidate:true,originalServerRecoveryCandidate:true,originalInviteCandidate:true,originalRequestStatus:true,originalAtomicGameCandidate:true,originalAtomicEditCandidate:true,originalAtomicSeasonCandidate:true,originalClubDefaultsCandidate:true,originalPlayerBioCandidate:true,originalSocialCandidate:true,originalGuestCandidate:true,originalIdentityMediaCandidate:true,originalBusinessDraftCandidate:true,originalJerseyAssets:true};
 const build=(uid,demo=false)=>{const rows={...base(),userId:uid,demo,profile:{display_name:uid}};const raw={...rows,demo:false};const view=project(raw,{id:uid},F);return applyCapabilities({...view,demo},rows,cfg,true)};
 const first=build('regular-fixture-a'),second=build('regular-fixture-b'),demo=build('demo-fixture',true);
 a.deepEqual(first.features,second.features);a.equal(first.originalWriteCandidate,true);a.equal(demo.originalWriteCandidate,false);
 for(const flag of ['originalOnboarding','originalFinance','originalInvite','clubSettings','playerBio','socialProfiles','openMabar','canonicalMediaWrite','canonicalBusinessDraftWrite','jerseyAssets'])a.equal(first.features[flag],true,flag);
 for(const flag of ['originalOnboarding','originalFinance','originalInvite','canonicalMediaWrite','canonicalBusinessDraftWrite','integrationControl','aiGatewayControl','jerseyAssets'])a.equal(demo.features[flag],false,flag);
 for(const flag of ['creatorDrafts','media','matchdayV2','clubOps','clubProfileSetup','localCreative','clubPlayerIdentity'])a.equal(first.features[flag],demo.features[flag],flag);
});

test('canonical fixture projection exposes full idle timer as editable candidate, but includes voided events and final history',()=>{
 const d=base(),club='c',comp='comp',h='h',away='a',fixture='fixture';
 d.clubs=[{id:club,name:'Test',demo:false,status:'APPROVED',role:'OWNER',member_status:'APPROVED'}];
 d.competitions=[{id:comp,club_id:club,name:'Liga',venue:'Pitch',duration_minutes:15,format:'CUSTOM'}];
 d.teams=[{id:h,club_id:club,competition_id:comp,label:'Red',team_slot:1},{id:away,club_id:club,competition_id:comp,label:'Blue',team_slot:2}];
 const f={id:fixture,club_id:club,competition_id:comp,fixture_number:7,starts_at:'2027-01-01T12:00:00Z',home_team_id:h,away_team_id:away,status:'SCHEDULED',clock_remaining_ms:900000,clock_end_at:null,home_score:0,away_score:0,finalized_at:null};
 d.fixtures=[f];const cfg={originalAtomicEditCandidate:true,originalServerRecoveryCandidate:true};
 const view=()=>project(d,{id:'u'},F),row=()=>view().comps[0].fixtures[0];
 a.equal(row().number,7);a.equal(row().schedulePristine,true);a.deepEqual(row().clock,{left:900000,end:0});
 a.equal(applyCapabilities(view(),d,cfg,true).features.fixtureRemoval,true);
 a.notEqual(applyCapabilities(view(),d,cfg,false).features.fixtureRemoval,true);
 a.notEqual(applyCapabilities(view(),d,{},true).features.fixtureRemoval,true);
 d.events=[{club_id:club,fixture_id:fixture,voided_at:'2026-12-09T00:00:00Z'}];a.equal(row().schedulePristine,false);a.equal(row().events.length,0);
 d.events=[];f.clock_remaining_ms=899000;a.equal(row().schedulePristine,false);
 f.clock_remaining_ms=900000;f.finalized_at='2026-12-09T00:00:00Z';a.equal(row().schedulePristine,false);
});

test('official canonical formation stays default off and cannot enable read-only or demo',()=>{
 const d=base(),v=project(d,{id:'u'},F),cfg={originalOfficialFormationCandidate:true,originalServerRecoveryCandidate:true};
 a.equal(applyCapabilities(v,d,{},true).features.canonicalOfficialFormation,false);
 a.equal(applyCapabilities(v,d,cfg,true).features.canonicalOfficialFormation,true);
 a.equal(applyCapabilities(v,d,cfg,false).features.canonicalOfficialFormation,false);
 a.equal(applyCapabilities({...v,demo:true},{...d,demo:true},cfg,true).features.canonicalOfficialFormation,false);
});

test('fixture formation is default-off, never enables demo, and does not reconstruct historical coordinates',()=>{
 const d=base(),club='c',comp='comp',h='h',away='a',fixture='fixture';
 d.clubs=[{id:club,name:'Test',demo:false,status:'APPROVED',role:'OWNER',member_status:'APPROVED'}];
 d.competitions=[{id:comp,club_id:club,name:'Liga',venue:'Pitch',duration_minutes:15,format:'CUSTOM'}];
 d.teams=[{id:h,club_id:club,competition_id:comp,label:'Red',team_slot:1},{id:away,club_id:club,competition_id:comp,label:'Blue',team_slot:2}];
 d.participants=[{id:'part',club_id:club,competition_id:comp,team_id:h,player_id:'p',display_name:'Player',position:'FW',formation_x:20,formation_y:50,is_replacement:false}];
 d.fixtures=[{id:fixture,club_id:club,competition_id:comp,fixture_number:1,starts_at:'2027-01-01T12:00:00Z',home_team_id:h,away_team_id:away,status:'FINISHED'}];
 d.fixtureParticipants=[{club_id:club,competition_id:comp,fixture_id:fixture,participant_id:'part',played:true,formation_x:null,formation_y:null}];
 const projectView=()=>project(d,{id:'u'},F),lineup=()=>projectView().comps[0].fixtures[0].fixtureLineup;
 a.equal(lineup()[0].played,true);a.equal(lineup()[0].name,'Player');a.equal(lineup()[0].x,undefined);
 d.fixtureParticipants[0].formation_x=42;d.fixtureParticipants[0].formation_y=75;a.equal(lineup()[0].x,42);a.equal(lineup()[0].y,75);
 const view=projectView(),cfg={originalFixtureFormationCandidate:true,originalServerRecoveryCandidate:true};
 a.equal(applyCapabilities(view,d,{},true).features.canonicalFixtureFormation,false);a.equal(applyCapabilities(view,d,cfg,true).features.canonicalFixtureFormation,true);a.equal(applyCapabilities(view,d,cfg,false).features.canonicalFixtureFormation,false);a.equal(applyCapabilities({...view,demo:true},{...d,demo:true},cfg,true).features.canonicalFixtureFormation,false);
});

test('discipline policy capability is independently default off and cannot enable read-only or demo',()=>{
 const d=base(),view=project(d,{id:'u'},F),cfg={originalDisciplinePolicyCandidate:true,originalServerRecoveryCandidate:true};
 a.equal(applyCapabilities(view,d,{},true).features.canonicalDisciplinePolicy,false);a.equal(applyCapabilities(view,d,cfg,true).features.canonicalDisciplinePolicy,true);a.equal(applyCapabilities(view,d,cfg,false).features.canonicalDisciplinePolicy,false);a.equal(applyCapabilities({...view,demo:true},{...d,demo:true},cfg,true).features.canonicalDisciplinePolicy,false);
});
