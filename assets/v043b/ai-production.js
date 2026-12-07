/* Shared GASBOLA AI production composer. No keys, prompts, arbitrary endpoints or automatic paid retry. */
(function(root){'use strict';
const need=(v)=>{if(!v)throw Error('INVALID_RESPONSE')};
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
const validCatalog=x=>plain(x)&&Array.isArray(x.skills)&&x.skills.length===32&&x.pilotOnly===true&&new Set(x.skills.map(s=>s.id)).size===32&&x.skills.every(s=>plain(s)&&typeof s.id==='string'&&/^[a-zA-Z.]{3,80}$/.test(s.id)&&typeof s.label==='string'&&s.label.length<=120&&['TEXT','IMAGE','VIDEO'].includes(s.capability)&&['SELF','CLUB','OWNER','FINANCE'].includes(s.scope)&&['TEXT_PILOT_CANDIDATE','BLOCKED_PENDING_ADAPTER'].includes(s.execution)&&Array.isArray(s.fields)&&s.fields.length<=20&&s.fields.every(f=>plain(f)&&typeof f.key==='string'&&/^[a-zA-Z][a-zA-Z0-9]{0,59}$/.test(f.key)&&Number.isInteger(f.max)&&f.max>=1&&f.max<=6000&&typeof f.required==='boolean'));
const validQuote=x=>plain(x)&&x.estimatedOnly===true&&x.actualBillingVerified===false&&x.reviewRequired===true&&plain(x.quote)&&Object.keys(x.quote).sort().join(',')==='estimatedIdr,inputDigest,model,policyRevision,provider,providerRevision'&&/^[a-f0-9]{64}$/.test(x.quote.inputDigest)&&Number.isSafeInteger(x.quote.estimatedIdr)&&x.quote.estimatedIdr>0&&Number.isSafeInteger(x.quote.policyRevision)&&Number.isSafeInteger(x.quote.providerRevision)&&typeof x.quote.provider==='string'&&typeof x.quote.model==='string';
const validStatus=(x,id,skill,club)=>plain(x)&&((x.status==='NOT_FOUND'&&Object.keys(x).length===1)||(x.requestId===id&&x.task===skill&&x.clubId===club&&x.actualBillingVerified===false&&x.reviewRequired===true&&['RESERVED','RUNNING','UNKNOWN','SUCCEEDED'].includes(x.status)&&(x.status==='SUCCEEDED'?plain(x.output)&&x.output.task===skill&&x.output.reviewRequired===true&&plain(x.output.sections)&&Object.keys(x.output.sections).length<=20&&Object.values(x.output.sections).every(v=>typeof v==='string'&&v.length<=12000):x.output===null)));
function mount({root:host,catalog,task,clubId,current,invoke,profileName,clubName}){
 need(validCatalog(catalog));host.replaceChildren();
 const el=(tag,text,parent=host)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent.append(n);return n};
 const button=(label,parent,fn)=>{const b=el('button',label,parent);b.type='button';b.onclick=fn;return b};
 const heading=el('h3','Studio produksi AI'),intro=el('p','Pilih kebutuhan, isi brief, periksa estimasi dan tinjau hasil. Uji terbatas Super Admin.');
 const label=el('label','Kebutuhan');const pick=el('select',undefined,label);
 for(const s of catalog.skills){const o=el('option',s.label+(s.execution==='BLOCKED_PENDING_ADAPTER'?' · belum tersedia':''),pick);o.value=s.id}
 if(catalog.skills.some(s=>s.id===task))pick.value=task;
 const fields=el('section'),status=el('p');status.setAttribute('role','status');
 const recovery=el('details');el('summary','Pulihkan pekerjaan sebelumnya',recovery);
 const recoveryLabel=el('label','ID pekerjaan (pilih kebutuhan dan klub yang sama)',recovery);const recoveryId=el('input',undefined,recoveryLabel);recoveryId.type='text';recoveryId.maxLength=36;recoveryId.autocomplete='off';
 button('Periksa status pekerjaan',recovery,async()=>{if(!active()||busy||!uuid(recoveryId.value.trim()))return;const s=catalog.skills.find(x=>x.id===pick.value);if(!s)return;const c=s.scope==='SELF'?null:clubId;busy=true;try{showStatus(await invoke({op:'status',requestId:recoveryId.value.trim()}),recoveryId.value.trim(),s.id,c)}catch{if(active())status.textContent='Status tidak tersedia untuk kebutuhan atau klub ini.'}finally{busy=false}});
 const result=el('section');let busy=false,pending=null,epoch=0;
 const active=()=>host.isConnected&&current();
 const money=x=>'Rp'+x.toLocaleString('id-ID');
 const labels={displayName:'Nama tampilan',name:'Nama klub',city:'Kota',sport:'Cabang olahraga',vision:'Visi',history:'Sejarah',values:'Nilai klub',position:'Posisi',style:'Gaya bermain',experience:'Pengalaman',subject:'Topik',facts:'Fakta yang boleh dibagikan',channel:'Kanal publikasi',tone:'Gaya bahasa',cta:'Ajakan',clubProfile:'Profil klub',partner:'Calon sponsor',purpose:'Tujuan',benefits:'Manfaat',deliverables:'Paket kerja sama',duration:'Durasi',value:'Nilai penawaran',terms:'Ketentuan'};
 const showStatus=(r,id,s,c)=>{
  need(validStatus(r,id,s,c));
  if(!active())return;
  if(r.status==='SUCCEEDED'){status.textContent='Draf tersimpan di jurnal produksi. Tinjau sebelum digunakan.';result.replaceChildren();const t=el('textarea',undefined,result);t.rows=10;t.setAttribute('aria-label','Edit hasil AI');t.value=Object.values(r.output.sections).join('\n\n');button('Salin hasil',result,async()=>{if(!active())return;try{await navigator.clipboard.writeText(t.value);status.textContent='Hasil disalin.'}catch{t.select();status.textContent='Pilih dan salin teks secara manual.'}});pending=null;pick.disabled=false}
  else status.textContent=r.status==='NOT_FOUND'?'Pekerjaan belum ditemukan. Jangan ulangi produksi sebelum status dipastikan.':r.status==='UNKNOWN'?'Status biaya/hasil belum pasti. Jangan ulangi produksi.':'Pekerjaan tercatat. Periksa kembali status tanpa membuat pekerjaan baru.';
 };
 function render(){
  if(!active()||busy||pending)return;epoch++;fields.replaceChildren();result.replaceChildren();status.textContent='';
  const s=catalog.skills.find(x=>x.id===pick.value);if(!s)return;
  const c=s.scope==='SELF'?null:clubId;
  if(s.execution!=='TEXT_PILOT_CANDIDATE'||s.capability!=='TEXT'||s.scope!=='SELF'&&!uuid(c)){el('p','Fasilitas ini belum tersedia untuk produksi. Gunakan alur manual di workspace.',fields);return}
  const form=el('form',undefined,fields);const inputs={};
  for(const f of s.fields){const l=el('label',(labels[f.key]||f.key.replace(/([A-Z])/g,' $1'))+(f.required?' *':''),form);const t=el('textarea',undefined,l);t.rows=f.max>200?3:2;t.maxLength=f.max;t.required=f.required;t.value=f.key==='displayName'?profileName.slice(0,f.max):f.key==='name'?clubName.slice(0,f.max):'';inputs[f.key]=t}
  const consent=el('label','Saya setuju mengirim brief ini ke penyedia AI; tanpa data pribadi atau internal yang tidak diizinkan.',form);const check=el('input',undefined,consent);check.type='checkbox';check.required=true;
  const quoteBtn=el('button','Periksa estimasi',form);quoteBtn.type='submit';quoteBtn.className='primary';
  form.onsubmit=async e=>{
   e.preventDefault();if(!active()||busy||pending||!form.reportValidity())return;busy=true;quoteBtn.disabled=true;const ticket=epoch;const input=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value.trim()]));const brief={task:s.id,clubId:c,input};
   try{const q=await invoke({op:'quote',...brief});if(!active()||ticket!==epoch)return;need(validQuote(q));result.replaceChildren();el('p','Estimasi '+money(q.quote.estimatedIdr)+'; bukan tagihan final. Konfirmasi hanya jika brief sudah benar.',result);
    const run=button('Konfirmasi & hasilkan',result,async()=>{if(!active()||busy||pending||ticket!==epoch||!check.checked)return;if(Object.entries(inputs).some(([k,v])=>v.value.trim()!==input[k])){status.textContent='Brief berubah. Periksa estimasi ulang.';result.replaceChildren();return}busy=true;run.disabled=true;quoteBtn.disabled=true;pick.disabled=true;const id=crypto.randomUUID();pending={id,skill:s.id,club:c};recoveryId.value=id;result.replaceChildren();el('p','ID pekerjaan: '+id,result);const recover=button('Periksa status',result,async()=>{if(!active()||busy)return;busy=true;try{showStatus(await invoke({op:'status',requestId:id}),id,s.id,c)}catch{if(active())status.textContent='Status belum dapat diperiksa. Jangan ulangi produksi.'}finally{busy=false}});status.textContent='Memproses pekerjaan…';
     try{showStatus(await invoke({op:'run',...brief,quote:q.quote,requestId:id,confirmed:true}),id,s.id,c)}catch{if(active())status.textContent='Hasil belum dapat dipastikan. Gunakan Periksa status; jangan ulangi produksi.'}finally{busy=false;recover.disabled=false}
    });run.className='primary';
   }catch{if(active())status.textContent='Estimasi belum tersedia. Layanan mungkin belum aktif atau kebijakan belum lengkap.'}finally{busy=false;quoteBtn.disabled=false}
  };
 }
 pick.onchange=render;render();
}
const api=Object.freeze({mount,validCatalog,validQuote,validStatus});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBAIProduction=api;
})(globalThis);
