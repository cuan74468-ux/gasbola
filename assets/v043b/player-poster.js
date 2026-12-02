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
    return [m.name,m.identity,m.scope,m.period,...(m.stats ? labels.map((v,i)=>v+' '+m.stats[i]) : []),...(m.attributes || []).map(a=>a.label+' '+(a.value===null?'Belum ada data':a.value+'% ('+a.count+'/'+a.total+')')),...(m.lines || []).map(r=>r.join(' · '))].filter(Boolean).join(' · ');
  }
  async function decode(url) {
    const photo = new Image();
    photo.src = url;
    await photo.decode();
    return photo;
  }
  async function prepare(file) {
    if (!file || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 12*1024*1024)
      throw Error('Pilih JPG, PNG, atau WebP hingga 12 MB.');
    const bytes = new Uint8Array(await file.slice(0,12).arrayBuffer());
    const ascii = String.fromCharCode(...bytes);
    if (!(bytes[0]===255 && bytes[1]===216 && bytes[2]===255) &&
        !ascii.startsWith('\x89PNG\r\n\x1a\n') && !(ascii.startsWith('RIFF') && ascii.slice(8,12)==='WEBP'))
      throw Error('Isi berkas tidak terbaca sebagai foto.');
    const url=URL.createObjectURL(file);
    try {
      const im = await decode(url);
      const scale=Math.min(1,1800/Math.max(im.naturalWidth,im.naturalHeight));
      const c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(im.naturalWidth*scale)); c.height=Math.max(1,Math.round(im.naturalHeight*scale));
      const g=c.getContext('2d'); rect(g,ink,0,0,c.width,c.height); g.drawImage(im,0,0,c.width,c.height);
      return c.toDataURL('image/jpeg',0.94);
    } finally { URL.revokeObjectURL(url); }
  }
  // Weekly issues are an editorial layout, not a recoloured career card.
  function exportCard(c,m){if(m.demo===true){const g=c.getContext('2d');g.save();g.fillStyle='#10271c';g.fillRect(0,0,c.width,50);g.fillStyle='#d9f76b';g.font='bold 26px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText('DEMO · DATA FIKTIF',c.width/2,25);g.restore()}return c.toDataURL('image/jpeg',.94)}
  function drawIssue(m,image,fill){
    const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
    const club=m.kind==='club',paper='#f4f6f1',dark='#152b20',accent='#d9f76b';
    rect(g,paper,0,0,W,H);rect(g,dark,0,0,W,124);
    text(g,'GASBOLA',44,78,450,58,900,paper);
    text(g,club?'CLUB WEEKLY':'PLAYER JOURNAL',575,76,455,32,800,accent);
    text(g,m.period||'',48,174,984,31,700,dark);
    const ix=club?48:565,iy=206,iw=club?984:467,ih=club?410:452;
    rect(g,'#dbe7d9',ix,iy,iw,ih);
    if(image){g.save();g.beginPath();g.rect(ix,iy,iw,ih);g.clip();const k=(fill?Math.max:Math.min)(iw/image.naturalWidth,ih/image.naturalHeight);const w=image.naturalWidth*k,h=image.naturalHeight*k;g.drawImage(image,ix+(iw-w)/2,iy+(ih-h)/2,w,h);g.restore();}
    else {g.textAlign='center';text(g,m.name.trim().split(/\s+/).slice(0,2).map(x=>Array.from(x)[0]).join('').toUpperCase(),ix+iw/2,iy+ih*.62,iw-32,club?165:115,900,dark);g.textAlign='left';}
    let top;
    if(club){text(g,m.name.toUpperCase(),48,699,984,86,900,dark);text(g,[m.scope,m.city].filter(Boolean).join(' / '),50,750,980,32,650,dark);top=800;}
    else {text(g,'PEKAN INI',48,255,490,36,850,dark);text(g,m.jersey?'#'+m.jersey:m.position,48,390,490,116,900,dark);text(g,m.name.toUpperCase(),48,489,500,72,900,dark);text(g,m.position||'',48,541,500,35,700,dark);text(g,m.scope,48,590,500,30,650,dark);rect(g,dark,0,685,W,150);m.stats.forEach((v,i)=>{const x=48+i*166;text(g,v,x,755,147,55,900,accent);text(g,labels[i],x,796,147,28,700,paper)});top=873;}
    (m.lines||[]).forEach(([label,headline,detail],i)=>{const y=top+i*170;rect(g,dark,48,y,984,3);text(g,label.toUpperCase(),48,y+43,984,30,850,dark);text(g,headline,48,y+100,984,47,850,dark);text(g,detail,48,y+140,984,30,550,dark);});
    rect(g,dark,0,1270,W,80);text(g,'CATATAN SEPAK BOLA NYATA',48,1320,984,30,750,paper);
    return exportCard(c,m);
  }
  // Performance card: original sports-game-inspired data graphic.
  function drawAttributes(m,image,fill){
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
    if(image){const k=(fill?Math.max:Math.min)(iw/image.naturalWidth,ih/image.naturalHeight);const w=image.naturalWidth*k,h=image.naturalHeight*k;g.drawImage(image,ix+(iw-w)/2,iy+ih-h,w,h);}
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
  function draw(m, image, fill) {
    if(m.attributes)return drawAttributes(m,image,fill);
    if(m.period)return drawIssue(m,image,fill);
    const c=document.createElement('canvas'); c.width=W; c.height=H;
    const g=c.getContext('2d'), club=m.kind==='club', edge=club?780:(m.period?805:940);
    rect(g,ink,0,0,W,H);
    g.save(); g.beginPath(); g.rect(0,0,W,edge); g.clip();
    rect(g,'#222c29',0,0,W,edge);
    g.lineWidth=2; g.strokeStyle='#3f4e46';
    for(let i=-1000;i<W;i+=90){g.beginPath();g.moveTo(i,edge);g.lineTo(i+660,0);g.stroke();}
    if(image) {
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
  function editor(root, {model, photo, remembered, save, active, filename, defaultSrc=''}) {
    root.innerHTML='<img class="player-poster" width="1080" height="1350" hidden alt=""><p id="posterStatus" role="status">Menyiapkan gambar…</p>'+
      '<div class="bulletin-editor"><label class="photo-control">Pilih foto '+(model.kind==='club'?'klub':'pose pemain')+'<input type="file" accept="image/jpeg,image/png,image/webp"></label>'+
      '<label>Tampilan foto<select><option value="whole">Pose utuh</option><option value="fill">Penuhi kartu</option></select></label>'+
      '<button type="button" class="remove-pose" hidden>Lepas foto pilihan</button></div>'+
      '<p class="bulletin-note">Foto pilihan hanya dipakai di tab ini. JPG 1080 × 1350.</p><a class="share-link poster-download" hidden>Unduh JPG HD</a><button type="button" class="bulletin-share" hidden>Bagikan JPG</button><div class="poster-share-options"></div>';
    const img=root.querySelector('img'), status=root.querySelector('[role=status]'), input=root.querySelector('input'),
      fit=root.querySelector('select'), remove=root.querySelector('button'), link=root.querySelector('a');
    img.alt=description(model);link.download=filename;
    const share=root.querySelector('.bulletin-share');
    let chosen=remembered?.src || '', revision=0, shareFile=null;const shareOptions=root.querySelector('.poster-share-options'),caption=(model.demo?'[DEMO — DATA FIKTIF] ':'')+model.name+' · '+(model.kicker||'GASBOLA')+' · GASBOLA';
    share.onclick=async()=>{
      if(!active() || !shareFile)return;
      try { await navigator.share({files:[shareFile]}); }
      catch(e){ if(e.name!=='AbortError' && root.isConnected) status.textContent='Gunakan Unduh JPG HD untuk membagikan berkas.'; }
    };
    fit.value=remembered?.fit || 'whole';
    function current(n){return n===revision && root.isConnected && active();}
    async function redraw(file, reset=false) {
      const n=++revision;
      if(file){fit.disabled=true;remove.disabled=true;}
      link.hidden=true;share.hidden=true;shareOptions.replaceChildren();status.textContent='Menyiapkan gambar…';
      try {
        const next=file?await prepare(file):(reset?'':chosen);
        const jpeg=next?'':await photo();
        let picture=null;
        if(next) picture=await decode(next);
        else if(defaultSrc&&(model.kind!=='club'||!jpeg)){try{picture=await decode(defaultSrc)}catch{}}
        if(!picture&&jpeg && jpeg.length<=53336 && /^[A-Za-z0-9+/]+={0,2}$/.test(jpeg)) {
          try { picture=await decode('data:image/jpeg;base64,'+jpeg); } catch { /* use initials */ }
        }
        if(!current(n))return;
        const src=draw(model,picture,fit.value==='fill');
        chosen=next;save(chosen?{src:chosen,fit:fit.value}:null);
        shareFile=null;
        if (typeof File==='function') {
          try {
            const binary=atob(src.slice(src.indexOf(',')+1));
            const file=new File([Uint8Array.from(binary,v=>v.charCodeAt(0))],filename,{type:'image/jpeg'});
            shareFile=file;if(GBShare.supported({files:[file]}))share.hidden=false;GBShare.mount(shareOptions,{text:caption,title:'GASBOLA',file,active:()=>current(n),download:()=>link.click()});
          } catch { /* The download link is available on all devices. */ }
        }
        img.src=src;img.hidden=false;link.href=src;link.hidden=false;remove.hidden=!chosen;status.textContent='';
      } catch(err) {
        if(!current(n))return;
        status.textContent=file ? (err.name==='Error'?err.message:'Foto belum bisa dibaca. Pilih foto lain.') : 'Gambar belum bisa dibuat. Buka kembali buletin.';
        link.hidden=!link.hasAttribute('href');share.hidden=!shareFile||!GBShare.supported({files:[shareFile]});
      } finally {if(current(n)){fit.disabled=false;remove.disabled=false;}}
    }
    input.onchange=()=>{const f=input.files[0];input.value='';if(f)redraw(f);};
    fit.onchange=()=>redraw();remove.onclick=()=>redraw(null,true);redraw();
  }
  return {editor,description};
})();
