'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const p=fs.readFileSync('assets/v043b/pilot.js','utf8'),source=p.slice(p.indexOf('function creativeArchiveAccess('),p.indexOf('function manualAnnouncementPanel()',p.indexOf('function creativeArchiveAccess(')));
test('archive discovery is private, non-demo and restricted to the owner for club scope',()=>{
 const s=source.slice(0,source.indexOf('function creativeArchivePanel('));const context={originalMode:true,personalCreativeAllowed:()=>true,leaving:false,state:{demo:false},cid:'club',can:()=>false,creativeCloudAvailable:()=>true,btn:(l,act,id)=>l+':'+act+':'+id};const v=vm.createContext(context);vm.runInContext(s+';this.render=creativeArchiveAccess;',v);
 a.match(v.render(false),/creativeArchive:personal/);a.doesNotMatch(v.render(false),/creativeArchive:club/);
 v.can=()=>true;a.match(v.render(false),/creativeArchive:club/);a.doesNotMatch(v.render(true),/creativeArchive:club/);
 v.state.demo=true;a.equal(v.render(false),'');v.state.demo=false;v.leaving=true;a.equal(v.render(false),'');
});
test('archive only uses read operations and exports verified editable document',()=>{
 a.match(source,/\['LIST','GET','DOWNLOAD'\]\.includes\(input\.op\)/);a.match(source,/input\.clubId!==scope/);a.match(source,/!active\(\)\|\|!creativeCloudAvailable\(scope\)/);
 a.match(source,/opened\.id!==item\.id\|\|opened\.revision!==item\.revision\|\|opened\.title!==item\.title/);a.match(source,/JSON\.stringify\(opened\.project\)/);
 a.doesNotMatch(source,/library\.(?:save|remove|cleanup)\(/);
 const page=p.slice(p.indexOf('function creatorCreative(){'),p.indexOf('// Safe 05B.3'));
 a.match(page,/creativeOutcomeCatalog\(false\)\+creativeArchiveAccess\(false\)\+hero/);a.match(page,/creativeOutcomeCatalog\(true\)\+creativeArchiveAccess\(true\)/);
});
