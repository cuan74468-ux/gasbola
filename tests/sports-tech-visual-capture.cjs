'use strict';
// Visual acceptance evidence from existing isolated browser tests only.
// Isolated visual release: verify active default and retain baseline comparison.
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const sizes=[[320,568],[360,780],[390,844],[430,932],[768,1024],[1024,768],[1440,900]];
async function captureVisual(page,{name,dir,landing=false,capture=true}){
 if(!dir)return;
 // Confirm local photographic assets decode, not just that a CSS path exists.
 for(const file of ['stadium-panorama.webp','landing-concept.webp','login-concept.webp']){const pathName='assets/brand/sports-tech/'+file;a.ok(fs.statSync(pathName).size>0,pathName);}
 a.ok(['127.0.0.1','localhost'].includes(new URL(page.url()).hostname),'visual test must remain local');
 a.match(name,/^[a-z0-9-]+$/);
 const before=await page.evaluate(()=>({visual:document.documentElement.getAttribute('data-gb-visual'),theme:document.documentElement.getAttribute('data-theme')}));
 a.equal(before.visual,'sports-tech-v1','visual-only release must be active on initial load');
 const viewport=page.viewportSize();fs.mkdirSync(dir,{recursive:true});
 try{
  for(const variant of ['baseline','candidate']){
   for(const [width,height] of sizes){
    const representative=width===390||width===1440;
    if(variant==='baseline'&&!representative)continue;
    await page.setViewportSize({width,height});
    for(const theme of ['light','dark']){
     await page.evaluate(({variant,theme})=>{const r=document.documentElement;if(variant==='candidate')r.dataset.gbVisual='sports-tech-v1';else r.removeAttribute('data-gb-visual');r.dataset.theme=theme;window.scrollTo(0,0)},{variant,theme});
     await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
     const m=await page.evaluate(()=>{const r=document.documentElement,s=getComputedStyle(r),p=document.querySelector('.landing-phone'),b=p?.getBoundingClientRect();return {width:innerWidth,scrollWidth:r.scrollWidth,canvas:s.getPropertyValue('--bg-obsidian').trim().toLowerCase(),phoneRatio:b&&b.width>0&&b.height>0?b.width/b.height:null}});
     a.ok(m.scrollWidth<=m.width+1,name+' '+variant+' '+theme+' '+width+'x'+height+' overflow');
     const extras=await page.evaluate(()=>[...document.querySelectorAll('.gb-sports-only')].map(el=>({display:getComputedStyle(el).display,clientWidth:el.clientWidth,scrollWidth:el.scrollWidth})));
     if(variant==='baseline')a.ok(extras.every(x=>x.display==='none'),name+' candidate-only components leaked into baseline');
     else a.ok(extras.every(x=>x.display==='none'||x.scrollWidth<=x.clientWidth+1),name+' candidate component overflow');
     if(variant==='candidate'){
      a.equal(m.canvas,theme==='light'?'#f6f8f5':'#171a18',name+' candidate canvas token');
      if(width===390&&theme==='light'){
       const images=await page.evaluate(async()=>{const files=['stadium-panorama.webp','landing-concept.webp','login-concept.webp'];return Promise.all(files.map(async file=>{const im=new Image();im.src=new URL('assets/brand/sports-tech/'+file,location.href).href;await im.decode();return [im.naturalWidth,im.naturalHeight]}))});
       a.deepEqual(images,[[1440,564],[1280,720],[1024,1280]],name+' local WebP asset decode');
      }
      if(landing&&m.phoneRatio!==null)a.ok(Math.abs(m.phoneRatio-390/844)<.035,name+' handset ratio '+m.phoneRatio);
     }
     if(capture&&representative)await page.screenshot({path:path.join(dir,'sports-tech-'+name+'-'+variant+'-'+theme+'-'+width+'x'+height+'.png'),animations:'disabled',fullPage:false});
    }
   }
  }
  console.log('SPORTS_TECH_VIEWPORT_PASS '+name+' (7 candidate sizes, light/dark; 2 baseline sizes)');
 }finally{
  await page.evaluate(({visual,theme})=>{const r=document.documentElement;for(const [k,v] of [['data-gb-visual',visual],['data-theme',theme]])if(v===null)r.removeAttribute(k);else r.setAttribute(k,v)},before);
  if(viewport)await page.setViewportSize(viewport);
 }
}
module.exports={captureVisual};
