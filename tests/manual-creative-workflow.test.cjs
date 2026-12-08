'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),share=require('../assets/v043b/share.js');
test('manual announcement preserves exact user supplied facts and adds no claims',()=>{
 const x={clubName:'GAS FC',subject:'Latihan rutin',message:'Sabtu 16.00 WIB\nLapangan A',action:'Konfirmasi ke pengurus'};
 a.equal(share.announcementCaption(x),'GAS FC\n\nLatihan rutin\n\nSabtu 16.00 WIB\nLapangan A\n\nKonfirmasi ke pengurus');
 a.equal(share.publicationKinds['Bagikan pengumuman'],'announcement');
 a.match(share.protectedCaption(share.announcementCaption(x),true),/^\[DEMO — DATA FIKTIF\]/);
 for(const y of [{...x,subject:' '},{...x,message:'1234'},{...x,action:'x'.repeat(161)},{...x,provider:'fake'},{...x,message:'abc\u0000def'}])a.throws(()=>share.announcementCaption(y),/INVALID_ANNOUNCEMENT/);
});
test('manual integration information is reachable but provider actions remain blocked in original mode',()=>{
 const s=fs.readFileSync('assets/v043b/pilot.js','utf8'),guard=s.match(/if\(originalMode&&\[([^\]]+)\]\.includes\(a\)\)\{notice\(error\(Error\('MIGRATION_READ_ONLY'\)\)\);return\}/);
 a.ok(guard);a.doesNotMatch(guard[1],/pilotIntegration|manualAnnouncement/);a.match(guard[1],/studioText/);a.match(guard[1],/visualBrief/);a.match(guard[1],/privateLibrary/);
 const panel=s.slice(s.indexOf('function manualAnnouncementPanel'),s.indexOf('function creatorFinance'));
 a.match(panel,/!clubCreativeAllowed\(\)/);a.doesNotMatch(panel,/routeAllowed\('creative'\)/);a.match(s,/function clubCreativeAllowed\(\)\{return !!\(state&&cid&&feature\('creatorDrafts'\)&&can\('OWNER','MATCH_ADMIN'\)\)\}/);a.match(panel,/state!==snapshot/);a.match(panel,/club\(\)\?\.status!=='APPROVED'/);a.doesNotMatch(panel,/\b(?:api|mutate|fetch)\(/);
});
