const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const pilot=read('assets/v043b/pilot.js'),html=read('app.html'),photo=read('assets/brand/player-photo-preparation.js');
test('local release loads scripts before canonical renderer and adds guarded routes without AI dispatch',()=>{
 for(const name of ['sporting-services','player-photo-preparation'])assert.ok(html.indexOf('assets/brand/'+name+'.js')>=0&&html.indexOf('assets/brand/'+name+'.js')<html.indexOf('assets/v043b/pilot.js'));
 const local=pilot.slice(pilot.indexOf('function sportingServiceIds(personal)'),pilot.indexOf('function creatorCreative()'));
 assert.match(local,/state.demo\|\|leaving/);assert.match(local,/dashboardActiveClub\(\)\|\|!clubCreativeAllowed\(\)/);assert.match(local,/personalCreativeAllowed\(\)&&feature\('profileExists'\)/);
 assert.doesNotMatch(local,/aiProduction\(|mediaWrite\(|customerMediaRun|playerPhotoRun/);assert.doesNotMatch(photo.slice(photo.indexOf('function mount({'),photo.indexOf('function photoCatalog(')),/playerPhotoRun|customerMediaRun/);assert.match(pilot,/dashboardGrowthActions\(\)\+seasonCard/);
});

test('shared creative catalogue preserves structural parity without granting demo actions',()=>{
 const vm=require('node:vm'),src=pilot.slice(pilot.indexOf('function localCreativeOutputs(personal=false)'),pilot.indexOf('function creatorCreative()'));
 const render=(available,personal=false)=>vm.runInNewContext(src+'\nlocalCreativeOutputs('+personal+')',{sportingServiceIds:p=>available?(p?['player-card']:['matchday','match-result','lineup','motm','standings']):[],localPlayerPhotoAllowed:()=>available,btn:(label,action,id='')=>'<button data-a="'+action+'" data-id="'+id+'">'+label+'</button>',E:s=>s});
 const demo=render(false),owner=render(true);
 assert.equal((demo.match(/class="gb-local-output-group"/g)||[]).length,2);
 assert.equal((owner.match(/class="gb-local-output-group"/g)||[]).length,2);
 assert.equal((demo.match(/<button/g)||[]).length,7);
 assert.equal((owner.match(/<button/g)||[]).length,7);
 assert.equal((demo.match(/ disabled/g)||[]).length,7);
 assert.doesNotMatch(demo,/data-a=/);
 assert.match(owner,/data-id="matchday"/);
 assert.match(owner,/data-a="localPlayerPhotoOpen"/);
 assert.equal((render(true,true).match(/class="gb-local-output-group"/g)||[]).length,1);
});
