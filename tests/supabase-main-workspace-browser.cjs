'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{const p=path.resolve(root,new URL(req.url,'http://localhost').pathname.slice(1)||'index.html');if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png'})[path.extname(p)]||'text/plain');fs.createReadStream(p).pipe(res)});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});let gas=0;
 await page.route('https://script.google.com/**',r=>{gas++;return r.abort()});
 await page.route('**/assets/supabase/app-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.GASBOLA_APP_BACKEND={mode:'supabase-read'}"}));
 await page.addInitScript(()=>{const c='35100000-0000-4000-8000-000000000001';let user={id:'owner',is_anonymous:false},listener;window.testCalls=[];window.supabase={createClient(){return {auth:{getUser:async()=>({data:{user}}),signOut:async()=>{user=null;listener?.('SIGNED_OUT',null);return {data:null}},onAuthStateChange(fn){listener=fn;return {data:{subscription:{unsubscribe(){}}}}}},rpc:async(name,args)=>{window.testCalls.push([name,args]);if(name!=='get_workspace_read_snapshot')return {error:{code:'UNEXPECTED_RPC'}};return {data:{contract:'GASBOLA_WORKSPACE_READ_V1',userId:'owner',profile:{user_id:'owner',display_name:'Owner uji'},clubs:[{id:c,name:'Klub uji Supabase',role:'OWNER',status:'APPROVED',sport:'FUTSAL'}],selectedClubId:c,players:[{id:'p',display_name:'Pemain uji',position:'FW',status:'APPROVED'}],agendas:[{id:'a',venue:'Lapangan uji',starts_at:'2027-01-02T12:00:00Z',status:'OPEN'}],seasons:[],competitions:[],teams:[],fixtures:[],writeEnabled:false,demoEnabled:false,paymentEnabled:false}}}}}}});
 await page.goto('http://127.0.0.1:'+server.address().port+'/app.html');await page.locator('#screen').getByText('Klub uji Supabase',{exact:true}).last().waitFor();
 await page.locator('#nav [data-tab=team]').click();await page.locator('#screen').getByText('Pemain uji',{exact:true}).waitFor();
 await page.locator('#nav [data-tab=schedule]').click();await page.locator('#screen').getByText('Lapangan uji',{exact:true}).waitFor();
 await page.locator('#nav [data-tab=profile]').click();await page.locator('#screen').getByText('Owner uji',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.equal(gas,0);assert.equal(await page.evaluate(()=>window.testCalls.every(x=>x[0]==='get_workspace_read_snapshot')),true);
 await page.locator('#signout').click();await page.getByText('Anda sudah keluar dari sesi Supabase.').waitFor();assert.equal(await page.locator('#screen').getByText('Owner uji',{exact:true}).count(),0);assert.equal(gas,0);
 console.log('PASS: existing app shell Supabase read-only routing and logout');
 }finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
