/* One fixed product per route, existing gateway only. Guided text execution independently default-off.
 * Field/section contracts are pinned to existing locked skill v1, checked against live catalog. */
(function(root){'use strict';
const specs=[
 ['club-logo','identity.logo','OWNER','IMAGE','Konsep logo klub','Konsep gambar logo, bukan PNG transparan final','name,colors,concept,?shape','image','1:1'],
 ['branding-kit','identity.brandGuide','OWNER','TEXT','Panduan identitas klub','Pedoman identitas; logo dan banner final merupakan tahap berbeda','name,colors,values,?crestConcept','concept,palette,typography,usage'],
 ['club-profile','identity.bio','OWNER','TEXT','Profil & filosofi klub','Narasi profil profesional untuk ditinjau','name,city,sport,vision,?history,?values','summary,vision,about'],
 ['player-bio','identity.playerBio','SELF','TEXT','Biodata pemain','Headline dan biodata berdasarkan identitas yang disetujui','displayName,position,?style,?experience','headline,bio'],
 ['member-guide','recruitment.onboarding','OWNER','TEXT','Panduan anggota baru','Draf prosedur, kegiatan dan aturan','rules,activities,contact,?equipment','welcome,steps,rules'],
 ['training','agenda.training','CLUB','TEXT','Rencana latihan','Draf program latihan; tidak mengubah jadwal atau taktik resmi','objective,duration,format,equipment,?constraints','warmup,drills,game,cooldown'],
 ['sponsorship','sponsor.proposal','OWNER','TEXT','Draf proposal sponsor','Draf penawaran B2B; bukan media kit final atau kontrak','clubProfile,partner,purpose,benefits,deliverables,duration,value,?terms','summary,objectives,benefits,deliverables,terms,nextSteps'],
 ['sponsor-relations','sponsor.outreach','OWNER','TEXT','Pesan pendekatan sponsor','Pesan penawaran; bukan laporan pemenuhan atau pesan terkirim','partner,clubProfile,offer,contactMethod','subject,message,nextStep'],
 ['social-content','media.caption','CLUB','TEXT','Caption pemasaran klub','Headline, caption dan ajakan; bukan publikasi otomatis','subject,facts,channel,?tone,?cta','headline,caption,cta'],
 ['growth-plan','development.plan','OWNER','TEXT','Rencana pengembangan klub','Prioritas, tindakan dan indikator usulan; bukan jaminan pendapatan','objectives,currentState,resources,period,?constraints','priorities,actions,measures'],
 ['promo-video','media.video','CLUB','VIDEO','Konsep video promosi','Klip konsep enam detik tanpa audio; bukan video bermerek final','concept,style,scene,?audioNote','video','9:16']
];
const fieldLabels={name:'Nama klub',colors:'Warna utama dan sekunder',concept:'Konsep desain',shape:'Bentuk lambang',values:'Nilai dan karakter klub',crestConcept:'Karakter simbol klub',city:'Kota',sport:'Cabang olahraga',vision:'Visi yang disepakati',history:'Sejarah yang dapat dibuktikan',displayName:'Nama tampilan',position:'Posisi bermain',style:'Gaya atau karakter',experience:'Pengalaman yang dapat dibuktikan',rules:'Aturan anggota yang berlaku',activities:'Kegiatan klub',contact:'Cara menghubungi pengurus (publik)',equipment:'Peralatan',objective:'Tujuan latihan',duration:'Durasi atau periode',format:'Format latihan dan jumlah peserta',constraints:'Batasan dan kondisi peserta',clubProfile:'Profil klub',partner:'Nama calon mitra',purpose:'Tujuan kerja sama',benefits:'Manfaat yang ditawarkan',deliverables:'Rencana kegiatan dan bukti yang dijanjikan',value:'Nilai penawaran',terms:'Ketentuan penawaran',offer:'Penawaran kerja sama',contactMethod:'Saluran komunikasi',subject:'Topik publikasi',facts:'Fakta yang sudah diperiksa',channel:'Kanal publikasi',tone:'Nuansa bahasa',cta:'Ajakan yang benar',objectives:'Target pengembangan',currentState:'Kondisi aktual klub',resources:'Sumber daya tersedia',period:'Periode rencana',scene:'Adegan atau konsep visual',audioNote:'Arahan suasana (video pilot tanpa audio)'};
const sectionLabels={concept:'Konsep',palette:'Palet warna',typography:'Tipografi',usage:'Panduan penggunaan',summary:'Ringkasan',vision:'Visi',about:'Tentang klub',headline:'Headline',bio:'Biodata',welcome:'Sambutan',steps:'Langkah bergabung',rules:'Aturan',warmup:'Pemanasan',drills:'Latihan inti',game:'Simulasi permainan',cooldown:'Pendinginan',objectives:'Tujuan',benefits:'Manfaat',deliverables:'Rencana pemenuhan',terms:'Ketentuan',nextSteps:'Tindak lanjut',subject:'Subjek',message:'Pesan',nextStep:'Langkah berikutnya',caption:'Caption',cta:'Ajakan',priorities:'Prioritas',actions:'Tindakan',measures:'Indikator'};
const definitions=Object.freeze(specs.map(([id,task,scope,capability,title,outcome,fields,sections,aspect])=>Object.freeze({id,task,scope,capability,title,outcome,fields:Object.freeze(fields.split(',').map(raw=>{const key=raw.replace(/^\?/,'');return Object.freeze({key,required:!raw.startsWith('?'),max:/^(date|time|fee|value|price|capacity|duration|period|score|name|displayName|colors|channel)$/.test(key)?160:800})})),sections:Object.freeze(sections.split(',')),aspect:aspect||null})));
const get=id=>definitions.find(d=>d.id===id)||null;
const allowed=scopes=>definitions.filter(d=>scopes.includes(d.scope)).map(d=>d.id);
const need=v=>{if(!v)throw Error('GUIDED_SERVICE_INVALID')};
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const safeNum=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
function compatible(catalog,id){
 const d=get(id),matches=Array.isArray(catalog?.skills)?catalog.skills.filter(s=>s.id===d?.task):[];
 if(!d||catalog.pilotOnly!==true||matches.length!==1)return false;
 const s=matches[0];
 return s.version==='1.0.0'&&s.scope===d.scope&&s.capability===d.capability&&s.reviewRequired===true&&s.context===(d.capability==='TEXT'?'USER_BRIEF':d.task==='identity.logo'?"ASSET_REQUIRED":"ASSET_REQUIRED")&&s.execution===(d.capability==='TEXT'?'TEXT_PILOT_CANDIDATE':'BLOCKED_PENDING_ADAPTER')&&Array.isArray(s.fields)&&s.fields.length===d.fields.length&&d.fields.every((f,i)=>s.fields[i]?.key===f.key&&s.fields[i].max===f.max&&s.fields[i].required===f.required);
}
function validCustomerCatalog(c,id,clubId,actor){
 const d=get(id),e=c?.entitlement;
 return !!(d&&(d.capability==='TEXT'||['club-logo','promo-video'].includes(id))&&uuid(actor)&&compatible(c,id)&&c.skills.length===1&&c.executionEnabled===false&&typeof c[d.capability==='TEXT'?'customerTextRunReady':'customerMediaRunReady']==='boolean'&&e?.contract==='GASBOLA_AI_USER_ENTITLEMENT_V1'&&e.actor===actor&&e.task===d.task&&e.clubId===clubId&&e.scopeEligible===true&&e.executionEnabled===false&&e.paymentsEnabled===false&&e.cashValue===false&&['policyEnabled','entitled','creditEnabled','sufficientCredit'].every(k=>typeof e[k]==='boolean')&&['available','held','spent'].every(k=>safeNum(e[k]))&&(e.creditUnits===null||safeNum(e.creditUnits,1,100000))&&(!c[d.capability==='TEXT'?'customerTextRunReady':'customerMediaRunReady']||e.policyEnabled&&e.entitled&&e.creditEnabled&&e.sufficientCredit&&e.creditUnits>0&&e.available>=e.creditUnits));
}
function customerOperation(id,clubId,body){
 const d=get(id);need(d&&plain(body));
 if(d.capability!=='TEXT'){
  need(['club-logo','promo-video'].includes(id)&&uuid(clubId));
  const map={mediaQuote:'customerMediaQuote',guidedMediaRun:'customerMediaRun',mediaHistory:'customerMediaHistory',mediaStatus:'customerMediaStatus',mediaImport:'customerMediaImport',mediaDownload:'customerMediaDownload',cancelUnclaimed:'customerMediaCancel'};
  need(Object.hasOwn(map,body.op));
  if(['mediaQuote','guidedMediaRun','mediaHistory'].includes(body.op)){
   need(body.task===d.task&&body.clubId===clubId);
   const fields=body.op==='mediaQuote'?'clubId,input,op,options,task':body.op==='guidedMediaRun'?'clubId,confirmed,input,op,options,quote,requestId,task':'clubId,op,task';
   need(Object.keys(body).sort().join(',')===fields);
   if(body.op!=='mediaHistory')need(JSON.stringify(brief(id,clubId,body.input).options)===JSON.stringify(body.options));
   if(body.op==='guidedMediaRun')need(uuid(body.requestId)&&body.confirmed===true&&safeNum(body.quote?.creditUnits,1,100000));
   return {...body,op:map[body.op]};
  }
  need(uuid(body.requestId)&&Object.keys(body).sort().join(',')===(body.op==='cancelUnclaimed'?'modality,op,requestId':'op,requestId')&&(body.op!=='cancelUnclaimed'||body.modality==='MEDIA'));
  return {op:map[body.op],requestId:body.requestId};
 }
 const mapping={quote:'customerQuote',guidedRun:'customerRun',history:'customerHistory',status:'customerStatus',cancelUnclaimed:'customerCancel'};
 need(Object.hasOwn(mapping,body.op));
 if(['quote','guidedRun','history'].includes(body.op)){
  need(body.task===d.task&&body.clubId===clubId);
  const fields=body.op==='quote'?['op','task','clubId','input']:body.op==='guidedRun'?['op','task','clubId','input','requestId','quote','confirmed']:['op','task','clubId'];
  need(Object.keys(body).sort().join(',')===fields.sort().join(','));
  if(body.op==='guidedRun')need(uuid(body.requestId)&&body.confirmed===true&&safeNum(body.quote?.creditUnits,1,100000));
  return {...body,op:mapping[body.op]};
 }
 need(uuid(body.requestId)&&Object.keys(body).sort().join(',')===(body.op==='status'?'op,requestId':'modality,op,requestId')&&(body.op==='status'||body.modality==='TEXT'));
 return {op:mapping[body.op],requestId:body.requestId};
}
function normalize(id,input){
 const d=get(id);need(d&&plain(input)&&Object.keys(input).every(k=>d.fields.some(f=>f.key===k)));
 const out={};for(const f of d.fields){const raw=input[f.key]??'';need(typeof raw==='string'&&raw.length<=f.max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(raw));const v=raw.trim();need(!f.required||v.length>0);if(v)out[f.key]=v}
 need(JSON.stringify(out).length<=6000);return out;
}
function brief(id,clubId,input){const d=get(id);need(d&&(d.scope==='SELF'?clubId===null:uuid(clubId)));return {task:d.task,clubId,input:normalize(id,input),...(d.capability==='TEXT'?{}:{options:d.capability==='VIDEO'?{aspect:d.aspect,duration:6}:{aspect:d.aspect}})}}
function validQuote(id,x){
 const d=get(id),q=x?.quote;if(!d||x?.estimatedOnly!==true||x.actualBillingVerified!==false||x.reviewRequired!==true||!plain(q)||!digest(q.inputDigest)||!safeNum(q.estimatedIdr,1)||!safeNum(q.creditUnits,0,100000)||!safeNum(q.policyRevision))return false;
 if(d.capability==='TEXT')return Object.keys(q).sort().join(',')==='creditUnits,estimatedIdr,inputDigest,model,policyRevision,provider,providerRevision'&&safeNum(q.providerRevision)&&(['AIPORT_TEXT','GEMINI_TEXT','DEEPSEEK_TEXT','CLAUDE_TEXT'].includes(q.provider)||(q.provider==='BANGUNWEB_TEXT'&&d.task==='media.caption'&&['deepseek-v4.1-flash','glm-5.3-flash','gpt-6.2-sol','deepseek-v4-pro'].includes(q.model)))&&typeof q.model==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(q.model);
 return Object.keys(q).sort().join(',')==='creditUnits,estimatedIdr,inputDigest,mediaRevision,mode,model,policyRevision,resolution'&&safeNum(q.mediaRevision)&&(d.capability==='IMAGE'?q.mode==='TEXT_IMAGE'&&q.model==='gpt-image-2'&&q.resolution==='1k':q.mode==='TEXT_VIDEO'&&q.model==='seedance-2.0-fast'&&q.resolution==='720p');
}
const textStates=['RESERVED','RUNNING','UNKNOWN','SUCCEEDED','CANCELLED'];
function validHistory(id,clubId,h){
 const d=get(id);return !!(d?.capability==='TEXT'&&h?.actualBillingVerified===false&&Array.isArray(h.jobs)&&h.jobs.length<=20&&new Set(h.jobs.map(j=>j?.requestId)).size===h.jobs.length&&h.jobs.every(j=>plain(j)&&uuid(j.requestId)&&j.task===d.task&&j.clubId===clubId&&textStates.includes(j.status)&&safeNum(j.estimatedIdr,1)&&typeof j.createdAt==='string'&&Number.isFinite(Date.parse(j.createdAt))));
}
function recovered(id,clubId,requestId,x,customer=false){
 const d=get(id);need(d?.capability==='TEXT'&&uuid(requestId)&&x?.requestId===requestId&&x.task===d.task&&x.clubId===clubId&&x.actualBillingVerified===false&&x.reviewRequired===true&&textStates.includes(x.status));
 if(x.status!=='SUCCEEDED'){need(x.output===null&&x.outputRestricted!==true);return null}
 if(customer&&x.outputRestricted===true){need(x.output===null);return null}
 const o=x.output;need(o?.task===d.task&&o.version==='1.0.0'&&o.kind==='DRAFT_JSON'&&o.reviewRequired===true&&plain(o.sections)&&Object.keys(o.sections).length===d.sections.length&&d.sections.every(k=>typeof o.sections[k]==='string'&&o.sections[k].trim().length>0&&o.sections[k].length<=3000&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(o.sections[k])));
 return d.sections.map(k=>[sectionLabels[k]||k,o.sections[k]]);
}
// Same-browser cross-tab fence. Store only request identity and estimate, never input or credentials.
function createTextJournal({id,clubId,actor,storage,withLock,invoke,current,randomUUID,customer=false}){
 const d=get(id);need(d?.capability==='TEXT'&&uuid(actor)&&(d.scope==='SELF'?clubId===null:uuid(clubId))&&storage&&typeof withLock==='function'&&typeof invoke==='function'&&typeof current==='function'&&typeof randomUUID==='function');
 const key=(customer?'gasbola:customer-text:v1:':'gasbola:guided-text:v1:')+actor+':'+(clubId||'self')+':'+d.task;
 const read=()=>{const raw=storage.getItem(key);if(raw===null)return null;const j=JSON.parse(raw);need(plain(j)&&Object.keys(j).sort().join(',')==='estimatedIdr,requestId'&&uuid(j.requestId)&&safeNum(j.estimatedIdr,1));return j};
 const assertActive=()=>need(current());
 const settle=(j,x)=>{assertActive();if(x?.status==='NOT_FOUND'){need(Object.keys(x).length===1);return {state:'NOT_FOUND',sections:null}}need(x?.estimatedIdr===j.estimatedIdr);const sections=recovered(id,clubId,j.requestId,x,customer);if(['SUCCEEDED','CANCELLED'].includes(x.status)){need(JSON.stringify(read())===JSON.stringify(j));storage.removeItem(key);need(read()===null)}return {state:x.outputRestricted===true?'RESTRICTED':x.status,sections}};
 const recover=()=>withLock(key,async()=>{assertActive();const j=read();if(!j)return {state:'EMPTY',sections:null};return settle(j,await invoke({op:'status',requestId:j.requestId}))});
 const start=(b,q,consented)=>withLock(key,async()=>{
  assertActive();need(consented()===true&&read()===null&&validQuote(id,q)&&(!customer||q.quote.creditUnits>0)&&JSON.stringify(b)===JSON.stringify(brief(id,clubId,b.input)));
  const h=await invoke({op:'history',task:d.task,clubId});assertActive();need(consented()===true&&validHistory(id,clubId,h)&&h.jobs.every(j=>['SUCCEEDED','CANCELLED'].includes(j.status))&&read()===null);
  const j={requestId:randomUUID(),estimatedIdr:q.quote.estimatedIdr};need(uuid(j.requestId));storage.setItem(key,JSON.stringify(j));need(JSON.stringify(read())===JSON.stringify(j));
  // No retry, even if server never received this request. Recovery is status-only.
  return settle(j,await invoke({op:'guidedRun',...b,quote:q.quote,requestId:j.requestId,confirmed:true}));
 });
 return Object.freeze({read,recover,start});
}
// Media job identity survives reload; no brief, signed URL or provider credential is stored.
function createMediaJournal({id,clubId,actor,storage,withLock,invoke,current,randomUUID,recovery,customer=false}){
 const d=get(id);need(d&&['club-logo','promo-video'].includes(id)&&uuid(actor)&&uuid(clubId)&&storage&&typeof withLock==='function'&&typeof invoke==='function'&&typeof current==='function'&&typeof randomUUID==='function'&&typeof recovery?.validStatus==='function'&&typeof recovery?.validHistory==='function');
 const key=(customer?'gasbola:customer-media:v1:':'gasbola:guided-media:v1:')+actor+':'+clubId+':'+d.task;
 const terminal=['IMPORTED','PROVIDER_FAILED','CANCELLED'];
 const read=()=>{const raw=storage.getItem(key);if(raw===null)return null;const j=JSON.parse(raw);need(plain(j)&&Object.keys(j).sort().join(',')==='estimatedIdr,requestId'&&uuid(j.requestId)&&safeNum(j.estimatedIdr,1));return j};
 const settle=(j,x)=>{need(current()&&recovery.validStatus(x,d.task,clubId,d.capability,j.requestId,customer));if(x.state==='NOT_FOUND')return {state:'NOT_FOUND',sections:null};need(x.estimatedIdr===j.estimatedIdr);
  if(terminal.includes(x.state)){need(JSON.stringify(read())===JSON.stringify(j));storage.removeItem(key);need(read()===null)}
  return {state:x.state,sections:null};
 };
 const recover=()=>withLock(key,async()=>{need(current());const j=read();return j?settle(j,await invoke({op:'mediaStatus',requestId:j.requestId})):{state:'EMPTY',sections:null}});
 const start=(b,q,consented)=>withLock(key,async()=>{
  need(current()&&consented()===true&&read()===null&&validQuote(id,q)&&(!customer||q.quote.creditUnits>0)&&JSON.stringify(b)===JSON.stringify(brief(id,clubId,b.input)));
  const h=await invoke({op:'mediaHistory',task:d.task,clubId});need(current()&&consented()===true&&recovery.validHistory(h,d.task,clubId,d.capability)&&h.jobs.every(j=>terminal.includes(j.state))&&read()===null);
  const j={requestId:randomUUID(),estimatedIdr:q.quote.estimatedIdr};need(uuid(j.requestId));storage.setItem(key,JSON.stringify(j));need(JSON.stringify(read())===JSON.stringify(j));
  return settle(j,await invoke({op:'guidedMediaRun',...b,quote:q.quote,requestId:j.requestId,confirmed:true}));
 });
 return Object.freeze({read,recover,start});
}
function mount({root:host,id,clubId,catalog,initial={},current,invoke,actor,assetTarget=null,customer=false}){
 const d=get(id);need(d&&host&&typeof current==='function'&&(d.scope==='SELF'?clubId===null:uuid(clubId)));host.replaceChildren();host.classList.add('gb-guided-service');
 const el=(tag,t,parent=host)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;parent.append(n);return n};
 el('h3',d.title);el('p',d.outcome);if(customer){if(!validCustomerCatalog(catalog,id,clubId,actor)){el('p','Akses layanan belum dapat diverifikasi.');return}const direct=invoke;invoke=body=>direct(customerOperation(id,clubId,body));const e=catalog.entitlement;el('p','Kredit tersedia: '+e.available+' · Tertahan: '+e.held+' · Terpakai: '+e.spent);el('p',(catalog.customerTextRunReady||catalog.customerMediaRunReady)?'Layanan berizin · estimasi tetap diperiksa server.':'Produksi belum tersedia. Riwayat dan pemulihan tetap dapat diperiksa.');}
 const textRunReady=d.capability==='TEXT'&&(customer?catalog.customerTextRunReady===true:catalog.guidedTextRunReady===true),mediaRunReady=d.capability!=='TEXT'&&(customer?catalog.customerMediaRunReady===true:catalog.guidedMediaRunReady===true&&catalog.mediaPilotTasks?.includes(d.task));el('p',textRunReady||mediaRunReady?'Produksi memerlukan estimasi dan konfirmasi kredit terpisah. Hasil tetap privat untuk ditinjau.':'Persiapan pilot. Produksi baru belum dibuka melalui layanan ini. Tidak ada publikasi otomatis.');
 if(!compatible(catalog,id)){el('p','Versi kontrak server belum cocok. Layanan tidak dibuka.');return}
 const form=el('form'),inputs={};let busy=false,revision=0;const active=()=>current()&&host.isConnected;
 const status=el('p');status.setAttribute('role','status');const result=el('section'),history=el('section');let journal=null;
 if(uuid(actor)){try{if(navigator.locks?.request&&typeof crypto.randomUUID==='function'){const opts={id,clubId,actor,customer,storage:localStorage,current:active,invoke,randomUUID:()=>crypto.randomUUID(),withLock:(key,fn)=>navigator.locks.request(key,{mode:'exclusive',ifAvailable:true},lock=>{need(lock);return fn()})};journal=d.capability==='TEXT'?createTextJournal(opts):createMediaJournal({...opts,recovery:root.GBMediaResultRecovery})}}catch{/* storage unavailable: no paid dispatch */}}
 const productionAvailable=()=>{try{return (textRunReady||mediaRunReady)&&!!journal&&!journal.read()}catch{return false}};
 const showText=(out,x)=>{out.replaceChildren();el('p',({EMPTY:'Tidak ada permintaan tertunda di perangkat ini.',NOT_FOUND:'Belum ditemukan. Jangan kirim ulang; hubungi pengurus untuk rekonsiliasi.',RESERVED:'Reservasi tercatat.',RUNNING:'Sedang diproses.',UNKNOWN:'Hasil atau biaya belum pasti.',CANCELLED:'Reservasi dibatalkan.',SUCCEEDED:'Draf selesai; tinjau sebelum digunakan.',RESTRICTED:'Pekerjaan selesai. Konten tidak dapat ditampilkan karena akses klub telah berubah.',SUBMITTING:'Menunggu bukti pengiriman.',PENDING:'Menunggu hasil. Buka riwayat hasil privat.',PROCESSING:'Provider sedang memproses.',IMPORTING:'Impor hasil berjalan.',IMPORTED:'Aset privat tersedia. Buka riwayat untuk meninjau.',PROVIDER_FAILED:'Provider melaporkan kegagalan; tagihan aktual belum terverifikasi.'})[x.state]||'Status belum terverifikasi.',out);if(!x.sections)return;for(const [k,v] of x.sections){el('h4',k,out);el('p',v,out)}const l=el('label','Saya sudah meninjau draf dan berhak menggunakannya.',out),ok=el('input',undefined,l);ok.type='checkbox';const copy=el('button','Salin draf',out);copy.type='button';copy.disabled=true;ok.onchange=()=>{copy.disabled=!ok.checked};copy.onclick=async()=>{if(!active()||!ok.checked||!copy.isConnected)return;const value=x.sections.map(([k,v])=>k+'\n'+v).join('\n\n');try{await navigator.clipboard.writeText(value)}catch{if(active()&&copy.isConnected){const t=el('textarea',undefined,out);t.value=value;t.readOnly=true;t.select()}}}};
 if(journal){const recover=el('button','Periksa permintaan tertunda',history);recover.type='button';const output=el('section',undefined,history);recover.onclick=async()=>{if(!active()||busy)return;busy=true;recover.disabled=true;try{const x=await journal.recover();if(active())showText(output,x)}catch{if(active())status.textContent='Permintaan belum pasti. Jangan ulangi produksi.'}finally{busy=false;if(active())recover.disabled=false}}}
 const reset=()=>{revision++;result.replaceChildren();status.textContent='Periksa kembali estimasi jika brief diubah.'};
 for(const f of d.fields){const l=el('label',(fieldLabels[f.key]||f.key)+(f.required?' *':''),form),n=el(f.max>160?'textarea':'input',undefined,l);n.maxLength=f.max;n.required=f.required;
  if(typeof initial[f.key]==='string')n.value=initial[f.key].slice(0,f.max);if(['name','displayName','clubProfile'].includes(f.key)&&n.value)n.readOnly=true;n.oninput=reset;inputs[f.key]=n}
 if(d.aspect)el('p','Format pilot tetap: '+d.aspect+(d.capability==='VIDEO'?' · 6 detik · tanpa audio':' · 1k'),form);
 const l=el('label','Saya sudah memeriksa fakta dan hak penggunaan informasi; tidak memasukkan data pribadi rahasia atau kredensial.',form),check=el('input',undefined,l);check.type='checkbox';check.required=true;check.onchange=reset;
 const quote=el('button','Periksa estimasi',form);quote.type='submit';quote.disabled=customer?!(textRunReady||mediaRunReady):d.capability!=='TEXT'&&(!Array.isArray(catalog.mediaPilotTasks)||!catalog.mediaPilotTasks.includes(d.task));if(quote.disabled)el('p','Estimasi belum dibuka oleh kebijakan server atau saldo belum mencukupi.',form);
 form.onsubmit=async e=>{e.preventDefault();if(!active()||busy||quote.disabled||!check.checked||!form.reportValidity())return;reset();const seq=revision;busy=true;const controls=[...form.querySelectorAll('input,textarea,button')].map(n=>[n,n.disabled]);for(const [n] of controls)n.disabled=true;
  try{const b=brief(id,clubId,Object.fromEntries(Object.entries(inputs).map(([k,n])=>[k,n.value])));const q=await invoke({op:d.capability==='TEXT'?'quote':'mediaQuote',...b});if(!active()||seq!==revision)return;need(validQuote(id,q)&&(!customer||(q.quote.creditUnits>0&&q.quote.provider!=='BANGUNWEB_TEXT')));if(q.quote.provider==='BANGUNWEB_TEXT')el('p','BangunWeb · '+q.quote.model+'. Kirim hanya bahan uji rekaan tanpa data pribadi, nama klub asli atau sponsor.',result);el('strong',q.quote.creditUnits+' kredit (estimasi)',result);if(!customer)el('p','Estimasi biaya provider Rp'+q.quote.estimatedIdr.toLocaleString('id-ID')+'; bukan tagihan akhir.',result);el('p','Estimasi belum mencadangkan atau memotong kredit.',result);status.textContent='Estimasi terverifikasi dari gateway.';
   if(productionAvailable()){const permission=el('label','Saya mengizinkan transfer brief ke penyedia AI dan reservasi kredit sesuai estimasi ini.',result),consent=el('input',undefined,permission);consent.type='checkbox';const submit=el('button',d.capability==='TEXT'?'Konfirmasi & hasilkan draf':'Konfirmasi & hasilkan konsep',result);submit.type='button';submit.disabled=true;consent.onchange=()=>{submit.disabled=!consent.checked};submit.onclick=async()=>{if(!active()||busy||!productionAvailable()||!consent.checked||!check.checked||seq!==revision)return;busy=true;const nodes=[...form.querySelectorAll('input,textarea,button'),consent,submit].map(n=>[n,n.disabled]);for(const [n] of nodes)n.disabled=true;
    const unchanged=()=>{try{return active()&&seq===revision&&consent.checked&&check.checked&&JSON.stringify(brief(id,clubId,Object.fromEntries(Object.entries(inputs).map(([k,n])=>[k,n.value]))))===JSON.stringify(b)}catch{return false}};
    try{const x=await journal.start(b,q,unchanged);if(active()){showText(result,x);status.textContent='Status pekerjaan diterima.'}}catch{if(active()){result.replaceChildren();el('p','Permintaan belum dapat dipastikan atau ada pekerjaan sebelumnya. Gunakan Periksa permintaan tertunda dan riwayat; jangan ulangi produksi.',result)}}finally{busy=false;if(active())for(const [n,old] of nodes)if(n.isConnected)n.disabled=old}};
   }else el('p','Produksi belum dibuka atau ada permintaan tertunda. Tidak ada generasi otomatis.',result)}
  catch{if(active()&&seq===revision)status.textContent='Estimasi belum tersedia. Periksa brief, kebijakan pilot dan konfigurasi server.'}finally{busy=false;if(active())for(const [n,old] of controls)n.disabled=old}
 };
 if(d.capability==='TEXT'){
  const load=el('button','Buka riwayat draf layanan ini',history);load.type='button';const list=el('div',undefined,history),out=el('section',undefined,history);
  load.onclick=async()=>{if(!active()||busy)return;busy=true;load.disabled=true;list.replaceChildren();out.replaceChildren();
   try{const h=await invoke({op:'history',task:d.task,clubId});if(!active())return;need(validHistory(id,clubId,h));if(!h.jobs.length)el('p','Belum ada draf tercatat.',list);
    for(const j of h.jobs){const b=el('button',new Date(j.createdAt).toLocaleString('id-ID')+' · '+({SUCCEEDED:'Selesai',RESERVED:'Tercatat',RUNNING:'Diproses',UNKNOWN:'Belum pasti',CANCELLED:'Dibatalkan'})[j.status],list);b.type='button';b.onclick=async()=>{if(!active()||busy)return;busy=true;b.disabled=true;out.replaceChildren();
      try{const x=await invoke({op:'status',requestId:j.requestId});if(!active())return;const sections=recovered(id,clubId,j.requestId,x,customer);if(!sections){showText(out,{state:x.outputRestricted===true?'RESTRICTED':x.status,sections:null});if(x.status==='RESERVED'&&root.GBMediaResultRecovery?.cancelReserved){const l=el('label','Saya ingin membatalkan reservasi yang belum diklaim worker.',out),check=el('input',undefined,l);check.type='checkbox';const stop=el('button','Batalkan reservasi',out);stop.type='button';stop.disabled=true;check.onchange=()=>{stop.disabled=!check.checked};stop.onclick=async()=>{if(!active()||busy||!check.checked||!stop.isConnected)return;busy=true;stop.disabled=true;try{const read=async requestId=>{const v=await invoke({op:'status',requestId});need(active());recovered(id,clubId,requestId,v,customer);need(v.estimatedIdr===j.estimatedIdr);return v};const fresh=await root.GBMediaResultRecovery.cancelReserved({modality:'TEXT',requestId:j.requestId,read,invoke,current:()=>active()&&stop.isConnected,confirm:()=>check.checked});if(active()){let x={state:fresh.outputRestricted===true?'RESTRICTED':fresh.status,sections:recovered(id,clubId,j.requestId,fresh,customer)};if(journal?.read()?.requestId===j.requestId)x=await journal.recover();if(active())showText(out,x)}}catch{if(active())status.textContent='Pembatalan belum terverifikasi. Periksa status; jangan kirim ulang.'}finally{busy=false;if(active()&&stop.isConnected)stop.disabled=!check.checked}}}return}el('h4','Draf tersimpan · tinjau sebelum digunakan',out);for(const [k,v] of sections){el('strong',k,out);el('p',v,out)}
       const review=el('label','Saya sudah meninjau draf dan berhak menggunakannya.',out),approved=el('input',undefined,review);approved.type='checkbox';const copy=el('button','Salin draf',out);copy.type='button';copy.disabled=true;approved.onchange=()=>{copy.disabled=!approved.checked};copy.onclick=async()=>{if(!active()||!out.contains(copy)||!approved.checked)return;const text=sections.map(([k,v])=>k+'\n'+v).join('\n\n');try{await navigator.clipboard.writeText(text);if(active()&&out.contains(copy))status.textContent='Draf disalin.'}catch{if(active()&&out.contains(copy)){const t=el('textarea',undefined,out);t.value=text;t.readOnly=true;t.select()}}};
      }catch{if(active())el('p','Draf belum dapat diverifikasi.',out)}finally{busy=false;if(active())b.disabled=false}
    }}
   }catch{if(active())el('p','Riwayat belum tersedia.',list)}finally{busy=false;if(active())load.disabled=false}
  };
 }else if(root.GBMediaResultRecovery&&root.GBAIProduction){root.GBMediaResultRecovery.mount({root:el('section',undefined,history),task:d.task,clubId,capability:d.capability,current:active,invoke,verify:root.GBAIProduction.verifiedAsset,split:root.GBAIProduction.jerseyPortraits,assetTarget,customer,canWork:()=>!busy,setWorking:v=>{busy=v}})}else el('p','Pemulihan hasil media belum tersedia.',history);
}
const api=Object.freeze({fieldLabels:Object.freeze(fieldLabels),definitions,get,allowed,compatible,validCustomerCatalog,customerOperation,normalize,brief,validQuote,validHistory,recovered,createTextJournal,createMediaJournal,mount});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBGuidedServices=api;
})(typeof globalThis!=='undefined'?globalThis:this);
