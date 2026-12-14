'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
test('gallery and public profile stay independently off and are scoped to current workspace',()=>{
 const window={};vm.runInNewContext(read('assets/supabase/preview-config.js'),{window});const cfg=window.GASBOLA_SUPABASE_PREVIEW;
 for(const k of ['originalClubGalleryCandidate','originalPublicClubCandidate','originalPlatformClubLifecycleCandidate','originalPlatformPublicContentCandidate'])a.equal(cfg[k],false,k);
 const p=read('assets/v043b/pilot.js'),g=p.slice(p.indexOf('function clubGalleryAvailable()'),p.indexOf('function clubCoverAvailable()'));
 a.match(g,/state\.profile\?\.uid===uid/);a.match(g,/mediaEpoch===epoch&&clubGalleryAvailable\(\)/);a.match(g,/input\.op!=='LIST'&&\(!dashboardWritable\(\)\|\|!can\('OWNER'\)\)/);
 a.match(g,/originalPublicClubCandidate===true/);a.match(g,/Simpan foto privat/);
 const pub=read('assets/brand/public-club.js');a.match(pub,/originalPublicClubCandidate!==true/);a.match(pub,/credentials:'omit',cache:'no-store'/);a.match(pub,/content\.hidden=true/);a.doesNotMatch(pub,/innerHTML|localStorage|sessionStorage/);
 a.match(read('club.html'),/noindex,nofollow/);
});
