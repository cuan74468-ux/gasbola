/* Reviewed local documents and cover. Canonical read adapters only. No AI execution or publication. */
(function(root){'use strict';
const titles=Object.freeze({'match-report':'Laporan pertandingan','club-bulletin':'Buletin satu pertandingan','finance-report':'Laporan ringkas kas & iuran','career-highlight':'Ringkasan karier pemain','player-promotion':'Materi perkenalan pemain','merchandise':'Draf materi merchandise','membership':'Draf materi membership','venue':'Draf penawaran venue','club-cover':'Banner klub'});
const taskMap=Object.freeze({'match-report':'competition.report','club-bulletin':'media.bulletin','finance-report':'finance.summary'});
const categoryMap=Object.freeze({merchandise:'MERCHANDISE',membership:'MEMBERSHIP',venue:'VENUE'});
const title=id=>titles[id]||'Materi klub',contextTask=id=>taskMap[id]||null,category=id=>categoryMap[id]||null;
const need=v=>{if(!v)throw Error('CREATIVE_DOCUMENT_INVALID')};
const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const integer=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const clean=(x,max=800,multi=false)=>{need(typeof x==='string'&&x.trim().length>0&&x.length<=max&&!(multi?/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/:/[\x00-\x1f\x7f]/).test(x));return x.trim()};
const optional=x=>typeof x==='string'&&x.trim()?clean(x,160):'';
const money=x=>'Rp'+x.toLocaleString('id-ID');
const model=(id,owner,mark,sections,version=null)=>({id,title:title(id),owner:clean(owner,160),mark,sections,version});
function commercial(id,clubId,revision,offer,response,owner){
 const cat=category(id);need(cat&&plain(offer)&&offer.category===cat&&integer(revision,1)&&integer(offer.price,0,10000000));
 need(response?.contract==='GASBOLA_COMMERCIAL_DETAILS_V1'&&response.clubId===clubId&&response.draftOnly===true&&response.paymentEnabled===false&&response.baseRevision===revision&&integer(response.revision,1)&&plain(response.records));
 const rec=response.records[cat];need(rec?.baseRevision===revision&&rec.provenance==='OWNER_RECORDED_DRAFT'&&rec.offerTitle===offer.title&&rec.offerPrice===offer.price&&typeof rec.recordedAt==='string'&&Number.isFinite(Date.parse(rec.recordedAt))&&plain(rec.details));
 const fields={MERCHANDISE:[['specs','Spesifikasi tercatat'],['stockRecorded','Jumlah fisik tercatat (bukan stok tersedia)'],['orderMethod','Cara menghubungi pengurus']],MEMBERSHIP:[['benefits','Manfaat yang direncanakan'],['period','Periode'],['eligibility','Persyaratan'],['registration','Cara pengajuan']],VENUE:[['venue','Lapangan'],['facilities','Fasilitas tercatat'],['plannedSlots','Rencana slot (bukan ketersediaan)'],['bookingMethod','Cara meminta konfirmasi']]}[cat];
 need(Object.keys(rec.details).length===fields.length&&fields.every(([k])=>Object.hasOwn(rec.details,k)));
 const sections=[['Nama rencana',clean(offer.title,80)],['Harga rencana (bukan tarif transaksi)',money(offer.price)]];
 for(const [k,label] of fields){const v=rec.details[k];if(k==='stockRecorded'){need(integer(v,0,999999));sections.push([label,String(v)])}else sections.push([label,clean(v,k==='period'?160:800)])}
 sections.push(['Status','Draf privat untuk peninjauan. Bukan katalog aktif, konfirmasi stok, booking, keanggotaan, invoice atau pembayaran.']);
 return model(id,owner,'DRAF INTERNAL — BELUM MENJADI PENAWARAN AKTIF',sections,{base:revision,details:response.revision});
}
function context(id,clubId,record,d,owner){
 const task=contextTask(id),finance=id==='finance-report';need(task&&d?.task===task&&d.clubId===clubId&&d.reviewRequired===true&&d.executionEnabled===false&&plain(d.input));
 need(finance?d.contract==='GASBOLA_CANONICAL_FINANCE_CONTEXT_V1'&&d.source==='CANONICAL_FINANCE_SUMMARY':d.contract==='GASBOLA_CANONICAL_FIXTURE_CONTEXT_V1'&&d.source==='CANONICAL_FIXTURE'&&d.fixtureId===record);
 let fields;
 if(finance)fields=[['period','Periode'],['verifiedTotals','Rekap resmi']];
 else if(id==='match-report')fields=[['home','Tim pertama'],['away','Tim kedua'],['score','Skor final'],['matchFacts','Fakta pertandingan']];
 else fields=[['period','Periode (satu pertandingan)'],['events','Kompetisi dan venue'],['results','Hasil final']];
 need(Object.keys(d.input).length===fields.length&&fields.every(([k])=>Object.hasOwn(d.input,k)));
 const sections=fields.map(([k,label])=>[label,clean(d.input[k],800,true)]);
 if(id==='match-report')need(/^\d+ : \d+$/.test(d.input.score));
 sections.push(['Cakupan',finance?'Ringkasan agregat kas dan iuran. Tidak berisi transaksi per anggota atau proyeksi pendapatan.':'Satu pertandingan final; tidak menyimpulkan peristiwa lain atau hasil satu musim.']);
 return model(id,owner,finance?'PRIVAT — RINGKASAN DATA KEUANGAN':'DRAF REVIEW — DATA PERTANDINGAN FINAL',sections);
}
function career(id,m){
 need(['career-highlight','player-promotion'].includes(id)&&m&&Array.isArray(m.stats)&&m.stats.length===6&&m.stats.every(x=>integer(x,0,1000000)));
 const sections=[['Nama tampilan',clean(m.name,160)],...(optional(m.identity)?[['Identitas',optional(m.identity)]]:[]),['Cakupan',clean(m.scope,160)],['Statistik tercatat',['Main','Gol','Assist','Save','Gol bunuh diri','MOTM'].map((k,i)=>k+': '+m.stats[i]).join(' · ')]];
 if(id==='player-promotion')sections.push(['Caption',[clean(m.name,160),optional(m.identity),clean(m.scope,160),'Catatan karier: '+m.stats[0]+' laga · '+m.stats[1]+' gol · '+m.stats[2]+' assist · '+m.stats[5]+' MOTM.'].filter(Boolean).join(' | ')]);
 return model(id,m.name,'DRAF REVIEW — CATATAN KARIER PRIBADI',sections);
}
function textOf(m){return [m.title.toUpperCase(),m.owner,m.mark,'',...m.sections.flatMap(([k,v])=>[k,v,'']),'GASBOLA · Tinjau sebelum digunakan. Tidak ada produksi AI.'].join('\n')}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}}
function mount({root:host,id,records,read,current}){
 host.replaceChildren();host.classList.add('gb-creative-documents');const el=(tag,t,parent=host)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;parent.append(n);return n};
 el('h3',title(id));el('p','Baca sumber yang berlaku, tinjau, lalu unduh dokumen teks. Tidak ada AI, perubahan data atau publikasi otomatis.');
 if(!records.length){el('p','Belum ada hasil final yang dapat dipilih.');return}
 const label=el('label','Pilih sumber'),select=el('select',undefined,label);for(const r of records){const o=el('option',r.label,select);o.value=r.id}
 const status=el('p');status.setAttribute('role','status');const result=el('section');let busy=false,rev=0;const active=()=>current()&&host.isConnected;
 const preview=el('button','Buat pratinjau');preview.type='button';const clear=()=>{rev++;result.replaceChildren();status.textContent='Periksa sumber kembali.'};select.onchange=clear;
 preview.onclick=async()=>{if(!active()||busy)return;clear();const seq=rev,record=select.value;busy=true;preview.disabled=select.disabled=true;
  try{const m=await read(record);if(!active()||rev!==seq)return;const key=JSON.stringify(m);el('strong',m.mark,result);el('h3',m.owner,result);
   for(const [k,v] of m.sections){el('h4',k,result);el('p',v,result)}
   const l=el('label','Saya sudah memeriksa fakta, batasan dan izin penggunaan dokumen ini.',result),check=el('input',undefined,l);check.type='checkbox';const save=el('button','Unduh dokumen (.txt)',result);save.type='button';save.disabled=true;check.onchange=()=>{save.disabled=!check.checked};
   save.onclick=async()=>{if(!active()||busy||!check.checked||rev!==seq)return;busy=true;save.disabled=preview.disabled=select.disabled=true;try{const fresh=await read(record);if(!active()||rev!==seq||!check.checked)return;need(JSON.stringify(fresh)===key);download(new Blob([textOf(m)],{type:'text/plain;charset=utf-8'}),'gasbola-'+id+'.txt');status.textContent='Dokumen siap digunakan setelah review.'}catch{if(active()){clear();status.textContent='Data berubah atau tidak dapat diverifikasi. Buka pratinjau ulang.'}}finally{busy=false;if(active()){preview.disabled=select.disabled=false;if(save.isConnected)save.disabled=!check.checked}}};
   status.textContent='Sumber terbaca. Periksa sebelum mengunduh.';
  }catch{if(active()&&rev===seq)status.textContent='Sumber belum tersedia, tidak lengkap, atau telah berubah. Lengkapi modul asal dan muat ulang.'}finally{busy=false;if(active())preview.disabled=select.disabled=false}
 };
}
function cover(c){return {name:clean(c.name,160),sport:optional(c.sport),city:optional(c.city),color:/^#[0-9a-f]{6}$/i.test(c.color)?c.color:'#1b6741'}}
function paintCover(canvas,m,image=null){
 canvas.width=1600;canvas.height=900;const g=canvas.getContext('2d');need(g);const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const text=(t,x,y,w,size,weight,color)=>{g.fillStyle=color;g.font=weight+' '+size+'px system-ui,sans-serif';while(size>32&&g.measureText(t).width>w)g.font=weight+' '+(--size)+'px system-ui,sans-serif';g.fillText(t,x,y,w)};
 box(0,0,1600,900,'#0b1812');box(0,0,1600,20,m.color);box(0,880,1600,20,m.color);box(1020,0,580,900,'#13291d');box(1050,80,470,740,'#1d3829');
 if(image){const k=Math.min(310/image.naturalWidth,310/image.naturalHeight);box(1110,275,350,350,'#f1f4ef');g.drawImage(image,1285-image.naturalWidth*k/2,450-image.naturalHeight*k/2,image.naturalWidth*k,image.naturalHeight*k)}
 else{box(1240,300,12,300,m.color);box(1280,240,12,420,m.color);box(1320,300,12,300,m.color)}
 text('GASBOLA / CLUB IDENTITY',120,230,825,32,600,'#a4bbac');text(m.name,120,450,825,110,900,'#ffffff');text([m.sport,m.city].filter(Boolean).join(' · '),120,560,825,42,500,'#c6d7ca');box(120,620,160,8,m.color);return canvas
}
function mountCover({root:host,current,read,photo}){
 host.replaceChildren();host.classList.add('gb-creative-documents');const el=(tag,t,parent=host)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;parent.append(n);return n};
 el('h3','Banner identitas klub · 16:9');el('p','Desain tetap berdasarkan nama dan warna klub. Tidak mengganti banner profil secara otomatis.');
 let check=null;if(photo){const l=el('label','Sertakan logo klub berizin');check=el('input',undefined,l);check.type='checkbox'}
 const preview=el('button','Buat pratinjau');preview.type='button';const status=el('p');status.setAttribute('role','status');const output=el('section');let busy=false,rev=0;const active=()=>current()&&host.isConnected;
 if(check)check.onchange=()=>{rev++;output.replaceChildren();status.textContent='Buat ulang pratinjau.'};
 preview.onclick=async()=>{if(!active()||busy)return;busy=true;preview.disabled=true;if(check)check.disabled=true;const seq=++rev;output.replaceChildren();
  try{const m=read(),key=JSON.stringify(m);let image=null;if(check?.checked){const jpeg=await photo();need(typeof jpeg==='string'&&jpeg.length<=53336&&/^[A-Za-z0-9+/]+={0,2}$/.test(jpeg));image=new Image();image.src='data:image/jpeg;base64,'+jpeg;await image.decode();need(image.naturalWidth>0&&image.naturalHeight>0)}
   if(!active()||seq!==rev)return;need(JSON.stringify(read())===key);
   const canvas=paintCover(document.createElement('canvas'),m,image);canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Banner '+m.name);output.append(canvas);
   const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('ENCODE_FAILED')),'image/png'));if(!active()||seq!==rev)return;need(JSON.stringify(read())===key);
   const l=el('label','Saya telah memeriksa identitas dan izin gambar.',output),approved=el('input',undefined,l);approved.type='checkbox';const b=el('button','Unduh banner PNG',output);b.type='button';b.disabled=true;approved.onchange=()=>{b.disabled=!approved.checked};b.onclick=()=>{if(!active()||seq!==rev||!approved.checked)return;try{need(JSON.stringify(read())===key);download(blob,'gasbola-club-cover.png')}catch{status.textContent='Data berubah. Buat pratinjau ulang.';output.replaceChildren()}};
   status.textContent='Banner siap ditinjau · 1600 × 900 piksel. Unggah melalui Profil klub jika sudah disetujui.'
  }catch{if(active()){output.replaceChildren();status.textContent='Banner belum dapat dibuat. Periksa data atau logo.'}}finally{busy=false;if(active()){preview.disabled=false;if(check)check.disabled=false}}
 };
}
const api=Object.freeze({title,category,contextTask,commercial,context,career,textOf,mount,cover,paintCover,mountCover});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBCreativeDocuments=api;
})(typeof globalThis!=='undefined'?globalThis:this);
