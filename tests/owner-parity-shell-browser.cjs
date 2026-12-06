function rosterMockView(s,actor){const v=P.view(s,actor);v.features.persistentClubRosterClubIds=v.myMemberships.filter(m=>m.status==='APPROVED'&&m.clubStatus==='APPROVED'&&['OWNER','MATCH_ADMIN'].includes(m.role)).map(m=>m.clubId);v.features.persistentClubRosterLifecycle=true;return v}
const {chromium}=require('playwright'),a=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),P=require('../pilot/domain.js');const root=path.resolve(__dirname,'..'),server=http.createServer((req,res)=>{const p=path.resolve(root,new URL(req.url,'http://localhost').pathname.slice(1)||'index.html');if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.ttf':'font/ttf'})[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res)});let n=0;const ctx={day:'2026-12-02',now:'2026-12-02T06:00:00Z',id:()=>String(++n).padStart(16,'0'),rand:()=>0},owner={uid:'O',name:'Owner'},player={uid:'P',name:'Player'},admin={uid:'A',name:'Admin',admin:true},run=(s,a,action,p)=>P.mutate(s,a,{action,requestId:'request-'+(++n),...p},ctx);



async function checkRevenueCatalogue(browser,url){
 const R=require('../pilot/business-runtime'),s=P.empty();
 run(s,owner,'club.request',{name:'Revenue FC',city:'City',venue:'Pitch',sport:'FUTSAL'});const c=s.clubs[0];run(s,admin,'club.review',{clubId:c.id,approve:true});
 run(s,player,'profile.save',{name:'Player',city:'City',position:'FW',username:'revenue_player'});run(s,player,'club.join',{clubId:c.id});run(s,owner,'member.review',{clubId:c.id,memberId:s.members.at(-1).id,approve:true});
 const cfg={enabled:true,clubIds:[c.id]},errors=[];
 async function page(actor){
  const p=await browser.newPage({viewport:{width:390,height:850},acceptDownloads:true});p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'revenue-fixture',expiresAt:Date.now()+600000})));
  await p.route('https://script.google.com/macros/s/**',r=>{const q=r.request().postDataJSON();try{if(q.action==='pilot.mutate'){R.apply(s,actor,q.payload,cfg,ctx);s.rev++}const v=P.view(s,actor);v.businessTransactions=R.project(s,actor,cfg);return r.fulfill({json:{ok:true,data:q.action==='media.get'?{jpeg:null}:v}})}catch(e){return r.fulfill({json:{ok:false,error:e.message}})}});return p;
 }
 const aPage=await page(owner),pPage=await page(player);
 try{
  await aPage.goto(url+'/app.html#business');await aPage.getByRole('button',{name:'Buka Merchandise',exact:true}).click();let dlg=aPage.locator('dialog');await dlg.getByRole('button',{name:'Buat produk / layanan',exact:true}).click();a.equal(await dlg.locator('[name=category]').inputValue(),'MERCHANDISE');await dlg.locator('[name=title]').fill('Jersey latihan');await dlg.locator('[name=price]').fill('50000');await dlg.locator('[name=capacity]').fill('2');await dlg.getByRole('button',{name:'Simpan',exact:true}).click();await dlg.waitFor({state:'hidden'});
  a.equal(s.businessRecords[0].data.offers[0].status,'DRAFT');await aPage.getByRole('button',{name:'Buka Merchandise',exact:true}).click();await dlg.getByText('0 terbit · 1 draf',{exact:true}).waitFor();await dlg.getByRole('button',{name:'Tutup',exact:true}).click();
  await pPage.goto(url+'/app.html#team');await pPage.getByRole('button',{name:'Katalog anggota',exact:true}).click();a.equal(await pPage.getByRole('button',{name:'Ajukan pesanan',exact:true}).count(),0);
  aPage.once('dialog',d=>d.accept());await aPage.getByRole('button',{name:'Terbitkan',exact:true}).click();await aPage.getByText(/Terbit untuk anggota/).waitFor();a.equal(s.businessRecords[0].data.offers[0].status,'ACTIVE');
  await pPage.reload();await pPage.getByRole('button',{name:'Katalog anggota',exact:true}).click();await pPage.getByRole('button',{name:'Ajukan pesanan',exact:true}).click();dlg=pPage.locator('dialog');await dlg.locator('[name=quantity]').fill('2');await dlg.getByRole('button',{name:'Simpan',exact:true}).click();await dlg.waitFor({state:'hidden'});a.equal(s.businessRecords[0].data.orders[0].amount,100000);
  await pPage.getByRole('button',{name:'Lihat invoice',exact:true}).click();a.match(await dlg.locator('textarea').inputValue(),/BELUM LUNAS/);const download=pPage.waitForEvent('download');await dlg.getByRole('button',{name:'Unduh invoice (.txt)',exact:true}).click();a.match((await download).suggestedFilename(),/^gasbola-invoice-.*\.txt$/);await pPage.getByRole('button',{name:'Tutup',exact:true}).click();a.equal(await pPage.getByRole('button',{name:'Ajukan pesanan',exact:true}).count(),0);
  await aPage.reload();await aPage.getByRole('button',{name:'Batalkan',exact:true}).click();dlg=aPage.locator('dialog');await dlg.locator('[name=reason]').fill('Pembatalan uji');await dlg.getByRole('button',{name:'Simpan',exact:true}).click();await dlg.waitFor({state:'hidden'});a.equal(s.businessRecords[0].data.invoices[0].status,'CANCELLED');
  a.equal(s.cash.length,0);a.equal(s.dues.length,0);a.deepEqual(errors,[]);console.log('REVENUE CATALOGUE / TWO USERS / PUBLICATION / ORDER / INVOICE DOWNLOAD / CANCELLATION PASS');
 }finally{await aPage.close();await pPage.close()}
}


async function checkPrivateCreativeLibrary(browser,url){
 const L=require('../pilot/private-library'),W=require('../pilot/visual-wrapper'),S=require('../pilot/ai-skills'),crypto=require('node:crypto'),s=P.empty();
 run(s,owner,'club.request',{name:'Creative FC',city:'City',venue:'Pitch',sport:'FUTSAL'});const c=s.clubs[0];run(s,admin,'club.review',{clubId:c.id,approve:true});
 const cfg={enabled:true,clubs:[c.id]},context={now:Date.now(),id:()=>crypto.randomUUID(),digest:x=>crypto.createHash('sha256').update(x).digest('hex'),decode:x=>Array.from(Buffer.from(x,'base64')),encode:x=>Buffer.from(x).toString('base64')},errors=[],calls=[];
 const page=await browser.newPage({viewport:{width:390,height:850}});page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'creative-fixture',expiresAt:Date.now()+600000})));
 await page.route('https://script.google.com/macros/s/**',r=>{const q=r.request().postDataJSON();calls.push(q.action);try{let v;if(q.action==='media.get')v={jpeg:null};else if(q.action==='library.list')v=L.list(s,owner,q.payload.clubId,cfg);else if(q.action==='library.get')v=L.get(s,owner,q.payload,cfg,context);else if(q.action==='library.saveImage')v=L.save(s,owner,q.payload,cfg,context);else if(q.action==='library.status')v=L.changeStatus(s,owner,q.payload,cfg,context);else if(q.action==='visual.plan'){const {plan,...view}=W.resolve(s,owner,q.payload,cfg,context);v=view}else if(q.action==='pilot.view'){v=P.view(s,owner);v.aiPreparation={libraryClubIds:[c.id],quoteClubIds:[],visualClubIds:[c.id],visualSkills:S.manifest().filter(t=>t.capability!=='TEXT'),executionEnabled:false}}else throw Error('ACTION_DENIED');return r.fulfill({json:{ok:true,data:v}})}catch(e){return r.fulfill({json:{ok:false,error:e.message}})}});
 try{
  await page.goto(url+'/app.html#creative');await page.getByRole('button',{name:'Buka aset & dokumen',exact:true}).click();await page.getByText('Aset privat tersedia.',{exact:true}).waitFor();
  const form=page.locator('#gbLibraryUpload');await form.locator('[name=label]').fill('Logo privat');
  const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=320;c.height=180;const g=c.getContext('2d');g.fillStyle='#bf1616';g.fillRect(0,0,320,180);return c.toDataURL('image/png').split(',')[1]});
  await form.locator('[name=image]').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await form.getByRole('button',{name:'Siapkan pratinjau',exact:true}).click();await page.locator('#gbLibraryUploadPreview img').waitFor();
  await form.getByRole('button',{name:'Simpan versi privat',exact:true}).click();await form.getByText('Versi privat tersimpan.',{exact:true}).waitFor();a.equal(s.privateImages.length,1);
  const rows=page.locator('#gbLibraryRows');await rows.getByRole('button',{name:'Buka versi',exact:true}).click();await page.locator('#gbLibraryPreview img').waitFor();
  page.once('dialog',d=>d.accept());await rows.getByRole('button',{name:'Arsipkan aset',exact:true}).click();await page.getByText('Status aset diperbarui.',{exact:true}).waitFor();a.equal(L.archived(s,s.privateImages[0].id),true);
  await page.locator('#gbLibraryKind').selectOption('ARCHIVED');await rows.getByRole('button',{name:'Pulihkan aset',exact:true}).waitFor();page.once('dialog',d=>d.accept());await rows.getByRole('button',{name:'Pulihkan aset',exact:true}).click();await page.getByText('Status aset diperbarui.',{exact:true}).waitFor();a.equal(L.archived(s,s.privateImages[0].id),false);
  await page.getByRole('button',{name:'Tutup',exact:true}).click();await page.getByRole('button',{name:'Buka studio gambar & video',exact:true}).click();
  const brief=page.locator('#gbVisualForm');await brief.locator('[name=task]').selectOption('identity.photo');await brief.locator('[name=field_style]').fill('Studio');await brief.locator('[name=field_background]').fill('Netral');const asset=s.privateImages[0];await brief.locator('[name=reference]').selectOption(asset.id+'|'+asset.versions[0].id);await brief.getByRole('button',{name:'Periksa konsep',exact:true}).click();await page.getByText('Referensi belum memiliki izin eksternal terverifikasi. Generasi tetap terkunci.',{exact:true}).waitFor();
  a.equal(s.privateImages[0].versions.length,1);a.equal(s.privateImageLifecycle.length,2);a.equal(s.cash.length,0);a.equal(s.dues.length,0);a.ok(!calls.includes('studio.draft')&&!calls.includes('visual.execute'));a.deepEqual(errors,[]);console.log('PRIVATE CREATIVE LIBRARY / UPLOAD / ARCHIVE / RESTORE / VISUAL REFERENCE PASS');
 }finally{await page.close()}
}

async function checkPersistentDocuments(browser,url){
 const D=require('../pilot/document-store'),s=P.empty();
 run(s,owner,'club.request',{name:'Document FC',city:'City',venue:'Pitch',sport:'FUTSAL'});const c=s.clubs[0];run(s,admin,'club.review',{clubId:c.id,approve:true});const cfg={enabled:true,clubs:[c.id]},errors=[];
 async function page(){
  const p=await browser.newPage({viewport:{width:390,height:850}});p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'doc-fixture',expiresAt:Date.now()+600000})));
  await p.route('https://script.google.com/macros/s/**',r=>{const q=r.request().postDataJSON();try{let v;if(q.action==='document.list')v={documents:D.list(s,owner,q.payload.clubId,cfg)};else if(q.action==='document.save'){v=D.apply(s,owner,q.payload,cfg,{now:'2026-12-04T00:00:00Z'});if(!v.replayed)s.rev++}else if(q.action==='media.get')v={jpeg:null};else {v=P.view(s,owner);v.documentClubIds=[c.id]}return r.fulfill({json:{ok:true,data:v}})}catch(e){return r.fulfill({json:{ok:false,error:e.message}})}});await p.goto(url+'/app.html#business');await p.getByRole('button',{name:'Buka Sponsor',exact:true}).click();await p.getByRole('button',{name:'Buka penyusun proposal',exact:true}).click();await p.locator('#gbDocumentPick').waitFor();await p.waitForFunction(()=>!document.querySelector('#gbDocumentSave').disabled);return p
 }
 const first=await page();let second;
 try{
  await first.locator('#gbSponsorForm [name=title]').fill('Proposal lintas perangkat');await first.locator('#gbDocumentSave').click();await first.waitForFunction(()=>document.querySelector('#gbDocumentVersion')?.textContent==='Versi 1'&&!document.querySelector('#gbDocumentSave').disabled);
  second=await page();const id=s.documentRecords[0].id;await second.locator('#gbDocumentPick').selectOption(id);second.once('dialog',d=>d.accept());await second.locator('#gbDocumentOpen').click();a.equal(await second.locator('#gbSponsorForm [name=title]').inputValue(),'Proposal lintas perangkat');
  await first.locator('#gbSponsorForm [name=title]').fill('Versi baru');await first.locator('#gbDocumentSave').click();await first.waitForFunction(()=>document.querySelector('#gbDocumentVersion')?.textContent==='Versi 2'&&!document.querySelector('#gbDocumentSave').disabled);
  await second.locator('#gbSponsorForm [name=title]').fill('Jangan overwrite');await second.locator('#gbDocumentSave').click();await second.waitForFunction(()=>document.querySelector('#gbDocumentStatus')?.textContent.includes('Versi telah berubah')&&!document.querySelector('#gbDocumentSave').disabled);a.equal(await second.locator('#gbDocumentRevision').locator('option[value="2"]').count(),1);a.equal(await second.locator('#gbSponsorForm [name=title]').inputValue(),'Jangan overwrite');a.equal(s.documentRecords[0].versions.length,2);
  await first.locator('#gbDocumentRevision').selectOption('1');first.once('dialog',d=>d.accept());await first.locator('#gbDocumentOpen').click();a.equal(await first.locator('#gbSponsorForm [name=title]').inputValue(),'Proposal lintas perangkat');await first.locator('#gbDocumentSave').click();await first.waitForFunction(()=>document.querySelector('#gbDocumentVersion')?.textContent==='Versi 3'&&!document.querySelector('#gbDocumentSave').disabled);a.equal(s.documentRecords[0].versions.length,3);a.equal(s.documentRecords[0].versions[1].data.title,'Versi baru');
  a.equal(s.cash.length,0);a.deepEqual(errors,[]);console.log('PERSISTENT DOCUMENT / TWO BROWSER CONTEXTS / STALE / RESTORE AS NEW REVISION PASS')
 }finally{await first.close();if(second)await second.close()}
}

async function checkWorkspaceVisualAlignment(browser,url){
 const s=P.empty();run(s,owner,'club.request',{name:'Creator FC',city:'Lubuklinggau',venue:'Pitch',sport:'FUTSAL'});run(s,admin,'club.review',{clubId:s.clubs[0].id,approve:true});
 const data=P.view(s,owner),page=await browser.newPage({viewport:{width:390,height:850}}),errors=[],writes=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.addInitScript(()=>sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'visual-only',expiresAt:Date.now()+600000})));
  await page.route('https://script.google.com/macros/s/**',r=>{const req=r.request().postDataJSON();if(req?.action==='pilot.mutate'){writes.push(req.action);return r.fulfill({json:{ok:false,error:'FORBIDDEN'}})}return r.fulfill({json:{ok:true,data:req?.action==='media.get'?{jpeg:null}:data}})});
  for(const route of ['home','team','schedule','profile','creator','members','league','creative','business','finance','settings']){
   await page.goto(url+'/app.html#'+route);await page.reload();
   const screen=page.locator('#screen[data-page="'+route+'"]');
   const clubProfile=route==='team';
   // The club profile provides its own identity and role; the generic context is intentionally hidden.
   const context=clubProfile?screen.locator('.gb-club-profile .gb-club-identity-copy h1'):screen.locator(':scope>.workspace-context>span:first-child');
   await context.waitFor({state:'visible'});a.match(await context.innerText(),/Creator FC/);
   if(clubProfile){a.equal(await screen.locator(':scope>.workspace-context').isVisible(),false);a.equal(await screen.locator('.gb-club-profile').count(),1);a.match(await screen.locator('.gb-club-detail-card').innerText(),/Peran Anda\s+Owner/);a.equal(await screen.locator('.gb-club-verification').isVisible(),true)}
   for(const theme of ['light','dark']){
    await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
    if(!clubProfile)a.equal(await context.evaluate(e=>getComputedStyle(e,'::before').borderRadius),'50%');
    else {a.ok(await screen.locator('.gb-club-emblem').isVisible());a.ok(await screen.locator('.gb-club-profile [data-a=shareClub]').isVisible())}
    for(const width of [320,390,768,1280]){
     await page.setViewportSize({width,height:850});
     a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow '+route+' '+theme+' '+width);
     const bounds=await context.boundingBox();a.ok(bounds&&bounds.width>0,'Context '+route+' '+theme+' '+width);
     if(clubProfile){const panel=await screen.locator('.gb-club-profile').boundingBox();a.ok(panel&&panel.width>0&&panel.x>=-1&&panel.x+panel.width<=width+1,'Club identity bounds '+theme+' '+width);a.equal(await screen.locator('.gb-club-stats>div').count(),3);a.equal(await screen.locator(':scope>.workspace-context').isVisible(),false)}
    }
   }
   console.log('WORKSPACE VISUAL ALIGNMENT PASS '+route+' LIGHT/DARK 320–1280');
  }
  a.deepEqual(writes,[]);a.deepEqual(errors,[]);
 }finally{await page.close()}
}

async function checkAccountLoading(browser,url){
 const page=await browser.newPage({viewport:{width:360,height:800}}),s=P.empty();
 let release;const pending=new Promise(r=>release=r);
 try{
  await page.addInitScript(()=>sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'loader-test',expiresAt:Date.now()+600000})));
  await page.route('https://script.google.com/macros/s/**',async r=>{await pending;return r.fulfill({json:{ok:true,data:P.view(s,owner)}})});
  await page.goto(url+'/app.html',{waitUntil:'domcontentloaded'});
  await page.locator('.gb-loading-account').waitFor();a.equal(await page.locator('#nav').isVisible(),false);a.equal(await page.locator('.site-footer').isVisible(),false);
  const sweep=page.locator('.gb-loading-sweep'),bar=page.locator('#gbBootProgress');a.equal(await sweep.evaluate(el=>getComputedStyle(el).animationName),'gb-loading-sweep');a.equal(await page.locator('.gb-loading-account img,.gb-boot-terminal,.gb-loading-ball').count(),0);a.equal(await bar.evaluate(el=>el.value),1);
  await page.emulateMedia({reducedMotion:'reduce'});a.equal(await sweep.evaluate(el=>getComputedStyle(el).animationName),'none');a.equal(await sweep.evaluate(el=>getComputedStyle(el).display),'none');
  for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:800});const b=await bar.boundingBox();a.ok(b&&b.width<=224&&b.width>0&&b.height===4&&b.x>=0&&b.x+b.width<=width)}
  for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:800});a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
  await page.locator('#gbLoadingHelp').waitFor({state:'visible',timeout:10000});a.ok(await page.getByRole('button',{name:'Muat Ulang',exact:true}).isVisible());a.equal(await page.getByRole('link',{name:'Masuk Ulang',exact:true}).getAttribute('href'),'auth.html?switch=1');
  release();await page.getByRole('heading',{name:'Halo, Owner'}).waitFor();a.equal(await page.locator('.gb-loading-account').count(),0);a.equal(await page.locator('body').evaluate(el=>el.classList.contains('gb-account-loading')),false);
  await page.unroute('https://script.google.com/macros/s/**');await page.route('https://script.google.com/macros/s/**',r=>r.fulfill({json:{ok:false,error:'SESSION_EXPIRED'}}));await page.reload();await page.getByRole('heading',{name:'Belum dapat dibuka'}).waitFor();a.equal(await page.locator('.gb-loading-account').count(),0);a.ok(await page.getByRole('button',{name:'Coba lagi',exact:true}).isVisible());
  console.log('ACCOUNT LOADING / MINIMAL REAL PROGRESS / REDUCED MOTION / RECOVERY PASS');
 }finally{release();await page.close()}
}

async function checkNewCreator(browser,url){
 const s=P.empty(),errors=[],page=await browser.newPage({viewport:{width:390,height:850}});let demo=false,legacyFormat=true;
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'new-owner-only',expiresAt:Date.now()+600000})));
 await page.route('https://script.google.com/macros/s/**',r=>{const req=r.request().postDataJSON();try{if(req.action==='media.get')return r.fulfill({json:{ok:true,data:{jpeg:null}}});if(req.action==='pilot.mutate')P.mutate(s,owner,req.payload,ctx);return r.fulfill({json:{ok:true,data:{...P.view(s,owner),features:{...P.view(s,owner).features,clubPlayingFormat:!legacyFormat},demo}}})}catch(e){return r.fulfill({json:{ok:false,error:e.message}})}});
 try{
 await page.goto(url+'/app.html');await page.getByRole('heading',{name:'Halo, Owner'}).waitFor();
 const nav=page.getByRole('navigation',{name:'Navigasi utama'});await nav.getByRole('button',{name:'Tim',exact:true}).click();const choices=page.locator('.actions').filter({has:page.getByRole('button',{name:'Buat tim',exact:true})});await choices.waitFor();const rect=await choices.locator('button').evaluateAll(bs=>bs.map(b=>{const r=b.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width}}));a.equal(rect.length,3);a.ok(rect.every(x=>Math.abs(x.w-rect[0].w)<1&&Math.abs(x.x-rect[0].x)<1));a.ok(rect[0].y<rect[1].y&&rect[1].y<rect[2].y);await nav.getByRole('button',{name:'Dashboard',exact:true}).click();a.equal(await page.locator('.gb-command-group').count(),3);a.equal(await page.locator('.gb-command-setup progress').getAttribute('value'),'0');a.equal(await page.locator('.gb-workspace-launcher').count(),0);a.match(await page.locator('.gb-command-money').innerText(),/Rp0/);const before=JSON.stringify(s);for(const width of [360,390,768,1280]){await page.setViewportSize({width,height:850});a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await openBusiness(page);await page.getByRole('heading',{name:'Bisnis klub',exact:true}).waitFor();a.equal(await page.locator('[data-a=businessEdit],[data-a=cycle],[data-a=pay]').count(),0);await page.locator('[data-a=pilotIntegration][data-id=qris]').click();await page.getByRole('heading',{name:'Menunggu Integrasi',exact:true}).waitFor();await page.locator('[data-a=closeIntegration]').click();await nav.getByRole('button',{name:'Dashboard',exact:true}).click()}a.equal(JSON.stringify(s),before);for(const [label,heading] of [['Anggota','Anggota & pengurus'],['Kompetisi','Kompetisi'],['Studio kreatif','Studio kreatif'],['Keuangan','Keuangan klub'],['Pengaturan','Pengaturan klub']]){await nav.getByRole('button',{name:label,exact:true}).click();await page.getByRole('heading',{name:heading,exact:true}).waitFor();a.ok(await page.getByRole('button',{name:'Buat klub saya',exact:true}).isVisible())}a.equal(JSON.stringify(s),before);await page.setViewportSize({width:390,height:850});await openBusiness(page);await page.getByRole('heading',{name:'Bisnis klub',exact:true}).waitFor();await page.getByRole('button',{name:'Buat klub saya',exact:true}).click();
 const dialog=page.locator('dialog'),setup=page.locator('#clubSetupForm');
 await setup.waitFor();a.equal(new URL(page.url()).hash,'#club-setup');a.equal(await dialog.isVisible(),false);a.equal(await nav.isVisible(),false);
 for(const width of [320,360,390,768,1280]){await page.setViewportSize({width,height:850});a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const rects=await setup.locator('.gb-setup-save-actions button').evaluateAll(bs=>bs.map(b=>{const r=b.getBoundingClientRect();return [r.width,r.height]}));a.ok(Math.abs(rects[0][0]-rects[1][0])<1&&Math.abs(rects[0][1]-rects[1][1])<1)}
 a.equal(await setup.locator('[name=defaultPlayersPerTeam]').count(),0);a.match(await setup.locator('#setupFormatHint').innerText(),/7v7/);await setup.locator('[name=name]').fill('Unsaved FC');await setup.getByRole('button',{name:'Batal',exact:true}).click();await page.getByRole('heading',{name:'Bisnis klub',exact:true}).waitFor();a.equal(JSON.stringify(s),before);
 legacyFormat=false;await page.reload();await page.getByRole('heading',{name:'Bisnis klub',exact:true}).waitFor();await page.getByRole('button',{name:'Buat klub saya',exact:true}).click();await setup.waitFor();a.equal(await setup.locator('[name=name]').inputValue(),'');await page.setViewportSize({width:390,height:850});
 await setup.locator('[name=name]').fill('Real Creator FC');await setup.locator('[name=city]').fill('Lubuklinggau');await setup.locator('[name=venue]').fill('Pitch');await setup.locator('[name=sport]').selectOption('FUTSAL');a.deepEqual(await setup.locator('[name=defaultPlayersPerTeam] option').evaluateAll(o=>o.map(x=>x.value)),['5']);await setup.locator('[name=sport]').selectOption('FOOTBALL');a.deepEqual(await setup.locator('[name=defaultPlayersPerTeam] option').evaluateAll(o=>o.map(x=>x.value)),['11']);await setup.locator('[name=sport]').selectOption('MINI_SOCCER');a.deepEqual(await setup.locator('[name=defaultPlayersPerTeam] option').evaluateAll(o=>o.map(x=>x.value)),['5','6','7','8','9','10']);await setup.locator('[name=defaultPlayersPerTeam]').selectOption('8');a.match(await page.locator('#setupPreviewSport').innerText(),/8v8/);
 a.equal(await page.locator('#setupPreviewName').innerText(),'Real Creator FC');a.match(await page.locator('#setupPreviewLocation').innerText(),/Pitch.*Lubuklinggau/);
 if(await setup.locator('[name=publicShowcase]').count())await setup.locator('[name=publicShowcase]').selectOption('false');
 if(await setup.locator('[name=jerseyPrimary]').count()){await setup.locator('[name=jerseyPrimary]').fill('#aabbcc');a.equal(await page.locator('#setupPrimary').getAttribute('fill'),'#aabbcc')}
 await setup.getByRole('button',{name:'Simpan & lanjutkan',exact:true}).click();
 await setup.waitFor({state:'hidden'});await page.getByRole('button',{name:'Atur rencana bisnis',exact:true}).waitFor();a.equal(new URL(page.url()).hash,'#business');a.equal(s.clubs[0].status,'PENDING');a.equal(s.clubs[0].privateSetup,true);a.equal(s.clubs[0].defaultPlayersPerTeam,8);a.equal(s.members.length,1);a.ok(await page.getByRole('button',{name:'Atur rencana bisnis',exact:true}).isVisible());
 await openBusiness(page);await page.getByRole('button',{name:'Atur rencana bisnis',exact:true}).click();await dialog.locator('#form').waitFor();a.equal(await dialog.evaluate(el=>el.matches(':modal')),false);a.equal(await nav.isVisible(),false);a.ok(await dialog.locator('.gb-config-rail').isVisible());
 const preConfig=JSON.stringify(s);for(const width of [320,360,390,768,1280]){await page.setViewportSize({width,height:850});a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const dim=await dialog.locator('.gb-config-actions button').evaluateAll(bs=>bs.map(b=>{const r=b.getBoundingClientRect();return [r.width,r.height]}));a.equal(dim.length,2);a.ok(Math.abs(dim[0][0]-dim[1][0])<1&&Math.abs(dim[0][1]-dim[1][1])<1)}
 await dialog.locator('[name=payment]').selectOption('DANA');await dialog.getByRole('button',{name:'Batal',exact:true}).click();await dialog.waitFor({state:'hidden'});a.equal(JSON.stringify(s),preConfig);a.ok(await nav.isVisible());
 await page.getByRole('button',{name:'Atur rencana bisnis',exact:true}).click();await dialog.locator('[name=payment]').selectOption('DANA');await dialog.locator('[name=offer0]').check();await dialog.locator('[name=price0]').fill('50000');await dialog.getByRole('button',{name:'Simpan',exact:true}).click();await dialog.waitFor({state:'hidden'});a.equal(s.clubs[0].businessDraft.payment,'DANA');a.equal(s.cash.length,0);
 await page.reload();await page.getByRole('heading',{name:'Bisnis klub',exact:true}).waitFor();a.equal(new URL(page.url()).hash,'#business');a.equal(await nav.locator('[data-tab=business]').getAttribute('aria-current'),'page');
 await page.setViewportSize({width:1280,height:850});await nav.getByRole('button',{name:'Kompetisi',exact:true}).click();await page.getByRole('button',{name:'Buat liga internal',exact:true}).click();a.equal(await dialog.locator('[name=registrationOpen]').inputValue(),'false');a.equal(await dialog.evaluate(el=>el.matches(':modal')),false);await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});a.ok(await nav.isVisible());console.log('GAME PLAN CONFIGURATION / FULL PAGE / CANCEL / RESPONSIVE PASS');
 await nav.getByRole('button',{name:'Anggota',exact:true}).click();a.equal(await page.getByRole('button',{name:'Undang anggota',exact:true}).count(),0);await nav.getByRole('button',{name:'Keuangan',exact:true}).click();a.ok(await page.getByRole('button',{name:'Konfigurasi iuran & biaya',exact:true}).isVisible());a.equal(await page.getByRole('button',{name:'Catat pengeluaran',exact:true}).count(),0);
 run(s,admin,'club.review',{clubId:s.clubs[0].id,approve:true});await page.reload();await page.getByRole('heading',{name:'Keuangan klub',exact:true}).waitFor();a.ok(await page.getByRole('button',{name:'Periode iuran',exact:true}).isVisible());await openBusiness(page);a.ok(await page.getByText('DANA Bisnis (rencana)',{exact:true}).isVisible());a.equal(s.members.length,1);
 const clubId=s.clubs[0].id;run(s,player,'club.join',{clubId});run(s,owner,'member.review',{clubId,memberId:s.members.at(-1).id,approve:true});
 run(s,owner,'cycle.create',{clubId,start:ctx.day,end:ctx.day,fee:50000,gkFree:false});run(s,owner,'due.pay',{clubId,dueId:s.dues[0].id,paid:true});run(s,owner,'cash.expense',{clubId,cycleId:s.cycles[0].id,title:'Biaya lapangan',amount:10000});
 const future=new Date(Date.now()+2*86400000).toISOString().slice(0,10);run(s,owner,'day.create',{clubId,date:future,time:'19:00',venue:'Pitch',capacity:14});
 await page.goto(url+'/app.html#home');await page.reload();await page.getByRole('heading',{name:'Halo, Owner'}).waitFor();a.match(await page.locator('.gb-cash-confirmed').innerText(),/Rp40\.000/);a.match(await page.locator('.gb-cash-pending').innerText(),/Rp50\.000/);
 const wa=()=>page.getByRole('link',{name:'Bagikan ke WhatsApp',exact:true}).getAttribute('href').then(h=>new URL(h).searchParams.get('text'));
 const real=await wa();a.ok(real.includes('\nJadwal main:'));a.ok(!real.includes('\\n'));a.ok(!real.includes(s.clubs[0].inviteCode));a.ok(real.includes('/app.html'));
 demo=true;await page.reload();await page.getByRole('heading',{name:'Halo, Owner'}).waitFor();const simulation=await wa();a.ok(simulation.startsWith('[DEMO — DATA FIKTIF]\n'));a.ok(!simulation.includes('/app.html'));a.deepEqual(errors,[]);console.log('NEW REAL ACCOUNT / PRIVATE CREATOR SETUP / APPROVAL PRESERVES DATA PASS');console.log('INTENT PRESERVATION / CASH VS DUES / WHATSAPP ISOLATION PASS');
 }finally{await page.close()}
}

// Use the actual responsive navigation, not hidden sidebar controls.
async function openBusiness(page){
 const nav=page.locator('#nav [data-tab=business]');
 a.equal(await nav.count(),1);
 if(await nav.isVisible()){await nav.click();return}
 const menu=page.getByRole('button',{name:'Semua modul klub',exact:true});
 await menu.click();
 const grid=page.locator('.gb-owner-module-grid');
 await grid.getByRole('button',{name:'Bisnis',exact:true}).click();
}
async function checkCreatorFoundation(browser,url){
 const s=P.empty();run(s,owner,'club.request',{name:'Creator FC',city:'City',venue:'Pitch',sport:'MINI_SOCCER'});const clubId=s.clubs[0].id;run(s,admin,'club.review',{clubId,approve:true});
 const page=await browser.newPage({viewport:{width:390,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'test-only',expiresAt:Date.now()+600000})));
 await page.route('https://script.google.com/macros/s/**',route=>{const req=route.request().postDataJSON();if(req.action==='media.get')return route.fulfill({json:{ok:true,data:{jpeg:null}}});if(req.action==='pilot.mutate')P.mutate(s,owner,req.payload,ctx);return route.fulfill({json:{ok:true,data:P.view(s,owner)}})});
 try{
 await page.goto(url+'/app.html');await page.getByRole('button',{name:'Semua modul klub',exact:true}).click();a.equal(await page.locator('.gb-owner-module-grid button').count(),7);const original=JSON.stringify(s);await page.getByRole('button',{name:'Buka simulasi pertandingan',exact:true}).click();await page.getByRole('button',{name:'Tambah gol A'}).click();a.equal(await page.locator('#gbLabScoreA').innerText(),'1');await page.getByRole('button',{name:'Mulai',exact:true}).click();await page.getByRole('button',{name:'Jeda',exact:true}).click();await page.getByRole('button',{name:'Akhiri simulasi',exact:true}).click();a.ok(await page.getByText('Simulasi selesai: 1 – 0. Tidak ada hasil resmi yang disimpan.',{exact:true}).isVisible());a.equal(JSON.stringify(s),original);await page.getByRole('button',{name:'Tutup',exact:true}).click();await openBusiness(page);await page.getByRole('heading',{name:'Bisnis klub',exact:true}).waitFor();a.equal(new URL(page.url()).hash,'#business');a.ok(!await page.locator('dialog').isVisible());
 await page.getByRole('button',{name:'Atur rencana bisnis',exact:true}).click();
 const dialog=page.locator('dialog');await dialog.locator('[name=payment]').selectOption('DANA');await dialog.locator('[name=offer0]').check();await dialog.locator('[name=price0]').fill('50000');await dialog.getByRole('button',{name:'Simpan',exact:true}).click();await dialog.waitFor({state:'hidden'});
 a.equal(s.clubs[0].businessDraft.payment,'DANA');a.equal(s.clubs[0].businessDraft.offers[0].price,50000);a.equal(s.cash.length,0);
 a.equal(await page.locator('.gb-business-program').count(),8);
 const snapshot=JSON.stringify({cash:s.cash,dues:s.dues,cycles:s.cycles});
 await page.getByRole('button',{name:'Buka Sponsor',exact:true}).click();await dialog.getByRole('button',{name:'Siapkan penawaran',exact:true}).click();await dialog.locator('[name=offerTitle]').fill('Sponsor lokal');await dialog.locator('[name=offerPrice]').fill('250000');await dialog.getByRole('button',{name:'Simpan',exact:true}).click();await dialog.waitFor({state:'hidden'});
 a.equal(s.clubs[0].businessDraft.offers.find(x=>x.category==='SPONSOR').price,250000);a.equal(s.clubs[0].businessDraft.offers.find(x=>x.category==='MEMBERSHIP').price,50000);
 await page.reload();await page.getByRole('button',{name:'Buka Sponsor',exact:true}).click();a.equal(await dialog.locator('.gb-business-step').count(),3);a.match(await dialog.locator('.gb-business-output').innerText(),/proposal kerja sama/i);await dialog.getByRole('button',{name:'Pratinjau penawaran',exact:true}).last().click();a.match(await dialog.locator('textarea').inputValue(),/DRAF INTERNAL/);a.match(await dialog.locator('textarea').inputValue(),/PROPOSAL KERJA SAMA/);a.match(await dialog.locator('textarea').inputValue(),/Sponsor lokal/);const dl=page.waitForEvent('download');await dialog.getByRole('button',{name:'Unduh draf',exact:true}).click();a.equal((await dl).suggestedFilename(),'gasbola-sponsor-draft.txt');await dialog.getByRole('button',{name:'Kembali ke program',exact:true}).click();await dialog.getByRole('button',{name:'Buka penyusun proposal',exact:true}).click();const proposal=dialog.locator('#gbSponsorForm');a.equal(await proposal.locator('[name=title]').inputValue(),'Sponsor lokal');for(const [key,value] of Object.entries({partner:'Mitra Uji',purpose:'Dukung program latihan',benefits:'Logo pada poster',deliverables:'Laporan bulanan',duration:'3 bulan',terms:'Review bersama',contact:''}))await proposal.locator('[name='+key+']').fill(value);const saved=page.waitForEvent('download');await proposal.getByRole('button',{name:'Simpan draf (.json)',exact:true}).click();const file=await saved;a.equal(file.suggestedFilename(),'gasbola-proposal-draft.json');const raw=fs.readFileSync(await file.path(),'utf8');a.equal(JSON.parse(raw).data.partner,'Mitra Uji');await proposal.getByRole('button',{name:'Tinjau proposal',exact:true}).click();a.match(await dialog.locator('#gbSponsorReview').innerText(),/Mitra Uji/);const popup=page.waitForEvent('popup');await dialog.getByRole('button',{name:'Cetak / simpan PDF',exact:true}).click();const print=await popup;await print.getByText('Logo pada poster',{exact:true}).waitFor();a.match(await print.locator('body').innerText(),/bukan kontrak/i);await print.close();await dialog.getByRole('button',{name:'Edit kembali',exact:true}).click();await proposal.locator('[name=partner]').fill('Ubah sementara');page.once('dialog',d=>d.accept());await proposal.locator('input[type=file]').setInputFiles({name:'draft.json',mimeType:'application/json',buffer:Buffer.from(raw)});await page.waitForFunction(()=>document.querySelector('#gbSponsorForm [name=partner]').value==='Mitra Uji');await dialog.getByRole('button',{name:'Tutup',exact:true}).click();await page.getByRole('button',{name:'Buka Sponsor',exact:true}).click();page.once('dialog',d=>d.accept());await dialog.getByRole('button',{name:'Hapus rencana',exact:true}).click();await dialog.waitFor({state:'hidden'});a.equal(s.clubs[0].businessDraft.offers.some(x=>x.category==='SPONSOR'),false);
 await page.getByRole('button',{name:'Atur metode penerimaan',exact:true}).click();await dialog.locator('[name=payment]').selectOption('TRANSFER');await dialog.getByRole('button',{name:'Simpan',exact:true}).click();await dialog.waitFor({state:'hidden'});a.equal(s.clubs[0].businessDraft.payment,'TRANSFER');a.equal(s.clubs[0].businessDraft.offers.length,1);a.equal(JSON.stringify({cash:s.cash,dues:s.dues,cycles:s.cycles}),snapshot);
 for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:850});a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}await page.setViewportSize({width:390,height:850});
 console.log('BUSINESS 8 PROGRAMS / SCOPED DRAFT CRUD / PAYMENT PLAN / NO FINANCIAL MUTATION PASS');

 await page.reload();await page.getByRole('heading',{name:'Bisnis klub',exact:true}).waitFor();a.ok(await page.getByText('Iuran', {exact:false}).count()||await page.getByText('Membership', {exact:false}).count());await page.getByRole('navigation',{name:'Navigasi utama'}).getByRole('button',{name:'Dashboard',exact:true}).click();await page.getByRole('button',{name:'Pengaturan klub',exact:true}).click();await page.getByRole('button',{name:'Atur statistik karier',exact:true}).click();await dialog.locator('[name=countCareerGoals]').uncheck();await dialog.getByRole('button',{name:'Simpan',exact:true}).click();await dialog.waitFor({state:'hidden'});a.equal(s.clubs[0].careerDefaults.goals,false);
 // Synthetic season must remain editable irrespective of the CI execution date.
 // Only Date is fixed; browser timers continue normally.
 await page.clock.setFixedTime(new Date('2026-12-04T06:00:00Z'));
 run(s,owner,'season.create',{clubId,name:'Draft league',start:'2026-12-03',end:'2026-12-05',cap:14,leaguePlan:{venue:'Pitch',n:2,count:2,duration:12,days:[{date:'2026-12-03',time:'19:00'}]}});
 const seasonId=s.seasons[0].id;
 run(s,owner,'plan.configure',{clubId,seasonId,preparation:{playersPerTeam:7,teams:[{label:'Merah',color:'#ff0000'},{label:'Putih',color:'#eeeeee'}]}});
 await page.reload();await page.getByRole('navigation').getByRole('button',{name:'Jadwal',exact:true}).click();await page.getByRole('button',{name:'Buka liga',exact:true}).click();
 const block=page.locator('.league-block').filter({has:page.getByRole('heading',{name:'Draft league',exact:true})});await block.locator('.gb-draft-formations summary').click();await block.getByRole('button',{name:'Atur formasi Merah',exact:true}).click();a.equal(await dialog.locator('[data-slot]').count(),7);
 await dialog.locator('#gbDraftTemplate').selectOption('1');await dialog.locator('#gbDraftX').fill('42');await dialog.locator('#gbDraftX').blur();await dialog.getByRole('button',{name:'Simpan',exact:true}).click();await dialog.waitFor({state:'hidden'});a.equal(s.seasons[0].draftFormations.T1[0].x,42);
 await page.reload();await page.getByRole('heading',{name:'Jadwal Main',exact:true}).waitFor();if(await page.getByRole('button',{name:'Buka liga',exact:true}).count())await page.getByRole('button',{name:'Buka liga',exact:true}).click();
 const block2=page.locator('.league-block').filter({has:page.getByRole('heading',{name:'Draft league',exact:true})});await block2.locator('.gb-draft-formations summary').click();await block2.getByRole('button',{name:'Atur formasi Merah',exact:true}).click();a.equal(await dialog.locator('#gbDraftX').inputValue(),'42');a.equal(s.members.length,1);a.equal(s.comps.length,0);a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));a.deepEqual(errors,[]);
 await dialog.getByRole('button',{name:'Tutup',exact:true}).click();await page.setViewportSize({width:1280,height:850});const nav=page.getByRole('navigation',{name:'Navigasi utama'});for(const [label,heading] of [['Kelola klub','Kelola klub'],['Anggota','Anggota & pengurus'],['Kompetisi','Kompetisi'],['Studio kreatif','Studio kreatif'],['Bisnis','Bisnis klub'],['Keuangan','Keuangan klub'],['Pengaturan','Pengaturan klub']]){await nav.getByRole('button',{name:label,exact:true}).click();await page.getByRole('heading',{name:heading,exact:true}).first().waitFor();a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}await page.goto(url+'/app.html#business');await page.getByRole('heading',{name:'Bisnis klub',exact:true}).waitFor();a.equal(await nav.locator('[aria-current=page]').count(),1);// Direct URLs must not expose private business routes to an ordinary player.
 const p2=await browser.newPage({viewport:{width:390,height:850}});try{
 run(s,player,'club.join',{clubId});run(s,owner,'member.review',{clubId,memberId:s.members.at(-1).id,approve:true});
 await p2.addInitScript(()=>sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'player-only',expiresAt:Date.now()+600000})));
 await p2.route('https://script.google.com/macros/s/**',r=>r.fulfill({json:{ok:true,data:P.view(s,player)}}));await p2.goto(url+'/app.html#business');await p2.getByRole('heading',{name:'Halo, Player'}).waitFor();a.equal(await p2.locator('#nav button').count(),5);a.equal(await p2.locator('#nav [data-tab=business]').count(),0);a.equal(await p2.locator('#screen [data-a=businessEdit]').count(),0);a.equal(new URL(p2.url()).hash,'#home');
 }finally{await p2.close()}
 console.log('SINGLE OWNER / BUSINESS DRAFT / FORMATION RELOAD / CREATOR NAVIGATION / PLAYER ROUTE DENIAL PASS');
 }finally{await page.close()}
}

async function checkExternalResults(browser,url){
 const s=P.empty();run(s,owner,'club.request',{name:'External Club',city:'City',venue:'Pitch',sport:'FUTSAL'});
 const clubId=s.clubs[0].id;run(s,admin,'club.review',{clubId,approve:true});
 run(s,player,'club.join',{clubId});run(s,owner,'member.review',{clubId,memberId:s.members[1].id,approve:true});
 s.members[0].position='GK';s.members[1].position='FW';
 run(s,owner,'day.create',{clubId,date:ctx.day,time:'17:00',venue:'Pitch',capacity:8,external:{opponent:'Away club',playersPerTeam:5}});
 const dayId=s.days[0].id;
 for(const actor of [owner,player])run(s,actor,'day.rsvp',{clubId,dayId,status:'PRESENT'});
 const page=await browser.newPage({viewport:{width:390,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 let actor=owner,flags=false;
 await page.addInitScript(()=>sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'test-only',expiresAt:Date.now()+600000})));
 await page.route('https://script.google.com/macros/s/**',route=>{
  const req=route.request().postDataJSON();
  if(req.action==='media.get')return route.fulfill({json:{ok:true,data:{jpeg:null}}});
  if(req.action==='pilot.mutate')P.mutate(s,actor,req.payload,ctx);
  const v=P.view(s,actor);v.features.externalResults=flags;v.features.careerCounting=flags;
  return route.fulfill({json:{ok:true,data:v}});
 });
 try{
  await page.goto(url+'/app.html#schedule');await page.getByText('Lawan: Away club',{exact:false}).first().waitFor();
  a.equal(await page.getByRole('button',{name:'Catat hasil tim luar',exact:true}).count(),0);
  flags=true;await page.reload();await page.getByRole('button',{name:'Catat hasil tim luar',exact:true}).click();
  const dialog=page.locator('dialog');
  for(const box of await dialog.locator('[name=played]').all())await box.check();
  await dialog.locator('[name=scoreFor]').fill('1');await dialog.locator('[name=scoreAgainst]').fill('0');
  await dialog.locator('[name=goals1]').fill('1');await dialog.locator('[name=assists0]').fill('1');await dialog.locator('[name=saves0]').fill('3');
  await dialog.locator('[name=motm]').selectOption(s.members[1].id);await dialog.locator('[name=cleanSheet]').selectOption(s.members[0].id);
  await dialog.locator('[name=countCareerGoals]').uncheck();await dialog.getByRole('button',{name:'Simpan',exact:true}).click();
  await page.locator('.gb-external-result').waitFor();a.match(await page.locator('.gb-external-result').innerText(),/1 : 0/);
  a.equal(s.days[0].externalResult.players.length,2);a.equal(s.days[0].externalResult.careerCounting.goals,false);
  a.equal(await page.getByRole('button',{name:'Hapus jadwal',exact:true}).count(),0);
  a.equal(await page.getByRole('button',{name:'Buka absensi',exact:true}).count(),0);
  await page.getByRole('navigation',{name:'Navigasi utama'}).getByRole('button',{name:'Profil',exact:true}).click();
  await page.getByRole('heading',{name:'Profil',exact:true}).waitFor();
  a.equal(require('../assets/v042b/career').performance(P.view(s,owner)).totals[2],1);
  actor=player;await page.goto(url+'/app.html#schedule');await page.reload();await page.getByRole('button',{name:/Riwayat/}).first().click();
  await page.locator('.gb-external-result').waitFor();a.equal(await page.getByRole('button',{name:'Koreksi hasil tim luar',exact:true}).count(),0);
  a.equal(await page.getByRole('button',{name:'Bagikan skor',exact:true}).count(),1);
  a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));a.deepEqual(errors,[]);
  console.log('EXTERNAL RESULT / CAREER FLAGS / PLAYER READONLY PASS');
 }finally{await page.close()}
}

async function checkOfficialMatchEntry(browser,url){
 const s=P.empty();run(s,owner,'club.request',{name:'Real Match Club',city:'City',venue:'Pitch',sport:'FUTSAL'});const clubId=s.clubs[0].id;run(s,admin,'club.review',{clubId,approve:true});run(s,player,'club.join',{clubId});run(s,owner,'member.review',{clubId,memberId:s.members[1].id,approve:true});
 run(s,owner,'season.create',{clubId,name:'Official League',start:ctx.day,end:'2026-12-18',cap:8,leaguePlan:{venue:'Pitch',n:2,count:1,duration:15,days:[{date:'2026-12-18',time:'21:00'}]}});
 const q=s.seasons[0],page=await browser.newPage({viewport:{width:390,height:850}}),writes=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'official-only',expiresAt:Date.now()+600000})));
 await page.route('https://script.google.com/macros/s/**',r=>{const req=r.request().postDataJSON();if(req.action==='media.get')return r.fulfill({json:{ok:true,data:{jpeg:null}}});if(req.action==='pilot.mutate'){writes.push(req.payload.action);run(s,owner,req.payload.action,req.payload)}return r.fulfill({json:{ok:true,data:rosterMockView(s,owner)}})});
 try{
 await page.goto(url+'/app.html#schedule');await page.getByRole('button',{name:'Buka liga',exact:true}).click();
 const plan=page.locator('.gb-plan-entry');await plan.waitFor();a.match(await plan.innerText(),/0 peserta siap/);a.equal(await page.locator('.prep-fixture [data-a=eventTeam],.prep-fixture [data-a=draftMatch]').count(),0);a.equal(await plan.getByRole('button',{name:'Aktifkan pertandingan',exact:true}).count(),0);
 a.equal(await page.locator('.gb-beta-fixture').count(),0);a.equal(await page.locator('[data-a=betaEvent]').count(),0);
 page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:'Aktifkan simulasi lokal',exact:true}).click();a.equal(await page.locator('.gb-beta-fixture').count(),0);
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Aktifkan simulasi lokal',exact:true}).click();
 const beta=page.locator('.gb-beta-fixture').first(),bd=page.locator('dialog');await beta.waitFor();
 await page.getByRole('button',{name:'Tambah laga uji',exact:true}).click();await bd.getByRole('button',{name:'Simpan',exact:true}).click();await bd.waitFor({state:'hidden'});a.equal(await page.locator('.gb-beta-fixture').count(),2);
 page.once('dialog',d=>d.accept());await page.locator('.gb-beta-fixture').last().getByRole('button',{name:'Hapus laga uji',exact:true}).click();a.equal(await page.locator('.gb-beta-fixture').count(),1);a.deepEqual(writes,[]);
 for(const width of [320,390,768]){await page.setViewportSize({width,height:850});const g=beta.locator('.gb-match-event-groups');a.equal(await g.evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),2);const xy=await g.evaluate(e=>[...e.querySelectorAll(':scope > .gb-match-team-events')].map(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width}}));a.equal(xy.length,2);a.ok(xy[0].x+xy[0].w<=xy[1].x+1&&Math.abs(xy[0].y-xy[1].y)<2,JSON.stringify({width,xy}))}await page.setViewportSize({width:390,height:850});await beta.locator('[data-a=betaEvent]').first().click();await bd.getByRole('heading',{name:/Daftar pemain uji/}).waitFor();await bd.locator('[name=rosterNames]').fill('Pemain uji\nRekan uji\nPemain koreksi');await bd.getByRole('button',{name:'Simpan',exact:true}).click();await bd.waitFor({state:'hidden'});await beta.locator('[data-a=betaEvent]').first().click();a.equal(await bd.locator('[name=minute]').inputValue(),'');await bd.getByRole('button',{name:'Batal',exact:true}).click();await bd.waitFor({state:'hidden'});await beta.getByRole('button',{name:'Mulai timer',exact:true}).click();await beta.getByRole('button',{name:'Jeda timer',exact:true}).click();await beta.locator('[data-a=betaEvent]').first().click();a.equal(await bd.locator('[name=playerName]').evaluate(e=>e.tagName),'SELECT');a.equal(await bd.locator('[name=playerName]').evaluate(e=>e.required),true);for(const name of ['assistName','minute','note'])a.equal(await bd.locator('[name='+name+']').evaluate(e=>e.required),false);a.equal(await bd.locator('[name=minute]').inputValue(),'0');await bd.locator('[name=playerName]').selectOption('Pemain uji');a.equal(await bd.locator('[name=assistName] option[value="Pemain uji"]').count(),0);await bd.locator('[name=assistName]').selectOption('Rekan uji');await bd.getByRole('button',{name:'Simpan Gol Uji',exact:true}).click();await bd.waitFor({state:'hidden'});a.equal(await beta.locator('.score').innerText(),'1 : 0');a.match(await beta.innerText(),/Assist: Rekan uji/);a.deepEqual(writes,[]);const table=page.locator('.competition-preparation .gb-standings tbody tr').first();a.equal(await table.locator('td').last().innerText(),'3');
 await beta.getByRole('button',{name:'Edit aktivitas uji',exact:true}).click();await bd.locator('[name=playerName]').selectOption('Pemain koreksi');await bd.getByRole('button',{name:'Simpan perubahan',exact:true}).click();await bd.waitFor({state:'hidden'});a.match(await beta.innerText(),/Pemain koreksi/);
 await page.reload();await page.getByRole('button',{name:'Buka liga',exact:true}).click();await beta.waitFor();a.equal(await beta.locator('.score').innerText(),'1 : 0');
 page.once('dialog',d=>d.accept());await beta.getByRole('button',{name:'Hapus aktivitas uji',exact:true}).click();a.equal(await beta.locator('.score').innerText(),'0 : 0');a.deepEqual(writes,[]);a.equal(s.comps.length,0);page.once('dialog',d=>d.accept());await beta.getByRole('button',{name:'Selesaikan laga uji',exact:true}).click();a.equal(await beta.locator('[data-a=betaEvent]').count(),0);page.once('dialog',d=>d.accept());await beta.getByRole('button',{name:'Buka kembali laga uji',exact:true}).click();a.equal(await beta.locator('[data-a=betaEvent]').count(),2);a.deepEqual(writes,[]);
 await page.getByRole('button',{name:'Keluar dari simulasi',exact:true}).click();a.equal(await page.locator('.gb-beta-fixture').count(),0);a.equal(await page.locator('[data-a=betaEvent]').count(),0);a.deepEqual(writes,[]);
 console.log('BETA EXPLICIT OPT-IN / OFFICIAL DEFAULT / LOCAL ONLY / EXIT / RELOAD / NO SERVER MUTATION PASS');
 await plan.getByRole('button',{name:'Isi peserta liga',exact:true}).click();await bd.locator('[name=name]').fill(owner.name);await bd.locator('#rosterSeasonMatches .row').filter({hasText:owner.name}).getByRole('button',{name:'Pilih pemain',exact:true}).click();await bd.getByText('Sudah terdaftar',{exact:false}).waitFor();await bd.locator('[name=name]').fill('Pemain Liga');await bd.getByRole('button',{name:'Tambah pemain baru ke liga',exact:true}).click();await bd.getByText('Pemain Liga · P001',{exact:true}).waitFor();a.equal(s.members.filter(m=>m.playerOnly).length,1);await bd.getByRole('button',{name:'Tutup',exact:true}).click();
 a.match(await plan.innerText(),/2 peserta siap/);page.once('dialog',d=>d.accept());await plan.getByRole('button',{name:'Aktifkan pertandingan',exact:true}).click();
 const official=page.locator('.gb-match-card:not(.prep-fixture)').first();await official.waitFor();a.equal(s.comps.length,1);a.equal(s.comps[0].seasonId,q.id);a.equal(await page.locator('.prep-fixture').count(),0);a.equal(await official.locator('.gb-match-card-head strong').innerText(),'LAGA #1');for(const width of [320,390,768]){await page.setViewportSize({width,height:850});const g=official.locator('.gb-match-event-groups');const xy=await g.evaluate(e=>[...e.querySelectorAll(':scope > .gb-match-team-events')].map(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width}}));a.equal(xy.length,2);a.ok(xy[0].x+xy[0].w<=xy[1].x+1&&Math.abs(xy[0].y-xy[1].y)<2,JSON.stringify({width,xy}));a.equal(await official.locator('.gb-match-primary [data-a=eventTeam]').count(),2)}await page.setViewportSize({width:390,height:850});
 await official.locator('[data-a=eventTeam]').first().click();const d=page.locator('dialog');await d.getByRole('heading',{name:/Catat Skor/}).waitFor();a.equal(await d.locator('[name=minute]').inputValue(),'');const opts=await d.locator('[name=memberId] option').all();a.ok(opts.length>1);await d.locator('[name=memberId]').selectOption({index:1});await d.getByRole('button',{name:'Simpan Gol',exact:true}).click();await d.waitFor({state:'hidden'});a.equal(s.comps[0].fixtures[0].events.length,1);a.equal(s.comps[0].fixtures[0].events[0].kind,'GOAL');a.deepEqual(writes,['season.add','roster.add','competition.create','match.event']);const z=s.comps[0],f=z.fixtures[0];f.clock={left:12*60000,end:0};await page.reload();await page.getByRole('button',{name:'Buka liga',exact:true}).click();await official.locator('[data-a=eventTeam]').first().click();a.equal(await d.locator('[name=minute]').inputValue(),'3');await d.locator('[name=memberId]').selectOption({index:1});await d.getByRole('button',{name:'Simpan Gol',exact:true}).click();await d.waitFor({state:'hidden'});a.equal(f.events.at(-1).minute,3);
 // Real rendered official card: keep event controls compact and paired, and finish full-width.
 for(const width of [320,360,390,768,1280])for(const theme of ['light','dark']){
  await page.setViewportSize({width,height:850});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
  const layout=await official.evaluate(el=>{
   const rect=x=>{const r=x.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};
   const bar=el.querySelector('.gb-match-toolbar'),finish=bar.querySelector('[data-a=finish]'),timer=bar.querySelector('[data-a=clock]'),event=bar.querySelector('[data-a=event]'),group=el.querySelector('.gb-match-event-groups');
   return {bar:rect(bar),finish:rect(finish),timer:rect(timer),event:rect(event),teams:[...group.querySelectorAll(':scope > .gb-match-team-events')].map(rect),tools:[...el.querySelectorAll('.gb-match-event-tools')].map(x=>({box:rect(x),icons:[...x.querySelectorAll('button')].map(rect)})),overflow:document.documentElement.scrollWidth>innerWidth+1};
  });
  a.ok(!layout.overflow,JSON.stringify({width,theme,layout}));a.ok(Math.abs(layout.timer.y-layout.event.y)<2&&layout.timer.right<=layout.event.x+1);a.ok(Math.abs(layout.finish.w-layout.bar.w)<2);a.ok(Math.abs(layout.teams[0].y-layout.teams[1].y)<2);
  for(const t of layout.tools){a.equal(t.icons.length,2);a.ok(Math.abs(t.icons[0].y-t.icons[1].y)<2&&t.icons[0].right<=t.icons[1].x+1&&t.icons[1].right<=t.box.right+1&&t.icons.every(x=>x.w>=43&&x.h>=43),JSON.stringify({width,theme,t}))}
 }
 await page.setViewportSize({width:390,height:850});a.equal(await official.getByRole('button',{name:'Edit aktivitas',exact:true}).count(),2);a.equal(await official.getByRole('button',{name:'Batalkan',exact:true}).count(),2);
 await official.getByRole('button',{name:'Edit aktivitas',exact:true}).first().click();await d.getByRole('heading',{name:/Edit aktivitas resmi/}).waitFor();await d.getByRole('button',{name:'Tutup',exact:true}).click();
 page.once('dialog',x=>x.dismiss());await official.getByRole('button',{name:'Batalkan',exact:true}).first().click();a.equal(f.events.length,2);
 console.log('MATCH CARD COMPOSITION PASS: 10 viewport/theme combinations, paired action rows, compact icon hit targets, full-width finish');
 a.deepEqual(errors,[]);
 console.log('PLAN TO OFFICIAL MATCH / REAL PLAYER / DIRECT GOAL POPUP PASS');
 }finally{await page.close()}
}
async function checkPersistentClubRoster(browser,url){
 const s=P.empty(),I=require('../pilot/integrity'),F=require('../v4/competition'),other={uid:'OTHER',name:'Other Owner'},staff={uid:'STAFF',name:'Match Admin'};
 for(const a2 of [owner,other]){run(s,a2,'club.request',{name:a2.name+' Roster FC',city:'City',venue:'Pitch',sport:'FUTSAL'});run(s,admin,'club.review',{clubId:s.clubs.at(-1).id,approve:true})}
 const clubId=s.clubs[0].id,dates=[2,3].map(n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10));
 for(const date of dates)run(s,owner,'day.create',{clubId,date,time:'19:00',venue:'Pitch',capacity:8});
 run(s,staff,'club.join',{clubId});run(s,owner,'member.review',{clubId,memberId:s.members.at(-1).id,approve:true});run(s,owner,'role.request',{clubId,memberId:s.members.at(-1).id,role:'MATCH_ADMIN'});run(s,admin,'role.review',{roleRequestId:s.requests.at(-1).id,approve:true});
 const d1=s.days[0],d2=s.days[1];const contexts=[],writes=[];let attendanceGate=null,rejectAttendance=false;
 async function device(actor){const c=await browser.newContext({viewport:{width:390,height:850},isMobile:true,hasTouch:true});contexts.push(c);const p=await c.newPage();await p.addInitScript(()=>sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'roster-test',expiresAt:Date.now()+600000})));await p.route('https://script.google.com/macros/s/**',async r=>{const req=r.request().postDataJSON();if(req.action==='media.get')return r.fulfill({json:{ok:true,data:{jpeg:null}}});if(req.action==='pilot.mutate'){try{if(req.payload.action==='day.adminRsvp'){if(attendanceGate){const gate=attendanceGate;attendanceGate=null;await gate}if(rejectAttendance){rejectAttendance=false;throw Error('STALE')}}if(req.payload.rev!==s.rev)throw Error('STALE');run(s,actor,req.payload.action,req.payload);s.rev++;a.equal(I.inspect(s).ok,true);writes.push(req.payload.action)}catch(e){return r.fulfill({json:{ok:false,error:e.message}})}}return r.fulfill({json:{ok:true,data:rosterMockView(JSON.parse(JSON.stringify(s)),actor)}})});await p.goto(url+'/app.html#schedule');return p}
 try{
 const p1=await device(owner);await p1.locator('[data-a=attendance][data-id="'+d1.id+'"]').click();const dlg=p1.locator('dialog');
 for(let n=1;n<=2;n++){await dlg.getByRole('button',{name:'Tambah pemain klub',exact:true}).click();await dlg.locator('[name=name]').fill('Adi');if(n===2)await dlg.getByText('Adi · P001',{exact:true}).waitFor();await dlg.getByRole('button',{name:'Tambah pemain baru & hadir',exact:true}).click();await dlg.getByRole('heading',{name:'Daftar hadir',exact:true}).waitFor();await dlg.getByText('Adi · P00'+n,{exact:true}).waitFor()}
 const [p,q]=s.members.filter(m=>m.playerOnly);a.equal(s.attendance.length,2);a.ok(s.attendance.every(r=>r.dayId===d1.id&&r.status==='PRESENT'));
 await dlg.getByRole('button',{name:'Tutup',exact:true}).click();await p1.locator('[data-a=newComp][data-id="'+d1.id+'"]').click();await p1.locator('dialog').getByRole('button',{name:'Simpan',exact:true}).click();await p1.locator('dialog').waitFor({state:'hidden'});
 const c=s.comps[0],f=c.fixtures[0],team=c.teams.find(t=>t.players.some(m=>m.id===p.id));const match=p1.locator('.gb-match-card:not(.prep-fixture)').first();await match.locator('[data-a=eventTeam][data-id="'+c.id+'|'+f.id+'|'+team.id+'"]').click();await dlg.locator('[name=memberId]').selectOption(p.id);await dlg.getByRole('button',{name:'Simpan Gol',exact:true}).click();await dlg.waitFor({state:'hidden'});a.equal(f.events[0].memberId,p.id);await match.getByRole('button',{name:'Selesaikan',exact:true}).click();for(const box of await dlg.locator('[name=played]').all())await box.check();await dlg.getByRole('button',{name:'Simpan',exact:true}).click();await dlg.waitFor({state:'hidden'});a.equal(f.status,'FINISHED');a.equal(F.stats(s.comps,p.id).goals,1);a.equal(F.stats(s.comps,q.id).goals,0);
 const p2=await device(staff);await p2.locator('[data-a=attendance][data-id="'+d2.id+'"]').click();const dlg2=p2.locator('dialog');await dlg2.getByText('Adi · P001',{exact:true}).waitFor();await dlg2.getByText('Adi · P002',{exact:true}).waitFor();a.equal(s.attendance.filter(r=>r.dayId===d2.id).length,0);await dlg2.getByRole('button',{name:'Tambah pemain klub',exact:true}).click();await dlg2.locator('[name=name]').fill('Adi');await dlg2.locator('#rosterMatches .row').filter({hasText:'Adi · P001'}).getByRole('button',{name:'Tandai hadir',exact:true}).click();const check=dlg2.getByRole('checkbox',{name:'Hadir: Adi · P001',exact:true});await check.waitFor();a.equal(await check.isChecked(),true);
 await check.uncheck();await dlg2.locator('[data-attendance-member="'+p.id+'"]').waitFor();await p2.waitForFunction(id=>{const e=document.querySelector('[data-attendance-member="'+id+'"]');return e&&!e.disabled&&!e.checked&&!e.closest('#gbAttendanceChecklist').hasAttribute('data-attendance-saving')&&e.closest('label').dataset.status==='ABSENT'},p.id);a.equal(s.attendance.find(r=>r.dayId===d2.id&&r.memberId===p.id).status,'ABSENT');
 await check.check();await p2.waitForFunction(id=>{const e=document.querySelector('[data-attendance-member="'+id+'"]');return e&&!e.disabled&&e.checked&&!e.closest('#gbAttendanceChecklist').hasAttribute('data-attendance-saving')&&e.closest('label').dataset.status==='PRESENT'},p.id);a.equal(s.attendance.find(r=>r.dayId===d2.id&&r.memberId===p.id).status,'PRESENT');a.equal(await dlg2.getByRole('button',{name:'Atur hadir',exact:true}).count(),0);a.equal(await dlg2.getByRole('heading',{name:'Daftar hadir',exact:true}).count(),1);
 // Hold the first write, tap another player, then reverse the first choice before the response.
 const otherCheck=dlg2.locator('[data-attendance-member="'+q.id+'"]');let release;
 attendanceGate=new Promise(r=>release=r);await p2.evaluate(()=>window.attendanceRoot=document.querySelector('#gbAttendanceChecklist'));
 await check.uncheck();await otherCheck.check();await check.check();
 a.equal(await check.isChecked(),true);a.equal(await otherCheck.isChecked(),true);a.equal(await otherCheck.isEnabled(),true);
 a.ok(await p2.evaluate(()=>window.attendanceRoot===document.querySelector('#gbAttendanceChecklist')));
 a.equal(s.attendance.find(r=>r.dayId===d2.id&&r.memberId===p.id).status,'PRESENT');
 release();await p2.waitForFunction(()=>!document.querySelector('#gbAttendanceChecklist').hasAttribute('data-attendance-saving'));
 a.equal(s.attendance.find(r=>r.dayId===d2.id&&r.memberId===p.id).status,'PRESENT');a.equal(s.attendance.find(r=>r.dayId===d2.id&&r.memberId===q.id).status,'PRESENT');
 rejectAttendance=true;await otherCheck.uncheck();await dlg2.getByText(/Periksa kembali 1 pilihan/).waitFor();await p2.waitForFunction(()=>!document.querySelector('#gbAttendanceChecklist').hasAttribute('data-attendance-saving'));a.equal(await otherCheck.isChecked(),true);a.equal(s.attendance.find(r=>r.dayId===d2.id&&r.memberId===q.id).status,'PRESENT');
 console.log('ATTENDANCE QUEUE PASS: delayed server, rapid multi-player taps, reversed choice, stable panel and stale recovery');

 for(const width of [320,390,768,1280]){await p2.setViewportSize({width,height:850});a.ok(await dlg2.locator('.gb-attendance-rows').evaluate(el=>el.scrollWidth<=el.clientWidth+1));}
 await p2.setViewportSize({width:390,height:850});
a.equal(s.attendance.find(r=>r.dayId===d2.id).memberId,p.id);a.equal(s.members.filter(m=>m.playerOnly).length,2);a.equal(f.events[0].memberId,p.id);a.equal(F.score(f).home+F.score(f).away,1);a.equal(F.stats(s.comps,p.id).goals,1);a.equal(F.stats(s.comps,q.id).goals,0);const secondView=P.view(JSON.parse(JSON.stringify(s)),staff);a.equal(secondView.comps[0].fixtures[0].events[0].memberId,p.id);a.equal(secondView.myMemberships[0].role,'MATCH_ADMIN');
 await dlg2.getByRole('button',{name:'Tutup',exact:true}).click();await p2.locator('#nav [data-tab=team]').click();await p2.locator('[data-club-panel=squad]>summary').click();const squad=p2.locator('.gb-squad-composition');await squad.waitFor();a.equal(await squad.locator('[data-squad-member]').count(),s.members.filter(m=>m.clubId===clubId&&m.status==='APPROVED').length);
 for(const [group,limit] of [['GK',1],['FW',3],['MF',3],['DF',4]]){const shown=squad.locator('[data-squad-group="'+group+'"]'),count=s.members.filter(m=>m.clubId===clubId&&m.status==='APPROVED'&&m.position===group).length;a.equal(await shown.locator('[data-squad-member]').count(),Math.min(count,limit));a.equal(await squad.locator('[data-squad-role="'+group+'"]').count(),count);a.equal(await shown.locator('.gb-squad-photo-card,.gb-squad-vacant').count(),limit)}a.equal(await squad.locator('.gb-squad-pitch').count(),1);a.equal(await squad.locator('.gb-squad-reserve').count(),1);
 const player=squad.locator('[data-squad-member="'+p.id+'"]');await player.waitFor();a.equal(await squad.locator('progress,.gb-squad-metrics,details').count(),0);a.equal(await player.locator('[data-media-kind]').count(),0);a.equal(await squad.locator('[data-squad-position]').count(),0);
 for(const width of [320,390,768,1280]){await p2.setViewportSize({width,height:850});a.ok(await squad.evaluate(e=>e.scrollWidth<=e.clientWidth+1));a.ok(await squad.locator('.gb-squad-pitch').evaluate(e=>{const r=e.getBoundingClientRect();return r.height>r.width&&[...e.querySelectorAll('.gb-squad-photo-card,.gb-squad-vacant')].every(x=>{const b=x.getBoundingClientRect();return b.left>=r.left&&b.right<=r.right+1&&b.top>=r.top&&b.bottom<=r.bottom+1})}))}
 await p2.setViewportSize({width:390,height:850});await player.click();await dlg2.getByRole('heading',{name:'Profil pemain',exact:true}).waitFor();a.equal(await dlg2.locator('.football-stats strong').nth(1).textContent(),'1');a.equal(await dlg2.locator('.demo-skill-list progress').count(),6);await dlg2.getByRole('button',{name:'Tutup',exact:true}).click();
 console.log('SQUAD PHOTO FIRST PASS: all position groups visible, no inline statistics, one tap opens real player profile');
 const p3=await device(other);await p3.getByText('Other Owner Roster FC',{exact:false}).first().waitFor();a.equal(await p3.getByText('Adi · P001',{exact:true}).count(),0);a.equal(P.view(s,other).members.some(m=>m.id===p.id),false);a.throws(()=>run(s,other,'day.adminRsvp',{clubId,dayId:d2.id,memberId:p.id,status:'PRESENT',reason:'Unauthorized'}),/FORBIDDEN/);
 console.log('P0 PERSISTENT ROSTER / TWO ISOLATED MOBILE CONTEXTS / SAME NAME ID / OFFICIAL GOAL / OTHER CLUB DENIED PASS');
 }finally{for(const c of contexts)await c.close()}
}
async function checkMatchdayResults(browser,url){
  const F=require('../v4/competition');
  const state=P.empty();
  run(state,owner,'club.request',{name:'Klub Uji',city:'Kota Uji',venue:'Lapangan Uji',sport:'MINI_SOCCER'});
  const clubId=state.clubs[0].id;
  run(state,admin,'club.review',{clubId,approve:true});
  run(state,player,'club.join',{clubId});
  run(state,owner,'member.review',{clubId,memberId:state.members[1].id,approve:true});
  run(state,owner,'season.create',{clubId,name:'Liga Uji',start:'2026-12-04',end:'2026-12-11',cap:8});
  const seasonId=state.seasons[0].id;
  for(const m of state.members)m.position='GK';
  for(const actor of [owner,player])run(state,actor,'season.join',{clubId,seasonId});
  run(state,owner,'competition.create',{clubId,seasonId,name:'Liga Uji',venue:'Lapangan Uji',kind:'LEAGUE',days:[{date:'2026-12-04',time:'19:00'}],n:2,count:1,duration:15});
  const comp=state.comps[0],f=comp.fixtures[0],[keeper,opponent]=F.participants(comp,f);
  run(state,owner,'match.event',{clubId,compId:comp.id,fixtureId:f.id,event:{kind:'OWN_GOAL',memberId:opponent.id,minute:2}});
  const page=await browser.newPage({viewport:{width:390,height:850}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  let actor=owner,jpeg=null,flags=true,awardHistory=false;
  await page.addInitScript(()=>sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'test',expiresAt:Date.now()+600000})));
  await page.route('https://script.google.com/macros/s/**',async route=>{
    const req=route.request().postDataJSON(),p=req.payload;
    if(req.action==='media.get')return route.fulfill({json:{ok:true,data:{jpeg:p.kind==='SQUAD'?jpeg:null}}});
    if(req.action==='pilot.mutate'){
      if(p.action==='squad.logo'){
        a.equal(actor,owner);a.equal(p.subject,'S|'+seasonId+'|T1');
        jpeg=p.jpeg;state.seasons[0].squadLogos=jpeg?{T1:p.requestId}:{};
      }else run(state,actor,p.action,p);
    }
    const v=P.view(state,actor);v.features.squadLogos=flags;v.features.keeperCleanSheets=flags;v.features.sessionMotm=flags;
    if(awardHistory){const target=v.comps.find(x=>x.id===comp.id);target.fixtures=[...target.fixtures,...Array.from({length:9},(_,i)=>({...target.fixtures[0],id:'award-fixture-'+i,date:'2026-11-'+String(10+i).padStart(2,'0')})),{...target.fixtures[0],id:'unfinished-award',date:'2026-11-30',status:'SCHEDULED'}]}
    return route.fulfill({json:{ok:true,data:v}});
  });
  try{
    await page.goto(url+'/app.html#schedule');
    const panel=page.getByRole('region',{name:'Klasemen lengkap'});await panel.waitFor();
    a.equal(await page.locator('.gb-match-card-head strong').first().innerText(),'LAGA #1');a.equal(await page.locator('.gb-match-team-events').count(),2);const ownGoal=page.locator('.gb-match-team-events').filter({hasText:'Gol bunuh diri'});a.equal(await ownGoal.count(),1);a.match(await ownGoal.innerText(),new RegExp(opponent.name));a.equal(await ownGoal.getByRole('button',{name:'Batalkan',exact:true}).count(),1);const oldEventId=f.events[0].id;await ownGoal.getByRole('button',{name:'Edit aktivitas',exact:true}).click();const correction=page.locator('dialog');a.equal(await correction.locator('[name=memberId]').inputValue(),opponent.id);a.equal(await correction.locator('[name=kind]:checked').inputValue(),'OWN_GOAL');await correction.locator('[name=minute]').fill('3');await correction.getByRole('button',{name:'Simpan perubahan',exact:true}).click();await correction.waitFor({state:'hidden'});a.equal(f.events.length,1);a.equal(f.events[0].id,oldEventId);a.equal(f.events[0].minute,3);a.equal(state.audit.at(-1).previousEvent.minute,2);a.equal(state.audit.at(-1).correctedEvent.minute,3);
    a.deepEqual(await panel.locator('thead th').allTextContents(),['Tim','Main','M','S','K','GM','GK','SG','Poin']);
    await page.getByText('Logo tim',{exact:true}).click();
    await page.getByRole('button',{name:'Logo '+comp.teams[0].label,exact:true}).click();
    await page.locator('#mediaFile').setInputFiles(path.join(root,'assets/gasbola-icon-192.png'));
    await page.getByRole('button',{name:'Simpan gambar'}).click();
    await panel.locator('.gb-squad-badge img').first().waitFor();
    a.ok(jpeg.length>100);await page.reload();await panel.locator('img').first().waitFor();
    for(const width of [320,360,390,767,768,1280]){
      await page.setViewportSize({width,height:850});
      const rowGeometry=await page.evaluate(()=>{
        const rows=[...document.querySelectorAll('#screen .row')].filter(e=>e.querySelector(':scope > button[data-a=pitch]')&&e.getBoundingClientRect().width>0);
        const measure=(row)=>{const info=row.querySelector(':scope > div:first-child'),button=row.querySelector(':scope > button'),a=info.getBoundingClientRect(),b=button.getBoundingClientRect(),c=row.getBoundingClientRect();const range=document.createRange();range.selectNodeContents(info.querySelector('strong'));return {textWidth:a.width,buttonWidth:b.width,rowWidth:c.width,nonoverlap:b.top>=a.bottom-1||b.left>=a.right-1,lines:range.getClientRects().length}};
        const actual=rows.map(measure),sample=[];
        for(const cls of ['row','readiness-row']){const row=document.createElement('div');row.className=cls;row.innerHTML='<div><strong>Cuan Hoki Green</strong><p>7 pemain</p></div><button type="button">Formasi</button>';document.querySelector('#screen').append(row);sample.push(measure(row));row.remove()}
        return {actual,sample};
      });
      a.ok(rowGeometry.actual.length>=2,'Actual formation rows must be covered');
      for(const g of [...rowGeometry.actual,...rowGeometry.sample]){a.ok(g.nonoverlap,'Content and action overlap');a.ok(g.textWidth>=Math.min(100,g.rowWidth*.4),'Collapsed label');a.ok(g.lines<=3,'Excessive wrapping');if(width<768){a.ok(Math.abs(g.textWidth-g.rowWidth)<3,'Content must fill its own mobile row');a.ok(Math.abs(g.buttonWidth-g.textWidth)<3,'Button must fill its own mobile row')}}
      const geometry=await page.locator('.gb-match-primary').evaluate(el=>[...el.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect();return {w:r.width,h:r.height}}));
      a.equal(geometry.length,2);a.ok(geometry.every(x=>Math.abs(x.w-geometry[0].w)<1&&Math.abs(x.h-geometry[0].h)<1&&x.h>=44));a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await page.setViewportSize({width:360,height:850});await page.locator('.gb-match-primary [data-a=eventTeam]').first().click();
    const dialog=page.locator('dialog');await dialog.getByRole('heading',{name:/Catat Skor/}).waitFor();a.equal(await dialog.evaluate(el=>el.matches(':modal')),true);
    const sizes=await dialog.locator('.gb-modal-actions').evaluate(el=>[...el.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect();return [r.width,r.height]}));a.equal(sizes.length,2);a.ok(Math.abs(sizes[0][0]-sizes[1][0])<1&&Math.abs(sizes[0][1]-sizes[1][1])<1);
    await dialog.locator('[name=kind][value=SAVE]').check();a.equal(await dialog.locator('#assistField').isVisible(),false);a.equal(await dialog.getByRole('button',{name:'Simpan Save',exact:true}).count(),1);
    await dialog.getByRole('button',{name:'Batal',exact:true}).click();a.equal(f.events.length,1);
    await page.getByRole('button',{name:'Selesaikan',exact:true}).click();
    for(const box of await page.locator('[name=played]').all())await box.check();
    await page.locator('[name=motm]').selectOption(opponent.id);
    await page.locator('[name=keeper'+keeper.teamId+']').selectOption(keeper.id);
    await page.getByRole('button',{name:'Simpan',exact:true}).click();
    await page.getByRole('button',{name:/Riwayat/}).first().click();
    await panel.waitFor();a.deepEqual(await panel.locator('tbody tr').first().locator('td').allTextContents(),['1','1','0','0','1','0','1','3']);
    await page.getByRole('button',{name:'Pilih MOTM sesi'}).click();
    await page.locator('[name=memberId]').selectOption(keeper.id);await page.getByRole('button',{name:'Simpan',exact:true}).click();
    await page.getByRole('button',{name:'Ganti MOTM sesi'}).waitFor();
    a.equal(comp.sessionMotm[f.date],keeper.id);a.deepEqual(f.cleanSheets,[keeper.id]);
    a.ok(await page.locator('.row .gb-squad-badge img').count()>0);a.ok(await page.locator('.gb-fixture-score .gb-squad-badge img').count()>0);a.equal(await page.locator('.gb-fixture-score .score').first().isVisible(),true);
    if(process.env.GASBOLA_STANDINGS_SCREENSHOT){await panel.scrollIntoViewIfNeeded();await panel.locator('table').screenshot({path:process.env.GASBOLA_STANDINGS_SCREENSHOT})}
    const shareButton=page.locator('[data-a=shareMatch]').first();
    await shareButton.click();const platforms=page.locator('.gb-share-platforms');await platforms.waitFor();
    a.equal(await platforms.locator('a').count(),9);a.equal(await platforms.locator('a svg').count(),9);a.equal(await platforms.getByRole('link',{name:'WhatsApp',exact:true}).count(),1);
    a.ok(await platforms.locator('a').evaluateAll(links=>links.every(el=>getComputedStyle(el).backgroundColor==='rgba(0, 0, 0, 0)'&&getComputedStyle(el).borderTopWidth==='0px'&&el.getBoundingClientRect().width>=44)));
    await page.locator('#dialog').getByRole('button',{name:'Tutup',exact:true}).click();
    awardHistory=true;await page.reload();await page.getByRole('button',{name:/Riwayat/}).first().click();await panel.waitFor();
    const awards=page.getByRole('region',{name:'MOTM sesi'}),beforeAwards=JSON.stringify(state);
    a.equal(await awards.locator('.gb-award-row:visible').count(),3);
    a.equal(await awards.locator('time').first().getAttribute('datetime'),'2026-12-04');
    a.equal(await awards.locator('time[datetime="2026-11-30"]').count(),0);
    const awardNext=awards.getByRole('button',{name:'Halaman berikutnya'}),awardPrev=awards.getByRole('button',{name:'Halaman sebelumnya'});
    await awardNext.click();a.equal(await awards.locator('.gb-page-status').innerText(),'4–6 dari 10');
    await awardNext.click();await awardNext.click();a.equal(await awards.locator('.gb-award-row:visible').count(),1);a.ok(await awardNext.isDisabled());
    await awardPrev.click();a.equal(await awards.locator('.gb-award-row:visible').count(),3);
    for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:850});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));const geometry=await awards.locator('.gb-award-row:visible').evaluateAll(rows=>rows.map(row=>{const r=row.getBoundingClientRect(),info=row.firstElementChild.getBoundingClientRect(),b=row.querySelector('button').getBoundingClientRect();return {rowWidth:r.width,textWidth:info.width,buttonHeight:b.height,buttonRight:b.right,rowRight:r.right,buttonLeft:b.left,textRight:info.right}}));for(const g of geometry)a.ok(g.textWidth>=Math.min(90,g.rowWidth*.4)&&g.buttonLeft>=g.textRight-1&&g.buttonRight<=g.rowRight+1&&g.buttonHeight>=44,'MOTM geometry '+width+' '+JSON.stringify(g));a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'MOTM overflow '+width)}
    a.equal(JSON.stringify(state),beforeAwards);awardHistory=false;
    actor=player;await page.reload();await page.getByRole('button',{name:/Riwayat/}).first().click();await panel.waitFor();
    a.equal(await page.getByText('Logo tim',{exact:true}).count(),0);
    a.equal(await page.getByRole('button',{name:'Ganti MOTM sesi'}).count(),0);
    flags=false;actor=owner;await page.reload();await page.getByRole('button',{name:/Riwayat/}).first().click();await panel.waitFor();
    a.equal(await page.getByText('Logo tim',{exact:true}).count(),0);a.deepEqual(errors,[]);
    console.log('STANDINGS, SQUAD LOGO, KEEPER AND SESSION AWARDS PASS');
  }finally{await page.close()}
}

async function checkNestedPagination(browser, url, view) {
  const page = await browser.newPage({viewport:{width:390,height:850}});
  const template = view.seasons.find(season => season.leaguePlan);
  view.seasons = Array.from({length:9}, (_, i) => ({
    ...template, id:'season-'+i, name:'Season '+(i+1), open:false,
    leaguePlan:{...template.leaguePlan,count:12}
  }));
  let expanded = false;
  await page.addInitScript(() => sessionStorage.setItem('gb.auth.session.v1', JSON.stringify({token:'fixture',expiresAt:Date.now()+60000})));
  await page.route('https://script.google.com/macros/s/**', route => {
    const req=route.request().postDataJSON();
    if(req.action==='media.get'){a.equal(req.payload.kind,'PROFILE');a.equal(req.payload.subject,undefined);return route.fulfill({json:{ok:true,data:{jpeg:null}}});}
    a.equal(req.action,'pilot.view');
    return route.fulfill({json:{ok:true,data:{...view,features:{...view.features,expandedPlayingFormats:expanded}}}});
  });
  try {
    await page.goto(url+'/app.html#schedule');
    await page.getByRole('button',{name:'Buka liga',exact:true}).click();
    const list = page.locator('.card').filter({has:page.getByRole('heading',{name:'Liga internal & season',exact:true})})
      .locator(':scope > .gb-page-list');
    const outer = list.locator(':scope > .gb-pagination');
    const season = page.locator('.league-block').filter({has:page.getByRole('heading',{name:'Season 1',exact:true})});
    const inner = season.locator('.gb-pagination');
    const next = pager => pager.getByRole('button',{name:'Halaman berikutnya'});
    const previous = pager => pager.getByRole('button',{name:'Halaman sebelumnya'});
    const label = pager => pager.locator('.gb-page-status').innerText();
    a.equal(await label(outer),'1–8 dari 9');
    a.equal(await label(inner),'1–8 dari 12');
    await next(inner).click();
    a.equal(await label(inner),'9–12 dari 12');
    a.equal(await label(outer),'1–8 dari 9');
    await next(outer).click();
    a.equal(await label(outer),'9–9 dari 9');
    a.ok(await next(outer).isDisabled());
    a.equal(await page.locator('.league-block:visible').count(),1);
    await previous(outer).click();
    a.equal(await label(inner),'9–12 dari 12');
    a.ok(await next(inner).isDisabled());
    await previous(inner).click();
    a.equal(await label(inner),'1–8 dari 12');
    for (const choices of [['5','7','8','11'],['5','6','7','8','9','10','11']]) {
      await season.getByRole('button',{name:'Konfigurasi skuad & format'}).click();
      const formats = page.locator('[name=playersPerTeam]');
      a.equal(await formats.inputValue(),'7');
      a.deepEqual(await formats.locator('option').evaluateAll(xs=>xs.map(x=>x.value).sort((a,b)=>Number(a)-Number(b))),choices);
      await page.getByRole('button',{name:'Tutup',exact:true}).click();
      if (!expanded) {
        expanded = true;
        await page.reload();
        await page.getByRole('button',{name:'Buka liga',exact:true}).click();
      }
    }
    console.log('NESTED SEASON AND FIXTURE PAGINATION / FORMAT FLAGS PASS');
  } finally { await page.close(); }
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await chromium.launch();try{const url='http://127.0.0.1:'+server.address().port;for(const width of [320,390,768,1280]){const page=await b.newPage({viewport:{width,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('https://script.google.com/macros/s/**',r=>r.fulfill({json:{ok:false,error:'SESSION_INVALID'}}));await page.route('**/assets/supabase/preview-config.js*',r=>r.fulfill({contentType:'application/javascript',body:'window.GASBOLA_SUPABASE_PREVIEW={authEntry:false}'}));for(const path of ['/auth.html','/privacy.html','/ruang-pengelola-8e51c9a6d0f34b72.html','/app.html']){await page.goto(url+path);if(path==='/app.html'){await page.getByRole('link',{name:'Masuk dengan Google'}).waitFor();a.equal(await page.locator('.site-header #gbThemeToggle,.site-header #gbSidebarToggle').count(),0);a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));continue}const isAuth=path==='/auth.html';if(isAuth){a.equal(await page.locator('.site-header,nav').count(),0);a.equal(await page.locator('.gb-auth-method-future small').innerText(),'Belum tersedia');a.equal(await page.locator('.gb-auth-method-future button,.gb-auth-method-future input').count(),0)}await page.locator(isAuth?'.auth-theme-host #gbThemeToggle':'.site-header #gbThemeToggle').waitFor();const chrome=()=>page.evaluate(()=>{const h=document.querySelector('.site-header'),f=document.querySelector('.site-footer');return [h?getComputedStyle(h).backgroundColor:null,getComputedStyle(f).backgroundColor,document.documentElement.scrollWidth<=innerWidth]});a.deepEqual(await chrome(),[isAuth?null:'rgb(24, 24, 24)','rgb(24, 24, 24)',true]);await page.locator('#gbThemeToggle').click();a.deepEqual(await chrome(),[isAuth?null:'rgb(24, 24, 24)','rgb(24, 24, 24)',true]);a.deepEqual(await page.evaluate(()=>{const s=getComputedStyle(document.documentElement);return [s.getPropertyValue('--bg-obsidian').trim(),s.getPropertyValue('--bg-surface').trim(),s.getPropertyValue('--bg-elevated').trim(),getComputedStyle(document.body).backgroundColor]}),['#141414','#1e1e1e','#282828','rgb(20, 20, 20)']);await page.locator('#gbThemeToggle').click();a.equal(await page.locator('.site-footer .footer-brand img').getAttribute('src'),'assets/gasbola-logo-header.png');if(path==='/auth.html'){a.equal(await page.locator('#google .google-mark').count(),1);a.ok(await page.getByRole('button',{name:'Masuk dengan Google'}).isVisible())}}a.deepEqual(errors,[]);await page.close();console.log('SHARED SHELL PASS '+width)}
// Test two representative club states with identical role. All data here is synthetic, no production identifiers.
for(const demo of [false,true]){const s=P.empty();run(s,owner,'club.request',{name:'Sample Club',city:'Lubuklinggau',venue:'Pitch',sport:'FUTSAL'});const c=s.clubs[0];run(s,admin,'club.review',{clubId:c.id,approve:true});if(demo){for(let i=0;i<3;i++){const actor={uid:'F'+i,name:'Fixture '+i};run(s,actor,'club.join',{clubId:c.id});run(s,owner,'member.review',{clubId:c.id,memberId:s.members.at(-1).id,approve:true})}}const data=P.view(s,owner);data.demo=demo;const p=await b.newPage({viewport:{width:390,height:850}});await p.addInitScript(()=>sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'test-only',expiresAt:Date.now()+120000})));await p.route('https://script.google.com/macros/s/**',r=>r.fulfill({json:{ok:true,data}}));await p.goto(url+'/app.html');await p.getByRole('heading',{name:'Halo, Owner'}).waitFor();a.equal(await p.locator('.gb-command-setup progress').getAttribute('max'),'3');a.equal(await p.locator('.gb-command-setup').getByText('Rencana pembayaran',{exact:true}).count(),0);a.equal(await p.locator('.gb-command-steps>button').nth(1).innerText().then(x=>x.includes('Jadwal pertama')),true);a.equal(await p.locator('#screen>.gb-command-agenda').evaluate(e=>!!(e.compareDocumentPosition(document.querySelector('.gb-command-workspace'))&Node.DOCUMENT_POSITION_FOLLOWING)),true);await p.locator('#screen>.gb-command-agenda').getByRole('button',{name:'Buat jadwal',exact:true}).click();a.equal(await p.getByRole('heading',{name:'Buat jadwal pertandingan baru',exact:true}).count(),1);await p.getByRole('button',{name:'Tutup',exact:true}).click();a.equal(await p.locator('.gb-command-money').count(),1);a.match(await p.locator('.gb-command-money').innerText(),/Rp0/);a.match(await p.locator('.gb-command-money').innerText(),/Pembayaran online belum aktif/);a.equal(await p.locator('.gb-command-group').count(),3);a.match(await p.locator('.gb-command-intro').innerText(),/Sample Club/);a.equal(await p.getByRole('button',{name:'Lanjutkan persiapan',exact:true}).count(),1);a.equal(await p.locator('.gb-stage-stats>div').count(),3);a.equal(await p.locator('.gb-dashboard-identity h1').innerText(),'Halo, Owner');a.equal(await p.locator('.gb-dashboard-person>.avatar').count(),1);
 const pride=p.locator('.gb-pride-hero'),opportunities=p.locator('.gb-pride-opportunities');
 a.equal(await opportunities.locator('button').count(),4);a.match(await pride.innerText(),/CLUB MANAGEMENT/);a.match(await pride.innerText(),/Kelola tim, raih prestasi, dan kembangkan potensi revenue klub\./);a.match(await opportunities.innerText(),/Revenue & pengembangan/);a.match(await p.locator('.gb-command-intro').innerText(),/PROFIL KLUB/);a.doesNotMatch(await p.locator('#screen').innerText(),/markas kreator|markas klub|peluang usaha/i);a.match(await opportunities.innerText(),/Pembayaran online belum aktif/);
 for(const theme of ['light','dark'])for(const width of [320,390,768,1280]){
  await p.setViewportSize({width,height:850});await p.evaluate(t=>document.documentElement.dataset.theme=t,theme);
  const profileLabel=pride.getByRole('button',{name:'Lihat profil saya'}).locator('span');
  a.equal(await profileLabel.evaluate(el=>getComputedStyle(el).color),'rgb(18, 51, 35)');
  const styles=await pride.locator('.gb-pride-actions>button').evaluateAll(es=>es.map(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect(),rgb=x=>x.match(/[\d.]+/g).slice(0,3).map(Number),lum=x=>rgb(x).map(v=>v/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0),a=lum(s.color),b=lum(s.backgroundColor);return {contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),width:r.width,height:r.height}}));
  a.ok(styles.every(x=>x.contrast>=4.5&&x.height>=44&&x.width>0),JSON.stringify({theme,width,styles}));a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 await p.setViewportSize({width:390,height:850});await p.evaluate(()=>document.documentElement.dataset.theme='light');
 await opportunities.locator('[data-id=MABAR]').click();await p.locator('dialog').getByRole('heading',{name:/Open Mabar/i}).first().waitFor();a.equal(await p.locator('dialog .gb-business-step').count(),3);await p.getByRole('button',{name:'Tutup',exact:true}).click();
 await pride.getByRole('button',{name:'Lihat profil saya',exact:true}).click();a.equal(new URL(p.url()).hash,'#profile');await p.locator('#nav [data-tab=home]').click();
 console.log('CLUB PRIDE DASHBOARD PASS: CTA contrast >=4.5:1, responsive opportunities and direct authorized navigation');
 a.equal(await p.locator('.gb-dashboard-group .gb-dashboard-emblem svg').count(),3);a.equal(await p.getByRole('button',{name:'Program revenue',exact:true}).count(),1);a.equal(await p.getByRole('button',{name:'Peluang bisnis',exact:true}).count(),0);a.equal(await p.locator('.gb-command-group .gb-command-agenda').count(),0);a.equal(await p.locator('#screen>.gb-command-agenda').count(),1);a.equal(await p.locator('.gb-dashboard-links button[data-id=business]').evaluate(e=>getComputedStyle(e,'::after').content),'""');a.equal(await p.locator('.workspace-context>span:first-child').evaluate(e=>getComputedStyle(e,'::before').borderRadius),'50%');for(const width of [320,390,768,1280]){await p.setViewportSize({width,height:850});a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const boxes=await p.locator('.gb-dashboard-links>button').evaluateAll(es=>es.map(e=>({h:e.getBoundingClientRect().height,w:e.getBoundingClientRect().width})));a.ok(boxes.every(b=>b.h>=43.9&&b.w>0))}await p.setViewportSize({width:390,height:850});await p.getByRole('button',{name:'Pengaturan klub',exact:true}).click();await p.getByRole('button',{name:'Konfigurasi klub',exact:true}).click();a.equal(await p.locator('#form .gb-config-section').count(),3);const sw=p.locator('#form [name=waitlistEnabled]+[role=switch]');a.equal(await sw.count(),1);const previous=await p.locator('[name=waitlistEnabled]').inputValue();await sw.click();a.notEqual(await p.locator('[name=waitlistEnabled]').inputValue(),previous);a.equal(await sw.getAttribute('aria-checked'),String(previous!=='true'));const n=p.locator('#form [name=duration]');const prior=Number(await n.inputValue());await n.locator('..').getByRole('button',{name:/Tambah/}).click();a.equal(Number(await n.inputValue()),prior+1);a.equal(Number(await p.locator('.gb-duration-slider').inputValue()),prior+1);await p.getByRole('button',{name:'Tutup',exact:true}).click();await p.getByRole('navigation').getByRole('button',{name:'Dashboard',exact:true}).click();a.equal(await p.locator('.gb-creator-shortcuts').count(),0);a.equal(await p.locator('.gb-workspace-launcher').count(),0);const before=JSON.stringify(s);for(const w of [360,390,768,1280]){await p.setViewportSize({width:w,height:850});a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.locator('[data-a=pilotIntegration][data-id=qris]').click();await p.getByRole('heading',{name:'Menunggu Integrasi',exact:true}).waitFor();a.ok(await p.getByText('Tidak ada transaksi atau hasil AI yang dibuat dari tombol ini.',{exact:true}).isVisible());await p.locator('#dialog [data-a=closeIntegration]').click();a.equal(await p.locator('#dialog').evaluate(el=>el.open),false)}a.equal(JSON.stringify(s),before);await p.setViewportSize({width:390,height:850});a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.getByRole('button',{name:'Buka ruang pengurus',exact:true}).click();await p.getByRole('heading',{name:'Pusat operasional klub'}).waitFor();a.equal(await p.locator('.club-readiness .readiness-row').count(),6);a.equal(await p.locator('.owner-setup .setup-step').count(),4);await p.getByRole('button',{name:'Buat materi rekrutmen',exact:true}).click();const caption=await p.locator('#recruitCaption').inputValue();a.match(caption,/Sample Club/);a.ok(!caption.includes(c.inviteCode));a.equal(caption.includes('https://cuan74468-ux.github.io/gasbola/auth.html'),!demo);a.equal(await p.getByRole('link',{name:'Facebook (tautan)',exact:true}).count(),demo?0:1);a.equal(await p.getByRole('link',{name:'Buka Instagram',exact:true}).count(),demo?0:1);await p.getByRole('button',{name:'Tutup',exact:true}).click();await p.getByRole('button',{name:'Atur identitas',exact:true}).click();await p.getByRole('button',{name:'Pilih kota / kabupaten',exact:true}).click();await p.getByLabel('Provinsi',{exact:true}).selectOption('16');a.equal(await p.getByLabel('Kota / kabupaten',{exact:true}).locator('option').count(),18);await p.getByLabel('Kota / kabupaten',{exact:true}).selectOption('Kota Lubuk Linggau');a.equal(await p.locator('input[name=city]').inputValue(),'Kota Lubuk Linggau');await p.getByRole('button',{name:'Pilih lapangan',exact:true}).click();await p.getByLabel('Lapangan',{exact:true}).selectOption('Max Sport Center');a.equal(await p.locator('input[name=venue]').inputValue(),'Max Sport Center');await p.getByRole('button',{name:'Tutup',exact:true}).click();await p.getByRole('button',{name:'Rencanakan agenda',exact:true}).click();await p.getByRole('button',{name:'Internal Game',exact:true}).click();a.ok(await p.locator('input[name=date]').isVisible());await p.getByRole('button',{name:'Pilih lapangan',exact:true}).click();await p.getByLabel('Lapangan',{exact:true}).selectOption('Taman Olahraga Megang (TOM)');a.equal(await p.locator('input[name=venue]').inputValue(),'Taman Olahraga Megang (TOM)');await p.locator('input[name=venue]').fill('Custom pitch');a.equal(await p.locator('input[name=venue]').inputValue(),'Custom pitch');await p.getByRole('button',{name:'Tutup',exact:true}).click();await p.getByRole('button',{name:'Rencanakan liga',exact:true}).click();a.ok(await p.locator('input[name=cap]').isVisible());await p.getByRole('button',{name:'Tutup',exact:true}).click();for(const label of ['Buka anggota','Buka season','Buka agenda klub','Pusat pertandingan','Buka riwayat laga','Buka pembukuan'])a.equal(await p.getByRole('button',{name:label,exact:true}).count(),1);if(!demo)a.match(await p.locator('.club-readiness').innerText(),/1 anggota aktif/);await p.getByRole('button',{name:'Buka riwayat laga'}).click();a.equal(new URL(p.url()).hash,'#schedule');a.equal(await p.locator('[data-a=scheduleSection][data-id=history]').getAttribute('aria-pressed'),'true');for(const width of [768,1024,1440]){await p.setViewportSize({width,height:900});for(const label of ['Dashboard','Tim','Jadwal','Profil']){await p.getByRole('navigation',{name:'Navigasi utama'}).getByRole('button',{name:label,exact:true}).click();const g=await p.evaluate(()=>{const n=document.querySelector('#nav').getBoundingClientRect(),s=document.querySelector('#screen').getBoundingClientRect();return {overflow:document.documentElement.scrollWidth>innerWidth,side:n.right,left:s.left,width:s.width}});a.equal(g.overflow,false);a.ok(g.left>=g.side&&g.width>500)}}
await p.getByRole('navigation',{name:'Navigasi utama'}).getByRole('button',{name:'Dashboard',exact:true}).click();await p.getByRole('button',{name:'Buka ruang pengurus',exact:true}).click();await p.getByRole('heading',{name:'Pusat operasional klub'}).waitFor();a.equal(await p.locator('.club-readiness .readiness-row').count(),6);a.equal(new URL(p.url()).hash,'#team');a.equal(await p.locator('#dialog').evaluate(el=>el.open),false);await p.getByRole('button',{name:'Atur identitas',exact:true}).click();a.equal(await p.locator('#dialog').evaluate(el=>el.open),true);await p.getByRole('button',{name:'Tutup',exact:true}).click();a.equal(await p.locator('#dialog').evaluate(el=>el.open),false);
await p.close();console.log('OWNER CAPABILITY PARITY PASS '+demo)}
// A real-like empty roster must configure four squads and see six planned fixtures, even on an old backend.
{const s=P.empty();run(s,owner,'club.request',{name:'Test Club',city:'City',venue:'Pitch',sport:'MINI_SOCCER'});const c=s.clubs[0];run(s,admin,'club.review',{clubId:c.id,approve:true});const plan={venue:'Pitch',n:4,count:6,duration:13,days:[{date:'2026-12-04',time:'21:00'},{date:'2026-12-11',time:'21:00'}],format:'',legs:1};run(s,owner,'season.create',{clubId:c.id,name:'First Season',start:'2026-12-04',end:'2026-12-11',cap:28,leaguePlan:plan});run(s,owner,'season.join',{clubId:c.id,seasonId:s.seasons[0].id});run(s,owner,'season.close',{clubId:c.id,seasonId:s.seasons[0].id});run(s,owner,'season.create',{clubId:c.id,name:'Next Season',start:'2026-12-04',end:'2026-12-11',cap:24,leaguePlan:plan});const p=await b.newPage({viewport:{width:390,height:850}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>sessionStorage.setItem('gb.auth.session.v1',JSON.stringify({token:'test-only',expiresAt:Date.now()+120000})));let old=true;await p.route('https://script.google.com/macros/s/**',r=>{const req=r.request().postDataJSON();try{if(req.action==='pilot.mutate')run(s,owner,req.payload.action,req.payload);const data=P.view(s,owner);if(old){delete data.features.competitionPreparation;delete data.features.seasonLifecycle;}return r.fulfill({json:{ok:true,data}})}catch(e){return r.fulfill({json:{ok:false,error:e.message}})}});await p.goto(url+'/app.html#schedule');await p.getByRole('button',{name:'Buka liga',exact:true}).click();a.equal(await p.locator('.competition-preparation').count(),2);a.equal(await p.locator('.prep-fixture').count(),12);a.equal(await p.getByRole('button',{name:'Konfigurasi skuad & format'}).count(),0);old=false;await p.reload();await p.getByRole('button',{name:'Buka liga',exact:true}).click();const block=p.locator('.league-block').filter({has:p.getByRole('heading',{name:'Next Season',exact:true})});await block.getByRole('button',{name:'Konfigurasi skuad & format'}).click();await p.locator('[name=playersPerTeam]').selectOption('7');await p.locator('[name=label0]').fill('Merah FC');await p.getByRole('button',{name:'Simpan',exact:true}).click();await block.getByRole('rowheader',{name:'Merah FC',exact:true}).waitFor();a.equal(s.seasons[1].preparation.teams[0].label,'Merah FC');a.equal(s.comps.length,0);await p.reload();await p.getByRole('button',{name:'Buka liga',exact:true}).click();await p.locator('.league-block').filter({has:p.getByRole('heading',{name:'Next Season',exact:true})}).getByRole('rowheader',{name:'Merah FC',exact:true}).waitFor();a.equal(await p.locator('.prep-fixture').count(),12);// Layout regression: actual season and synthetic action groups share the production CSS.
for(const width of [360,390,768,1280]){
 await p.setViewportSize({width,height:850});
 const result=await block.evaluate(el=>{
  const real=el.querySelector('.actions:has(>.gb-trash)');
  if(!real)throw Error('Season delete control missing');
  const before=getComputedStyle(el).paddingRight,trash=real.querySelector('.gb-trash');
  const parent=trash.parentElement,afterNode=trash.nextSibling;trash.remove();const after=getComputedStyle(el).paddingRight;parent.insertBefore(trash,afterNode);
  const samples=[];
  for(const n of [1,2,3,4,5]){
   const card=document.createElement('section');card.className='card';const actions=document.createElement('div');actions.className='actions';card.append(actions);el.append(card);
   for(let i=0;i<n;i++){const b=document.createElement('button');b.textContent='Action '+i;actions.append(b)}
   const utility=document.createElement('button');utility.className='gb-trash';utility.textContent='X';actions.append(utility);
   const normal=[...actions.querySelectorAll('button:not(.gb-trash)')].map(b=>{const r=b.getBoundingClientRect();return {w:r.width,y:r.top}});
   const box=actions.getBoundingClientRect(),u=utility.getBoundingClientRect();
   samples.push({n,normal,w:box.width,utility:u.width,inside:u.right<=box.right+1,padding:getComputedStyle(card).paddingRight});card.remove();
  }
  return {before,after,samples};
 });
 a.equal(result.before,result.after);
 for(const g of result.samples){a.ok(Math.abs(g.utility-44)<1);a.ok(g.inside);if(g.n===1||width<768&&g.n%2){a.ok(g.normal.every(x=>Math.abs(x.w-g.w)<2));}if(width<768&&g.n%2===0){a.ok(Math.abs(g.normal[0].y-g.normal[1].y)<1);a.ok(Math.abs(g.normal[0].w-g.normal[1].w)<1)}}
 a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}
await p.setViewportSize({width:390,height:850});const beforeRehearsal=JSON.stringify(s);const draft=block.locator('.prep-fixture').first();a.equal(await draft.locator('.gb-fixture-score').count(),1);a.equal(await block.locator('.competition-preparation').evaluate(e=>getComputedStyle(e).borderTopWidth),'0px');a.equal(await draft.getByRole('button',{name:'Simulasi aktivitas',exact:true}).count(),0);await block.locator('.gb-optional-rehearsal summary').click();await block.locator('.gb-optional-rehearsal').getByRole('button',{name:'Simulasi aktivitas',exact:true}).click();await p.locator('#gbLabAssist').selectOption('2');await p.getByRole('button',{name:'Catat aktivitas simulasi',exact:true}).click();a.equal(await p.locator('#gbLabScoreA').innerText(),'1');await p.locator('#gbLabKind').selectOption('OWN_GOAL');await p.getByRole('button',{name:'Catat aktivitas simulasi',exact:true}).click();a.equal(await p.locator('#gbLabScoreB').innerText(),'1');await p.getByRole('button',{name:'Akhiri simulasi',exact:true}).click();a.equal(JSON.stringify(s),beforeRehearsal);await p.getByRole('button',{name:'Tutup',exact:true}).click();const first=p.locator('.league-block').filter({has:p.getByRole('heading',{name:'First Season',exact:true})});await first.getByRole('button',{name:'Hapus season',exact:true}).click();await p.getByRole('button',{name:'Batal',exact:true}).click();a.equal(s.seasons[0].archivedAt,undefined);await first.getByRole('button',{name:'Hapus season',exact:true}).click();await p.locator('[name=reason]').fill('Archive old plan');await p.getByRole('button',{name:'Ya, hapus',exact:true}).click();await p.getByRole('heading',{name:'Arsip season',exact:true}).waitFor();a.equal(s.seasons[0].entries.length,1);a.ok(s.seasons[0].archivedAt);a.equal(await first.count(),0);await p.getByRole('button',{name:'Pulihkan season',exact:true}).click();await p.locator('[name=reason]').fill('Restore old plan');await p.getByRole('button',{name:'Simpan',exact:true}).click();await first.getByRole('button',{name:'Hapus jadwal liga',exact:true}).waitFor();await first.getByRole('button',{name:'Hapus jadwal liga',exact:true}).click();await p.locator('[name=reason]').fill('Replace plan');await p.getByRole('button',{name:'Ya, hapus',exact:true}).click();await first.getByText('Kalender liga belum ditetapkan.',{exact:true}).waitFor();a.equal(s.seasons[0].entries.length,1);a.equal(s.seasons[0].leaguePlan,undefined);a.equal(s.seasons[1].open,true);a.equal(s.comps.length,0);for(let j=0;j<10;j++){const a2={uid:'PAGE'+j,name:'Page Player '+String(j).padStart(2,'0')};run(s,a2,'club.join',{clubId:c.id});run(s,owner,'member.review',{clubId:c.id,memberId:s.members.at(-1).id,approve:true})}a.equal(P.view(s,owner).members.length,11);await p.goto(url+'/app.html#team');await p.reload();await p.getByRole('button',{name:'Anggota',exact:true}).click();const pages=p.locator('#memberRows .gb-page-list');await pages.waitFor();a.equal(await pages.locator('.gb-page-item:visible').count(),8);await pages.getByRole('button',{name:'Halaman berikutnya'}).click();a.equal(await pages.locator('.gb-page-item:visible').count(),3);a.equal(await pages.getByRole('button',{name:'Halaman berikutnya'}).isDisabled(),true);await pages.getByRole('button',{name:'Halaman sebelumnya'}).click();a.equal(await pages.locator('.gb-page-item:visible').count(),8);await p.locator('#memberSearch').fill('Page Player 09');a.equal(await p.locator('#memberRows .row').count(),1);a.deepEqual(errors,[]);await p.close();console.log('DRAFT BEFORE RECRUITMENT / PERSISTENCE PASS');console.log('REAL-LIKE OWNER SEASON LIFECYCLE PASS');console.log('MEMBER PAGINATION AND SEARCH PASS');await checkNestedPagination(b,url,P.view(s,owner));await checkPersistentClubRoster(b,url);await checkOfficialMatchEntry(b,url);await checkMatchdayResults(b,url);await checkExternalResults(b,url);await checkCreatorFoundation(b,url);await checkNewCreator(b,url);await checkAccountLoading(b,url);await checkWorkspaceVisualAlignment(b,url);await checkRevenueCatalogue(b,url);await checkPersistentDocuments(b,url);await checkPrivateCreativeLibrary(b,url)}
const p=await b.newPage();await p.addInitScript(()=>sessionStorage.setItem('gb.auth.pending.v1',JSON.stringify({state:'test-state',at:Date.now(),verifier:'test-verifier'})));let exchanges=0;await p.route('https://script.google.com/macros/s/**',r=>{exchanges++;return r.fulfill({json:{ok:true,data:{token:'test-session',expiresAt:Date.now()+60000,account:{name:'Test Player',email:'player@example.test'}}}})});await p.route('**/assets/supabase/preview-config.js*',r=>r.fulfill({contentType:'application/javascript',body:'window.GASBOLA_SUPABASE_PREVIEW={authEntry:false}'}));await p.goto(url+'/auth.html?code=test&state=wrong');await p.getByText('Permintaan masuk tidak cocok. Coba lagi.',{exact:true}).waitFor();a.equal(exchanges,0);a.equal(await p.locator('#google .google-mark').count(),1);a.equal(new URL(p.url()).search,'');await p.goto(url+'/auth.html?code=test&state=test-state');await p.getByRole('heading',{name:'Test Player',exact:true}).waitFor();a.equal(exchanges,1);a.equal(await p.getByRole('link',{name:'Buka GASBOLA'}).getAttribute('href'),'app.html');a.equal(new URL(p.url()).search,'');await p.close();console.log('LOGIN STATE AND CALLBACK PASS')
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});