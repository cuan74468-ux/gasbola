'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
function route(query,stored={},cutover=false){const window={GASBOLA_SUPABASE_PREVIEW:{authEntry:false}},redirects=[],rewrites=[],location={href:'https://example.invalid/gasbola/app.html'+query,replace:x=>redirects.push(x)},sessionStorage={getItem:k=>stored[k]||null},history={replaceState:(_s,_t,url)=>rewrites.push(url)};vm.runInNewContext(read('assets/supabase/release-policy.js'),{window});window.GASBOLA_RELEASE_POLICY={supabaseOnly:cutover};vm.runInNewContext(read('assets/supabase/app-config.js'),{window,location,URL,URLSearchParams,sessionStorage,history});return {mode:window.GASBOLA_APP_BACKEND.mode,redirects,rewrites}}
test('explicit UAT routing fails closed on unknown or duplicate mode, not legacy fallback',()=>{
 for(const q of ['?uat=','?uat=unknown','?uat=original&uat=read','?uat=original&uat=original'])a.equal(route(q).mode,'invalid-uat');
 a.equal(route('').mode,'legacy');a.equal(route('?uat=read').mode,'supabase-original-read');a.equal(route('?uat=original').mode,'supabase-original-read');a.equal(route('?uat=original-write').mode,'supabase-original-read');a.deepEqual(route('?uat=original-write#team').rewrites,['https://example.invalid/gasbola/app.html?uat=original#team']);
 a.deepEqual(route('?uat=original&error=access_denied').redirects,['auth.html?error=login_failed']);
});
test('existing applied jersey migration is archived exactly once, matching reviewed source',()=>{
 const dir=path.join(root,'supabase/migrations'),names=fs.readdirSync(dir).filter(x=>x.startsWith('20261205142335_'));
 a.deepEqual(names,['20261205142335_club_jersey_private_storage_slots.sql']);
 a.equal(read('supabase/migrations/20261205142335_club_jersey_private_storage_slots.sql').trim(),read('scripts/club-jersey-storage-policy.sql').replace(/^--[^\n]*\n/,'').trim());
});
test('committed config enables fenced sporting and onboarding routes while keeping extension and external execution disabled',()=>{
 const window={};vm.runInNewContext(read('assets/supabase/preview-config.js'),{window});vm.runInNewContext(read('assets/supabase/release-policy.js'),{window});
 const c=window.GASBOLA_SUPABASE_PREVIEW;a.equal(c.migrationReadOnly,true);a.equal(window.GASBOLA_RELEASE_GATE.ready(c),true);a.equal(c.originalOnboardingCandidate,true);a.equal(c.originalInviteCandidate,true);a.equal(c.originalRequestStatus,true);a.equal(c.originalServerRecoveryCandidate,true);a.equal(window.GASBOLA_RELEASE_POLICY.supabaseOnly,true);a.notEqual(c.originalParityExtensionCandidate,true);a.notEqual(c.workspaceWriteCandidate,true);a.notEqual(c.paymentEnabled,true);
});

test('receipt source inventory covers every installed candidate RPC exactly once',()=>{
 const rpc=JSON.parse(read('tests/fixtures/original-write-rpc-contract.json')).rpcs;
 const entries=JSON.parse(read('tests/fixtures/original-write-receipt-contract.json')).rpcs;
 a.deepEqual(entries.map(x=>x.rpc).sort(),rpc.map(x=>x.name).sort());
 a.equal(entries.filter(x=>x.receiptTable==='attendance_requests').length,28);
 a.equal(entries.filter(x=>x.receiptTable==='identity_requests').length,2);
 a.equal(entries.filter(x=>x.receiptTable==='finance_requests').length,1);
 a.equal(new Set(entries.map(x=>x.rpc)).size,31);
 const sql=read('scripts/original-request-status-candidate.sql');
 for(const table of ['identity_requests','attendance_requests','finance_requests'])a.ok(sql.includes('gasbola_private.'+table+' r where r.actor_id=actor and r.request_id=p_request'));
 a.ok(sql.includes('gasbola_private.workspace_read_actor()'));a.ok(sql.includes("'AMBIGUOUS'"));a.ok(sql.includes("'UNKNOWN'"));
});

test('old bare app links keep the Supabase account on its verified read-only path, including both session markers',()=>{const sb={'gb.supabase.preview.auth.v1':'marker'},legacy={'gb.auth.session.v1':'marker'};a.equal(route('#team',legacy).mode,'legacy');for(const stored of [sb,{...legacy,...sb}]){const x=route('#team',stored);a.equal(x.mode,'supabase-original-read');a.deepEqual(x.rewrites,['https://example.invalid/gasbola/app.html?uat=original#team']);a.equal(route('?uat=unknown',stored).mode,'invalid-uat');a.equal(route('?uat=read',stored).mode,'supabase-original-read')}a.equal(route('?uat=original-write',sb).mode,'supabase-original-read')});

test('single backend cutover policy sends bare links to Supabase even without a session and never falls back to GAS',()=>{for(const stored of [{},{'gb.auth.session.v1':'old-session'},{'gb.supabase.preview.auth.v1':'marker'}]){const x=route('#team',stored,true);a.equal(x.mode,'supabase-original-read');a.deepEqual(x.rewrites,['https://example.invalid/gasbola/app.html?uat=original#team']);a.equal(route('?uat=invalid',stored,true).mode,'invalid-uat')}});
test('native candidate commits single backend policy; production activation remains a release decision',()=>{const window={};vm.runInNewContext(read('assets/supabase/release-policy.js'),{window});a.equal(window.GASBOLA_RELEASE_POLICY.supabaseOnly,true)});

test('historical read URLs canonicalize to the shared renderer without changing auth or route hash',()=>{for(const stored of [{},{'gb.supabase.preview.auth.v1':'marker'}]){const x=route('?uat=read#team',stored);a.equal(x.mode,'supabase-original-read');a.deepEqual(x.rewrites,['https://example.invalid/gasbola/app.html?uat=original#team']);a.deepEqual(route('?uat=read&error=access_denied',stored).redirects,['auth.html?error=login_failed'])}});
