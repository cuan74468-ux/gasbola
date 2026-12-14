'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const allowed=JSON.parse(fs.readFileSync(path.join(root,'scripts/pages-runtime-files.json'),'utf8'));
const tracked=new Set(cp.execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean));
const rootFiles=new Set(['.nojekyll','index.html','app.html','auth.html','club.html','demo.html','legacy.html','offline.html','privacy.html','supabase-preview.html','manifest.json','manifest.webmanifest','sw.js',...allowed.filter(p=>/^ruang-pengelola-[a-f0-9]+\.html$/.test(p))]);
const permitted=p=>rootFiles.has(p)||p==='pilot/sponsor-proposal.js'||(/^assets\/[A-Za-z0-9_.\/-]+$/.test(p)&&(/\.(js|css|png|webp|jpe?g|svg|ttf|woff2?|ico)$/i.test(p)||/^assets\/brand\/fonts\/OFL-[\w-]+\.txt$/.test(p)));
const set=new Set(allowed);assert.ok(Array.isArray(allowed)&&set.size===allowed.length,'duplicate runtime paths');
for(const p of rootFiles)assert.ok(set.has(p),'missing root runtime file');
for(const p of allowed){
 assert.ok(typeof p==='string'&&p===path.posix.normalize(p)&&!p.startsWith('/')&&!p.split('/').some(s=>s==='..'||s==='.')&&permitted(p)&&tracked.has(p),'invalid runtime path');
 const f=path.join(root,p);assert.ok(fs.lstatSync(f).isFile()&&fs.realpathSync(f)===f,'non-regular runtime file');
}
function checkRef(from,raw){
 const u=raw.trim().split(/[?#]/)[0];if(!u||u==='.'||u==='./'||/^[a-z][a-z0-9+.-]*:|^\/\//i.test(u))return;
 assert.ok(!u.startsWith('/'),'root-relative reference in project Pages');
 const p=path.posix.normalize(path.posix.join(path.posix.dirname(from),u));assert.ok(set.has(p),'missing runtime dependency: '+from+' -> '+p);
}
for(const p of allowed){
 if(!/\.(html|css|webmanifest|json)$/.test(p))continue;
 const s=fs.readFileSync(path.join(root,p),'utf8');
 if(p.endsWith('.html'))for(const m of s.matchAll(/(?:src|href|poster|action)\s*=\s*["']([^"']+)["']/g))checkRef(p,m[1]);
 if(p.endsWith('.css'))for(const m of s.matchAll(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/g))checkRef(p,m[2]);
 if(/^manifest\./.test(p))for(const icon of JSON.parse(s).icons||[])checkRef(p,icon.src);
}
assert.match(fs.readFileSync(path.join(root,'assets/supabase/release-policy.js'),'utf8'),/supabaseOnly:true/,'canonical runtime policy required');
const dest=path.resolve(process.argv[2]||'');
assert.ok(process.argv[2]&&dest!==root&&!dest.startsWith(root+path.sep)&&!root.startsWith(dest+path.sep),'output must be a separate directory');
fs.mkdirSync(dest,{recursive:true});assert.equal(fs.realpathSync(dest),dest,'output path must not be a symlink');assert.equal(fs.readdirSync(dest).length,0,'output must be empty');
for(const p of allowed){const f=path.join(dest,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.copyFileSync(path.join(root,p),f,fs.constants.COPYFILE_EXCL);}
const scan=(dir,prefix='')=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(x=>x.isDirectory()?scan(path.join(dir,x.name),prefix+x.name+'/'):[prefix+x.name]);
assert.deepEqual(scan(dest).sort(),[...allowed].sort(),'output must exactly match allowlist');
console.log('PAGES_RUNTIME_PACKAGE_PASS '+allowed.length+' files');
