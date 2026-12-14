'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto'),a=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),controls=['.github/workflows/pages-runtime.yml','.release/runtime-manifest.json','.release/check-runtime.cjs','README.md'];
const hash=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const files=JSON.parse(fs.readFileSync(path.join(root,'.release/runtime-manifest.json'),'utf8'));
a.equal(files.schema,1);
a.ok(Array.isArray(files.files)&&files.files.length>0&&files.files.length<=500);
const rows=files.files;
const permitted=p=>/^(?:[a-z0-9-]+\.html|\.nojekyll|manifest\.json|manifest\.webmanifest|sw\.js|pilot\/sponsor-proposal\.js)$/.test(p)||(/^assets\/[A-Za-z0-9_.\/-]+$/.test(p)&&(/\.(js|css|png|webp|jpe?g|svg|ttf|woff2?|ico)$/i.test(p)||/^assets\/brand\/fonts\/OFL-[\w-]+\.txt$/.test(p)));
const names=rows.map(r=>r.path);
a.equal(new Set(names).size,names.length);
a.ok(['.nojekyll','index.html','app.html','auth.html','sw.js'].every(p=>names.includes(p)));
for(const r of rows){
 a.ok(typeof r.path==='string'&&r.path===path.posix.normalize(r.path)&&!r.path.split('/').some(s=>s==='.'||s==='..')&&permitted(r.path));
 a.match(r.blob,/^[a-f0-9]{40}$/);a.ok(Number.isSafeInteger(r.bytes)&&r.bytes>=0&&r.bytes<=20*1024*1024);
}
const tracked=cp.execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean).sort();
a.deepEqual(tracked,[...names,...controls].sort(),'Repository contains non-runtime files');
function verifyBytes(r,base){
 const f=path.join(base,r.path);
 a.ok(fs.lstatSync(f).isFile()&&fs.realpathSync(f)===f,'Nonregular runtime file');
 const buf=fs.readFileSync(f);a.equal(buf.length,r.bytes);a.equal(hash(buf),r.blob,'Runtime content mismatch');
}
function scan(dir,prefix=''){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(x=>{const p=prefix+x.name;if(x.isDirectory())return scan(path.join(dir,x.name),p+'/');a.ok(x.isFile());return [p]})}
function packageRuntime(dest){
 dest=path.resolve(dest);a.ok(dest!==root&&!dest.startsWith(root+path.sep)&&!root.startsWith(dest+path.sep));
 fs.mkdirSync(dest,{recursive:true});a.equal(fs.realpathSync(dest),dest);a.equal(fs.readdirSync(dest).length,0);
 for(const r of rows){verifyBytes(r,root);const f=path.join(dest,r.path);fs.mkdirSync(path.dirname(f),{recursive:true});fs.copyFileSync(path.join(root,r.path),f,fs.constants.COPYFILE_EXCL);verifyBytes(r,dest)}
 a.deepEqual(scan(dest).sort(),[...names].sort());
 console.log('RUNTIME_ONLY_PACKAGE_PASS '+rows.length+' files');
}
async function readBounded(res,limit){
 const reader=res.body?.getReader();if(!reader)return Buffer.alloc(0);let n=0;const chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;a.ok(n<=limit);chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{})}
 return Buffer.concat(chunks);
}
async function verifyLive(){
 const base=new URL('https://cuan74468-ux.github.io/gasbola/');
 const missing=['README.md','.release/runtime-manifest.json','.release/check-runtime.cjs','.github/workflows/pages-runtime.yml','docs/','supabase/','tests/','scripts/'];
 const targets=[...rows.map(r=>({p:r.path,r})),{p:'',r:rows.find(r=>r.path==='index.html')},...missing.map(p=>({p}))];
 for(let attempt=1;attempt<=4;attempt++){
  let i=0;const failures=[];
  async function worker(){while(i<targets.length){const k=i++,t=targets[k];try{
    const u=new URL(t.p.split('/').map(encodeURIComponent).join('/'),base);u.searchParams.set('release_check',process.env.GITHUB_RUN_ID+'-'+attempt);
    const res=await fetch(u,{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(15000)});
    if(t.r){a.equal(res.status,200);const buf=await readBounded(res,t.r.bytes+1024);a.equal(buf.length,t.r.bytes);a.equal(hash(buf),t.r.blob);}
    else{a.ok(res.status===404||res.status===410);await readBounded(res,256*1024);}
   }catch{failures.push(k+1)}}}
  await Promise.all(Array.from({length:6},worker));
  if(!failures.length){console.log('RUNTIME_ONLY_LIVE_PASS '+rows.length+' files, landing root and '+missing.length+' exclusion checks');return;}
  console.error('Live verification failed for '+failures.length+' targets');
  if(attempt<4)await new Promise(r=>setTimeout(r,15000));
 }
 throw Error('LIVE_VERIFICATION_FAILED');
}
(async()=>{const [mode,dest]=process.argv.slice(2);if(mode==='package'&&dest)packageRuntime(dest);else if(mode==='live'&&!dest)await verifyLive();else throw Error('Invalid command')})().catch(e=>{console.error(e.message);process.exitCode=1});
