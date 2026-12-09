'use strict';
const {chromium}=require('playwright'),a=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..');
(async()=>{const browser=await chromium.launch();try{
 for(const width of [360,1280]){
  const page=await browser.newPage({viewport:{width,height:820}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><body class="brand-app"><dialog id="dialog" open style="position:static;width:95%;max-width:100%;box-sizing:border-box"><div id="editor"></div></dialog></body></html>'}));
  await page.goto('http://localhost:4317/');
  await page.addStyleTag({path:path.join(root,'assets/brand/creative-studio.css')});
  await page.addScriptTag({path:path.join(root,'assets/brand/creative-studio.js')});
  await page.addScriptTag({path:path.join(root,'assets/brand/creative-project-library.js')});
  await page.evaluate(()=>{
   const projects=new Map(),files=new Map(),calls=[];let seq=1;const uuid=()=> '75100000-0000-4000-8000-'+String(seq++).padStart(12,'0'),clone=v=>JSON.parse(JSON.stringify(v));
   const invoke=async x=>{calls.push(x.op);const p=projects.get(x.id);if(x.op==='LIST')return {contract:'GASBOLA_CREATIVE_PROJECT_V1',projects:[...projects.values()].map(({id,title,revision})=>({id,title,revision}))};if(x.op==='GET')return clone(p);if(x.op==='DOWNLOAD')return files.get(x.assetId);if(x.op==='UPLOAD'){files.set(x.assetId,x.blob);return true}if(x.op==='REMOVE'){files.delete(x.assetId);return true}if(x.op==='SAVE'&&!p){const n={contract:'GASBOLA_CREATIVE_PROJECT_V1',id:x.id,clubId:null,title:x.title,revision:1,document:clone(x.document),assets:[],publicationEnabled:false};projects.set(x.id,n);return clone(n)}if(x.revision!==p.revision)throw Error('40001');if(x.op==='DELETE'){projects.delete(x.id);return {contract:'GASBOLA_CREATIVE_PROJECT_V1',id:x.id,deleted:true}}p.revision++;if(x.op==='SAVE'){p.title=x.title;p.document=clone(x.document)}if(x.op==='RESERVE')p.assets.push({id:x.assetId,retired:false,path:x.id+'/'+x.assetId+'.png'});if(x.op==='RETIRE')p.assets.find(a=>a.id===x.assetId).retired=true;if(x.op==='RELEASE')p.assets=p.assets.filter(a=>a.id!==x.assetId);return clone(p)};
   const editor=document.querySelector('#editor'),mount=(demo=false)=>{const library=GBCreativeProjectLibrary.create({invoke,validate:GBCreativeStudio.validate,randomUUID:uuid});return GBCreativeStudio.mount(editor,{context:{club:'Studio test',demo},library})};
   window.fixture={projects,files,calls,mount};window.editorApi=mount();
  });
  const editor=page.locator('#editor'),cloud=editor.locator('.gb-layer-cloud'),status=cloud.locator('[role=status]'),button=n=>cloud.getByRole('button',{name:n,exact:true}),name=cloud.getByLabel('Nama proyek'),select=cloud.getByLabel('Proyek tersimpan');
  const quick=editor.locator('[data-quick-fields] textarea').first(),oldText=await quick.inputValue();await quick.fill('IDENTITAS BARU');a.equal(await editor.getAttribute('data-unsaved'),'true');await editor.locator('[data-do=undo]').click();a.equal(await quick.inputValue(),oldText);await editor.locator('[data-do=redo]').click();a.equal(await quick.inputValue(),'IDENTITAS BARU');await editor.locator('[data-mode-toggle]').click();a.equal(await editor.locator('.gb-layer-quick').isVisible(),false);await editor.locator('[data-mode-toggle]').click();a.equal(await editor.locator('.gb-layer-quick').isVisible(),true);
  await name.fill('Matchday fixture');
  await page.evaluate(async()=>{const c=document.createElement('canvas');c.width=1000;c.height=1000;const ctx=c.getContext('2d'),pixels=ctx.createImageData(1000,1000);let seed=12345;for(let i=0;i<pixels.data.length;i+=4){for(let j=0;j<3;j++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;pixels.data[i+j]=seed>>>24}pixels.data[i+3]=255}ctx.putImageData(pixels,0,0);const blob=await new Promise(r=>c.toBlob(r,'image/png'));await window.editorApi.insertImage(new File([blob],'fixture.png',{type:'image/png'}))});
  a.equal(await editor.getAttribute('data-unsaved'),'true');await button('Simpan proyek baru').click();await status.getByText(/Tersimpan dan terverifikasi/).waitFor();a.equal(await editor.getAttribute('data-unsaved'),'false');
  const id=await select.inputValue();a.ok(id);a.equal(await page.evaluate(()=>fixture.files.size),1);a.ok(await page.evaluate(()=>[...fixture.files.values()].every(b=>b.size<=524288)));
  // New editor mount is equivalent to a new client session in this fixture.
  await page.evaluate(()=>{window.editorApi=fixture.mount()});await button('Muat daftar').click();await select.selectOption(id);await button('Buka proyek').click();await status.getByText(/Proyek dibuka/).waitFor();a.equal(await name.inputValue(),'Matchday fixture');a.equal(await editor.locator('[data-layer]').filter({hasText:'Visual AI'}).count(),1);
  a.equal(await editor.locator('canvas').evaluate(c=>c.width),1080);
  // A valid PNG signature but invalid image must not rebind stale editor content to the new revision.
  await page.evaluate(id=>{const a=fixture.projects.get(id).assets[0].id;fixture.originalBlob=fixture.files.get(a);fixture.files.set(a,new Blob([Uint8Array.of(137,80,78,71,13,10,26,10)],{type:'image/png'}));fixture.projects.get(id).revision++},id);await button('Buka proyek').click();await status.getByText(/Operasi cloud belum berhasil/).waitFor();a.equal(await cloud.locator('button').filter({hasText:'Simpan perubahan'}).isDisabled(),true);a.equal(await cloud.locator('button').filter({hasText:'Simpan perubahan'}).isVisible(),false);a.equal(await editor.getAttribute('data-unsaved'),'true');
  await page.evaluate(id=>fixture.files.set(fixture.projects.get(id).assets[0].id,fixture.originalBlob),id);page.once('dialog',d=>d.accept());await button('Buka proyek').click();await status.getByText(/Proyek dibuka/).waitFor();a.equal(await button('Simpan perubahan').isEnabled(),true);
  await name.fill('Matchday renamed');a.equal(await editor.getAttribute('data-unsaved'),'true');await button('Simpan perubahan').click();await status.getByText(/Tersimpan dan terverifikasi/).waitFor();a.equal(await editor.getAttribute('data-unsaved'),'false');
  await page.evaluate(id=>fixture.projects.get(id).revision++,id);await name.fill('Stale change');await button('Simpan perubahan').click();await status.getByText(/berubah di perangkat lain/).waitFor();a.equal(await editor.getAttribute('data-unsaved'),'true');
  page.once('dialog',d=>d.accept());await button('Buka proyek').click();await status.getByText(/Proyek dibuka/).waitFor();a.equal(await name.inputValue(),'Matchday renamed');
  await editor.locator('[data-mode-toggle]').click();a.equal(await button('Bersihkan aset tak terpakai').isVisible(),true);await editor.locator('[data-layer]').filter({hasText:'Visual AI'}).click();page.once('dialog',d=>d.accept());await editor.locator('[data-do=delete]').click();await button('Simpan perubahan').click();await status.getByText(/Tersimpan dan terverifikasi/).waitFor();page.once('dialog',d=>d.accept());await button('Bersihkan aset tak terpakai').click();await status.getByText(/dibersihkan/).waitFor();a.equal(await page.evaluate(()=>fixture.files.size),0);
  page.once('dialog',d=>d.accept());await button('Hapus proyek kosong').click();await status.getByText(/Proyek cloud dihapus/).waitFor();a.equal(await page.evaluate(()=>fixture.projects.size),0);
  const before=await page.evaluate(()=>fixture.calls.length);await page.evaluate(()=>fixture.mount(true));a.equal(await cloud.count(),0);a.equal(await page.evaluate(()=>fixture.calls.length),before);a.deepEqual(errors,[]);
  await page.close();
 }
 console.log('CREATIVE_CLOUD_EDITOR_BROWSER_FIXTURE_PASS');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
