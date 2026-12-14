'use strict';
const {chromium}=require('playwright'),a=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const b=await chromium.launch();try{
 for(const width of [320,360,390,768,1280])for(const theme of ['light','dark']){
  const p=await b.newPage({viewport:{width,height:850}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.setContent('<html data-theme="'+theme+'"><body class="brand-app"><main id="screen"><form id="fixture"><label>Posisi<select name="position"><option value="GK">Kiper</option><option value="FW">Penyerang</option></select></label><label>Pemain<select name="memberId"><option value="1">Adi</option><option value="2">Pemain B</option></select></label><label class="check"><input name="visible_x" type="checkbox">Publikasi</label><label class="check"><input name="played" type="checkbox" value="1">Adi</label><label>Durasi<input type="range" min="0" max="30" value="15"></label><label>Foto<input type="file" name="photo"></label></form><div class="actions"><button data-a="present" class="primary">Hadir</button><button data-a="absent">Izin</button><button data-a="attendance">Kehadiran</button><button data-a="shareAgenda">Bagikan</button><button class="gb-trash">Hapus</button></div></main><dialog id="dialog"><header>Game Plan</header></dialog></body></html>');
  await p.addStyleTag({content:':root{--brand-emerald:#08794d;--brand-lime:#9fe985;--bg-surface:#fff;--bg-elevated:#eee;--border-metallic:#aaa;--text-muted:#555;--text-chrome:#222}*{box-sizing:border-box}body{margin:0;padding:8px}input,button,select{max-width:100%}label{display:block}#screen{min-width:0}'+fs.readFileSync('assets/brand/ui-kit.css','utf8')});
  await p.evaluate(()=>{window.events=[];document.querySelector('[name=position]').addEventListener('change',e=>events.push(e.target.value))});
  await p.addScriptTag({content:fs.readFileSync('assets/brand/ui-kit.js','utf8')});
  await p.getByRole('radio',{name:'Penyerang'}).click();a.equal(await p.locator('[name=position]').inputValue(),'FW');a.deepEqual(await p.evaluate(()=>events),['FW']);
  await p.getByRole('radio',{name:'Penyerang'}).press('ArrowLeft');a.equal(await p.locator('[name=position]').inputValue(),'GK');
  a.equal(await p.locator('[name=memberId]').getAttribute('aria-hidden'),null);
  await p.locator('[name=position]').evaluate(e=>e.disabled=true);await p.getByRole('radio',{name:'Kiper'}).waitFor();await p.waitForFunction(()=>document.querySelector('.gb-seg-btn').disabled);
  await p.locator('[name=position]').evaluate(e=>{e.disabled=false;e.options[0].disabled=true});await p.waitForFunction(()=>!document.querySelector('.gb-seg'));a.equal(await p.locator('[name=position]').getAttribute('aria-hidden'),null);
  await p.getByRole('switch',{name:'Publikasi'}).check();await p.getByRole('checkbox',{name:'Adi'}).check();a.equal(await p.locator('[name=played]').isChecked(),true);
  await p.locator('[name=photo]').setInputFiles({name:'foto-contoh.png',mimeType:'image/png',buffer:Buffer.from('test')});await p.getByText('foto-contoh.png',{exact:true}).waitFor();
  await p.evaluate(()=>document.getElementById('fixture').reset());await p.getByText('Ketuk untuk membuka galeri atau kamera',{exact:true}).waitFor();
  a.equal(await p.locator('input[type=range]').evaluate(e=>e.style.getPropertyValue('--p')),'50%');
  a.equal(await p.locator('.gb-trash').getAttribute('data-gb-role'),null);
  a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));a.deepEqual(errors,[]);await p.close();
 }
 console.log('UI KIT CONTRACT PASS: 10 viewport/theme combinations, native fields, keyboard, disabled options, file reset, no overflow');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
