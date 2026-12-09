'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');

const base = 'http://localhost:4177';
const root = path.resolve(__dirname, '..');
const clubs = [
  {id: '1234abcd-1111-4000-8000-000000000001', name: 'Klub Contoh Utara'},
  {id: 'abcd1234-2222-4000-8000-000000000002', name: 'Klub Contoh Selatan'},
  {id: 'abcd1234-3333-4000-8000-000000000003', name: 'Klub Contoh Timur'}
].map(c => ({...c, status: 'APPROVED', sport: 'FUTSAL', city: 'Kota Contoh', venue: 'Lapangan Contoh', count: 1}));

function fixture() {
  const members = clubs.slice(0, 2).map((c, i) => ({
    id: 'member-' + i, clubId: c.id, uid: 'player', name: 'Raka Contoh', position: ['GK','FW'][i],
    jersey: [12,9][i], role: 'MEMBER', status: 'APPROVED', clubStatus: 'APPROVED'
  }));
  const comps = members.map((member, i) => {
    const events = [{memberId: member.id, kind: i ? 'GOAL' : 'SAVE'}, {memberId: 'other', kind: 'GOAL', assistId: i ? member.id : null}];
    const f = {status: 'FINISHED', played: [member.id], events, motm: i ? member.id : 'other'};
    return {clubId: member.clubId, teams: [], fixtures: [f, {...f, status: 'SCHEDULED'}]};
  });
  return {
    profile: {name: 'Raka Contoh', city: 'Kota Contoh', position: 'MF', jersey: 8},
    clubs: clubs.slice(0, 2).map(c => ({...c, inviteCode: 'PRIVATE-CODE'})), directory: clubs,
    myMemberships: members, members, comps, requests: [], reviewClubs: [], days: [], seasons: [],
    cycles: [], dues: [], cash: [], attendance: [], features: {clubPlayerIdentity: true, media: true}
  };
}

(async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({viewport: {width: 360, height: 800}, permissions: ['clipboard-read','clipboard-write']});
    const page = await ctx.newPage();
    await page.clock.setFixedTime(new Date('2026-12-02T04:00:00Z'));
    const data = fixture(), operations = [], errors = [];
    let photo = null, waitForPhoto;
    page.on('pageerror', err => errors.push(err.message));
    await ctx.addInitScript(()=>{
      Object.defineProperty(navigator,'canShare',{value:d=>d.files?.length===1});
      Object.defineProperty(navigator,'share',{value:async d=>{ window.sentFile={name:d.files[0].name,type:d.files[0].type,size:d.files[0].size}; }});
    });
    await ctx.addInitScript(() => sessionStorage.setItem('gb.auth.session.v1', JSON.stringify({token: 'fixture', expiresAt: Date.now() + 600000})));
    await ctx.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin === base) {
        const pathname = path.resolve(root, '.' + url.pathname);
        assert.ok(pathname.startsWith(root + path.sep));
        return route.fulfill({path: pathname});
      }
      assert.equal(url.origin, 'https://script.google.com');
      const {action, payload} = route.request().postDataJSON();
      operations.push(action);
      assert.ok(['pilot.view','media.get'].includes(action));
      if (action === 'media.get' && payload.kind === 'PROFILE' && waitForPhoto) await waitForPhoto;
      const result = action === 'pilot.view' ? data : {jpeg: payload.kind === 'PROFILE' ? photo : null};
      await route.fulfill({json: {ok: true, data: result}, headers: {'Access-Control-Allow-Origin': '*'}});
    });
    const button = (name, parent = page) => parent.getByRole('button', {name, exact: true});
    const nav = name => button(name, page.getByRole('navigation')).click();
    const close = () => button('Tutup').click();
    const image = page.locator('img.player-poster');
    await page.goto(base + '/app.html');
    await button('Cari tim').click();
    const query = page.locator('#directorySearch'), rows = page.locator('#directoryRows .row');
    for (const input of ['#1234AbCd', '1234abcd', clubs[0].id, 'Utara']) {
      await query.fill(input);
      assert.equal(await rows.count(), 1);
      assert.match(await rows.innerText(), /Utara/);
    }
    await button('Salin ID tim', rows.first()).click();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '#1234ABCD');
    await query.fill('#abcd1234');
    assert.equal(await rows.count(), 2);
    await button('Salin ID tim', rows.last()).click();
    const fullCode = await page.evaluate(() => navigator.clipboard.readText());
    assert.equal(fullCode, '#' + clubs[2].id.replace(/-/g, '').toUpperCase());
    await query.fill(fullCode);
    assert.equal(await rows.count(), 1);
    assert.equal(await button('Gabung', rows.first()).count(), 1);
    await query.fill('PRIVATE-CODE');
    assert.equal(await rows.count(), 0);
    await close();

    await nav('Tim');
    // Profile shows no raw ID. Only the copy action exposes it on demand.
    assert.doesNotMatch(await page.locator('.gb-club-profile').innerText(), /#1234ABCD|Pusat Klub Saya|Pilih klub/);
    await button('Salin ID',page.locator('.gb-club-hub-heading')).click();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '#1234ABCD');
    const picker=page.locator('.gb-club-switch-card select#activeClub');
    assert.equal(await picker.count(),1);
    await picker.selectOption(clubs[1].id);
    assert.match(await page.locator('.gb-club-switch-card h1').innerText(), /Selatan/);
    await button('Salin ID',page.locator('.gb-club-hub-heading')).click();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '#'+(clubs.some(x=>x.id!==clubs[1].id&&x.id.replace(/-/g,'').toUpperCase().startsWith(clubs[1].id.replace(/-/g,'').toUpperCase().slice(0,8)))?clubs[1].id.replace(/-/g,'').toUpperCase():clubs[1].id.replace(/-/g,'').toUpperCase().slice(0,8)));
    await picker.selectOption(clubs[0].id);
    await button('Salin ID',page.locator('.gb-club-hub-heading')).click();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '#1234ABCD');
    const identity=page.locator('[data-club-panel=identity]');
    assert.equal(await identity.getAttribute('open'),null);
    await identity.locator('summary').click();
    await button('Poster pemain',identity).click();
    await image.waitFor();
    assert.match(await image.getAttribute('alt'), /GK · #12 · Kota Contoh · Klub Contoh Utara · Main 1 · Gol 0 · Assist 0 · Save 1 · Own goal 0 · MOTM 0/);
    assert.deepEqual(await image.evaluate(async img => {
      await img.decode();
      return [img.naturalWidth, img.naturalHeight, document.documentElement.scrollWidth <= innerWidth, img.getBoundingClientRect().width <= innerWidth];
    }), [1080, 1350, true, true]);
    const link = page.getByRole('link', {name: 'Unduh JPG HD'});
    const [dl] = await Promise.all([page.waitForEvent('download'), link.click()]);
    assert.equal(dl.suggestedFilename(), 'gasbola-poster-raka-contoh.jpg');
    const file = await fs.readFile(await dl.path());
    assert.deepEqual([...file.subarray(0, 3)], [255,216,255]);
    assert.equal((await image.getAttribute('src')).split(',')[1], file.toString('base64'));
    await close();
    await nav('Profil');
    await page.locator('#statClub').selectOption(clubs[1].id);
    await page.getByRole('heading',{name:'Biodata pemain',exact:true}).waitFor();
    await page.getByRole('heading',{name:'Performa karier',exact:true}).waitFor();
    assert.equal(await page.locator('.football-section .football-stats strong').first().innerText(),'1');
    assert.ok((await page.locator('.football-bio').first().innerText()).includes('Klub Contoh Selatan'));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await button('Unduh poster karier').click();
    await image.waitFor();
    assert.match(await image.getAttribute('alt'), /FW · #9 · Kota Contoh · Klub Contoh Selatan · Main 1 · Gol 1 · Assist 1 · Save 0 · Own goal 0 · MOTM 1/);
    await close();

    // A delayed photo from a dismissed preview must leave the current dialog alone.
    photo = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = 'red'; g.fillRect(0, 0, 256, 256);
      return c.toDataURL('image/jpeg').split(',')[1];
    });
    let release;
    waitForPhoto = new Promise(resolve => { release = resolve; });
    await page.reload();
    await nav('Profil'); await page.locator('#statClub').selectOption(''); await button('Unduh poster karier').click();
    await page.locator('#posterStatus').waitFor();
    assert.equal(await page.locator('#editionImage input[type=file]').isEnabled(),true);
    await close();
    await nav('Dashboard');await button('Cari tim').click();
    release();
    await page.locator('#navProfilePhoto img').waitFor({state:'attached'});
    assert.equal(await image.count(), 0);
    await close();
    await nav('Profil');await button('Unduh poster karier').click();
    await image.waitFor();
    assert.match(await image.getAttribute('alt'), /MF · #8 · Kota Contoh · Semua klub · 2 klub aktif · Main 2 · Gol 1 · Assist 1 · Save 1/);
    const rgb = await image.evaluate(async img => {
      await img.decode();
      const c = document.createElement('canvas');
      const g = c.getContext('2d');
      g.drawImage(img, 540, 432, 1, 1, 0, 0, 1, 1);
      return [...g.getImageData(0,0,1,1).data];
    });
    assert.ok(rgb[0] > 245 && rgb[1] < 8 && rgb[2] < 8);
    await close();
    const acceptPhoto=page.locator('#editionImage input[type=file]');
    await button('Buletin saya').click();
    await page.locator('#editionNews').getByText('Belum ada pertandingan selesai pada edisi ini.').waitFor();
    await image.waitFor();
    assert.ok((await image.getAttribute('alt')).includes('Main 0'));for(const width of [360,768,1366]){await page.setViewportSize({width,height:900});const shape=await image.evaluate(e=>{const b=e.getBoundingClientRect();return [b.width/b.height,document.documentElement.scrollWidth<=innerWidth]});assert.ok(Math.abs(shape[0]-.8)<.02);assert.equal(shape[1],true)}await page.setViewportSize({width:360,height:900});
    const portraitBuffer=Buffer.from(await page.evaluate(()=>{const c=document.createElement('canvas');c.width=160;c.height=300;const g=c.getContext('2d');g.fillStyle='#d22';g.fillRect(0,0,160,300);g.fillStyle='#29e';g.fillRect(0,0,80,120);return c.toDataURL('image/jpeg').split(',')[1]}),'base64');
    await acceptPhoto.setInputFiles({name:'pose.jpg',mimeType:'image/jpeg',buffer:portraitBuffer});
    await button('Lepas foto pilihan').waitFor();
    const full=await image.getAttribute('src');
    await page.locator('.gb-preview-scale').selectOption('75');
    assert.equal(await page.locator('.gb-studio-art').evaluate(x=>x.style.getPropertyValue('--gb-preview-scale')),'75%');
    await page.locator('.gb-preview-scale').selectOption('100');
    await page.locator('#editionImage .bulletin-editor select').selectOption('fill');
    await page.waitForFunction(old=>document.querySelector('.player-poster').src!==old,full);const beforeAdjust=await image.getAttribute('src');await page.getByRole('slider',{name:'Zoom foto'}).fill('160');await page.waitForFunction(old=>document.querySelector('.player-poster').src!==old,beforeAdjust);await button('Urungkan foto').click();await page.waitForFunction(old=>document.querySelector('.player-poster').src===old,beforeAdjust);await button('Ulangi foto').click();await page.waitForFunction(old=>document.querySelector('.player-poster').src!==old,beforeAdjust);await page.getByRole('button',{name:'Putar 90°',exact:true}).click();await link.waitFor();await page.getByRole('button',{name:'Reset posisi',exact:true}).click();await link.waitFor();await page.getByRole('button',{name:'Caption & publikasi',exact:true}).click();assert.equal(await page.locator('.gb-production-photo').isVisible(),false);await page.locator('.gb-studio-caption').fill('Karya pemain contoh');assert.equal(await page.locator('.gb-studio-caption').inputValue(),'Karya pemain contoh');assert.equal(await page.locator('#screen .player-stage .avatar img').getAttribute('src'),'data:image/jpeg;base64,'+photo);
    await acceptPhoto.setInputFiles({name:'rusak.jpg',mimeType:'image/jpeg',buffer:Buffer.from('rusak')});
    await page.getByText('Isi berkas tidak terbaca sebagai foto.').waitFor();
    assert.equal(await link.isVisible(),true);
    await close();
    await button('Unduh poster karier').click();
    await button('Lepas foto pilihan').click();
    await button('Lepas foto pilihan').waitFor({state:'hidden'});
    await close();
    // Two clubs share the same account; each bulletin uses only its active club projection.
    data.comps.forEach((comp,i)=>{
      comp.name='Liga contoh '+i;
      comp.teams=[{id:'T1',label:'Tim Alfa '+i,players:[data.myMemberships[i]]},{id:'T2',label:'Tim Beta '+i,players:[]}];
      comp.fixtures.forEach((f,j)=>Object.assign(f,{date:j?'2026-12-04':(i?'2026-12-01':'2026-11-29'),time:'19:00',home:'T1',away:'T2'}));
    });
    await page.reload();
    await nav('Tim'); await button('Buka buletin klub').click();
    await image.waitFor();
    assert.ok((await image.getAttribute('alt')).includes('Klub Contoh Utara'));
    assert.equal(await button('Lepas foto pilihan').isVisible(),false);
    await page.locator('#editionWeek').selectOption('2026-11-23');
    await page.locator('#editionNews').getByText(/Tim Alfa 0/).waitFor();
    assert.equal((await page.locator('#editionNews').innerText()).includes('Tim Alfa 1'),false);
    await image.waitFor();
    assert.equal(await page.evaluate(()=>window.sentFile),undefined);
    await page.getByRole('button',{name:'Caption & publikasi',exact:true}).click();await button('Bagikan JPG').click();
    const shared=await page.evaluate(()=>window.sentFile);
    assert.equal(shared.type,'image/jpeg');assert.ok(shared.size>3000);
    const [weeklyDownload]=await Promise.all([page.waitForEvent('download'),link.click()]);
    assert.equal(weeklyDownload.suggestedFilename(),'gasbola-buletin-klub-contoh-utara-2026-11-23.jpg');
    assert.equal(weeklyDownload.suggestedFilename(),shared.name);
    await close();await page.locator('#activeClub').selectOption(clubs[1].id);
    await page.locator('[data-club-panel=squad]>summary').click();await page.locator('.gb-squad-composition').waitFor();
    await button('Anggota').click();
    await button('Profil pemain',page.locator('#memberRows')).first().click();
    await page.getByRole('heading',{name:'Performa di klub',exact:true}).waitFor();
    await close(); await button('Ringkasan').click();
    await button('Buka buletin klub').click();
    await image.waitFor();
    assert.ok((await image.getAttribute('alt')).includes('Klub Contoh Selatan'));
    assert.ok((await page.locator('#editionNews').innerText()).includes('Tim Alfa 1'));
    assert.ok(!(await page.locator('#editionNews').innerText()).includes('Tim Alfa 0'));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await close();
    await nav('Profil');
    await page.locator('#statClub').selectOption(clubs[1].id);
    await button('Bagikan statistik').click();
    await page.getByRole('heading',{name:'Player Attributes',exact:true}).waitFor();
    await image.waitFor();
    assert.match(await image.getAttribute('alt'), /Klub Contoh Selatan/);
    assert.match(await image.getAttribute('alt'), /Cetak gol 100%/);
    assert.match(await image.getAttribute('alt'), /Beri assist 100%/);
    assert.ok(!(await image.getAttribute('alt')).includes('Klub Contoh Utara'));
    assert.equal(await page.locator('.attribute-details dl div').count(),6);
    assert.deepEqual(await image.evaluate(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]}),[1080,1350]);
    const [attrDownload]=await Promise.all([page.waitForEvent('download'),link.click()]);
    assert.equal(attrDownload.suggestedFilename(),'gasbola-atribut-raka-contoh.jpg');
    await page.getByRole('button',{name:'Caption & publikasi',exact:true}).click();await button('Bagikan JPG').click();
    assert.equal(await page.evaluate(()=>window.sentFile.name),attrDownload.suggestedFilename());await button('Edit desain multilayer').click();const contextual=page.locator('.gb-contextual-design');await contextual.locator('canvas').waitFor();assert.ok(await contextual.locator('[data-layer]').count()>5);await button('Kembali ke desain cepat').click();assert.equal(await image.isVisible(),true);
    await button('Bagikan sebagai teks').click();
    assert.match(await page.locator('#shareText').inputValue(),/Gol: 1/);
    await close();
    // Multilayer editor uses the same real-like account path and never mutates the backend.
    await button('Buka Creative Studio').click();
    const studio=page.locator('#gbCreativeDesign');await studio.locator('canvas').waitFor();
    assert.equal(await studio.getAttribute('data-editor-mode'),'simple');
    assert.equal(await studio.locator('[data-do=rect]').isVisible(),false);
    await studio.locator('[data-mode-toggle]').click();assert.equal(await studio.locator('[data-do=rect]').isVisible(),true);
    await studio.locator('[data-mode-toggle]').click();assert.equal(await studio.locator('[data-do=rect]').isVisible(),false);
    for(const theme of ['light','dark']){
      await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
      const metrics=await studio.evaluate(root=>{
        const rgb=s=>(s.match(/[\d.]+/g)||[]).slice(0,3).map(Number),L=s=>rgb(s).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0),ratio=(a,b)=>(Math.max(L(a),L(b))+.05)/(Math.min(L(a),L(b))+.05);
        const stage=root.querySelector('.gb-layer-stage'),bar=root.querySelector('.gb-layer-stagebar'),select=bar.querySelector('select'),panel=root.querySelector('.gb-layer-inspector'),style=e=>getComputedStyle(e);
        return {stage:ratio(style(bar).color,style(stage).backgroundColor),select:ratio(style(select).color,style(select).backgroundColor),panel:ratio(style(panel).color,style(panel).backgroundColor),overflow:document.documentElement.scrollWidth>innerWidth+1};
      });
      assert.ok(metrics.stage>=4.5&&metrics.select>=4.5&&metrics.panel>=4.5,JSON.stringify(metrics));assert.equal(metrics.overflow,false);
    }
    await page.evaluate(()=>document.documentElement.dataset.theme='light');
    assert.deepEqual(await studio.locator('canvas').evaluate(c=>[c.width,c.height]),[1080,1350]);
    assert.equal(await studio.locator('.gb-layer-sidebar').isVisible(),false);assert.equal(await studio.locator('.gb-layer-inspector').isVisible(),false);assert.equal(await studio.locator('.gb-layer-quick').isVisible(),true);
    await studio.locator('[data-mode-toggle]').click();assert.equal(await studio.locator('.gb-layer-sidebar').isVisible(),true);assert.equal(await studio.locator('.gb-layer-inspector').isVisible(),true);
    const count=await studio.locator('[data-layer]').count();
    await studio.locator('[data-do=text]').click();
    assert.equal(await studio.locator('[data-layer]').count(),count+1);
    assert.equal(await studio.getAttribute('data-unsaved'),'true');
    page.once('dialog',d=>d.dismiss());await studio.locator('[data-field=template]').selectOption('club');assert.equal(await studio.locator('[data-field=template]').inputValue(),'player');
    page.once('dialog',d=>d.dismiss());await page.locator('#close').click();assert.equal(await studio.isVisible(),true);
    await studio.locator('[data-prop=text]').fill('Judul contoh');
    await studio.locator('[data-prop=text]').blur();
    await studio.locator('[data-do=undo]').click();
    assert.equal(await studio.locator('[data-prop=text]').inputValue(),'Teks baru');
    await studio.locator('[data-do=redo]').click();
    assert.equal(await studio.locator('[data-prop=text]').inputValue(),'Judul contoh');
    await studio.locator('[data-field=ratio]').selectOption('1:1');
    assert.deepEqual(await studio.locator('canvas').evaluate(c=>[c.width,c.height]),[1080,1080]);
    const [projectDownload]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-do=save]').click()]);
    assert.equal(projectDownload.suggestedFilename(),'gasbola-klub-contoh-selatan-player.json');
    assert.equal(await studio.getAttribute('data-unsaved'),'false');
    const [pngDownload]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-do=png]').click()]);
    assert.equal(pngDownload.suggestedFilename(),'gasbola-klub-contoh-selatan-player.png');
    await close();
    // Poster generation is read-only and must not depend on identity-edit capability.
    data.features.clubPlayerIdentity=false;
    await page.reload();
    await nav('Tim');
    await page.locator('#activeClub').selectOption(clubs[0].id);
    const readOnlyIdentity=page.locator('[data-club-panel=identity]');
    await readOnlyIdentity.locator('summary').click();
    assert.equal(await button('Identitas di klub',readOnlyIdentity).count(),0);
    await button('Poster pemain',readOnlyIdentity).click();
    await image.waitFor();
    assert.ok((await image.getAttribute('alt')).includes('Klub Contoh Utara'));
    await close();
    assert.deepEqual(errors, []);
    assert.equal(operations.includes('pilot.mutate'), false);
    console.log('Team ID lookup, copy, scoped player posters, JPEG download and read-only flow PASS');
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
