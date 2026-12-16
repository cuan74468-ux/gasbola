'use strict';
(function(root){
const sizes=Object.freeze({'4:5':[1080,1350],'1:1':[1080,1080],'9:16':[1080,1920],'16:9':[1920,1080]});
const fonts=Object.freeze({sport:'system-ui, sans-serif',editorial:'Georgia, serif',mono:'monospace'});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const color=(v,f='#e8eee9')=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:f;
const copy=v=>JSON.parse(JSON.stringify(v));
const str=(s,max=160)=>typeof s==='string'?s.slice(0,max):'';
const num=(v,a,b,f)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):f;
const id=()=>crypto.randomUUID();
const base=(type,props={})=>({id:id(),type,name:type==='text'?'Teks':type==='image'?'Gambar':'Bentuk',x:80,y:100,w:400,h:150,rotation:0,opacity:1,visible:true,locked:false,color:'#e8eee9',text:'',font:'sport',weight:700,size:64,align:'left',src:'',...props});
function readableAccent(hex){
 const [r,g,b]=hex.slice(1).match(/../g).map(pair=>parseInt(pair,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return .2126*r+.7152*g+.0722*b>.33?hex:'#eff4f1';
}
function template(kind,context={},ratio=kind==='cover'?'16:9':'4:5'){
 ratio=Object.hasOwn(sizes,ratio)?ratio:'4:5';
 const [w,h]=sizes[ratio],accent=color(context.accent,'#bfe878'),dark='#162421',white='#eff4f1',club=str(context.club)||'Nama klub',person=str(context.player)||'Nama pemain',line=str(context.identity,140)||'Profil pemain';
 const text=(name,value,x,y,width,height,size,col=white,weight=700)=>base('text',{name,text:value,x,y,w:width,h:height,size,color:col,weight});
 const rect=(name,x,y,width,height,col)=>base('rect',{name,x,y,w:width,h:height,color:col});
 const layers=[rect('Aksen identitas',0,0,Math.max(16,w*.018),h,accent),text('Label klub',club.toUpperCase(),w*.075,h*.065,w*.85,h*.09,Math.round(w*.035),accent,800)];
 if(kind==='player'){
  layers.push(rect('Bidang identitas pemain',w*.045,h*.16,w*.91,h*.57,'#20372d'),rect('Foto pemain',w*.49,h*.19,w*.42,h*.49,'#2d4739'),text('Judul','PLAYER PROFILE',w*.075,h*.19,w*.39,h*.08,Math.round(Math.min(w*.035,h*.055)),accent,800),text('Nama pemain',person,w*.075,h*.31,w*.39,h*.34,Math.round(Math.min(w*.072,h*.12))),rect('Panel informasi',w*.075,h*.75,w*.85,h*.12,'#263b35'),text('Identitas',line,w*.11,h*.77,w*.78,h*.08,Math.round(Math.min(w*.035,h*.05))));
 }else if(kind==='cover'){
  layers.push(rect('Panel foto klub',w*.60,h*.16,w*.33,h*.66,'#263b35'),text('Judul','IDENTITAS KLUB',w*.075,h*.20,w*.49,h*.10,Math.round(h*.038),accent,800),text('Nama klub',club,w*.075,h*.33,w*.49,h*.27,Math.round(h*.085)),text('Homebase',str(context.venue)||'Tambahkan homebase',w*.075,h*.66,w*.49,h*.10,Math.round(h*.038)),text('Petunjuk foto','Tambahkan foto atau logo klub',w*.63,h*.48,w*.27,h*.14,Math.round(h*.032),'#a9bcb2',600));
 }else if(kind==='jersey'){
  layers.push(text('Judul','KONSEP JERSEY',w*.075,h*.17,w*.85,h*.09,Math.round(w*.05)),rect('Area desain jersey',w*.075,h*.28,w*.85,h*.43,'#263b35'),text('Petunjuk desain','Masukkan gambar jersey atau buat konsep dengan layer',w*.12,h*.43,w*.76,h*.16,Math.round(w*.038),'#a9bcb2',600),rect('Warna utama',w*.075,h*.75,w*.12,h*.09,accent),text('Catatan warna','Warna utama · ubah sesuai konsep',w*.23,h*.75,w*.70,h*.10,Math.round(w*.034)));
 }else if(kind==='club'){
  layers.push(text('Judul','CLUB IDENTITY',w*.075,h*.17,w*.85,h*.1,Math.round(w*.05)),text('Nama klub',club,w*.075,h*.32,w*.85,h*.29,Math.round(w*.085)),text('Homebase',str(context.venue)||'Tambahkan homebase',w*.075,h*.68,w*.85,h*.12,Math.round(w*.04),accent));
 }else {
  const titles={matchday:'MATCHDAY',lineup:'STARTING LINE-UP',motm:'PLAYER OF THE MATCH',sponsor:'PARTNERSHIP',recruit:'OPEN RECRUITMENT'};
  const lineup=kind==='lineup',photo=kind==='motm'||kind==='sponsor';
  const heroHeight=lineup ? .21:.34,top=lineup ? .40:.535;
  const ink=readableAccent(accent)==='#eff4f1'?'#bfe878':accent;
  layers.push({...rect('Bidang editorial',w*.045,h*.155,w*.91,h*heroHeight,'#20372d'),opacity:.83});
  if(!photo&&!lineup){
   for(let i=0;i<3;i++)layers.push({...rect('Garis lapangan',w*(.756+i*.046),h*.185,w*.027,h*.275,ink),rotation:16,opacity:.08+i*.055});
  }
  layers.push(
   rect('Aksen judul',w*.075,h*.18,w*.12,Math.max(10,h*.009),accent),
   text('Judul',Object.hasOwn(titles,kind)?titles[kind]:'DESAIN BARU',w*.075,h*.218,w*(photo ? .54:.85),h*(lineup ? .13:.25),Math.round(Math.min(w*(photo ? .075:.143),h*(lineup ? .095:.14))),white,900),
   rect('Panel konten',w*.075,h*top,w*.85,h*(.862-top),'#263b35'),
   rect('Aksen informasi',w*.075,h*top,Math.max(10,w*.008),h*(.862-top),ink));
  if(photo)layers.push(rect('Foto atau logo',w*.655,h*.18,w*.27,h*.29,'#162421'));
  const content=(name,value,y,height,size,col=white)=>text(name,value,w*.108,h*y,w*.788,h*height,Math.round(Math.min(w*size,h*height*.8)),col,800);
  if(lineup){
   layers.push(content('Formasi','Tambahkan formasi',.42,.063,.04,accent),
    text('Pemain 1–6','Tambahkan nama pemain',w*.108,h*.505,w*.375,h*.335,Math.round(Math.min(w*.036,h*.046))),
    text('Pemain 7–11','',w*.51,h*.505,w*.385,h*.335,Math.round(Math.min(w*.036,h*.046))));
  }else{
   const info={
    matchday:['Lawan','Tambahkan tim lawan','Tanggal dan jam','Tambahkan tanggal dan jam','Lokasi',str(context.venue)||'Tambahkan lokasi'],
    motm:['Nama pemain',person,'Pertandingan','Tambahkan pertandingan','Pencapaian','Tambahkan pencapaian'],
    sponsor:['Nama mitra','Tambahkan mitra','Bentuk dukungan','Tambahkan bentuk dukungan','Periode',''],
    recruit:['Posisi','Tambahkan posisi','Syarat dan batas waktu','Tambahkan syarat dan batas waktu','Cara mendaftar','Tambahkan cara mendaftar']
   };
   if(Object.hasOwn(info,kind)){
    const [a,b,c,d,e,f]=info[kind];
    layers.push(content(a,b,.56,.116,.079),content(c,d,.692,.073,.044,ink),content(e,f,.778,.068,.04));
   }else layers.push(content('Teks yang dapat diedit','Tambahkan isi karya',.585,.23,.04));
  }
 }
 layers.push(text('Footer','GASBOLA  /  CREATIVE STUDIO',w*.075,h*.9,w*.85,h*.07,Math.round(Math.min(w*.025,h*.035)),'#a9bcb2',600));
 for(const l of layers)if(l.type==='text'&&l.color===accent)l.color=readableAccent(accent);
 return {version:1,width:w,height:h,ratio:sizes[ratio]?ratio:'4:5',background:dark,demo:context.demo===true,layers};
}
function contextualProject(m,context={}){
 const w=1080,h=1350,accent=color(context.accent,'#bfe878'),ink='#111d19',paper='#edf5ef',muted='#acbfb3',layers=[];
 const add=(type,name,props)=>layers.push(base(type,{name,...props}));
 const text=(name,value,x,y,ww,hh,size,col=paper,weight=700,font='sport')=>{if(value!==null&&value!==undefined&&String(value).trim())add('text',name,{text:String(value).slice(0,600),x,y,w:ww,h:hh,size,color:col,weight,font})};
 const rect=(name,x,y,ww,hh,col)=>add('rect',name,{x,y,w:ww,h:hh,color:col});
 const club=m.kind==='club',title=m.attributes?'PLAYER PERFORMANCE':m.period?'WEEKLY JOURNAL':m.recap?'MATCH REPORT':m.kicker||(club?'CLUB IDENTITY':'PLAYER PROFILE');
 rect('Aksen',0,0,16,h,accent);rect('Panel identitas',48,130,984,430,'#20372d');rect('Area foto',630,146,386,398,'#2d4739');
 text('Identitas media','GASBOLA / '+title,48,70,984,60,32,accent,850);
 text('Nama',m.name,70,190,535,190,66,paper,900);
 text('Identitas',[m.position,m.jersey?'#'+m.jersey:'',m.city].filter(Boolean).join(' · '),72,387,520,82,31,muted,650);
 text('Lingkup',m.scope,72,478,520,64,28,accent,700);
 let y=590;
 if(m.period){text('Edisi',m.period,48,y,984,50,34,accent,800);y+=65}
 if(Array.isArray(m.stats)){const labels=['Main','Gol','Assist','Save','Own goal','MOTM'];const vals=m.stats.slice(0,6).map((v,i)=>Number.isFinite(v)?labels[i]+' '+v:labels[i]+' —');rect('Panel statistik',48,y,984,104,'#20372d');text('Statistik tercatat',vals.slice(0,3).join('   ·   '),70,y+12,940,43,35,accent,800);text('Statistik tambahan',vals.slice(3).join('   ·   '),70,y+56,940,40,30,paper,700);y+=128}
 if(Array.isArray(m.attributes)){text('Dasar performa','Persentase laga tercatat · bukan rating kemampuan',48,y,984,48,30,muted,600);y+=58;for(const a of m.attributes.slice(0,6)){text('Atribut '+str(a.label,50),[a.label,a.value===null?'—':a.value+'%',Number.isFinite(a.count)&&Number.isFinite(a.total)?a.count+'/'+a.total+' laga':''].filter(Boolean).join('   ·   '),48,y,984,52,32,paper,700);y+=57}}
 else if(m.recap){const r=m.recap;text('Rekap',[r.date,r.completed+' / '+r.total+' laga selesai','Halaman '+r.page+'/'+r.pages].join(' · '),48,y,984,66,30,accent,700);y+=75;for(const row of (r.results||[]).slice(0,6)){text('Hasil pertandingan',[row.home,row.score,row.away,row.detail].filter(Boolean).join('   ·   '),48,y,984,76,30,paper,700);y+=82}}
 else for(const row of (m.lines||[]).slice(0,2)){text('Label '+str(row[0]),row[0],48,y,984,38,27,accent,800);text('Informasi '+str(row[0]),[row[1],row[2]].filter(Boolean).join(' · '),48,y+40,984,100,36,paper,700);y+=160}
 text('Footer','GASBOLA / DRAF MEDIA KLUB · TINJAU SEBELUM PUBLIKASI',48,1280,984,42,24,muted,600);
 return validate({version:1,width:w,height:h,ratio:'4:5',background:ink,demo:m.demo===true||context.demo===true,layers})
}
function quickTextLayers(p){return p.layers.filter(l=>l.type==='text'&&l.visible&&!l.locked&&!['Footer','Identitas media'].includes(l.name)).slice(0,8)}
function templatePhotoSlot(p){
 const frames=['Panel foto klub','Area desain jersey','Area foto','Foto pemain','Foto atau logo'];
 const frame=p.layers.find(l=>l.type==='rect'&&l.visible&&!l.locked&&frames.includes(l.name));
 if(!frame)return null;
 const existing=p.layers.find(l=>l.type==='image'&&l.name==='Foto template'&&l.visible&&!l.locked);
 if(!existing&&p.layers.some(l=>l.type==='image'&&l.name==='Foto template'))return null;
 return {frame,existing};
}
function placeTemplatePhoto(p,src){
 const slot=templatePhotoSlot(p);if(!slot)throw Error('Area foto tidak tersedia.');
 const {frame,existing}=slot;
 if(existing)return {project:validate({...p,layers:p.layers.map(l=>l.id===existing.id?{...l,src}:l)}),selected:existing.id};
 if(p.layers.length>=32)throw Error('Maksimal 32 layer.');
 const image=base('image',{name:'Foto template',src,x:frame.x,y:frame.y,w:frame.w,h:frame.h,rotation:frame.rotation});
 const layers=p.layers.flatMap(l=>l.id===frame.id?[l,image]:['Petunjuk foto','Petunjuk desain'].includes(l.name)&&!l.locked?[]:[l]);
 return {project:validate({...p,layers}),selected:image.id};
}
function validate(raw){
 if(!raw||raw.version!==1||!Object.hasOwn(sizes,raw.ratio)||raw.width!==sizes[raw.ratio][0]||raw.height!==sizes[raw.ratio][1]||!Array.isArray(raw.layers)||raw.layers.length>32||typeof raw.demo!=='boolean'||color(raw.background,'')==='')throw Error('Format proyek tidak valid.');
 let bytes=0,imageCount=0;const used=new Set(),layers=raw.layers.map(o=>{
  if(!o||!['text','rect','ellipse','image'].includes(o.type)||typeof o.id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(o.id)||used.has(o.id))throw Error('Layer tidak valid.');
  used.add(o.id);
  if(o.type==='image'&&(++imageCount>12||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(o.src||'')||(bytes+=o.src.length)>8000000))throw Error('Aset proyek tidak valid atau terlalu besar.');
  return {id:o.id,type:o.type,name:str(o.name,80)||'Layer',x:num(o.x,-raw.width,raw.width*2,0),y:num(o.y,-raw.height,raw.height*2,0),w:num(o.w,10,raw.width*2,200),h:num(o.h,10,raw.height*2,100),rotation:num(o.rotation,-180,180,0),opacity:num(o.opacity,0,1,1),visible:o.visible!==false,locked:o.locked===true,color:color(o.color),text:str(o.text,600),font:Object.hasOwn(fonts,o.font)?o.font:'sport',weight:[400,600,700,800,900].includes(o.weight)?o.weight:700,size:num(o.size,12,260,48),align:['left','center','right'].includes(o.align)?o.align:'left',src:o.type==='image'?o.src:''};
 });
 return {version:1,width:raw.width,height:raw.height,ratio:raw.ratio,background:raw.background,demo:raw.demo,layers};
}
function resize(project,ratio){if(!Object.hasOwn(sizes,ratio))throw Error('Rasio tidak valid.');const [w,h]=sizes[ratio],sx=w/project.width,sy=h/project.height;return validate({...project,ratio,width:w,height:h,layers:project.layers.map(o=>({...o,x:o.x*sx,y:o.y*sy,w:o.w*sx,h:o.h*sy,size:clamp(o.size*Math.sqrt(sx*sy),12,260)}))})}
function hit(o,x,y){const a=-o.rotation*Math.PI/180,dx=x-o.x-o.w/2,dy=y-o.y-o.h/2;return Math.abs(dx*Math.cos(a)-dy*Math.sin(a))<=o.w/2&&Math.abs(dx*Math.sin(a)+dy*Math.cos(a))<=o.h/2}
function rotatePoint(x,y,deg){const a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return {x:x*c-y*s,y:x*s+y*c}}
function transformHandles(o,unit=1){const c={x:o.x+o.w/2,y:o.y+o.h/2};return [[-1,-1],[1,-1],[-1,1],[1,1]].map(([sx,sy])=>({sx,sy,mode:'resize',...(()=>{const q=rotatePoint(sx*o.w/2,sy*o.h/2,o.rotation);return {x:c.x+q.x,y:c.y+q.y}})()})).concat([(()=>{const q=rotatePoint(0,-o.h/2-28*unit,o.rotation);return {mode:'rotate',x:c.x+q.x,y:c.y+q.y}})()])}
function resizeObject(o,sx,sy,dx,dy,width,height,keepRatio=false){const d=rotatePoint(dx,dy,-o.rotation);let w=Math.max(10,Math.min(width*2,o.w+sx*d.x)),h=Math.max(10,Math.min(height*2,o.h+sy*d.y));if(keepRatio){const min=Math.max(10/o.w,10/o.h),max=Math.min(width*2/o.w,height*2/o.h);const k=Math.max(min,Math.min(max,Math.abs(w/o.w-1)>Math.abs(h/o.h-1)?w/o.w:h/o.h));w=o.w*k;h=o.h*k}const q=rotatePoint(sx*(w-o.w)/2,sy*(h-o.h)/2,o.rotation);return {...o,w,h,x:Math.max(-width,Math.min(width*2,o.x+o.w/2+q.x-w/2)),y:Math.max(-height,Math.min(height*2,o.y+o.h/2+q.y-h/2)),size:o.type==='text'&&keepRatio?Math.max(12,Math.min(260,o.size*w/o.w)):o.size}}
function snapObject(o,others,width,height,tolerance){const bounds=l=>{const a=l.rotation*Math.PI/180,w=Math.abs(Math.cos(a))*l.w+Math.abs(Math.sin(a))*l.h,h=Math.abs(Math.sin(a))*l.w+Math.abs(Math.cos(a))*l.h,cx=l.x+l.w/2,cy=l.y+l.h/2;return {x:[cx-w/2,cx,cx+w/2],y:[cy-h/2,cy,cy+h/2]}};const targets={x:[0,width/2,width],y:[0,height/2,height]};for(const l of others){if(l.id===o.id||!l.visible)continue;const b=bounds(l);targets.x.push(...b.x);targets.y.push(...b.y)}const b=bounds(o),guides={};const next={...o};for(const axis of ['x','y']){let best=tolerance+1;for(const v of b[axis])for(const t of targets[axis]){const d=t-v;if(Math.abs(d)<=tolerance&&Math.abs(d)<Math.abs(best)){best=d;guides[axis]=t}}if(Math.abs(best)<=tolerance){const max=axis==='x'?width:height,position=next[axis]+best;if(position>=-max&&position<=max*2)next[axis]=position;else delete guides[axis]}}return {layer:next,guides}}
function angleObject(o,start,end,quantize=false){const cx=o.x+o.w/2,cy=o.y+o.h/2,a=v=>Math.atan2(v.y-cy,v.x-cx);let deg=o.rotation+(a(end)-a(start))*180/Math.PI;if(quantize)deg=Math.round(deg/15)*15;return {...o,rotation:((deg+180)%360+360)%360-180}}
function moveLayer(p,id,delta){if(!Number.isInteger(delta))return p;const i=p.layers.findIndex(o=>o.id===id),j=i+delta;if(i<0||j<0||j>=p.layers.length||p.layers[i].locked)return p;const layers=p.layers.slice();[layers[i],layers[j]]=[layers[j],layers[i]];return {...p,layers}}
function history(limit=25){let past=[],future=[];return {record(p){past.push(p);if(past.length>limit)past.shift();future=[]},retained(p){return [p,...past,...future]},dropOldest(){if(past.length){past.shift();return true}if(future.length){future.shift();return true}return false},undo(p){if(!past.length)return p;future.push(p);return past.pop()},redo(p){if(!future.length)return p;past.push(p);return future.pop()},canUndo:()=>past.length>0,canRedo:()=>future.length>0}}
// Use the same deterministic layout for preview and exported canvas.
function imageGeometry(iw,ih,w,h,fill=false){
 const scale=(fill?Math.max:Math.min)(w/iw,h/ih);
 return {x:-iw*scale/2,y:-ih*scale/2,w:iw*scale,h:ih*scale};
}
function fitText(o,measure){
 const max=Math.max(12,Math.floor(o.size)),min=Math.min(max,Math.max(12,Math.ceil(max*.48)));
 function rowsAt(size){
  let split=false;const rows=[];for(const paragraph of o.text.split('\n')){
   let row='';for(const word of paragraph.trim().split(/\s+/)){
    if(!word)continue;
    const candidate=row?row+' '+word:word;
    if(measure(candidate,size)<=o.w){row=candidate;continue}
    if(row){rows.push(row);row=''}
    for(const ch of Array.from(word)){if(row&&measure(row+ch,size)>o.w){rows.push(row);split=true;row=''}row+=ch}
   }rows.push(row);
  }
  return {rows,size,split,line:size*1.15,fits:rows.length*size*1.15<=o.h&&rows.every(row=>measure(row,size)<=o.w)};
 }
 let low=min,high=max,best=null;
 while(low<=high){const mid=Math.floor((low+high)/2),v=rowsAt(mid);if(v.fits){best=v;low=mid+1}else high=mid-1}
 if(best?.split){
  // Prefer intact names and titles if a smaller readable size fits.
  low=min;high=best.size-1;
  while(low<=high){
   const mid=Math.floor((low+high)/2),v=rowsAt(mid);
   if(v.fits&&!v.split){best=v;low=mid+1}else high=mid-1;
  }
 }
 return best||rowsAt(min);
}
function textFits(layer,g){
 return fitText(layer,(value,size)=>{g.font=layer.weight+' '+size+'px '+fonts[layer.font];return g.measureText(value).width}).fits;
}
function exportName(context,kind,ext,demo=false){
 const slug=v=>str(v,100).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48).replace(/-+$/,'');
 return [demo?'demo':'gasbola',slug(context.club||context.player)||'desain',slug(kind)||'karya'].join('-')+'.'+ext;
}
function paint(canvas,p,images,selected=null,selection=false,unit=1,guides={}){
 if(canvas.width!==p.width)canvas.width=p.width;if(canvas.height!==p.height)canvas.height=p.height;
 const g=canvas.getContext('2d');g.clearRect(0,0,p.width,p.height);g.fillStyle=p.background;g.fillRect(0,0,p.width,p.height);
 for(const o of p.layers){if(!o.visible)continue;g.save();g.translate(o.x+o.w/2,o.y+o.h/2);g.rotate(o.rotation*Math.PI/180);g.globalAlpha=o.opacity;g.fillStyle=o.color;
  if(o.type==='rect')g.fillRect(-o.w/2,-o.h/2,o.w,o.h);
  if(o.type==='ellipse'){g.beginPath();g.ellipse(0,0,o.w/2,o.h/2,0,0,Math.PI*2);g.fill()}
  if(o.type==='image'){const im=images.get(o.src);if(im){const fill=o.name==='Visual AI · latar'||o.name==='Foto template'&&p.layers.some(l=>l.type==='rect'&&['Panel foto klub','Area foto'].includes(l.name));const r=imageGeometry(im.naturalWidth,im.naturalHeight,o.w,o.h,fill);g.beginPath();g.rect(-o.w/2,-o.h/2,o.w,o.h);g.clip();g.drawImage(im,r.x,r.y,r.w,r.h)}}
  if(o.type==='text'){
   g.beginPath();g.rect(-o.w/2,-o.h/2,o.w,o.h);g.clip();g.textBaseline='top';g.textAlign=o.align;
   const font=size=>o.weight+' '+size+'px '+fonts[o.font],layout=fitText(o,(value,size)=>{g.font=font(size);return g.measureText(value).width});g.font=font(layout.size);
   const x=o.align==='left'?-o.w/2:o.align==='center'?0:o.w/2;let y=-o.h/2;
   for(const row of layout.rows){if(y+layout.size>o.h/2)break;g.fillText(row,x,y,o.w);y+=layout.line}
  }
  g.restore();
 }
 if(p.demo){g.fillStyle='#142820';g.fillRect(0,0,p.width,Math.max(42,p.height*.045));g.fillStyle='#d9f76b';g.font='800 '+Math.max(20,p.width*.024)+'px system-ui';g.textBaseline='middle';g.textAlign='center';g.fillText('DEMO · DATA FIKTIF',p.width/2,Math.max(42,p.height*.045)/2)}
 if(selection){g.save();g.strokeStyle='#bfe878';g.lineWidth=unit;g.setLineDash([4*unit,4*unit]);for(const axis of ['x','y'])if(Number.isFinite(guides[axis])){g.beginPath();if(axis==='x'){g.moveTo(guides.x,0);g.lineTo(guides.x,p.height)}else{g.moveTo(0,guides.y);g.lineTo(p.width,guides.y)}g.stroke()}g.restore()}
 const o=selection&&p.layers.find(v=>v.id===selected&&v.visible);if(o){g.save();g.translate(o.x+o.w/2,o.y+o.h/2);g.rotate(o.rotation*Math.PI/180);g.strokeStyle=o.locked?'#c5d0c8':'#a2f3cc';g.lineWidth=1.5*unit;g.setLineDash(o.locked?[4*unit,4*unit]:[]);g.strokeRect(-o.w/2,-o.h/2,o.w,o.h);if(!o.locked){g.beginPath();g.moveTo(0,-o.h/2);g.lineTo(0,-o.h/2-28*unit);g.stroke()}g.restore();if(!o.locked){g.save();g.strokeStyle='#0c3225';g.fillStyle='#fff';g.lineWidth=1.5*unit;for(const h of transformHandles(o,unit)){g.beginPath();if(h.mode==='rotate')g.arc(h.x,h.y,5*unit,0,Math.PI*2);else g.rect(h.x-4.5*unit,h.y-4.5*unit,9*unit,9*unit);g.fill();g.stroke()}g.restore()}}
}
async function decode(src){const im=new Image();im.src=src;await im.decode();if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth*im.naturalHeight>40000000)throw Error('Resolusi gambar tidak didukung.');return im}
async function imageAsset(file,{cloud=false}={}){
 if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||!file.size||file.size>8*1024*1024)throw Error('Gunakan JPG, PNG atau WebP hingga 8 MB.');
 const b=new Uint8Array(await file.slice(0,12).arrayBuffer()),s=String.fromCharCode(...b);
 if(!(b[0]===255&&b[1]===216&&b[2]===255)&&!s.startsWith('\x89PNG\r\n\x1a\n')&&!(s.startsWith('RIFF')&&s.slice(8,12)==='WEBP'))throw Error('Isi gambar tidak valid.');
 const u=URL.createObjectURL(file);try{const im=await decode(u),c=document.createElement('canvas'),k=Math.min(1,1200/Math.max(im.naturalWidth,im.naturalHeight));c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));c.getContext('2d').drawImage(im,0,0,c.width,c.height);let src=c.toDataURL('image/png');const max=cloud?4*Math.ceil(524288/3)+22:3500000;const exceeds=()=>((src.length-22)*3/4-(src.endsWith('==')?2:src.endsWith('=')?1:0))>524288;if(cloud){while(exceeds()&&Math.max(c.width,c.height)>256){const scale=Math.min(.88,Math.sqrt(max/src.length)*.96);c.width=Math.max(1,Math.floor(c.width*scale));c.height=Math.max(1,Math.floor(c.height*scale));c.getContext('2d').drawImage(im,0,0,c.width,c.height);src=c.toDataURL('image/png')}if(exceeds())throw Error('Foto terlalu kompleks untuk penyimpanan cloud.')}else if(src.length>max)throw Error('Gambar terlalu kompleks. Kecilkan resolusi terlebih dahulu.');return src}finally{URL.revokeObjectURL(u)}
}
// Re-open a reviewed render at its actual aspect without drawing an unrelated template on top.
async function reviewedProject(file,{demo=false,cloud=false}={}){
 const src=await imageAsset(file,{cloud}),im=await decode(src);
 const match=Object.entries(sizes).find(([, [w,h]])=>Math.abs(im.naturalWidth*h-im.naturalHeight*w)<=Math.max(w,h));
 if(!match)throw Error('Rasio gambar tidak didukung.');
 const [ratio,[width,height]]=match;
 return validate({version:1,ratio,width,height,demo,background:'#ffffff',
  layers:[base('image',{name:'Hasil Studio',src,x:0,y:0,w:width,h:height})]});
}
function mount(host,{context={},active=()=>true,onAI=null,initialProject=null,library=null,initialTemplate='player',workspaceLabel='',localOnlyNote=''}={}){
 const startKind=['player','club','cover','jersey','matchday','lineup','motm','sponsor','recruit','blank'].includes(initialTemplate)?initialTemplate:'player';
 const preferredLayer=doc=>doc.layers.find(l=>['Nama pemain','Nama klub','Nama','Teks yang dapat diedit'].includes(l.name)&&l.type==='text')?.id||doc.layers.find(l=>l.type==='text'&&l.name==='Judul')?.id||doc.layers.at(-1)?.id;
 let p=initialProject?validate({...initialProject,demo:initialProject.demo||context.demo===true}):validate(template(startKind,context)),selected=preferredLayer(p),images=new Map(),h=history(),drag=null,busy=false,zoom=100,guides={},snapEnabled=true;
 let downloaded=p,templateKinds=new WeakMap([[p,initialProject?'contextual':startKind]]),cloudBusy=false,cloudSaved=null,cloudPanel=null,cloudBoundId=null,cloudTitle='',cloudName=null,cloudControls=()=>{};
 host.classList.add('gb-layer-studio');host.innerHTML='<div class="gb-layer-top"><div><small>GASBOLA / CREATIVE STUDIO</small><h2>Desain Anda</h2><p>Ubah teks dan foto, lalu unduh hasilnya.</p></div><div class="gb-layer-export"><button type="button" data-do="png" class="primary">Unduh gambar (PNG)</button><button type="button" data-do="jpg" class="gb-layer-advanced">Unduh JPG</button><button type="button" data-do="save">Unduh proyek</button></div></div><div class="gb-layer-controls"><label>1 · Jenis desain<select data-field="template"><option value="player">Profil pemain</option><option value="club">Profil klub</option><option value="cover">Banner klub</option><option value="jersey">Konsep jersey</option><option value="matchday">Poster pertandingan</option><option value="lineup">Susunan pemain</option><option value="motm">Pemain terbaik</option><option value="sponsor">Sponsor</option><option value="recruit">Rekrutmen</option><option value="blank">Desain bebas</option></select></label><label>Ukuran<select data-field="ratio"><option value="4:5">4:5 · Feed</option><option value="1:1">1:1 · Persegi</option><option value="9:16">9:16 · Story</option><option value="16:9">16:9 · Layar lebar</option></select></label><label>Warna dasar<input type="color" data-field="background"></label><button type="button" data-do="undo">Urungkan</button><button type="button" data-do="redo">Ulangi</button><button type="button" data-mode-toggle aria-pressed="false">Alat lanjutan</button><label class="gb-layer-file gb-layer-advanced">Buka file proyek<input type="file" data-file="project" accept=".json,application/json"></label></div><div class="gb-layer-layout"><aside class="gb-layer-sidebar"><h3>Layer desain</h3><p class="gb-layer-help">Ketuk bagian untuk mengubahnya.</p><div class="gb-layer-add"><button type="button" data-do="text" class="gb-layer-advanced">+ Teks</button><button type="button" data-do="rect" class="gb-layer-advanced">+ Kotak</button><button type="button" data-do="ellipse" class="gb-layer-advanced">+ Lingkaran</button><label class="gb-layer-file">+ Gambar<input type="file" data-file="image" accept="image/png,image/jpeg,image/webp"></label></div><div data-layers class="gb-layer-list"></div><div class="gb-layer-order"><button type="button" data-do="up" class="gb-layer-advanced">Naik layer</button><button type="button" data-do="down" class="gb-layer-advanced">Turun layer</button><button type="button" data-do="duplicate" class="gb-layer-advanced">Duplikat</button><button type="button" data-do="delete">Hapus bagian</button></div></aside><main class="gb-layer-stage"><div class="gb-layer-stagebar"><span data-dimensions></span><button type="button" class="gb-layer-advanced" data-smart-snap aria-pressed="true" title="Sejajarkan otomatis ke artboard dan layer lain">Smart guides</button><label class="gb-layer-advanced">Zoom<select data-field="zoom"><option value="75">75%</option><option value="100" selected>Fit</option><option value="150">150%</option></select></label></div><div class="gb-layer-scroll"><canvas tabindex="0" aria-label="Artboard desain. Pilih layer dan geser atau gunakan tombol panah." class="gb-layer-canvas"></canvas></div><p class="gb-layer-hint"><span class="gb-layer-simple-only">3 · Tinjau hasil. Untuk mengatur posisi objek, buka Alat lanjutan.</span><span class="gb-layer-advanced">Ketuk teks atau gambar pada kanvas untuk mengedit. Geser untuk mengatur posisi.</span></p></main><aside class="gb-layer-inspector"><h3>Pengaturan objek</h3><p class="gb-layer-help" data-selected-name></p><div data-inspector></div><div class="gb-layer-align gb-layer-advanced"><button type="button" data-do="centerX">Tengah X</button><button type="button" data-do="centerY">Tengah Y</button><button type="button" data-do="snap">Snap 10 px</button></div></aside></div><p class="gb-layer-status" role="status"></p><p class="gb-layer-disclaimer" data-project-state aria-live="polite"></p><p class="gb-layer-disclaimer">Unduh proyek untuk melanjutkan pengeditan nanti. Periksa fakta dan izin foto sebelum membagikan gambar.</p>';
 if(workspaceLabel)host.querySelector('.gb-layer-top h2').textContent=workspaceLabel;
 if(!library&&localOnlyNote)host.querySelector('.gb-layer-top p').textContent=localOnlyNote;
 host.dataset.editorMode='simple';const stage=host.querySelector('.gb-layer-stage'),addTools=host.querySelector('.gb-layer-add');stage.insertBefore(addTools,stage.querySelector('.gb-layer-scroll'));const quick=document.createElement('section');quick.className='gb-layer-quick';quick.setAttribute('aria-label','Isi konten desain');quick.innerHTML='<h3>2 · Isi konten</h3><p>Ubah informasi di bawah. Desain menyesuaikan secara otomatis.</p><div data-quick-fields></div>';host.querySelector('.gb-layer-layout').prepend(quick);const slotLabel=document.createElement('span');slotLabel.textContent='Tambah gambar';const imageInput=host.querySelector('[data-file=image]');imageInput.parentElement.firstChild.textContent='';imageInput.before(slotLabel);
 const review=document.createElement('button');
 review.type='button';review.hidden=true;quick.append(review);
 function reviewText(){
  const fields=Array.from(quick.querySelectorAll('[data-quick-edit]'));
  const issues=fields.filter(t=>t.getAttribute('aria-invalid')==='true'||(!t.value.trim()&&!['Periode','Pemain 7–11'].includes(p.layers.find(l=>l.id===t.dataset.quickEdit)?.name)));
  review.hidden=!issues.length;review.disabled=busy;
  review.textContent='Periksa '+issues.length+' isian kosong atau terlalu panjang';
  review.onclick=()=>{if(current()&&!busy&&!drag)issues[0]?.focus()};
 }
 const pngButton=host.querySelector('[data-do=png]');
 const bottomExport=pngButton.cloneNode(true);
 bottomExport.removeAttribute('data-do');
 bottomExport.onclick=()=>pngButton.click();
 bottomExport.classList.add('gb-layer-mobile-download');
 stage.append(bottomExport);
 const importedOption=document.createElement('option');importedOption.value='imported';importedOption.textContent='Proyek dibuka';importedOption.disabled=true;host.querySelector('[data-field=template]').append(importedOption);
 if(initialProject){const select=host.querySelector('[data-field=template]'),o=document.createElement('option');o.value='contextual';o.textContent='Desain dari data';select.prepend(o);select.value='contextual'}
 if(onAI){const b=document.createElement('button');b.type='button';b.className='primary';b.textContent='Hasilkan dengan AI';host.querySelector('.gb-layer-export').prepend(b);b.onclick=()=>{if(current()&&!busy&&!drag)onAI({kind:templateKinds.get(p)||'imported',ratio:p.ratio})}}
 const q=s=>host.querySelector(s),canvas=q('canvas'),status=q('[role=status]'),current=()=>host.isConnected&&active(),say=s=>{if(current())status.textContent=s},get=()=>p.layers.find(o=>o.id===selected),el=(tag,txt,parent)=>{const n=document.createElement(tag);if(txt!==null)n.textContent=txt;parent.append(n);return n};
 const unit=()=>p.width/Math.max(1,canvas.getBoundingClientRect().width);const draw=()=>{if(current())paint(canvas,p,images,selected,host.dataset.editorMode==='advanced',unit(),guides)};q('[data-smart-snap]').onclick=e=>{if(!current()||busy||drag)return;snapEnabled=!snapEnabled;e.currentTarget.setAttribute('aria-pressed',String(snapEnabled));guides={};draw()};
 function projectState(){const dirty=!!cloudBoundId&&!!library?.status().blocked||p!==downloaded&&p!==cloudSaved||!!cloudBoundId&&cloudName?.value.trim()!==cloudTitle;host.dataset.unsaved=String(dirty);host.dataset.cloudBusy=String(cloudBusy);q('[data-project-state]').textContent=cloudBusy?'Memproses proyek cloud…':busy?'Memproses aset proyek…':dirty?'Perubahan belum disimpan. Unduh proyek agar bisa diedit lagi.':p===cloudSaved?'Perubahan terakhir terverifikasi di cloud.':downloaded===p&&templateKinds.get(p)==='imported'?'Proyek dibuka dari file lokal.':'Tidak ada perubahan sejak proyek dibuka atau unduhan terakhir.';}
 q('[data-mode-toggle]').onclick=e=>{if(!current()||busy||drag)return;const advanced=host.dataset.editorMode!=='advanced';host.dataset.editorMode=advanced?'advanced':'simple';e.currentTarget.setAttribute('aria-pressed',String(advanced));e.currentTarget.textContent=advanced?'Mode sederhana':'Alat lanjutan';refresh()};
 function refreshQuick(){const fields=q('[data-quick-fields]');fields.replaceChildren();const slot=templatePhotoSlot(p),simple=host.dataset.editorMode==='simple';slotLabel.textContent=simple&&slot?(slot.existing?'Ganti foto desain':'Isi foto desain'):'+ Gambar';imageInput.disabled=busy;for(const layer of quickTextLayers(p)){const label=el('label',layer.name,fields),input=el('textarea',null,label);input.rows=layer.name==='Pemain 1–6'?6:layer.name==='Pemain 7–11'?5:layer.text.length>70?3:1;
 if(layer.name.startsWith('Pemain '))input.placeholder='Satu nama per baris';
 const warning=el('small','Teks terlalu panjang. Ringkas agar seluruhnya terlihat.',label);
 warning.className='gb-layer-warning';
 const checkFit=l=>{warning.hidden=textFits(l,canvas.getContext('2d'));input.setAttribute('aria-invalid',String(!warning.hidden))};
 checkFit(layer);input.maxLength=600;if(/^Tambahkan /.test(layer.text)&&templateKinds.get(p)!=='imported'&&templateKinds.get(p)!=='contextual'){input.placeholder=layer.text;input.value=''}else input.value=layer.text;input.dataset.quickEdit=layer.id;input.disabled=busy;let recorded=false;input.onfocus=()=>{recorded=false};input.oninput=()=>{if(!current()||busy||drag)return;const old=p,target=p.layers.find(l=>l.id===layer.id&&l.type==='text'&&l.visible&&!l.locked);if(!target||target.text===input.value)return;const next=validate({...p,layers:p.layers.map(l=>l.id===target.id?{...l,text:input.value}:l)});if(!recorded){h.record(old);recorded=true}p=next;say('');checkFit(p.layers.find(l=>l.id===target.id));reviewText();templateKinds.set(p,templateKinds.get(old)||'imported');projectState();cloudControls();q('[data-do=undo]').disabled=!h.canUndo();q('[data-do=redo]').disabled=!h.canRedo();if(selected===target.id){const inspector=q('[data-prop=text]');if(inspector)inspector.value=target.id===selected?input.value:inspector.value}draw()};}quick.hidden=!simple||!fields.childElementCount;host.dataset.quickContent=String(fields.childElementCount>0)}
 function refresh(){if(!current())return;bottomExport.disabled=busy;pruneImages();projectState();cloudControls();q('[data-field=template]').value=templateKinds.get(p)||'imported';const o=get();q('[data-dimensions]').textContent=p.width+' × '+p.height+' px';q('[data-field=ratio]').value=p.ratio;q('[data-field=background]').value=p.background;canvas.style.width=zoom+'%';canvas.classList.toggle('gb-layer-zoom',zoom>100);draw();refreshQuick();reviewText();
  const ls=q('[data-layers]');ls.replaceChildren();for(const l of [...p.layers].reverse()){const b=el('button',null,ls);b.type='button';b.className='gb-layer-item';b.dataset.layer=l.id;b.setAttribute('aria-pressed',String(selected===l.id));el('span',l.name,b);el('small',(l.visible?'':'Tersembunyi · ')+(l.locked?'Terkunci · ':'')+({text:'Teks',image:'Foto',rect:'Bentuk',ellipse:'Bentuk'}[l.type]||l.type),b);b.onclick=()=>{if(!busy&&current()){selected=l.id;refresh()}}}
  const pane=q('[data-inspector]');pane.replaceChildren();q('[data-selected-name]').textContent=o?o.name:'Ketuk salah satu bagian desain.';if(o){
   function prop(label,key,type,min,max,step){const l=el('label',label,pane),i=el(type==='textarea'?'textarea':'input',null,l);if(type!=='textarea')i.type=type;i.dataset.prop=key;if(['name','visible','locked','x','y','w','h','rotation','opacity'].includes(key))l.classList.add('gb-layer-advanced');if(type==='checkbox')i.checked=o[key];else i.value=o[key];if(min!==undefined)i.min=min;if(max!==undefined)i.max=max;if(step!==undefined)i.step=step;if(type==='textarea')i.maxLength=600;if(key==='name')i.maxLength=80;i.disabled=o.locked&&key!=='locked';i.onchange=()=>{if(!current()||busy)return;const v=type==='checkbox'?i.checked:type==='number'?Number(i.value):i.value;try{change(key,v)}catch(e){say(e.message);refresh()}}}
   function select(label,key,options){const l=el('label',label,pane),s=el('select',null,l);s.dataset.prop=key;if(['font','weight','align'].includes(key))l.classList.add('gb-layer-advanced');for(const [v,n] of options){const z=el('option',n,s);z.value=v}s.value=o[key];s.disabled=o.locked;s.onchange=()=>change(key,key==='weight'?Number(s.value):s.value)}
   prop('Nama layer','name','text');prop('Tampilkan','visible','checkbox');prop('Kunci objek','locked','checkbox');prop('X','x','number',-p.width,p.width*2,1);prop('Y','y','number',-p.height,p.height*2,1);prop('Lebar','w','number',10,p.width*2,1);prop('Tinggi','h','number',10,p.height*2,1);prop('Rotasi','rotation','number',-180,180,1);prop('Opasitas','opacity','number',0,1,.05);
   if(o.type==='text')prop('Isi teks','text','textarea');if(o.type!=='image')prop('Warna','color','color');if(o.type==='text'){select('Font','font',[['sport','Modern sport'],['editorial','Editorial serif'],['mono','Monospace']]);select('Ketebalan','weight',[400,600,700,800,900].map(v=>[v,String(v)]));prop('Ukuran font','size','number',12,260,1);select('Perataan','align',[['left','Kiri'],['center','Tengah'],['right','Kanan']])}
  }else el('p','Pilih teks, foto, atau bagian desain untuk mengedit.',pane);
  for(const b of host.querySelectorAll('[data-do]')){const k=b.dataset.do;b.disabled=busy||k==='undo'&&!h.canUndo()||k==='redo'&&!h.canRedo()||['up','down','duplicate','delete','centerX','centerY','snap'].includes(k)&&(!o||o.locked)||['text','rect','ellipse','duplicate'].includes(k)&&p.layers.length>=32}
 }
 function pruneImages(){
  const needed=()=>new Set(h.retained(p).flatMap(v=>v.layers.filter(o=>o.type==='image').map(o=>o.src)));
  let keep=needed(),pixels=()=>[...keep].reduce((n,src)=>{const im=images.get(src);return n+(im?im.naturalWidth*im.naturalHeight:0)},0);
  while((keep.size>20||pixels()>18000000)&&h.dropOldest())keep=needed();
  if(!busy)for(const src of images.keys())if(!keep.has(src))images.delete(src);
 }
 function commit(next,kind=templateKinds.get(p)||'imported'){const v=validate({...next,demo:p.demo||context.demo===true||next.demo===true});h.record(p);p=v;templateKinds.set(p,kind);if(!get())selected=preferredLayer(p)||null;refresh()}
 function change(key,val){const o=get();if(!current()||busy||drag||!o||o.locked&&key!=='locked')return;commit({...p,layers:p.layers.map(l=>l.id===o.id?{...l,[key]:val}:l)})}
 function add(o){if(p.layers.length>=32)throw Error('Maksimal 32 layer.');selected=o.id;commit({...p,layers:[...p.layers,o]})}
 function download(blob,name){if(!current())return false;const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}return true}
 async function loadImages(project){for(const o of project.layers.filter(o=>o.type==='image')){if(!images.has(o.src)){const im=await decode(o.src);if(im.naturalWidth>1200||im.naturalHeight>1200)throw Error('Dimensi aset proyek terlalu besar.');images.set(o.src,im)}}}
 function exportImage(type){if(p.layers.some(o=>o.type==='image'&&!images.has(o.src))){say('Aset belum siap. Buka ulang proyek.');return}const out=document.createElement('canvas'),g=out.getContext('2d');const overflow=p.layers.filter(o=>o.type==='text'&&o.visible&&!textFits(o,g));if(overflow.length){const target=overflow[0];
 if(host.dataset.editorMode==='simple')Array.from(host.querySelectorAll('[data-quick-edit]')).find(i=>i.dataset.quickEdit===target.id)?.focus();
 else{selected=target.id;refresh();q('[data-prop=text]')?.focus()}
 say('Teks terlalu panjang: '+overflow.map(o=>o.name).join(', ')+'. Ringkas teks atau perbesar areanya sebelum mengunduh.');return}const draft=p.layers.some(o=>o.visible&&o.type==='text'&&((!o.text.trim()&&!['Periode','Pemain 7–11'].includes(o.name))||/^(Tambahkan |Masukkan gambar jersey|Nama klub$|Nama pemain$|Teks baru$|DESAIN BARU$)/i.test(o.text.trim())||['Petunjuk foto','Petunjuk desain'].includes(o.name)));if(draft&&!confirm('Masih ada contoh atau petunjuk pengisian. Unduh sebagai draf?'))return;const revision=p,filename=exportName(context,templateKinds.get(p),type==='image/png'?'png':'jpg',p.demo);say('Menyiapkan gambar…');paint(out,p,images);out.toBlob(blob=>{if(!current())return;if(p!==revision||busy||drag){say('Desain berubah. Tinjau ulang sebelum mengunduh.');return}if(blob&&blob.type===type){download(blob,filename);say('Unduhan gambar dimulai.')}else say('Ekspor belum berhasil.')},type,.95)}
 host.querySelectorAll('[data-do]').forEach(b=>b.onclick=()=>{if(!current()||busy||drag)return;try{const k=b.dataset.do,o=get();if(k==='undo'||k==='redo'){p=k==='undo'?h.undo(p):h.redo(p);if(!get())selected=p.layers.at(-1)?.id||null;refresh();return}if(k==='png'||k==='jpg'){exportImage(k==='png'?'image/png':'image/jpeg');return}if(k==='save'){if(p.layers.some(o=>o.type==='image'&&!images.has(o.src)))throw Error('Aset belum siap. Buka ulang proyek.');if(download(new Blob([JSON.stringify(p)],{type:'application/json'}),exportName(context,templateKinds.get(p),'json',p.demo))){downloaded=p;projectState();say('Unduhan proyek dimulai. Periksa file JSON di perangkat Anda.')}return}if(['text','rect','ellipse'].includes(k)){add(base(k,{x:p.width*.15,y:p.height*.35,w:p.width*.6,h:p.height*.15,text:k==='text'?'Teks baru':'',color:k==='text'?'#eff4f1':color(context.accent,'#bfe878')}));return}if(!o||o.locked)return;if(k==='delete'){if(confirm('Hapus layer terpilih?'))commit({...p,layers:p.layers.filter(l=>l.id!==o.id)});return}if(k==='duplicate'){add({...o,id:id(),name:str(o.name+' salinan',80),x:o.x+20,y:o.y+20});return}if(k==='up'||k==='down'){const next=moveLayer(p,o.id,k==='up'?1:-1);if(next!==p)commit(next);return}if(k==='centerX')change('x',(p.width-o.w)/2);if(k==='centerY')change('y',(p.height-o.h)/2);if(k==='snap')commit({...p,layers:p.layers.map(l=>l.id===o.id?{...l,x:Math.round(l.x/10)*10,y:Math.round(l.y/10)*10}:l)})}catch(e){say(e.message)}});
 q('[data-field=template]').onchange=e=>{const kind=e.target.value;if(!current()||busy||drag||kind==='imported'||host.dataset.unsaved==='true'&&!confirm('Ganti template? Perubahan dapat diurungkan.')){if(current())e.target.value=templateKinds.get(p)||'imported';return}try{commit(kind==='contextual'&&initialProject?resize(initialProject,p.ratio):template(kind,{...context,demo:p.demo},kind==='cover'?'16:9':kind==='jersey'?'4:5':p.ratio),kind)}catch(err){say(err.message);refresh()}};
 q('[data-field=ratio]').onchange=e=>{if(current()&&!busy)commit(resize(p,e.target.value))};q('[data-field=background]').onchange=e=>{if(current()&&!busy)commit({...p,background:e.target.value})};q('[data-field=zoom]').onchange=e=>{zoom=Number(e.target.value);refresh()};
 for(const input of host.querySelectorAll('[data-file]'))input.onchange=async()=>{const f=input.files[0];input.value='';if(!f||busy||!current())return;busy=true;refresh();try{if(input.dataset.file==='project'){if(f.size>8500000)throw Error('Proyek terlalu besar.');const next=validate(JSON.parse(await f.text()));await loadImages(next);if(current()){if(host.dataset.unsaved==='true'&&!confirm('Buka proyek lain? Perubahan saat ini belum disimpan.'))return;cloudBoundId=null;cloudSaved=null;cloudTitle='';if(cloudName)cloudName.value='';commit(next,'imported');if(p.demo===next.demo)downloaded=p;projectState();say('Proyek dibuka.')}}else{const src=await imageAsset(f,{cloud:!!library&&!context.demo});const im=await decode(src);if(current()){images.set(src,im);if(host.dataset.editorMode==='simple'&&templatePhotoSlot(p)){const next=placeTemplatePhoto(p,src);selected=next.selected;commit(next.project);say('Foto ditempatkan pada area desain.')}else{add(base('image',{name:str(f.name,80),src,x:p.width*.2,y:p.height*.2,w:p.width*.6,h:p.height*.6}));say('Gambar ditambahkan.')}}}}catch(e){say(e.message||'Berkas tidak dapat dibaca.')}finally{busy=false;refresh()}};
 const point=e=>{const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)/Math.max(1,r.width)*p.width,y:(e.clientY-r.top)/Math.max(1,r.height)*p.height}};
 canvas.onpointerdown=e=>{if(!current()||busy||drag||e.button!==0||host.dataset.editorMode!=='advanced')return;const v=point(e),old=get(),u=unit(),t=(e.pointerType==='touch'?15:10)*u;const handle=old&&old.visible&&!old.locked?transformHandles(old,u).find(h=>Math.hypot(h.x-v.x,h.y-v.y)<=t):null;const o=handle?old:[...p.layers].reverse().find(l=>l.visible&&hit(l,v.x,v.y));selected=o?.id||null;refresh();if(!o||o.locked)return;e.preventDefault();canvas.focus({preventScroll:true});drag={id:e.pointerId,old:p,x:v.x,y:v.y,layer:o,mode:handle?.mode||'move',handle};canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(!drag||drag.id!==e.pointerId||!current())return;const v=point(e),d=drag,dx=v.x-d.x,dy=v.y-d.y;if(!dx&&!dy&&p===d.old)return;let next;guides={};if(d.mode==='resize'){next=resizeObject(d.layer,d.handle.sx,d.handle.sy,dx,dy,p.width,p.height,e.shiftKey||d.layer.type==='image')}else if(d.mode==='rotate'){next=angleObject(d.layer,{x:d.x,y:d.y},v,e.shiftKey)}else{next={...d.layer,x:clamp(d.layer.x+dx,-p.width,p.width*2),y:clamp(d.layer.y+dy,-p.height,p.height*2)};if(snapEnabled&&!e.altKey){const s=snapObject(next,d.old.layers,p.width,p.height,Math.min(30,6*unit()));next=s.layer;guides=s.guides}}p={...d.old,layers:d.old.layers.map(o=>o.id===next.id?next:o)};draw()};
 canvas.onpointerup=e=>{if(!drag||drag.id!==e.pointerId)return;const old=drag.old;drag=null;guides={};if(p!==old){try{p=validate(p);templateKinds.set(p,templateKinds.get(old)||'imported');h.record(old)}catch(err){p=old;say(err.message)}}refresh()};const cancelDrag=()=>{if(drag){p=drag.old;drag=null;guides={};refresh()}};canvas.onpointercancel=cancelDrag;canvas.onlostpointercapture=cancelDrag;
 canvas.onkeydown=e=>{if(!current()||busy||host.dataset.editorMode!=='advanced')return;if(e.key==='Escape'&&drag){e.preventDefault();cancelDrag();return}if(drag)return;if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();p=e.key.toLowerCase()==='y'||e.shiftKey?h.redo(p):h.undo(p);if(!get())selected=p.layers.at(-1)?.id||null;refresh();return}const o=get(),v={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!v||!o||o.locked||busy||!current())return;e.preventDefault();const k=e.shiftKey?10:1;commit({...p,layers:p.layers.map(l=>l.id===o.id?{...l,x:l.x+v[0]*k,y:l.y+v[1]*k}:l)})};
 if(library&&context.demo!==true){
  cloudPanel=el('section',null,host);cloudPanel.className='gb-layer-cloud';cloudPanel.setAttribute('aria-label','Proyek cloud privat');
  host.querySelector('[data-project-state]').before(cloudPanel);host.querySelector('.gb-layer-top p').textContent='Ubah teks dan foto, simpan proyek, lalu unduh hasilnya.';el('p','Foto baru otomatis disesuaikan untuk penyimpanan privat (PNG maksimal 512 KiB). Ukuran kanvas ekspor tetap sama.',cloudPanel);
  const heading=el('h3','Simpan & buka proyek',cloudPanel),note=el('p','Hanya tersedia untuk akun dan ruang ini. Tidak otomatis dipublikasikan.',cloudPanel),fields=el('div',null,cloudPanel);fields.className='gb-layer-cloud-fields';
  const titleLabel=el('label','Nama proyek',fields),name=el('input',null,titleLabel);name.type='text';name.maxLength=80;name.placeholder='Nama desain';cloudName=name;name.oninput=()=>projectState();
  const listLabel=el('label','Proyek tersimpan',fields),projects=el('select',null,listLabel);projects.setAttribute('aria-label','Proyek tersimpan');const placeholder=el('option','Pilih proyek',projects);placeholder.value='';
  const actions=el('div',null,cloudPanel);actions.className='gb-layer-cloud-actions';
  const statusCloud=el('p','Muat daftar proyek untuk membuka karya lama.',cloudPanel);statusCloud.setAttribute('role','status');
  const btn=(label,fn)=>{const b=el('button',label,actions);b.type='button';b.onclick=()=>runCloud(fn);return b};
  const refreshList=async()=>{const entries=await library.list();if(!current())return;const selectedId=library.status().uncertain||library.status().id||projects.value;projects.replaceChildren();const z=el('option','Pilih proyek',projects);z.value='';for(const x of entries){const o=el('option',x.title,projects);o.value=x.id}if(entries.some(x=>x.id===selectedId))projects.value=selectedId;statusCloud.textContent=entries.length+' proyek privat tersedia.';};
  const load=btn('Muat daftar',refreshList);
  const verify=btn('Periksa hasil simpan',async()=>{
   const result=await library.verifySaved(p,name.value);if(!current())return;
   cloudSaved=p;cloudBoundId=result.id;cloudTitle=result.title;name.value=result.title;
   await refreshList();statusCloud.textContent='Simpan terverifikasi tanpa mengganti desain · revisi '+result.revision;
  });
  const open=btn('Buka proyek',async()=>{if(!projects.value)throw Error('Pilih proyek terlebih dahulu.');if(host.dataset.unsaved==='true'&&!confirm('Buka proyek cloud? Unduh salinan jika ingin mempertahankan perubahan saat ini.'))return;const r=await library.open(projects.value,{prepare:async project=>{await loadImages(validate(project));if(!current())throw Error('WORKSPACE_CHANGED')}});if(!current())return;const next=validate(r.project);p=next;h=history();templateKinds.set(p,'imported');cloudSaved=p;cloudBoundId=r.id;cloudTitle=r.title;downloaded=null;selected=p.layers.at(-1)?.id||null;name.value=r.title;statusCloud.textContent='Proyek dibuka · revisi '+r.revision+(r.unusedAssets?' · '+r.unusedAssets+' aset tidak terpakai':'');});
  const save=async asNew=>{if(!asNew&&(!cloudBoundId||library.status().id!==cloudBoundId||library.status().blocked))throw Error('PROJECT_REFRESH_REQUIRED');const result=await library.save(p,name.value,{asNew});if(!current())return;cloudSaved=p;cloudBoundId=result.id;cloudTitle=result.title;name.value=result.title;await refreshList();statusCloud.textContent='Tersimpan dan terverifikasi · revisi '+result.revision+(result.unusedAssets?' · '+result.unusedAssets+' aset tidak terpakai':'');};
  const newButton=btn('Simpan proyek baru',()=>save(true)),update=btn('Simpan perubahan',()=>save(false));newButton.classList.add('primary');update.classList.add('primary');
  const cleanup=btn('Bersihkan aset tak terpakai',async()=>{if(p!==cloudSaved||host.dataset.unsaved==='true')throw Error('Simpan perubahan atau buka ulang proyek sebelum membersihkan aset.');if(!confirm('Hapus aset cloud yang tidak dipakai dalam revisi tersimpan?'))return;const r=await library.cleanup();statusCloud.textContent='Aset tidak terpakai dibersihkan · revisi '+r.revision;});
  const remove=btn('Hapus proyek kosong',async()=>{if(p!==cloudSaved||host.dataset.unsaved==='true')throw Error('Simpan perubahan atau buka ulang proyek sebelum menghapus.');if(!confirm('Hapus proyek cloud ini? Proyek yang masih memiliki aset akan ditolak.'))return;await library.remove();cloudSaved=null;cloudBoundId=null;cloudTitle='';name.value='';await refreshList();statusCloud.textContent='Proyek cloud dihapus. Desain masih tersedia di editor lokal.';});
  cleanup.classList.add('gb-layer-advanced');remove.classList.add('gb-layer-advanced');
  function controls(){const st=library.status();for(const b of [load,open,verify,newButton,update,cleanup,remove])b.disabled=busy||cloudBusy;verify.hidden=!st.uncertain;verify.disabled||=!st.uncertain;newButton.disabled||=!!st.uncertain;const unbound=!cloudBoundId||st.id!==cloudBoundId;newButton.classList.toggle('gb-layer-advanced',!unbound);newButton.textContent=unbound?'Simpan proyek baru':'Simpan sebagai salinan';update.hidden=unbound||st.blocked;update.disabled||=unbound||st.blocked||!!st.uncertain;cleanup.disabled||=unbound||st.blocked||!!st.uncertain;remove.disabled||=unbound||st.blocked||!!st.uncertain;name.disabled=busy||cloudBusy;projects.disabled=busy||cloudBusy}
  async function runCloud(fn){if(!current()||busy||drag)return;busy=true;cloudBusy=true;refresh();controls();try{await fn()}catch(e){if(current()){const messages={PROJECT_REFRESH_REQUIRED:'Hasil penyimpanan belum pasti. Pilih Periksa hasil simpan untuk mencocokkan desain tanpa mengganti kanvas. Unduh salinan lokal sebelum membuka revisi lain.',PROJECT_DRAFT_DIFFERS:'Desain lokal berbeda dari revisi cloud. Tidak ada perubahan pada kanvas. Unduh salinan lokal sebelum membuka proyek server.',STALE:'Proyek telah berubah di perangkat lain. Unduh salinan lokal dan buka kembali revisi server.',ASSET_SIZE_OR_FORMAT:'Proyek impor memiliki foto yang terlalu besar. Tambahkan kembali foto melalui editor agar otomatis disesuaikan; karya lokal tetap utuh.',ASSET_QUOTA:'Kuota aset proyek tercapai. Bersihkan aset yang tidak dipakai atau buat proyek baru.',ASSETS_REMAIN:'Proyek masih memiliki aset. Kosongkan layer gambar, simpan, lalu bersihkan aset sebelum menghapus.'};statusCloud.textContent=messages[e.message]||'Operasi cloud belum berhasil. Karya lokal tetap tersedia. '+(e.message==='INVALID_PROJECT'?'Isi nama proyek yang valid.':'')}}finally{busy=false;cloudBusy=false;if(current()){refresh();controls()}}}
  cloudControls=controls;controls();
  const disclaimer=q('.gb-layer-disclaimer:last-child');if(disclaimer)disclaimer.textContent='Proyek cloud bersifat privat. JSON lokal dapat dibuka kembali; PNG/JPG adalah hasil akhir. Pastikan izin foto dan fakta sebelum publikasi.';
 }
 refresh();
 if(p.layers.some(o=>o.type==='image')){busy=true;refresh();loadImages(p).catch(e=>say(e.message||'Aset proyek tidak dapat dibuka.')).finally(()=>{busy=false;refresh()})}
 return Object.freeze({
  insertText(name,value){if(!current()||busy||drag)throw Error('Workspace sedang tidak tersedia.');if(typeof value!=='string'||!value.trim()||value.length>600)throw Error('Pilih bagian teks hingga 600 karakter; draf lengkap tetap tersedia di ruang review.');add(base('text',{name:str(name,80),text:value,x:p.width*.1,y:p.height*.25,w:p.width*.8,h:p.height*.5,size:Math.round(p.width*.036),color:'#eff4f1'}))},
  async insertGuidedImage(file,kind,approved=()=>true){if(!approved()||!current()||busy||drag||templateKinds.get(p)!==kind)throw Error('Desain berubah. Buka kembali kebutuhan AI dari editor.');busy=true;refresh();try{const src=await imageAsset(file,{cloud:!!library&&!context.demo}),im=await decode(src);if(!approved()||!current()||templateKinds.get(p)!==kind)throw Error('Workspace berubah.');images.set(src,im);if(['jersey','player','cover'].includes(kind)){const next=placeTemplatePhoto(p,src);selected=next.selected;
   if(kind==='cover'){
    const mark=next.project.layers.find(layer=>layer.id===selected);
    const edge=Math.min(mark.w,mark.h);mark.x+=(mark.w-edge)/2;mark.y+=(mark.h-edge)/2;mark.w=edge;mark.h=edge;
   }
   commit(next.project)}else if(['matchday','lineup','motm','recruit'].includes(kind)){const old=p.layers.find(l=>l.type==='image'&&l.name==='Visual AI · latar');if(old?.locked||old&&!old.visible)throw Error('Buka kunci dan tampilkan visual lama di Alat lanjutan.');if(old){selected=old.id;commit({...p,layers:p.layers.map(l=>l.id===old.id?{...l,src}:l)})}else{if(p.layers.length>=32)throw Error('Maksimal 32 layer.');const layer=base('image',{name:'Visual AI · latar',src,x:0,y:0,w:p.width,h:p.height,opacity:.25});selected=layer.id;commit({...p,layers:[layer,...p.layers]})}}else throw Error('Kebutuhan visual tidak sesuai template.');}finally{busy=false;refresh()}},
  async insertPortrait(file){if(!current()||busy||drag)throw Error('Workspace sedang tidak tersedia.');busy=true;refresh();try{const src=await imageAsset(file,{cloud:!!library&&!context.demo}),im=await decode(src);if(!current())throw Error('Workspace berubah.');images.set(src,im);const sx=p.width/1080,sy=p.height/1350;add(base('image',{name:'Foto pilihan',src,x:630*sx,y:146*sy,w:386*sx,h:398*sy}));}finally{busy=false;refresh()}},
  async insertImage(file){if(!current()||busy||drag)throw Error('Workspace sedang tidak tersedia.');busy=true;refresh();try{const src=await imageAsset(file,{cloud:!!library&&!context.demo}),im=await decode(src);if(!current())throw Error('Workspace berubah.');images.set(src,im);add(base('image',{name:'Visual AI · ditinjau',src,x:p.width*.1,y:p.height*.1,w:p.width*.8,h:p.height*.8}));}finally{busy=false;refresh()}}
 });
}
const api={template,contextualProject,imageAsset,reviewedProject,quickTextLayers,templatePhotoSlot,placeTemplatePhoto,imageGeometry,fitText,exportName,validate,resize,hit,moveLayer,history,mount,transformHandles,resizeObject,snapObject,angleObject};if(typeof module==='object'&&module.exports)module.exports=api;else root.GBCreativeStudio=api;
})(globalThis);
