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
function template(kind,context={},ratio='4:5'){
 const [w,h]=sizes[ratio]||sizes['4:5'],accent=color(context.accent,'#bfe878'),dark='#162421',white='#eff4f1',club=str(context.club)||'Nama klub',person=str(context.player)||'Nama pemain',line=str(context.identity,140)||'Profil pemain';
 const text=(name,value,x,y,width,height,size,col=white,weight=700)=>base('text',{name,text:value,x,y,w:width,h:height,size,color:col,weight});
 const rect=(name,x,y,width,height,col)=>base('rect',{name,x,y,w:width,h:height,color:col});
 const layers=[rect('Aksen identitas',0,0,Math.max(16,w*.018),h,accent),text('Label klub',club.toUpperCase(),w*.075,h*.065,w*.85,h*.09,Math.round(w*.035),accent,800)];
 if(kind==='player'){
  layers.push(text('Judul','PLAYER PROFILE',w*.075,h*.17,w*.85,h*.08,Math.round(w*.047)),text('Nama pemain',person,w*.075,h*.28,w*.85,h*.24,Math.round(w*.093)),rect('Panel informasi',w*.075,h*.62,w*.85,h*.17,'#263b35'),text('Identitas',line,w*.11,h*.65,w*.78,h*.12,Math.round(w*.04)));
 }else if(kind==='club'){
  layers.push(text('Judul','CLUB IDENTITY',w*.075,h*.17,w*.85,h*.1,Math.round(w*.05)),text('Nama klub',club,w*.075,h*.32,w*.85,h*.29,Math.round(w*.085)),text('Homebase',str(context.venue)||'Tambahkan homebase',w*.075,h*.68,w*.85,h*.12,Math.round(w*.04),accent));
 }else {
  const titles={matchday:'MATCHDAY',lineup:'STARTING LINE-UP',motm:'PLAYER OF THE MATCH',sponsor:'PARTNERSHIP',recruit:'OPEN RECRUITMENT'};
  layers.push(text('Judul',titles[kind]||'DESAIN BARU',w*.075,h*.18,w*.85,h*.26,Math.round(w*.082)),rect('Panel konten',w*.075,h*.51,w*.85,h*.25,'#263b35'),text('Teks yang dapat diedit',kind==='matchday'?'Tambahkan lawan, tanggal & lokasi':kind==='lineup'?'Tambahkan susunan pemain yang terverifikasi':kind==='motm'?'Tambahkan nama pemain terpilih':kind==='sponsor'?'Tambahkan informasi kemitraan':kind==='recruit'?'Tambahkan syarat dan jadwal rekrutmen':'Tambahkan isi karya',w*.11,h*.56,w*.78,h*.17,Math.round(w*.04)));
 }
 layers.push(text('Footer','GASBOLA  /  CREATIVE STUDIO',w*.075,h*.9,w*.85,h*.07,Math.round(w*.025),'#a9bcb2',600));
 return {version:1,width:w,height:h,ratio:sizes[ratio]?ratio:'4:5',background:dark,demo:context.demo===true,layers};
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
function resize(project,ratio){if(!Object.hasOwn(sizes,ratio))throw Error('Rasio tidak valid.');const [w,h]=sizes[ratio],sx=w/project.width,sy=h/project.height;return validate({...project,ratio,width:w,height:h,layers:project.layers.map(o=>({...o,x:o.x*sx,y:o.y*sy,w:o.w*sx,h:o.h*sy,size:clamp(o.size*Math.min(sx,sy),12,260)}))})}
function hit(o,x,y){const a=-o.rotation*Math.PI/180,dx=x-o.x-o.w/2,dy=y-o.y-o.h/2;return Math.abs(dx*Math.cos(a)-dy*Math.sin(a))<=o.w/2&&Math.abs(dx*Math.sin(a)+dy*Math.cos(a))<=o.h/2}
function moveLayer(p,id,delta){const i=p.layers.findIndex(o=>o.id===id),j=i+delta;if(i<0||j<0||j>=p.layers.length||p.layers[i].locked)return p;const layers=p.layers.slice();[layers[i],layers[j]]=[layers[j],layers[i]];return {...p,layers}}
function history(limit=25){let past=[],future=[];return {record(p){past.push(p);if(past.length>limit)past.shift();future=[]},retained(p){return [p,...past,...future]},dropOldest(){if(past.length){past.shift();return true}if(future.length){future.shift();return true}return false},undo(p){if(!past.length)return p;future.push(p);return past.pop()},redo(p){if(!future.length)return p;past.push(p);return future.pop()},canUndo:()=>past.length>0,canRedo:()=>future.length>0}}
function paint(canvas,p,images,selected=null,selection=false){
 if(canvas.width!==p.width)canvas.width=p.width;if(canvas.height!==p.height)canvas.height=p.height;
 const g=canvas.getContext('2d');g.clearRect(0,0,p.width,p.height);g.fillStyle=p.background;g.fillRect(0,0,p.width,p.height);
 for(const o of p.layers){if(!o.visible)continue;g.save();g.translate(o.x+o.w/2,o.y+o.h/2);g.rotate(o.rotation*Math.PI/180);g.globalAlpha=o.opacity;g.fillStyle=o.color;
  if(o.type==='rect')g.fillRect(-o.w/2,-o.h/2,o.w,o.h);
  if(o.type==='ellipse'){g.beginPath();g.ellipse(0,0,o.w/2,o.h/2,0,0,Math.PI*2);g.fill()}
  if(o.type==='image'){const im=images.get(o.src);if(im){const s=Math.min(o.w/im.naturalWidth,o.h/im.naturalHeight);g.drawImage(im,-im.naturalWidth*s/2,-im.naturalHeight*s/2,im.naturalWidth*s,im.naturalHeight*s)}}
  if(o.type==='text'){
   g.beginPath();g.rect(-o.w/2,-o.h/2,o.w,o.h);g.clip();g.font=o.weight+' '+o.size+'px '+fonts[o.font];g.textBaseline='top';g.textAlign=o.align;
   const x=o.align==='left'?-o.w/2:o.align==='center'?0:o.w/2,line=o.size*1.15;let y=-o.h/2;
   for(const paragraph of o.text.split('\n')){let row='';for(const word of paragraph.split(/\s+/)){const next=row?row+' '+word:word;if(row&&g.measureText(next).width>o.w){g.fillText(row,x,y,o.w);y+=line;row=word}else row=next;if(y>=o.h/2)break}if(y<o.h/2){g.fillText(row,x,y,o.w);y+=line}if(y>=o.h/2)break}
  }
  g.restore();
 }
 if(p.demo){g.fillStyle='#142820';g.fillRect(0,0,p.width,Math.max(42,p.height*.045));g.fillStyle='#d9f76b';g.font='800 '+Math.max(20,p.width*.024)+'px system-ui';g.textBaseline='middle';g.textAlign='center';g.fillText('DEMO · DATA FIKTIF',p.width/2,Math.max(42,p.height*.045)/2)}
 const o=selection&&p.layers.find(v=>v.id===selected&&v.visible);if(o){g.save();g.translate(o.x+o.w/2,o.y+o.h/2);g.rotate(o.rotation*Math.PI/180);g.strokeStyle='#a2f3cc';g.lineWidth=3;g.setLineDash([10,5]);g.strokeRect(-o.w/2,-o.h/2,o.w,o.h);g.restore()}
}
async function decode(src){const im=new Image();im.src=src;await im.decode();if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth*im.naturalHeight>40000000)throw Error('Resolusi gambar tidak didukung.');return im}
async function imageAsset(file){
 if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||!file.size||file.size>8*1024*1024)throw Error('Gunakan JPG, PNG atau WebP hingga 8 MB.');
 const b=new Uint8Array(await file.slice(0,12).arrayBuffer()),s=String.fromCharCode(...b);
 if(!(b[0]===255&&b[1]===216&&b[2]===255)&&!s.startsWith('\x89PNG\r\n\x1a\n')&&!(s.startsWith('RIFF')&&s.slice(8,12)==='WEBP'))throw Error('Isi gambar tidak valid.');
 const u=URL.createObjectURL(file);try{const im=await decode(u),c=document.createElement('canvas'),k=Math.min(1,1200/Math.max(im.naturalWidth,im.naturalHeight));c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));c.getContext('2d').drawImage(im,0,0,c.width,c.height);const src=c.toDataURL('image/png');if(src.length>3500000)throw Error('Gambar terlalu kompleks. Kecilkan resolusi terlebih dahulu.');return src}finally{URL.revokeObjectURL(u)}
}
function mount(host,{context={},active=()=>true,onAI=null}={}){
 let p=validate(template('player',context)),selected=p.layers[2]?.id,images=new Map(),h=history(),drag=null,busy=false,zoom=100;
 host.classList.add('gb-layer-studio');host.innerHTML='<div class="gb-layer-top"><div><small>GASBOLA / CREATIVE STUDIO</small><h2>Design workspace</h2><p>Editor multilayer · lokal · tanpa biaya produksi AI</p></div><div class="gb-layer-export"><button type="button" data-do="save">Simpan proyek</button><button type="button" data-do="png" class="primary">Ekspor PNG</button><button type="button" data-do="jpg">JPG</button></div></div><div class="gb-layer-controls"><label>Template<select data-field="template"><option value="player">Player profile</option><option value="club">Club identity</option><option value="matchday">Matchday</option><option value="lineup">Line-up</option><option value="motm">MOTM</option><option value="sponsor">Sponsor</option><option value="recruit">Rekrutmen</option><option value="blank">Desain bebas</option></select></label><label>Rasio<select data-field="ratio"><option>4:5</option><option>1:1</option><option>9:16</option><option>16:9</option></select></label><label>Background<input type="color" data-field="background"></label><button type="button" data-do="undo">Urungkan</button><button type="button" data-do="redo">Ulangi</button><label class="gb-layer-file">Buka proyek<input type="file" data-file="project" accept=".json,application/json"></label></div><div class="gb-layer-layout"><aside class="gb-layer-sidebar"><h3>Layer</h3><div class="gb-layer-add"><button type="button" data-do="text">+ Teks</button><button type="button" data-do="rect">+ Kotak</button><button type="button" data-do="ellipse">+ Lingkaran</button><label class="gb-layer-file">+ Gambar<input type="file" data-file="image" accept="image/png,image/jpeg,image/webp"></label></div><div data-layers class="gb-layer-list"></div><div class="gb-layer-order"><button type="button" data-do="up">Naik layer</button><button type="button" data-do="down">Turun layer</button><button type="button" data-do="duplicate">Duplikat</button><button type="button" data-do="delete">Hapus layer</button></div></aside><main class="gb-layer-stage"><div class="gb-layer-stagebar"><span data-dimensions></span><label>Zoom<select data-field="zoom"><option value="75">75%</option><option value="100" selected>Fit</option><option value="150">150%</option></select></label></div><div class="gb-layer-scroll"><canvas tabindex="0" aria-label="Artboard desain. Pilih layer dan geser atau gunakan tombol panah." class="gb-layer-canvas"></canvas></div><p class="gb-layer-hint">Geser objek di artboard. Gunakan panah untuk posisi presisi.</p></main><aside class="gb-layer-inspector"><h3>Properti objek</h3><div data-inspector></div><div class="gb-layer-align"><button type="button" data-do="centerX">Tengah X</button><button type="button" data-do="centerY">Tengah Y</button><button type="button" data-do="snap">Snap 10 px</button></div></aside></div><p class="gb-layer-status" role="status"></p><p class="gb-layer-disclaimer">Karya tersimpan di sesi editor hingga ditutup. Unduh file proyek untuk melanjutkan nanti. Pastikan izin foto dan fakta sebelum publikasi.</p>';
 if(onAI){const b=document.createElement('button');b.type='button';b.className='primary';b.textContent='Hasilkan dengan AI';host.querySelector('.gb-layer-export').prepend(b);b.onclick=()=>{if(current()&&!busy&&!drag)onAI()}}
 const q=s=>host.querySelector(s),canvas=q('canvas'),status=q('[role=status]'),current=()=>host.isConnected&&active(),say=s=>{if(current())status.textContent=s},get=()=>p.layers.find(o=>o.id===selected),el=(tag,txt,parent)=>{const n=document.createElement(tag);if(txt!==null)n.textContent=txt;parent.append(n);return n};
 const draw=()=>{if(current())paint(canvas,p,images,selected,true)};
 function refresh(){if(!current())return;pruneImages();const o=get();q('[data-dimensions]').textContent=p.width+' × '+p.height+' px';q('[data-field=ratio]').value=p.ratio;q('[data-field=background]').value=p.background;canvas.style.width=zoom+'%';canvas.classList.toggle('gb-layer-zoom',zoom>100);draw();
  const ls=q('[data-layers]');ls.replaceChildren();for(const l of [...p.layers].reverse()){const b=el('button',null,ls);b.type='button';b.className='gb-layer-item';b.dataset.layer=l.id;b.setAttribute('aria-pressed',String(selected===l.id));el('span',l.name,b);el('small',(l.visible?'':'Tersembunyi · ')+(l.locked?'Terkunci · ':'')+l.type,b);b.onclick=()=>{if(!busy&&current()){selected=l.id;refresh()}}}
  const pane=q('[data-inspector]');pane.replaceChildren();if(o){
   function prop(label,key,type,min,max,step){const l=el('label',label,pane),i=el(type==='textarea'?'textarea':'input',null,l);if(type!=='textarea')i.type=type;i.dataset.prop=key;if(type==='checkbox')i.checked=o[key];else i.value=o[key];if(min!==undefined)i.min=min;if(max!==undefined)i.max=max;if(step!==undefined)i.step=step;if(type==='textarea')i.maxLength=600;if(key==='name')i.maxLength=80;i.disabled=o.locked&&key!=='locked';i.onchange=()=>{if(!current()||busy)return;const v=type==='checkbox'?i.checked:type==='number'?Number(i.value):i.value;try{change(key,v)}catch(e){say(e.message);refresh()}}}
   function select(label,key,options){const l=el('label',label,pane),s=el('select',null,l);s.dataset.prop=key;for(const [v,n] of options){const z=el('option',n,s);z.value=v}s.value=o[key];s.disabled=o.locked;s.onchange=()=>change(key,key==='weight'?Number(s.value):s.value)}
   prop('Nama layer','name','text');prop('Tampilkan','visible','checkbox');prop('Kunci objek','locked','checkbox');prop('X','x','number',-p.width,p.width*2,1);prop('Y','y','number',-p.height,p.height*2,1);prop('Lebar','w','number',10,p.width*2,1);prop('Tinggi','h','number',10,p.height*2,1);prop('Rotasi','rotation','number',-180,180,1);prop('Opasitas','opacity','number',0,1,.05);
   if(o.type!=='image')prop('Warna','color','color');if(o.type==='text'){prop('Isi teks','text','textarea');select('Font','font',[['sport','Modern sport'],['editorial','Editorial serif'],['mono','Monospace']]);select('Ketebalan','weight',[400,600,700,800,900].map(v=>[v,String(v)]));prop('Ukuran font','size','number',12,260,1);select('Perataan','align',[['left','Kiri'],['center','Tengah'],['right','Kanan']])}
  }else el('p','Pilih layer untuk mengedit.',pane);
  for(const b of host.querySelectorAll('[data-do]')){const k=b.dataset.do;b.disabled=busy||k==='undo'&&!h.canUndo()||k==='redo'&&!h.canRedo()||['up','down','duplicate','delete','centerX','centerY','snap'].includes(k)&&(!o||o.locked)||['text','rect','ellipse','duplicate'].includes(k)&&p.layers.length>=32}
 }
 function pruneImages(){
  const needed=()=>new Set(h.retained(p).flatMap(v=>v.layers.filter(o=>o.type==='image').map(o=>o.src)));
  let keep=needed(),pixels=()=>[...keep].reduce((n,src)=>{const im=images.get(src);return n+(im?im.naturalWidth*im.naturalHeight:0)},0);
  while((keep.size>20||pixels()>18000000)&&h.dropOldest())keep=needed();
  if(!busy)for(const src of images.keys())if(!keep.has(src))images.delete(src);
 }
 function commit(next){const v=validate({...next,demo:p.demo||context.demo===true||next.demo===true});h.record(p);p=v;if(!get())selected=p.layers.at(-1)?.id||null;refresh()}
 function change(key,val){const o=get();if(!current()||busy||!o||o.locked&&key!=='locked')return;commit({...p,layers:p.layers.map(l=>l.id===o.id?{...l,[key]:val}:l)})}
 function add(o){if(p.layers.length>=32)throw Error('Maksimal 32 layer.');selected=o.id;commit({...p,layers:[...p.layers,o]})}
 function download(blob,name){if(!current())return;const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}
 async function loadImages(project){for(const o of project.layers.filter(o=>o.type==='image')){if(!images.has(o.src)){const im=await decode(o.src);if(im.naturalWidth>1200||im.naturalHeight>1200)throw Error('Dimensi aset proyek terlalu besar.');images.set(o.src,im)}}}
 function exportImage(type){if(p.layers.some(o=>o.type==='image'&&!images.has(o.src))){say('Aset belum siap. Buka ulang proyek.');return}const out=document.createElement('canvas');paint(out,p,images);out.toBlob(blob=>{if(blob&&current())download(blob,'gasbola-design.'+(type==='image/png'?'png':'jpg'));else say('Ekspor belum berhasil.')},type,.95)}
 host.querySelectorAll('[data-do]').forEach(b=>b.onclick=()=>{if(!current()||busy)return;try{const k=b.dataset.do,o=get();if(k==='undo'||k==='redo'){p=k==='undo'?h.undo(p):h.redo(p);if(!get())selected=p.layers.at(-1)?.id||null;refresh();return}if(k==='png'||k==='jpg'){exportImage(k==='png'?'image/png':'image/jpeg');return}if(k==='save'){download(new Blob([JSON.stringify(p)],{type:'application/json'}),'gasbola-design.json');return}if(['text','rect','ellipse'].includes(k)){add(base(k,{x:p.width*.15,y:p.height*.35,w:p.width*.6,h:p.height*.15,text:k==='text'?'Teks baru':'',color:k==='text'?'#eff4f1':color(context.accent,'#bfe878')}));return}if(!o||o.locked)return;if(k==='delete'){if(confirm('Hapus layer terpilih?'))commit({...p,layers:p.layers.filter(l=>l.id!==o.id)});return}if(k==='duplicate'){add({...o,id:id(),name:str(o.name+' salinan',80),x:o.x+20,y:o.y+20});return}if(k==='up'||k==='down'){const next=moveLayer(p,o.id,k==='up'?1:-1);if(next!==p)commit(next);return}if(k==='centerX')change('x',(p.width-o.w)/2);if(k==='centerY')change('y',(p.height-o.h)/2);if(k==='snap')commit({...p,layers:p.layers.map(l=>l.id===o.id?{...l,x:Math.round(l.x/10)*10,y:Math.round(l.y/10)*10}:l)})}catch(e){say(e.message)}});
 q('[data-field=template]').onchange=e=>{if(!current()||busy)return;if(!confirm('Ganti template? Perubahan dapat diurungkan.'))return;commit(template(e.target.value,{...context,demo:p.demo},p.ratio))};
 q('[data-field=ratio]').onchange=e=>{if(current()&&!busy)commit(resize(p,e.target.value))};q('[data-field=background]').onchange=e=>{if(current()&&!busy)commit({...p,background:e.target.value})};q('[data-field=zoom]').onchange=e=>{zoom=Number(e.target.value);refresh()};
 for(const input of host.querySelectorAll('[data-file]'))input.onchange=async()=>{const f=input.files[0];input.value='';if(!f||busy||!current())return;busy=true;refresh();try{if(input.dataset.file==='project'){if(f.size>8500000)throw Error('Proyek terlalu besar.');const next=validate(JSON.parse(await f.text()));await loadImages(next);if(current()){commit(next);say('Proyek dibuka.')}}else{const src=await imageAsset(f);const im=await decode(src);if(current()){images.set(src,im);add(base('image',{name:str(f.name,80),src,x:p.width*.2,y:p.height*.2,w:p.width*.6,h:p.height*.6}));say('Gambar ditambahkan.')}}}catch(e){say(e.message||'Berkas tidak dapat dibaca.')}finally{busy=false;refresh()}};
 const point=e=>{const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)/Math.max(1,r.width)*p.width,y:(e.clientY-r.top)/Math.max(1,r.height)*p.height}};
 canvas.onpointerdown=e=>{if(!current()||busy||e.button!==0)return;const v=point(e),o=[...p.layers].reverse().find(l=>l.visible&&hit(l,v.x,v.y));selected=o?.id||null;refresh();if(!o||o.locked)return;drag={id:e.pointerId,old:p,x:v.x,y:v.y,layer:o};canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(!drag||drag.id!==e.pointerId||!current())return;const v=point(e),d=drag;p={...p,layers:p.layers.map(o=>o.id===d.layer.id?{...o,x:clamp(d.layer.x+v.x-d.x,-p.width,p.width*2),y:clamp(d.layer.y+v.y-d.y,-p.height,p.height*2)}:o)};draw()};
 canvas.onpointerup=e=>{if(!drag||drag.id!==e.pointerId)return;const old=drag.old;drag=null;if(p!==old)h.record(old);refresh()};canvas.onpointercancel=()=>{if(drag){p=drag.old;drag=null;refresh()}};canvas.onlostpointercapture=()=>{if(drag){p=drag.old;drag=null;refresh()}};
 canvas.onkeydown=e=>{const o=get(),v={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!v||!o||o.locked||busy||!current())return;e.preventDefault();const k=e.shiftKey?10:1;commit({...p,layers:p.layers.map(l=>l.id===o.id?{...l,x:l.x+v[0]*k,y:l.y+v[1]*k}:l)})};
 refresh();
 return Object.freeze({
  insertText(name,value){if(!current()||busy||drag)throw Error('Workspace sedang tidak tersedia.');if(typeof value!=='string'||!value.trim()||value.length>600)throw Error('Pilih bagian teks hingga 600 karakter; draf lengkap tetap tersedia di ruang review.');add(base('text',{name:str(name,80),text:value,x:p.width*.1,y:p.height*.25,w:p.width*.8,h:p.height*.5,size:Math.round(p.width*.036),color:'#eff4f1'}))},
  async insertImage(file){if(!current()||busy||drag)throw Error('Workspace sedang tidak tersedia.');busy=true;refresh();try{const src=await imageAsset(file),im=await decode(src);if(!current())throw Error('Workspace berubah.');images.set(src,im);add(base('image',{name:'Visual AI · ditinjau',src,x:p.width*.1,y:p.height*.1,w:p.width*.8,h:p.height*.8}));}finally{busy=false;refresh()}}
 });
}
const api={template,validate,resize,hit,moveLayer,history,mount};if(typeof module==='object'&&module.exports)module.exports=api;else root.GBCreativeStudio=api;
})(globalThis);
