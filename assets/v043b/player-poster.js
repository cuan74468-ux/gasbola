'use strict';
window.GBPlayerPoster = (() => {
  const W = 1080, H = 1350, ink = '#152b20', light = '#f4f6f1', gold = '#d9f76b';
  const labels = ['Main','Gol','Assist','Save','Own goal','MOTM'];
  function text(g, value, x, y, width, size, weight, color = light) {
    const str = String(value ?? '');
    g.fillStyle = color;
    g.font = weight + ' ' + size + 'px system-ui, sans-serif';
    while (size > 25 && g.measureText(str).width > width) g.font = weight + ' ' + (--size) + 'px system-ui, sans-serif';
    g.fillText(str,x,y,width);
  }
  function rect(g,color,x,y,w,h) { g.fillStyle=color; g.fillRect(x,y,w,h); }
  function description(m) {
    return [m.name,m.identity,m.scope,m.period,m.recap?.date,...(m.recap?.results||[]).map(x=>x.home+' '+x.score+' '+x.away),...(m.stats ? labels.map((v,i)=>v+' '+m.stats[i]) : []),...(m.attributes || []).map(a=>a.label+' '+(a.value===null?'Belum ada data':a.value+'% ('+a.count+'/'+a.total+')')),...(m.lines || []).map(r=>r.join(' · '))].filter(Boolean).join(' · ');
  }
  async function decode(url) {
    const photo = new Image();
    photo.src = url;
    await photo.decode();
    return photo;
  }
  // Photo geometry is shared by all templates and the saved square avatar crop.
  const clamp=(v,min,max,fallback)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):fallback;
  const defaults=()=>({x:0,y:0,zoom:100,rotation:0,flip:false,brightness:100});
  function normalize(value={}){value=value||{};return {x:clamp(value.x,-100,100,0),y:clamp(value.y,-100,100,0),zoom:clamp(value.zoom,100,250,100),rotation:[0,90,180,270].includes(value.rotation)?value.rotation:0,flip:value.flip===true,brightness:clamp(value.brightness,70,130,100)}}
  function framed(g,image,ix,iy,iw,ih,fill,adjust,anchorX=0,anchorY=0){
    const a=normalize(adjust),sw=image.naturalWidth||image.width,sh=image.naturalHeight||image.height,swap=a.rotation%180!==0;
    const rw=swap?sh:sw,rh=swap?sw:sh,k=(fill?Math.max:Math.min)(iw/rw,ih/rh)*a.zoom/100,w=rw*k,h=rh*k;
    const x=ix+iw/2+Math.abs(iw-w)/2*(adjust?a.x/100:anchorX),y=iy+ih/2+Math.abs(ih-h)/2*(adjust?a.y/100:anchorY);
    g.save();g.beginPath();g.rect(ix,iy,iw,ih);g.clip();g.translate(x,y);g.scale(a.flip?-1:1,1);g.rotate(a.rotation*Math.PI/180);g.filter='brightness('+a.brightness+'%)';g.drawImage(image,-sw*k/2,-sh*k/2,sw*k,sh*k);g.restore();
  }
  function controls(root,initial,change){
    let a=normalize(initial||{}),edited=!!initial;root.classList.add('gb-photo-controls');
    root.innerHTML='<div class="gb-photo-sliders"><label>Zoom <output></output><input type="range" data-adjust="zoom" min="100" max="250" step="1" aria-label="Zoom foto"></label><label>Posisi horizontal <output></output><input type="range" data-adjust="x" min="-100" max="100" step="1" aria-label="Posisi horizontal foto"></label><label>Posisi vertikal <output></output><input type="range" data-adjust="y" min="-100" max="100" step="1" aria-label="Posisi vertikal foto"></label><label>Kecerahan <output></output><input type="range" data-adjust="brightness" min="70" max="130" step="1" aria-label="Kecerahan foto"></label></div><div class="gb-photo-actions"><button type="button" data-photo-action="rotate">Putar 90°</button><button type="button" data-photo-action="flip" aria-pressed="false">Cermin</button><button type="button" data-photo-action="reset">Reset posisi</button></div>';
    const sliders=[...root.querySelectorAll('[data-adjust]')],buttons=[...root.querySelectorAll('button')];
    function sync(){for(const el of sliders){const k=el.dataset.adjust;el.value=a[k];el.parentElement.querySelector('output').textContent=a[k]+(k==='zoom'||k==='brightness'?'%':'')}buttons[1].setAttribute('aria-pressed',String(a.flip))}
    function update(){edited=true;sync();change({...a})}
    for(const el of sliders)el.oninput=()=>{a[el.dataset.adjust]=Number(el.value);update()};
    buttons[0].onclick=()=>{a.rotation=(a.rotation+90)%360;update()};buttons[1].onclick=()=>{a.flip=!a.flip;update()};buttons[2].onclick=()=>{a=defaults();edited=false;sync();change(null)};
    sync();
    return {value:()=>edited?{...a}:null,reset(){a=defaults();edited=false;sync()},set(value){a=normalize(value||{});edited=!!value;sync()},enable(on){for(const e of [...sliders,...buttons])e.disabled=!on},drag(surface,canDrag){
      let start=null;surface.addEventListener('pointerdown',e=>{if(!canDrag()||e.button!==0)return;start={id:e.pointerId,x:e.clientX,y:e.clientY,a:{...a}};surface.setPointerCapture(e.pointerId)});
      surface.addEventListener('pointermove',e=>{if(!start||start.id!==e.pointerId||!canDrag())return;const b=surface.getBoundingClientRect();a.x=clamp(start.a.x+(e.clientX-start.x)/Math.max(1,b.width)*300,-100,100,0);a.y=clamp(start.a.y+(e.clientY-start.y)/Math.max(1,b.height)*300,-100,100,0);update()});
      const end=e=>{if(start?.id===e.pointerId)start=null};surface.addEventListener('pointerup',end);surface.addEventListener('pointercancel',end);surface.addEventListener('lostpointercapture',end);
    }};
  }
  function square(image,adjust,fill=true){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');rect(g,'#fff',0,0,256,256);framed(g,image,0,0,256,256,fill,adjust);for(const q of [.88,.75,.6,.45,.3,.2]){const b=c.toDataURL('image/jpeg',q).split(',')[1];if(b&&b.length<=53332)return b}throw Error('Foto belum dapat dikompres. Pilih gambar lain.')}
  async function prepare(file,limit=12*1024*1024,background=ink) {
    if (!file || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > limit || !file.size)
      throw Error('Pilih JPG, PNG, atau WebP hingga '+Math.round(limit/1024/1024)+' MB.');
    const bytes = new Uint8Array(await file.slice(0,12).arrayBuffer());
    const ascii = String.fromCharCode(...bytes);
    if (!(bytes[0]===255 && bytes[1]===216 && bytes[2]===255) &&
        !ascii.startsWith('\x89PNG\r\n\x1a\n') && !(ascii.startsWith('RIFF') && ascii.slice(8,12)==='WEBP'))
      throw Error('Isi berkas tidak terbaca sebagai foto.');
    const url=URL.createObjectURL(file);
    try {
      const im = await decode(url);
      if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth*im.naturalHeight>40000000)throw Error('Resolusi foto terlalu besar.');
      const scale=Math.min(1,1800/Math.max(im.naturalWidth,im.naturalHeight));
      const c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(im.naturalWidth*scale)); c.height=Math.max(1,Math.round(im.naturalHeight*scale));
      const g=c.getContext('2d'); rect(g,background,0,0,c.width,c.height); g.drawImage(im,0,0,c.width,c.height);
      return c.toDataURL('image/jpeg',0.94);
    } finally { URL.revokeObjectURL(url); }
  }
  // Weekly issues are an editorial layout, not a recoloured career card.
  function exportCard(c,m){if(m.demo===true){const g=c.getContext('2d');g.save();g.fillStyle='#10271c';g.fillRect(0,0,c.width,50);g.fillStyle='#d9f76b';g.font='bold 26px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText('DEMO · DATA FIKTIF',c.width/2,25);g.restore()}return c.toDataURL('image/jpeg',.94)}
  function drawIssue(m,image,fill,adjust){
    const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
    const club=m.kind==='club',paper='#f4f6f1',dark='#152b20',accent='#d9f76b';
    rect(g,paper,0,0,W,H);rect(g,dark,0,0,W,124);
    text(g,'GASBOLA',44,78,450,58,900,paper);
    text(g,club?'CLUB WEEKLY':'PLAYER JOURNAL',575,76,455,32,800,accent);
    text(g,m.period||'',48,174,984,31,700,dark);
    const ix=club?48:565,iy=206,iw=club?984:467,ih=club?410:452;
    rect(g,'#dbe7d9',ix,iy,iw,ih);
    if(image){framed(g,image,ix,iy,iw,ih,fill,adjust);}
    else {g.textAlign='center';text(g,m.name.trim().split(/\s+/).slice(0,2).map(x=>Array.from(x)[0]).join('').toUpperCase(),ix+iw/2,iy+ih*.62,iw-32,club?165:115,900,dark);g.textAlign='left';}
    let top;
    if(club){text(g,m.name.toUpperCase(),48,699,984,86,900,dark);text(g,[m.scope,m.city].filter(Boolean).join(' / '),50,750,980,32,650,dark);top=800;}
    else {text(g,'PEKAN INI',48,255,490,36,850,dark);text(g,m.jersey?'#'+m.jersey:m.position,48,390,490,116,900,dark);text(g,m.name.toUpperCase(),48,489,500,72,900,dark);text(g,m.position||'',48,541,500,35,700,dark);text(g,m.scope,48,590,500,30,650,dark);rect(g,dark,0,685,W,150);m.stats.forEach((v,i)=>{const x=48+i*166;text(g,v,x,755,147,55,900,accent);text(g,labels[i],x,796,147,28,700,paper)});top=873;}
    (m.lines||[]).forEach(([label,headline,detail],i)=>{const y=top+i*170;rect(g,dark,48,y,984,3);text(g,label.toUpperCase(),48,y+43,984,30,850,dark);text(g,headline,48,y+100,984,47,850,dark);text(g,detail,48,y+140,984,30,550,dark);});
    rect(g,dark,0,1270,W,80);text(g,'CATATAN SEPAK BOLA NYATA',48,1320,984,30,750,paper);
    return exportCard(c,m);
  }
  // Performance card: original sports-game-inspired data graphic.
  function drawAttributes(m,image,fill,adjust){
    const c=document.createElement('canvas');c.width=W;c.height=H;
    const g=c.getContext('2d'),accent='#d9f76b',dark='#10271c',muted='#b7cbbd',white='#f4f6f1';
    rect(g,dark,0,0,W,H);
    g.strokeStyle='#284838';g.lineWidth=2;
    for(let i=-800;i<W;i+=100){g.beginPath();g.moveTo(i,530);g.lineTo(i+440,0);g.stroke();}
    rect(g,accent,0,0,16,530);
    text(g,'GASBOLA',48,70,350,48,900,white);
    text(g,'PLAYER ATTRIBUTES',490,70,542,36,850,accent);
    const ix=565,iy=98,iw=467,ih=417;
    g.save();g.beginPath();g.rect(ix,iy,iw,ih);g.clip();
    if(image){framed(g,image,ix,iy,iw,ih,fill,adjust,0,1);}
    else{g.textAlign='center';text(g,m.name.trim().split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]).join('').toUpperCase(),ix+iw/2,iy+ih*.64,iw-20,145,900,muted);g.textAlign='left';}
    g.restore();
    text(g,m.jersey?'#'+m.jersey:m.position,48,250,490,126,900,accent);
    text(g,m.position||'',50,302,490,37,750,white);
    text(g,m.name.toUpperCase(),48,403,512,78,900,white);
    text(g,m.scope,50,457,508,33,650,muted);
    text(g,m.city||'',50,498,508,28,550,muted);
    rect(g,'#1d3a2b',0,530,W,132);
    m.stats.forEach((n,i)=>{const x=48+i*166;text(g,n,x,594,144,58,900,accent);text(g,labels[i].toUpperCase(),x,632,148,27,700,white);});
    text(g,'PROFIL PERFORMA',48,718,990,40,900,white);
    text(g,'Persentase laga tercatat · bukan rating kemampuan',48,755,990,28,600,muted);
    const a=m.attributes,cx=270,cy=1002,R=158;
    const pt=(i,v)=>[cx+Math.sin(i*Math.PI/3)*R*v,cy-Math.cos(i*Math.PI/3)*R*v];
    function poly(vs){g.beginPath();vs.forEach((v,i)=>{const [x,y]=pt(i,v);if(i)g.lineTo(x,y);else g.moveTo(x,y);});g.closePath();}
    for(const scale of [.25,.5,.75,1]){poly(a.map(()=>scale));g.strokeStyle='#496455';g.lineWidth=2;g.stroke();}
    a.forEach((v,i)=>{const [x,y]=pt(i,1);g.beginPath();g.moveTo(cx,cy);g.lineTo(x,y);g.strokeStyle='#496455';g.stroke();const [lx,ly]=pt(i,1.25);g.textAlign='center';text(g,v.short,lx,ly+9,100,27,800,muted);g.textAlign='left';});
    if(a.every(v=>v.value!==null)){poly(a.map(v=>v.value/100));g.fillStyle='#d9f76b33';g.fill();g.strokeStyle=accent;g.lineWidth=5;g.stroke();}
    a.forEach((v,i)=>{if(v.value===null)return;const [x,y]=pt(i,v.value/100);g.beginPath();g.arc(x,y,6,0,Math.PI*2);g.fillStyle=accent;g.fill();});
    a.forEach((v,i)=>{
      const x=525,y=800+i*66, val=v.value===null?'—':v.value+'%';
      text(g,v.label,x,y,338,27,750,white);
      g.textAlign='right';text(g,val,1030,y,125,30,900,accent);g.textAlign='left';
      rect(g,'#345141',x,y+10,505,10);
      if(v.value!==null)rect(g,accent,x,y+10,505*v.value/100,10);
      text(g,v.total?v.count+' / '+v.total+' laga':'Belum ada data',x,y+43,490,22,550,muted);
    });
    rect(g,'#355341',48,1217,984,2);
    text(g,'SAMPEL: '+m.stats[0]+' LAGA SELESAI',48,1258,980,29,850,accent);
    text(g,'Win: hanya laga dengan identitas tim diketahui. — = belum ada data.',48,1301,984,24,550,muted);
    return exportCard(c,m);
  }
  function drawMatchday(m,image,fill,adjust){
    const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),r=m.recap;
    rect(g,ink,0,0,W,H);rect(g,gold,0,0,W,9);text(g,'GASBOLA',48,108,650,48,900,gold);text(g,m.kicker,48,174,700,42,800);text(g,m.name,48,255,image?730:984,68,900);text(g,r.date+' · '+m.scope,48,310,984,30,650);if(image)framed(g,image,820,50,212,215,fill,adjust||defaults());
    text(g,r.completed+' / '+r.total+' LAGA SELESAI',48,374,984,36,800,gold);
    r.results.forEach((x,i)=>{const y=420+i*128;rect(g,'#263c30',48,y,984,110);text(g,x.detail,68,y+32,945,26,650,gold);text(g,x.home,68,y+86,365,40,800);g.textAlign='center';text(g,x.score,540,y+85,150,45,900);g.textAlign='right';text(g,x.away,1012,y+86,365,40,800);g.textAlign='left'});
    rect(g,gold,48,1210,984,3);text(g,'HASIL RESMI · '+r.page+'/'+r.pages,48,1270,984,32,800,gold);text(g,'GASBOLA · Catatan sepak bola nyata',48,1314,984,25,650);return exportCard(c,m);
  }
  function draw(m, image, fill, adjust) {
    if(m.recap)return drawMatchday(m,image,fill,adjust);
    if(m.attributes)return drawAttributes(m,image,fill,adjust);
    if(m.period)return drawIssue(m,image,fill,adjust);
    const c=document.createElement('canvas'); c.width=W; c.height=H;
    const g=c.getContext('2d'), club=m.kind==='club', edge=club?780:(m.period?805:940);
    rect(g,ink,0,0,W,H);
    g.save(); g.beginPath(); g.rect(0,0,W,edge); g.clip();
    rect(g,'#222c29',0,0,W,edge);
    g.lineWidth=2; g.strokeStyle='#3f4e46';
    for(let i=-1000;i<W;i+=90){g.beginPath();g.moveTo(i,edge);g.lineTo(i+660,0);g.stroke();}
    if(image&&adjust){framed(g,image,0,0,W,edge,fill,adjust)} else if(image) {
      const scale=(fill?Math.max:Math.min)(W/image.naturalWidth,edge/image.naturalHeight);
      const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
      const x=w<=W?W-w:(W-w)/2, y=(edge-h)/2;
      // Extend only the outer scenery. The original pose keeps its proportions and all four edges.
      if(!fill && x>1) {
        g.save();g.translate(x,0);g.scale(-1,1);
        g.drawImage(image,0,0,Math.max(1,image.naturalWidth*.14),image.naturalHeight,0,0,x+1,edge);g.restore();
        const shade=g.createLinearGradient(0,0,x,0);
        shade.addColorStop(0,'rgba(0,0,0,.52)');shade.addColorStop(1,'rgba(0,0,0,0)');
        rect(g,shade,0,0,x,edge);
      }
      if(!fill && y>1) {
        const strip=Math.max(1,image.naturalHeight*.08);
        g.drawImage(image,0,0,image.naturalWidth,strip,0,0,W,y+1);
        g.drawImage(image,0,image.naturalHeight-strip,image.naturalWidth,strip,0,edge-y-1,W,y+1);
      }
      g.drawImage(image,x,y,w,h);
    } else {
      g.textAlign='center';
      const initials=m.name.trim().split(/\s+/).slice(0,2).map(n=>Array.from(n)[0]).join('').toUpperCase();
      text(g,initials,W*.62,edge*.62,680,235,900,'#bfccbb');
      g.textAlign='left';
    }
    g.restore();
    rect(g,ink,0,0,325,81); rect(g,gold,0,0,13,81);
    text(g,'GASBOLA',37,56,263,48,900);
    if (!club && (m.jersey || m.position)) {
      rect(g,ink,30,125,165,157); rect(g,gold,30,125,165,6);
      text(g,m.jersey ? '#'+m.jersey : m.position,47,218,132,72,900,gold);
      if(m.jersey) text(g,m.position,49,259,130,32,700);
    }
    rect(g,gold,0,edge,W,6);
    text(g,m.kicker,46,edge+58,990,31,750,gold);
    text(g,m.name.toLocaleUpperCase('id-ID'),44,edge+158,991,99,900);
    text(g,[m.scope,m.city].filter(Boolean).join('   /   '),48,edge+208,982,35,550);
    if (m.stats) {
      rect(g,'#424842',48,edge+244,984,2);
      m.stats.forEach((n,i)=>{
        const x=48+i*166;
        text(g,n,x,edge+327,147,63,850);
        text(g,labels[i].toUpperCase(),x,edge+368,151,30,650,gold);
      });
      if (m.lines) {
        rect(g,'#424842',48,edge+398,984,2);
        m.lines.forEach(([label,headline,detail],i)=>{
          text(g,label.toUpperCase(),48,edge+442+i*62,228,24,750,gold);
          text(g,[headline,detail].filter(Boolean).join('   /   '),286,edge+444+i*62,746,33,650);
        });
      }
    } else {
      (m.lines || []).forEach(([label,headline,detail],i)=>{
        const y=edge+260+i*135;
        rect(g,'#424842',48,y-22,984,2);
        text(g,label.toUpperCase(),48,y+15,980,26,750,gold);
        text(g,headline,48,y+68,980,46,800);
        text(g,detail,48,y+106,980,29,550);
      });
    }
    return exportCard(c,m);
  }
  function editor(root, {model, photo, remembered, save, active, filename, defaultSrc='',onDesign=null}) {
    root.classList.add('gb-content-studio','gb-production-workspace');root.dataset.workspaceTab="photo";
    root.innerHTML='<div class="gb-studio-stage"><div class="gb-production-head"><span class="gb-production-brand">GASBOLA STUDIO</span><span class="gb-production-format">4:5 · HD</span></div><div class="gb-pro-editor-bar"><span>1080 × 1350</span><label>Zoom pratinjau <select class="gb-preview-scale" aria-label="Zoom pratinjau"><option value="75">75%</option><option value="100" selected>Fit</option><option value="125">125%</option></select></label></div><div class="gb-pro-art-scroll"><div class="gb-studio-art"><div class="gb-studio-placeholder">Pratinjau poster 4:5</div><img class="player-poster" width="1080" height="1350" hidden alt="" draggable="false"></div></div><p id="posterStatus" role="status">Menyiapkan gambar…</p><div class="gb-production-actions"><button type="button" class="gb-drag-mode" aria-pressed="false">Geser foto</button><label class="gb-studio-upload">Ganti foto<input type="file" aria-label="Unggah foto" accept="image/jpeg,image/png,image/webp"></label><a class="share-link poster-download" hidden>Unduh JPG HD</a></div><p class="gb-studio-hint">Aktifkan geser untuk mengatur komposisi langsung.</p></div>'+
      '<div class="gb-studio-tools"><div class="gb-production-tabs" role="group" aria-label="Mode studio"><button type="button" data-production-tab="photo" aria-pressed="true">Foto & komposisi</button><button type="button" data-production-tab="publish" aria-pressed="false">Caption & publikasi</button></div><section class="gb-production-photo" aria-label="Pengaturan foto"><h3>Komposisi</h3><div class="gb-pro-edit-history"><button type="button" class="gb-edit-undo" disabled>Urungkan foto</button><button type="button" class="gb-edit-redo" disabled>Ulangi foto</button></div><div class="bulletin-editor">'+
      '<label>Tampilan foto<select><option value="whole">Pose utuh</option><option value="fill">Penuhi kartu</option></select></label>'+
      '<div class="gb-adjustments"></div><button type="button" class="remove-pose" hidden>Lepas foto pilihan</button></div></section>'+
      '<section class="gb-production-publish" aria-label="Caption dan publikasi"><h3>Publikasi</h3><div class="gb-poster-caption-tools"></div><label class="gb-caption-label">Caption<textarea class="gb-studio-caption" rows="4" maxlength="600"></textarea></label><div class="poster-share-options"></div><p class="bulletin-note">Periksa fakta dan izin foto sebelum membagikan. Perubahan berlaku dalam sesi ini.</p></section></div>';
    const img=root.querySelector('img'), status=root.querySelector('[role=status]'), input=root.querySelector('input[type=file]'),
      fit=root.querySelector('.bulletin-editor select'), remove=root.querySelector('.remove-pose'), link=root.querySelector('a'),captionField=root.querySelector('.gb-studio-caption');
    img.alt=description(model);link.download=filename;
    for(const b of root.querySelectorAll('[data-production-tab]'))b.onclick=()=>{if(!root.isConnected||!active())return;root.dataset.workspaceTab=b.dataset.productionTab;for(const t of root.querySelectorAll('[data-production-tab]'))t.setAttribute('aria-pressed',String(t===b))};
    let chosen=remembered?.src || '', picture=null, revision=0, pending=false, frame=0, lastSrc='';
    const shareOptions=root.querySelector('.poster-share-options'),baseCaption=GBShare.posterCaption(model);
    if(onDesign){const b=document.createElement('button');b.type='button';b.className='gb-production-design';b.textContent='Edit desain multilayer';root.querySelector('.gb-production-actions').after(b);b.onclick=async()=>{if(pending||frame||!current(revision))return;const n=revision;b.disabled=true;try{let file=null;if(picture){const c=document.createElement('canvas'),k=Math.min(1,1200/Math.max(picture.naturalWidth,picture.naturalHeight));c.width=Math.max(1,Math.round(picture.naturalWidth*k));c.height=Math.max(1,Math.round(picture.naturalHeight*k));c.getContext('2d').drawImage(picture,0,0,c.width,c.height);const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.94));if(blob)file=new File([blob],'foto-pilihan.jpg',{type:'image/jpeg'})}if(current(n))await onDesign(file)}catch{if(current(n))status.textContent='Desain belum dapat dibuka. Coba lagi.'}finally{if(current(n))b.disabled=false}}}
    captionField.value=baseCaption;fit.value=remembered?.fit || 'whole';GBShare.captionTools(root.querySelector('.gb-poster-caption-tools'),captionField,{variants:{editorial:()=>baseCaption,compact:()=>baseCaption.split(/\n+/).filter(Boolean).join(' · ')},active:()=>root.isConnected&&active(),onChange:()=>captionField.dispatchEvent(new Event('input'))});
    function current(n){return n===revision && root.isConnected && active();}
    const undo=root.querySelector('.gb-edit-undo'),redo=root.querySelector('.gb-edit-redo'),scale=root.querySelector('.gb-preview-scale'),art=root.querySelector('.gb-studio-art');
    let previous=null,past=[],future=[];
    const adjustments=controls(root.querySelector('.gb-adjustments'),remembered?.adjust,()=>edit());
    const viewState=()=>({fit:fit.value,adjust:adjustments.value()});
    function syncHistory(){undo.disabled=pending||!past.length;redo.disabled=pending||!future.length}
    function edit(){if(pending||!current(revision))return;const next=viewState();if(previous&&JSON.stringify(previous)!==JSON.stringify(next)){past.push(previous);if(past.length>40)past.shift();future=[]}previous=next;syncHistory();schedule()}
    function restoreEdit(target){fit.value=target.fit;adjustments.set(target.adjust);previous=viewState();syncHistory();schedule()}
    undo.onclick=()=>{if(pending||!current(revision)||!past.length)return;future.push(viewState());restoreEdit(past.pop())};redo.onclick=()=>{if(pending||!current(revision)||!future.length)return;past.push(viewState());restoreEdit(future.pop())};
    scale.onchange=()=>{if(current(revision)){art.style.setProperty('--gb-preview-scale',scale.value+'%');art.classList.toggle('gb-preview-zoomed',scale.value==='125')}};
    const drag=root.querySelector('.gb-drag-mode');drag.disabled=true;drag.onclick=()=>{const on=drag.getAttribute('aria-pressed')!=='true';drag.setAttribute('aria-pressed',String(on));img.classList.toggle('gb-drag-active',on)};adjustments.enable(false);adjustments.drag(img,()=>!!picture&&!pending&&drag.getAttribute('aria-pressed')==='true'&&root.isConnected&&active());
    function mountShare(n,src){shareOptions.replaceChildren();if(typeof File!=='function')return;try{const binary=atob(src.slice(src.indexOf(',')+1)),file=new File([Uint8Array.from(binary,v=>v.charCodeAt(0))],filename,{type:'image/jpeg'});GBShare.mount(shareOptions,{text:GBShare.protectedCaption(captionField.value,model.demo),title:'GASBOLA',file,nativeLabel:'Bagikan JPG',active:()=>current(n)&&!pending&&!frame})}catch{}}
    function render(n){
      if(!current(n)||pending)return;const adjust=adjustments.value(),src=draw(model,picture,fit.value==='fill',adjust);
      lastSrc=src;img.src=src;img.hidden=false;root.querySelector('.gb-studio-placeholder').hidden=true;link.href=src;link.hidden=false;remove.hidden=!chosen;status.textContent='';
      save(chosen||adjust||fit.value==='fill'?{src:chosen,fit:fit.value,adjust}:null);
      mountShare(n,src);
    }
    function schedule(){if(pending||!current(revision))return;link.hidden=true;shareOptions.replaceChildren();if(frame)return;const n=revision;frame=requestAnimationFrame(()=>{frame=0;try{render(n)}catch{if(current(n))status.textContent='Gambar belum bisa dibuat.'}})}
    async function redraw(file,reset=false) {
      const n=++revision;if(frame){cancelAnimationFrame(frame);frame=0}pending=true;syncHistory();fit.disabled=remove.disabled=true;input.disabled=false;drag.disabled=true;adjustments.enable(false);
      link.hidden=true;shareOptions.replaceChildren();status.textContent='Menyiapkan gambar…';
      try {
        const next=file?await prepare(file):(reset?'':chosen);let jpeg='';if(!next){try{jpeg=await photo()}catch{}}if(!current(n))return;let nextPicture=null;
        if(next)nextPicture=await decode(next);
        else if(defaultSrc&&!jpeg){try{nextPicture=await decode(defaultSrc)}catch{}}
        if(!nextPicture&&jpeg&&jpeg.length<=53336&&/^[A-Za-z0-9+/]+={0,2}$/.test(jpeg)){try{nextPicture=await decode('data:image/jpeg;base64,'+jpeg)}catch{}}
        if(!current(n))return;
        if(file||reset){adjustments.reset();fit.value='whole'}
        chosen=next;picture=nextPicture;pending=false;past=[];future=[];previous=viewState();syncHistory();render(n);
      }catch(err){
        if(!current(n))return;pending=false;status.textContent=file?(err.name==='Error'?err.message:'Foto belum bisa dibaca. Pilih foto lain.'):'Gambar belum bisa dibuat. Buka kembali buletin.';
        if(lastSrc){link.hidden=false;mountShare(n,lastSrc)}else{const message=status.textContent;try{render(n);status.textContent=message}catch{status.textContent=message}}
      }finally{if(current(n)){pending=false;fit.disabled=remove.disabled=input.disabled=false;adjustments.enable(!!picture);drag.disabled=!picture;syncHistory()}}
    }
    input.onchange=()=>{const f=input.files[0];input.value='';if(f)redraw(f)};
    fit.onchange=edit;remove.onclick=()=>redraw(null,true);captionField.oninput=()=>{if(lastSrc&&!pending&&!frame&&current(revision))mountShare(revision,lastSrc)};redraw();
  }
  return {editor,description,prepare,decode,square,controls,normalize};
})();
