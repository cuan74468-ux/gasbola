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
test('native candidate policy is on; every entrypoint loads identical gate before use',()=>{
 const window={};vm.runInNewContext(read('release-policy.js'),{window});a.equal(window.GASBOLA_RELEASE_POLICY.supabaseOnly,true);
 let version=null;
 for(const file of ['app.html','auth.html','supabase-preview.html','index.html']){
  const html=fs.readFileSync(path.join(__dirname,'..',file),'utf8'),policy=html.indexOf('release-policy.js?v=canonical-runtime1'),config=html.match(/preview-config\.js\?v=([^"']+)/);
  a.ok(policy>=0);a.ok(config&&config.index>policy);if(version===null)version=config[1];a.equal(config[1],version,'all entrypoints must use the same config cache version');
  if(file==='app.html')a.ok(html.indexOf('app-config.js?v=canonical-gate3')>config.index);
 }
});

// A canonical cutover must never silently fall back to GAS when the Supabase config is unavailable.
test('canonical auth fails closed when Supabase auth config is absent or disabled',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../assets/v010/auth.js'),'utf8');
 for(const cfg of [undefined,{}, {authEntry:false}]){
  const elements={google:{disabled:false},status:{textContent:''}};let requests=0;
  const window={GASBOLA_RELEASE_POLICY:{supabaseOnly:true},GASBOLA_SUPABASE_PREVIEW:cfg,GASBOLA_AUTH_ENDPOINT:'https://script.google.com/macros/s/TEST/exec'};
  vm.runInNewContext(source,{window,document:{getElementById:id=>elements[id]},fetch(){requests++;throw Error('Unexpected legacy transport')}});
  a.equal(requests,0);a.equal(elements.google.disabled,true);a.equal(elements.google.onclick,undefined);a.match(elements.status.textContent,/Layanan masuk belum tersedia/);
 }
});
test('legacy auth does not overwrite the configured Supabase auth entry',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../assets/v010/auth.js'),'utf8');
 for(const supabaseOnly of [false,true]) vm.runInNewContext(source,{window:{GASBOLA_RELEASE_POLICY:{supabaseOnly},GASBOLA_SUPABASE_PREVIEW:{authEntry:true}}});
});

test('app routing refuses missing policy, configuration or readiness gate',()=>{
 for(const missing of ['GASBOLA_RELEASE_POLICY','GASBOLA_SUPABASE_PREVIEW','GASBOLA_RELEASE_GATE']){
  for(const search of ['', '?uat=original-write','?uat=read']){
   const window={GASBOLA_SUPABASE_PREVIEW:enabled},ctx=vm.createContext({window,URL,URLSearchParams,location:{href:'https://example.invalid/app.html'+search},sessionStorage:{getItem:()=>null}});
   vm.runInContext(read('release-policy.js'),ctx);delete window[missing];
   vm.runInContext(read('app-config.js'),ctx);
   a.equal(window.GASBOLA_APP_BACKEND.mode,'invalid-config',missing+search);
  }
 }
});
test('missing configuration never authorizes legacy login',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../assets/v010/auth.js'),'utf8');
 for(const window of [{},{GASBOLA_RELEASE_POLICY:{supabaseOnly:false}},{GASBOLA_RELEASE_POLICY:{supabaseOnly:false},GASBOLA_SUPABASE_PREVIEW:{authEntry:false}},{GASBOLA_SUPABASE_PREVIEW:{authEntry:false},GASBOLA_RELEASE_GATE:{ready:()=>false}}]){
  const elements={google:{disabled:false},status:{textContent:''}};
  vm.runInNewContext(source,{window,document:{getElementById:id=>elements[id]}});
  a.equal(elements.google.disabled,true);a.equal(elements.google.onclick,undefined);
 }
});
test('missing app router cannot initialize the legacy renderer',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../assets/v043b/pilot.js'),'utf8');
 for(const window of [{},{GASBOLA_APP_BACKEND:{mode:'legacy'}},{GASBOLA_APP_BACKEND:{mode:'legacy'},GASBOLA_RELEASE_POLICY:{supabaseOnly:true}}]){
  const screen={textContent:''};
  vm.runInNewContext(source,{window,document:{body:{classList:{remove(){}}},getElementById:id=>id==='screen'?screen:null}});
  a.match(screen.textContent,/Tidak ada perpindahan otomatis/);
 }
});

test('public CMS and legacy operator never use GAS after canonical cutover or policy loss',()=>{
 for(const window of [{},{GASBOLA_RELEASE_POLICY:{supabaseOnly:true},GASBOLA_RELEASE_GATE:{ready:()=>true}},{GASBOLA_RELEASE_POLICY:{supabaseOnly:false}}]){
  let calls=0;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/v040/public-cms.js'),'utf8'),{window,fetch(){calls++;throw Error('Unexpected GAS request')}});
  const elements=Object.fromEntries(['workspace','actions','gate','status'].map(id=>[id,{hidden:false,textContent:''}]));
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/v040/admin.js'),'utf8'),{window,document:{getElementById:id=>elements[id]},fetch(){calls++;throw Error('Unexpected GAS request')}});
  a.equal(calls,0);a.equal(elements.workspace.hidden,true);a.equal(elements.actions.hidden,true);a.match(elements.status.textContent,/Ruang pengelola lama tidak tersedia/);
 }
 for(const [file,script] of [['index.html','public-cms.js'],['ruang-pengelola-8e51c9a6d0f34b72.html','admin.js']]){
  const html=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  a.ok(html.indexOf('release-policy.js?v=canonical-runtime1')>=0);
  a.ok(html.indexOf('release-policy.js?v=canonical-runtime1')<html.indexOf(script));
 }
});

test('legacy endpoint is not initialized without explicit legacy policy and gate',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../assets/v010/auth-config.js'),'utf8');
 for(const w of [{},{GASBOLA_RELEASE_POLICY:{supabaseOnly:false}},{GASBOLA_RELEASE_POLICY:{supabaseOnly:true},GASBOLA_RELEASE_GATE:{ready:()=>true}}]){
  const window={...w,GASBOLA_AUTH_ENDPOINT:'stale-fixture'};
  vm.runInNewContext(source,{window});a.equal(window.GASBOLA_AUTH_ENDPOINT,undefined);
 }
 const window={GASBOLA_RELEASE_POLICY:{supabaseOnly:false},GASBOLA_RELEASE_GATE:{ready:()=>true}};
 vm.runInNewContext(source,{window});a.match(window.GASBOLA_AUTH_ENDPOINT,/^https:\/\/script\.google\.com\/macros\/s\//);
 for(const file of ['app.html','index.html','ruang-pengelola-8e51c9a6d0f34b72.html']){
  const html=fs.readFileSync(path.join(__dirname,'..',file),'utf8'),policy=html.indexOf('release-policy.js?v=canonical-runtime1'),endpoint=html.indexOf('auth-config.js?v=canonical-transport1');
  a.ok(policy>=0&&endpoint>policy,file+' must initialize policy before legacy transport');a.equal((html.match(/assets\/v010\/auth-config\.js/g)||[]).length,1);
 }
});

test('canonical auth and OAuth callback stop before SDK initialization when policy or gate is missing independently',()=>{
 for(const partial of [{GASBOLA_RELEASE_GATE:{ready:()=>true}},{GASBOLA_RELEASE_POLICY:{supabaseOnly:false}},{GASBOLA_RELEASE_POLICY:{supabaseOnly:'false'},GASBOLA_RELEASE_GATE:{ready:()=>true}}]){
  const elements={google:{disabled:false},status:{textContent:''},notice:{textContent:''}};
  const window={...partial,GASBOLA_SUPABASE_PREVIEW:enabled,GasbolaSupabase:{configValid(){throw Error('Invalid release must not initialize SDK')}},supabase:{createClient(){throw Error('Unexpected SDK initialization')}}};
  const ctx={window,document:{getElementById:id=>elements[id]}};
  vm.runInNewContext(read('auth-entry.js'),ctx);a.equal(elements.google.disabled,true);a.equal(elements.google.onclick,undefined);a.match(elements.status.textContent,/Layanan masuk belum tersedia/);
  elements.google.disabled=false;vm.runInNewContext(read('preview.js'),ctx);a.equal(elements.google.disabled,true);a.match(elements.notice.textContent,/Konfigurasi backend tidak tersedia/);
 }
});
test('invalid canonical auth configuration cannot enter historical preview even before cutover',()=>{
 const elements={google:{disabled:false},notice:{textContent:''}};
 const window={GASBOLA_RELEASE_POLICY:{supabaseOnly:false},GASBOLA_RELEASE_GATE:{ready:()=>false},GASBOLA_SUPABASE_PREVIEW:{authEntry:true},GasbolaSupabase:{configValid:()=>false}};
 vm.runInNewContext(read('preview.js'),{window,location:{href:'https://example.invalid/supabase-preview.html'},document:{getElementById:id=>elements[id]}});
 a.equal(elements.google.disabled,true);a.match(elements.notice.textContent,/Konfigurasi backend tidak tersedia/);
});

test('canonical session marker fences legacy operator even before cutover',()=>{
 const elements=Object.fromEntries(['workspace','actions','gate','status','canonicalPlatformLink'].map(id=>[id,{hidden:false,textContent:''}]));let calls=0;const window={GASBOLA_RELEASE_POLICY:{supabaseOnly:false},GASBOLA_RELEASE_GATE:{ready:()=>true}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/v040/admin.js'),'utf8'),{window,sessionStorage:{getItem:k=>k==='gb.supabase.preview.auth.v1'?'fixture':null},document:{getElementById:id=>elements[id]},fetch(){calls++;throw Error('Unexpected GAS request')}});
 a.equal(calls,0);a.equal(elements.workspace.hidden,true);a.equal(elements.canonicalPlatformLink.hidden,false);
});

// Exercise the committed policy without an existing session.
test('native candidate fresh route ignores absent legacy and Supabase session markers',()=>{
 const window={GASBOLA_SUPABASE_PREVIEW:enabled};const location={href:'https://example.invalid/app.html'};let url=location.href;
 const ctx=vm.createContext({window,URL,URLSearchParams,location,sessionStorage:{getItem:()=>null},history:{replaceState(_a,_b,next){url=next}}});
 vm.runInContext(read('release-policy.js'),ctx);vm.runInContext(read('app-config.js'),ctx);
 a.equal(window.GASBOLA_RELEASE_POLICY.supabaseOnly,true);a.equal(window.GASBOLA_APP_BACKEND.mode,'supabase-original-write-candidate');a.match(url,/uat=original-write/);
});


test('one routing contract for OAuth and existing sessions; intent is consumed once and expires',()=>{
 const window={};vm.runInNewContext(read('release-policy.js'),{window});const g=window.GASBOLA_RELEASE_GATE;
 const make=value=>({value,getItem(){return this.value},removeItem(){this.value=null}});
 const fresh=make(String(Date.now()));a.equal(g.destination(enabled,fresh),'app.html?uat=original-write#platform');a.equal(g.destination(enabled,fresh),'app.html?uat=original-write#home');
 const expired=make(String(Date.now()-1800001));a.equal(g.destination(enabled,expired),'app.html?uat=original-write#home');a.equal(expired.value,null);
 a.equal(g.workspace({...enabled,originalWriteCandidate:false},'platform'),'app.html?uat=original#platform');a.equal(g.workspace(enabled,'https://example.invalid'),'app.html?uat=original-write#home');
});


test('installed platform console is enabled without public CMS publication',()=>{
 const window={};vm.runInNewContext(read('preview-config.js'),{window});
 const cfg=window.GASBOLA_SUPABASE_PREVIEW;
 a.equal(cfg.originalPlatformConsoleCandidate,true);
 a.equal(cfg.originalPlatformPublicContentCandidate,false);
});


test('installed AIport preset UI enabled independently of public CMS',()=>{
 const window={};vm.runInNewContext(read('preview-config.js'),{window});
 a.equal(window.GASBOLA_SUPABASE_PREVIEW.originalAIDefaultSetupCandidate,true);
 a.equal(window.GASBOLA_SUPABASE_PREVIEW.originalPlatformPublicContentCandidate,false);
});

test('single canonical auth and callback omit retired auth and preview entry scripts',()=>{for(const file of ['auth.html','supabase-preview.html']){const h=fs.readFileSync(path.join(__dirname,'..',file),'utf8');a.match(h,/auth-entry\.js\?v=single-loading1/);a.doesNotMatch(h,/assets\/v010\/auth(?:-config)?\.js|assets\/supabase\/preview\.js|id="requestClub"|gb-auth-method-future/)}const s=read('auth-entry.js');a.match(s,/exchangeCodeForSession\(code\)/);a.match(s,/detectSessionInUrl:false/);a.doesNotMatch(s,/directDashboardOAuth|script\.google\.com/)});

test('OAuth callback is invisible while exchanging code, errors remain accessible',()=>{const h=fs.readFileSync(path.join(__dirname,'..','supabase-preview.html'),'utf8');a.match(h,/id="oauthCallback" hidden/);a.doesNotMatch(h,/class="login-card"|gb-account-loading|Menyiapkan akses/);a.match(read('auth-entry.js'),/if\(callback\)\$\('oauthCallback'\)\.hidden=false/)});


test('club cover trial is explicit app-only opt-in, default-off and rejects duplicate flags',()=>{const source=read('preview-config.js');for(const [address,expected] of [['https://example.invalid/gasbola/app.html',false],['https://example.invalid/gasbola/app.html?uat=original-write&coverUat=1#team',true],['https://example.invalid/gasbola/app.html?coverUat=0',false],['https://example.invalid/gasbola/app.html?coverUat=1&coverUat=1',false],['https://example.invalid/gasbola/auth.html?coverUat=1',false],['https://example.invalid/gasbola/index.html?coverUat=1',false]]){const window={};vm.runInNewContext(source,{window,URL,location:{href:address}});a.equal(window.GASBOLA_SUPABASE_PREVIEW.originalClubCoverCandidate,expected,address);a.equal(window.GASBOLA_SUPABASE_PREVIEW.originalPlatformPublicContentCandidate,false)}const window={};vm.runInNewContext(source,{window});a.equal(window.GASBOLA_SUPABASE_PREVIEW.originalClubCoverCandidate,false)});
