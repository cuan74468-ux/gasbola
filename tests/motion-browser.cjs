'use strict';
const {chromium}=require('playwright'),a=require('node:assert/strict'),fs=require('node:fs');
const css=fs.readFileSync('assets/brand/motion.css','utf8'),js=fs.readFileSync('assets/brand/motion.js','utf8');
const markup='<body class="brand-app"><main id="screen"><section class="football-section"><div class="demo-skill-list"><div class="demo-skill"><span>Cetak gol</span><strong>61%</strong><progress aria-label="Cetak gol" value="61" max="100"></progress></div><div><span>Belum main</span><strong>—</strong><small data-no-data>Belum ada data</small></div><div><span>Save</span><strong>0%</strong><progress aria-label="Save" value="0" max="100"></progress></div></div><div class="football-stats">'+[28,17,11,0,0,8,0].map((n,i)=>'<div><strong>'+n+'</strong><small>Stat '+i+'</small></div>').join('')+'</div></section><div class="gb-fixture-score"><span>Home</span><span class="score">2 : 1</span><span>Away</span></div></main><div id="dialog"><div id="matchClock" data-gb-clock-running="false">12:00</div></div></body>';
(async()=>{const b=await chromium.launch();try{
 for(const width of [320,390,768,1280])for(const theme of ['light','dark']){
  const p=await b.newPage({viewport:{width,height:900},reducedMotion:'no-preference'});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.setContent('<html data-theme="'+theme+'">'+markup+'</html>');await p.addStyleTag({content:':root{--bg-surface:#fff;--border-metallic:#aaa;--text-muted:#666}*{box-sizing:border-box}body{margin:0;padding:12px}.gb-fixture-score{display:flex;justify-content:space-between;align-items:center}'+css});await p.addScriptTag({content:js});
  await p.locator('.demo-skill-list strong').first().waitFor();
  await p.waitForFunction(()=>document.querySelector('.demo-skill-list progress').hasAttribute('data-gb-motion-visible'));
  a.equal(await p.locator('.demo-skill-list strong').first().textContent(),'61%');a.equal(await p.locator('progress').first().getAttribute('value'),'61');
  a.ok(await p.locator('progress').first().evaluate(e=>Math.abs(e.getBoundingClientRect().width-(e.parentElement.clientWidth-parseFloat(getComputedStyle(e.parentElement).paddingLeft)-parseFloat(getComputedStyle(e.parentElement).paddingRight)))<3));
  a.equal(await p.locator('.football-stats strong').first().textContent(),'28');a.equal(await p.locator('.score').textContent(),'2 : 1');
  a.equal(await p.locator('[data-no-data]').count(),1);a.equal(await p.locator('.demo-skill-list strong').nth(1).locator('.gb-count-visual').count(),0);
  await p.waitForFunction(()=>document.querySelectorAll('[data-gb-counting]').length===0);
  a.equal(await p.locator('.gb-count-visual').count(),0);
  a.ok(await p.locator('.football-stats>div:last-child').evaluate(e=>Math.abs(e.getBoundingClientRect().width-e.parentElement.getBoundingClientRect().width)<3));
  a.equal(await p.locator('#matchClock').evaluate(e=>getComputedStyle(e).animationName),'none');await p.locator('#matchClock').evaluate(e=>e.dataset.gbClockRunning='true');a.equal(await p.locator('#matchClock').evaluate(e=>getComputedStyle(e).animationName),'gb-clock-glow');
  a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));a.deepEqual(errors,[]);await p.close();
 }
 const p=await b.newPage({viewport:{width:390,height:900},reducedMotion:'reduce'});await p.setContent(markup);await p.addStyleTag({content:css});await p.addScriptTag({content:js});await p.waitForTimeout(120);a.equal(await p.locator('[data-gb-counting],.gb-count-visual').count(),0);a.equal(await p.locator('.demo-skill-list strong').first().textContent(),'61%');await p.locator('#matchClock').evaluate(e=>e.dataset.gbClockRunning='true');a.equal(await p.locator('#matchClock').evaluate(e=>getComputedStyle(e).animationName),'none');await p.close();
 console.log('MOTION CONTRACT PASS: 8 screen/theme cases + reduced motion, truthful values, full-width bars, balanced stats, timer-only pulse');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
