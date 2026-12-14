'use strict';
const {chromium}=require('playwright'),a=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.env.GB_PAGES_ROOT||'');
a.ok(process.env.GB_PAGES_ROOT,'package root required');
const prefix='/gasbola/',types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.ttf':'font/ttf'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost').pathname;if(!u.startsWith(prefix))return res.writeHead(404).end();const f=path.resolve(root,u.slice(prefix.length)||'index.html');if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res)});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+prefix,b=await chromium.launch();
try{const context=await b.newContext({viewport:{width:390,height:844}});const page=await context.newPage(),missing=[],errors=[];
await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)missing.push(new URL(r.url()).pathname)});
page.on('pageerror',e=>errors.push(e.message));
await page.goto(base);await page.locator('body').waitFor();await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
a.ok(await page.locator('h1').count());
for(const target of ['docs/STATUS.md','supabase/functions/_shared/locked-skills.mjs','pilot/ai-skills.js','scripts/build-pages.cjs','tests/canonical-finance-ui.test.cjs','gas/pilot/Pilot.gs','README.md']){
 const r=await context.request.get(base+target);a.equal(r.status(),404);
}
const verifier=require('../scripts/verify-pages-live.cjs');const evidence=await verifier.verify(base);a.deepEqual(evidence,{runtime:8,excluded:48,passed:56});
await a.rejects(()=>verifier.verify(base,async(u,options)=>{const r=await fetch(u,options);return new URL(u).pathname.endsWith('/index.html')?new Response('wrong release',{status:200}):r}),/PUBLIC_HTTP_CHECK_FAILED/);
await a.rejects(()=>verifier.verify(base,async(u,options)=>{const r=await fetch(u,options);return new URL(u).pathname.endsWith('/docs/STATUS.md')?new Response('unexpected publication',{status:200}):r}),/PUBLIC_HTTP_CHECK_FAILED/);
await page.goto(base+'offline.html');a.match(await page.locator('h2').innerText(),/Koneksi sedang terputus/);
await context.setOffline(true);await page.goto(base+'auth.html');a.match(await page.locator('h2').innerText(),/Koneksi sedang terputus/);await context.setOffline(false);
a.deepEqual(missing,[]);a.deepEqual(errors,[]);
console.log('PAGES_PROJECT_PATH_OFFLINE_AND_DENIAL_PASS');
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
