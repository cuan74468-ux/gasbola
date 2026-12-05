'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
function route(query){const window={},redirects=[],location={href:'https://example.invalid/gasbola/app.html'+query,replace:x=>redirects.push(x)};vm.runInNewContext(read('assets/supabase/app-config.js'),{window,location,URL,URLSearchParams});return {mode:window.GASBOLA_APP_BACKEND.mode,redirects}}
test('explicit UAT routing fails closed on unknown or duplicate mode, not legacy fallback',()=>{
 for(const q of ['?uat=','?uat=unknown','?uat=original&uat=read','?uat=original&uat=original'])a.equal(route(q).mode,'invalid-uat');
 a.equal(route('').mode,'legacy');a.equal(route('?uat=read').mode,'supabase-read');a.equal(route('?uat=original').mode,'supabase-original-read');a.equal(route('?uat=original-write').mode,'supabase-original-write-candidate');
 a.deepEqual(route('?uat=original&error=access_denied').redirects,['auth.html?error=login_failed']);
});
test('existing applied jersey migration is archived exactly once, matching reviewed source',()=>{
 const dir=path.join(root,'supabase/migrations'),names=fs.readdirSync(dir).filter(x=>x.startsWith('20261205142335_'));
 a.deepEqual(names,['20261205142335_club_jersey_private_storage_slots.sql']);
 a.equal(read('supabase/migrations/20261205142335_club_jersey_private_storage_slots.sql').trim(),read('scripts/club-jersey-storage-policy.sql').replace(/^--[^\n]*\n/,'').trim());
});
test('committed config keeps write candidate, extension and external execution disabled',()=>{
 const window={};vm.runInNewContext(read('assets/supabase/preview-config.js'),{window});
 const c=window.GASBOLA_SUPABASE_PREVIEW;a.equal(c.migrationReadOnly,true);a.notEqual(c.originalWriteCandidate,true);a.notEqual(c.originalParityExtensionCandidate,true);
});
