const {chromium}=require('playwright'),a=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');const root=path.resolve(__dirname,'..'),server=http.createServer((req,res)=>{const p=path.resolve(root,new URL(req.url,'http://localhost').pathname.slice(1)||'index.html');if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'})[path.extname(p)]||'text/plain');fs.createReadStream(p).pipe(res)});function fixture(role,demo){const c={id:'C',name:'Test club',city:'City',venue:'Pitch',sport:'FUTSAL',status:'APPROVED',inviteCode:'TESTCODE0001'},m={id:'M1',clubId:'C',uid:'U1',name:'Player One',role,status:'APPROVED',position:'FW',jersey:1};return {rev:1,demo,profile:{uid:'U1',name:m.name,position:'FW',city:'City',jersey:1,...(demo?{demoBio:{age:24,heightCm:178,foot:'Kanan',playingStyle:'Forward',bio:'Simulated'}}:{})},platform:false,platformAccess:false,clubs:role?[c]:[],myMemberships:role?[m]:[],members:role?[m]:[],requests:[],seasons:[],days:[],attendance:[],comps:[],cycles:[],dues:[],cash:[],directory:[],reviewClubs:[],features:{playerBio:true,clubSettings:true,dynamicCms:true,matchdayV2:true,matchdayQueue:true,leaguePlanning:true,seasonAdmission:true,seasonManagement:true,agendaArchive:true,manualSquads:true,platformConsole:true},content:{docs:[],assets:[]}}}
async function checkFinance(page, role) {
  if (!role) return;
  await page.getByRole('button', {name:'Kas & iuran',exact:true}).click();
  const manager = ['OWNER','TREASURER'].includes(role);
  await page.getByRole('heading',{name:manager ? 'Daftar iuran' : 'Iuran saya',exact:true}).waitFor();
  a.equal(await page.getByText('Private expense',{exact:true}).count(),manager ? 1 : 0);
  a.equal(await page.getByRole('heading',{name:'Riwayat kas periode ini'}).count(),manager ? 1 : 0);
  a.match(await page.locator('.cash-total').innerText(),/75/);
  a.equal(await page.getByText('Unrelated teammate',{exact:true}).count(),manager ? 1 : 0);
}
async function checkSeasonNavigation(browser, url, role) {
  const data = fixture(role, false);
  const period = {clubId:'C', start:'2098-12-04', end:'2098-12-11', entries:[], cap:24};
  data.seasons = [
    {...period, id:'closed', name:'Musim sebelumnya', open:false},
    {...period, id:'open', name:'Musim terbuka', open:true}
  ];
  data.days = [{id:'cancelled', clubId:'C', date:period.start, time:'19:00', venue:'Lapangan', status:'CANCELLED'}];
  const page = await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(() => sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'test-only',expiresAt:Date.now()+120000})));
  await page.route('https://script.google.com/macros/s/**', route => {
    a.equal(route.request().postDataJSON().action,'pilot.view');
    return route.fulfill({json:{ok:true,data}});
  });
  await page.goto(url);
  await page.getByRole('heading',{name:'Halo, Player One'}).waitFor();
  a.equal(await page.getByRole('button',{name:'Lihat season',exact:true}).count(),1);
  await page.getByRole('button',{name:'Lihat season',exact:true}).click();
  a.equal(await page.locator('#seasonSelect').inputValue(),'open');
  await page.locator('#seasonSelect').selectOption('closed');
  await page.getByRole('navigation').getByRole('button',{name:'Dashboard'}).click();
  await page.getByRole('button',{name:'Lihat season',exact:true}).click();
  a.equal(await page.locator('#seasonSelect').inputValue(),'open');
  await page.getByRole('navigation').getByRole('button',{name:'Jadwal'}).click();
  await page.getByRole('button',{name:'Lihat riwayat agenda',exact:true}).click();
  await page.getByText('Dibatalkan',{exact:true}).waitFor();
  a.equal(await page.getByRole('button',{name:'Hadir',exact:true}).count(),0);
  // Closing registration must not hide a non-ended season.
  data.seasons[1].open=false;
  data.seasons[0].archivedAt='2098-12-05';
  await page.goto(url.split('#')[0]+'#home');
  await page.reload();
  await page.getByRole('heading',{name:'Halo, Player One'}).waitFor();
  a.match(await page.locator('.gb-dash-season').innerText(),/Musim terbuka/);
  a.match(await page.locator('.gb-dash-season').innerText(),/Pendaftaran ditutup/);
  await page.getByRole('button',{name:'Lihat season',exact:true}).click();
  a.equal(await page.locator('#seasonSelect').inputValue(),'open');
  await page.close();
}
async function checkSignIn(browser, url) {
  const page = await browser.newPage();
  await page.goto(url);
  await page.getByRole('heading',{name:'Masuk ke ruang klub'}).waitFor();
  a.equal(await page.getByRole('button',{name:'Keluar'}).count(),0);
  a.equal(await page.getByRole('link',{name:'Masuk dengan Google'}).getAttribute('href'),'auth.html');
  await page.addInitScript(() => sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'test-only',expiresAt:1})));
  await page.reload();
  await page.getByText('Sesi berakhir. Masuk kembali.',{exact:true}).waitFor();
  await page.close();
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await chromium.launch();try{for(const [role,demo] of [['OWNER',false],['OWNER',true],['MEMBER',false],['MATCH_ADMIN',false],['TREASURER',false],['',false]]){const p=await b.newPage({viewport:{width:360,height:800}}),data=fixture(role,demo),errors=[],writes=[];if (role) {
  data.members.push({id:'M2',clubId:'C',name:'Unrelated teammate',role:'MEMBER',status:'APPROVED',position:'MF'});
  data.cycles = [{id:'P',clubId:'C',start:'2026-12-01',end:'2026-12-31'}];
  data.dues = [{memberId:'M1',clubId:'C',cycleId:'P',amount:15,paid:false},{memberId:'M2',clubId:'C',cycleId:'P',amount:20,paid:false}];
  data.cash = [{clubId:'C',cycleId:'P',type:'IN',amount:100,title:'Income'},
    {clubId:'C',cycleId:'P',type:'OUT',amount:25,title:'Private expense'}];
  if (role==='MATCH_ADMIN') {
    data.cashTotals=[{clubId:'C',cycleId:'P',income:100,expense:25}];
    data.cash=[];data.dues=data.dues.slice(0,1);
  }
}
p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'test-only',expiresAt:Date.now()+120000})));await p.route('https://script.google.com/macros/s/**',r=>{const x=r.request().postDataJSON();if(x.action==='pilot.mutate'){writes.push(x.payload);if(x.payload.action==='profile.bio')data.profile.bio=x.payload.bio;if(x.payload.action==='day.create')data.days.push({id:'D1',clubId:'C',date:x.payload.date,time:x.payload.time,venue:x.payload.venue,capacity:x.payload.capacity,status:'OPEN'})}return r.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({ok:true,data})})});await p.goto('http://127.0.0.1:'+server.address().port+'/app.html');await p.getByRole('heading',{name:'Halo, Player One'}).waitFor();await p.getByRole('navigation').getByRole('button',{name:'Profil'}).click();await p.getByRole('heading',{name:'Biodata lengkap',exact:true}).waitFor();await p.getByRole('heading',{name:'Indikator performa',exact:true}).waitFor();a.equal(await p.locator('.career-grid strong').evaluateAll(xs=>xs.length===4&&xs.every(x=>x.textContent==='0')),true);await p.getByRole('button',{name:'Lengkapi biodata',exact:true}).click();await p.locator('[name=heightCm]').fill('180');await p.getByRole('button',{name:'Simpan',exact:true}).click();await p.getByText('180 cm',{exact:true}).waitFor();a.equal(writes.at(-1).action,'profile.bio');await p.getByRole('navigation').getByRole('button',{name:'Tim'}).click();const manager=['OWNER','MATCH_ADMIN','TREASURER'].includes(role),match=['OWNER','MATCH_ADMIN'].includes(role);a.equal(await p.getByRole('button',{name:'Kelola klub',exact:true}).count(),manager?1:0);await checkFinance(p,role);if(manager){await p.getByRole('button',{name:'Kelola klub',exact:true}).click();a.equal(await p.getByRole('button',{name:'Edit pengaturan',exact:true}).count(),role==='OWNER'?1:0);a.equal(await p.getByRole('button',{name:'Kelola keuangan',exact:true}).count(),['OWNER','TREASURER'].includes(role)?1:0)}await p.getByRole('navigation').getByRole('button',{name:'Jadwal'}).click();a.equal(await p.getByRole('button',{name:'Buat jadwal',exact:true}).count(),match?1:0);if(match){await p.getByRole('button',{name:'Buat jadwal',exact:true}).click();await p.getByRole('button',{name:'Internal Game',exact:true}).click();await p.getByRole('button',{name:'Simpan',exact:true}).click();await p.locator('.matchday-hero').waitFor();a.equal(writes.at(-1).action,'day.create')}a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));a.deepEqual(errors,[]);await p.close()}const entry='http://127.0.0.1:'+server.address().port+'/app.html';await checkSignIn(b,entry);for(const role of ['OWNER','MEMBER'])await checkSeasonNavigation(b,entry,role);console.log('UNIFIED ROLE WORKFLOW PASS')}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});