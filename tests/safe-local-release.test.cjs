const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const pilot=read('assets/v043b/pilot.js'),html=read('app.html'),photo=read('assets/brand/player-photo-preparation.js');
test('local release loads scripts before canonical renderer and adds guarded routes without AI dispatch',()=>{
 for(const name of ['sporting-services','player-photo-preparation'])assert.ok(html.indexOf('assets/brand/'+name+'.js')>=0&&html.indexOf('assets/brand/'+name+'.js')<html.indexOf('assets/v043b/pilot.js'));
 const local=pilot.slice(pilot.indexOf('function sportingServiceIds(personal)'),pilot.indexOf('function creatorCreative()'));
 assert.match(local,/state.demo\|\|leaving/);assert.match(local,/dashboardActiveClub\(\)\|\|!clubCreativeAllowed\(\)/);assert.match(local,/personalCreativeAllowed\(\)&&feature\('profileExists'\)/);
 assert.doesNotMatch(local,/aiProduction\(|mediaWrite\(|customerMediaRun|playerPhotoRun/);assert.doesNotMatch(photo,/playerPhotoRun|customerMediaRun/);assert.match(pilot,/dashboardGrowthActions\(\)\+seasonCard/);
});
