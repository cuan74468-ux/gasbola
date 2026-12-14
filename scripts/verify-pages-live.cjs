'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto'),a=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const runtime=JSON.parse(fs.readFileSync(path.join(root,'scripts/pages-runtime-files.json'),'utf8'));
const tracked=cp.execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean).sort();
const allowed=new Set(runtime),excluded=tracked.filter(p=>!allowed.has(p));
const anchors=['index.html','app.html','auth.html','club.html','manifest.json','sw.js','assets/brand/landing-fullscreen.css','assets/brand/club-gameplan.css'];
const groups=[
 ['docs',19,p=>p.startsWith('docs/'),['docs/STATUS.md','docs/HANDOFF-INDUK.md','docs/CUTOVER-OPERATOR.md','docs/PRODUCT-MASTERPLAN.md','docs/MATCHDAY-ACCEPTANCE.md']],
 ['backend',14,p=>p.startsWith('supabase/'),['supabase/functions/_shared/locked-skills.mjs','supabase/functions/ai-gateway/index.ts','supabase/candidates/canonical-ai-default-setup/pricing-v2.json']],
 ['unused assets',5,p=>p.startsWith('assets/'),[]],
 ['root',3,p=>!p.includes('/'),['README.md','SECURITY.md']],
 ['legacy',2,p=>/^(pilot|gas)\//.test(p),['pilot/ai-skills.js','gas/pilot/Pilot.gs']],
 ['tests',3,p=>p.startsWith('tests/'),[]],
 ['scripts',2,p=>p.startsWith('scripts/'),['scripts/build-pages.cjs']]
];
function sample(){
 const out=[];
 for(const [group,count,match,required] of groups){
  a.ok(required.every(p=>excluded.includes(p)&&match(p)),'Required exclusion missing from '+group);
  const selected=[...new Set([...required,...excluded.filter(match)])].slice(0,count);
  a.equal(selected.length,count,'Insufficient exclusion samples: '+group);
  for(const p of selected)out.push({group,p});
 }
 a.equal(out.length,48);a.equal(new Set(out.map(x=>x.p)).size,48);return out;
}
async function readBounded(response,limit){
 const reader=response.body?.getReader();
 if(!reader)return Buffer.alloc(0);
 const chunks=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit)throw Error('Response exceeds byte limit');chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{})}
 return Buffer.concat(chunks);
}
async function verify(base,fetcher=fetch,revision='verify'){
 const url=new URL(base);
 a.ok(url.pathname.endsWith('/')&&!url.search&&!url.hash&&!url.username&&!url.password,'Invalid base');
 a.ok(url.protocol==='https:'||(url.protocol==='http:'&&url.hostname==='127.0.0.1'),'HTTPS required');
 const targets=[...anchors.map(p=>({p,group:'runtime',public:true})),...sample()];
 a.ok(anchors.every(p=>allowed.has(p)&&tracked.includes(p)),'Runtime anchor missing');
 let next=0,passed=0;const failures=[];
 async function worker(){
  while(next<targets.length){
   const i=next++,t=targets[i];
   try{
    const local=fs.readFileSync(path.join(root,t.p));
    const u=new URL(t.p.split('/').map(encodeURIComponent).join('/'),url);
    u.searchParams.set('release_check',revision);
    const res=await fetcher(u,{redirect:'manual',cache:'no-store',headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(15000)});
    if(t.public){a.equal(res.status,200);const body=await readBounded(res,local.length+1024);a.equal(digest(body),digest(local));}
    else {a.ok(res.status===404||res.status===410);const body=await readBounded(res,256*1024);a.notEqual(digest(body),digest(local));if(local.length>=32)a.ok(!body.includes(local));}
    passed++;
   }catch{failures.push(t.group+' #'+(i+1));}
  }
 }
 await Promise.all(Array.from({length:6},worker));
 if(failures.length)throw Error('PUBLIC_HTTP_CHECK_FAILED: '+failures.sort().join(', '));
 return {runtime:anchors.length,excluded:48,passed};
}
module.exports={verify,sample};
if(require.main===module)(async()=>{
 const revision=process.env.GITHUB_SHA;
 a.match(revision||'',/^[a-f0-9]{40}$/);
 const checked=cp.execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
 a.equal(checked,revision,'Checkout does not match release');
 const url='https://cuan74468-ux.github.io/gasbola/';
 for(let attempt=1;attempt<=4;attempt++){
  try{const result=await verify(url,fetch,revision+'-'+attempt);console.log('LIVE_PUBLIC_HTTP_PASS '+JSON.stringify(result));return;}
  catch(e){console.error(String(e.message));if(attempt===4)throw Error('Live verification failed');await new Promise(r=>setTimeout(r,15000));}
 }
})().catch(()=>{process.exitCode=1});
