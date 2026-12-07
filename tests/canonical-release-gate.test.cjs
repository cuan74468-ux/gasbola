'use strict';
const test=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'../assets/supabase',f),'utf8');
const flags=["enabled","authEntry","workspaceEntry","migrationReadOnly","originalWriteCandidate","originalMatchdayPilot","originalServerRecoveryCandidate","originalRequestStatus","originalAtomicGameCandidate","originalAtomicEditCandidate","originalAtomicSeasonCandidate"];
const enabled=Object.fromEntries(flags.map(k=>[k,true]));
function mode(search='',{cutover=false,cfg=enabled,session=false}={}){
 const window={GASBOLA_SUPABASE_PREVIEW:cfg};const location={href:'https://example.invalid/app.html'+search,replace(){}};let url=location.href;const context=vm.createContext({window,URL,URLSearchParams,location,sessionStorage:{getItem:()=>session?'test':null},history:{replaceState(_a,_b,next){url=next}}});
 vm.runInContext(read('release-policy.js'),context);window.GASBOLA_RELEASE_POLICY={supabaseOnly:cutover};vm.runInContext(read('app-config.js'),context);
 return {mode:window.GASBOLA_APP_BACKEND.mode,url};
}
test('canonical release requires all independent flags, no partial activation',()=>{
 a.equal(mode('',{cutover:true}).mode,'supabase-original-write-candidate');
 for(const k of flags){const cfg={...enabled,[k]:false};a.equal(mode('',{cutover:true,cfg}).mode,'supabase-original-read');a.equal(mode('?uat=original-write',{cfg}).mode,'supabase-original-read')}
 a.equal(mode('?uat=original').mode,'supabase-original-read');
 a.equal(mode('?uat=read').mode,'supabase-original-read');
 a.equal(mode('?uat=original-write').mode,'supabase-original-write-candidate');
 a.equal(mode('').mode,'legacy');a.equal(mode('',{session:true}).mode,'supabase-original-write-candidate');a.match(mode('',{session:true}).url,/uat=original-write/);for(const k of flags)a.equal(mode('',{session:true,cfg:{...enabled,[k]:false}}).mode,'supabase-original-read');a.equal(mode('?uat=original',{session:true}).mode,'supabase-original-read');
 a.equal(mode('?uat=original&uat=original-write',{cutover:true}).mode,'invalid-uat');
});
test('live policy is intentionally off; every entrypoint loads identical gate before use',()=>{
 const window={};vm.runInNewContext(read('release-policy.js'),{window});a.equal(window.GASBOLA_RELEASE_POLICY.supabaseOnly,false);
 let version=null;
 for(const file of ['app.html','auth.html','supabase-preview.html']){
  const html=fs.readFileSync(path.join(__dirname,'..',file),'utf8'),policy=html.indexOf('release-policy.js?v=canonical-gate1'),config=html.match(/preview-config\.js\?v=([^"']+)/);
  a.ok(policy>=0);a.ok(config&&config.index>policy);if(version===null)version=config[1];a.equal(config[1],version,'all entrypoints must use the same config cache version');
  if(file==='app.html')a.ok(html.indexOf('app-config.js?v=canonical-gate2')>config.index);
 }
});
