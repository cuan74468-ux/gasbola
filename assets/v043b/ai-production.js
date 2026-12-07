/* Shared GASBOLA AI production composer. No keys, prompts, arbitrary endpoints or automatic paid retry. */
(function(root){'use strict';
const need=(v)=>{if(!v)throw Error('INVALID_RESPONSE')};
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const plain=x=>!!(x&&typeof x==='object'&&!Array.isArray(x));
const validCatalog=x=>plain(x)&&Array.isArray(x.skills)&&x.skills.length===32&&x.pilotOnly===true&&new Set(x.skills.map(s=>s.id)).size===32&&x.skills.every(s=>plain(s)&&typeof s.id==='string'&&/^[a-zA-Z.]{3,80}$/.test(s.id)&&typeof s.label==='string'&&s.label.length<=120&&['TEXT','IMAGE','VIDEO'].includes(s.capability)&&['SELF','CLUB','OWNER','FINANCE'].includes(s.scope)&&['TEXT_PILOT_CANDIDATE','BLOCKED_PENDING_ADAPTER'].includes(s.execution)&&Array.isArray(s.fields)&&s.fields.length<=20&&s.fields.every(f=>plain(f)&&typeof f.key==='string'&&/^[a-zA-Z][a-zA-Z0-9]{0,59}$/.test(f.key)&&Number.isInteger(f.max)&&f.max>=1&&f.max<=6000&&typeof f.required==='boolean'));
const validQuote=x=>plain(x)&&x.estimatedOnly===true&&x.actualBillingVerified===false&&x.reviewRequired===true&&plain(x.quote)&&Object.keys(x.quote).sort().join(',')==='estimatedIdr,inputDigest,model,policyRevision,provider,providerRevision'&&/^[a-f0-9]{64}$/.test(x.quote.inputDigest)&&Number.isSafeInteger(x.quote.estimatedIdr)&&x.quote.estimatedIdr>0&&Number.isSafeInteger(x.quote.policyRevision)&&Number.isSafeInteger(x.quote.providerRevision)&&typeof x.quote.provider==='string'&&typeof x.quote.model==='string';
const validStatus=(x,id,skill,club)=>plain(x)&&((x.status==='NOT_FOUND'&&Object.keys(x).length===1)||(x.requestId===id&&x.task===skill&&x.clubId===club&&x.actualBillingVerified===false&&x.reviewRequired===true&&['RESERVED','RUNNING','UNKNOWN','SUCCEEDED'].includes(x.status)&&(x.status==='SUCCEEDED'?plain(x.output)&&x.output.task===skill&&x.output.reviewRequired===true&&plain(x.output.sections)&&Object.keys(x.output.sections).length<=20&&Object.values(x.output.sections).every(v=>typeof v==='string'&&v.length<=12000):x.output===null)));
const validHistory=(h,s,c)=>plain(h)&&h.actualBillingVerified===false&&Array.isArray(h.jobs)&&h.jobs.length<=20&&new Set(h.jobs.map(j=>j?.requestId)).size===h.jobs.length&&h.jobs.every(j=>plain(j)&&Object.keys(j).sort().join(',')==='clubId,createdAt,estimatedIdr,requestId,status,task'&&uuid(j.requestId)&&j.task===s&&j.clubId===c&&['RESERVED','RUNNING','SUCCEEDED','UNKNOWN'].includes(j.status)&&Number.isSafeInteger(j.estimatedIdr)&&j.estimatedIdr>0&&typeof j.createdAt==='string'&&Number.isFinite(Date.parse(j.createdAt)));
function transferable(task,sections){
 if(!plain(sections))return null;
 if(task==='media.caption')return typeof sections.caption==='string'?{caption:sections.caption}:null;
 if(task==='identity.playerBio')return typeof sections.bio==='string'?{bio:sections.bio}:null;
 if(task==='sponsor.proposal'&&['objectives','benefits','deliverables','terms','nextSteps'].every(k=>typeof sections[k]==='string'))return {purpose:sections.objectives,benefits:sections.benefits,deliverables:sections.deliverables,terms:[sections.terms,sections.nextSteps].filter(Boolean).join('\n\n')};
 return null;
}
function mount({root:host,catalog,task,clubId,current,invoke,profileName,clubName,initial={},onApply=null,onBack=null}){
 need(validCatalog(catalog));host.replaceChildren();
 const el=(tag,text,parent=host)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent.append(n);return n};
 const button=(label,parent,fn)=>{const b=el('button',label,parent);b.type='button';b.onclick=fn;return b};
 const heading=el('h3','Studio produksi AI'),intro=el('p','Pilih kebutuhan, isi brief, periksa estimasi dan tinjau hasil. Uji terbatas Super Admin.');
 const label=el('label','Kebutuhan');const pick=el('select',undefined,label);
 for(const s of catalog.skills){const o=el('option',s.label+(s.execution==='BLOCKED_PENDING_ADAPTER'?' · belum tersedia':''),pick);o.value=s.id}
 if(catalog.skills.some(s=>s.id===task))pick.value=task;if(onApply)pick.disabled=true;if(onBack)button('Kembali ke editor',host,()=>{if(active()&&!busy&&(!pending||confirm('Pekerjaan belum selesai. Simpan ID pekerjaan untuk pemulihan. Kembali?')))onBack()});
 const fields=el('section'),status=el('p');status.setAttribute('role','status');
 const recovery=el('details');el('summary','Pulihkan pekerjaan sebelumnya',recovery);
 const recoveryLabel=el('label','ID pekerjaan (pilih kebutuhan dan klub yang sama)',recovery);const recoveryId=el('input',undefined,recoveryLabel);recoveryId.type='text';recoveryId.maxLength=36;recoveryId.autocomplete='off';
 button('Periksa status pekerjaan',recovery,async()=>{if(!active()||busy||!uuid(recoveryId.value.trim())||pending&&pending.id!==recoveryId.value.trim())return;const s=catalog.skills.find(x=>x.id===pick.value);if(!s)return;const c=s.scope==='SELF'?null:clubId;const requestId=recoveryId.value.trim();busy=true;pick.disabled=true;try{showStatus(await invoke({op:'status',requestId}),requestId,s.id,c)}catch{if(active())status.textContent='Status tidak tersedia untuk kebutuhan atau klub ini.'}finally{busy=false;pick.disabled=!!onApply||!!pending}});
 const history=el('section',undefined,recovery);
 button('Lihat riwayat produksi',recovery,async()=>{
  if(!active()||busy||pending)return;
  const s=catalog.skills.find(x=>x.id===pick.value);if(!s)return;const c=s.scope==='SELF'?null:clubId;
  busy=true;pick.disabled=true;history.replaceChildren();
  try{
   const h=await invoke({op:'history',task:s.id,clubId:c});if(!active())return;need(validHistory(h,s.id,c));
   if(!h.jobs.length)el('p','Belum ada produksi untuk kebutuhan ini.',history);
   for(const j of h.jobs){const item=el('div',undefined,history);el('p',new Date(j.createdAt).toLocaleString('id-ID')+' · '+({SUCCEEDED:'Selesai',UNKNOWN:'Belum pasti',RESERVED:'Tercatat',RUNNING:'Diproses'})[j.status]+' · estimasi '+money(j.estimatedIdr),item);button('Buka pekerjaan',item,async()=>{if(!active()||busy||pending||pick.value!==s.id)return;busy=true;pick.disabled=true;try{showStatus(await invoke({op:'status',requestId:j.requestId}),j.requestId,s.id,c)}catch{if(active())status.textContent='Pekerjaan tidak dapat dibuka.'}finally{busy=false;pick.disabled=!!onApply||!!pending}})}
  }catch{if(active())el('p','Riwayat belum tersedia.',history)}finally{busy=false;pick.disabled=!!onApply||!!pending}
 });
 const result=el('section');let busy=false,pending=null,epoch=0;
 const active=()=>host.isConnected&&current();
 const money=x=>'Rp'+x.toLocaleString('id-ID');
 const labels={displayName:'Nama tampilan',name:'Nama klub',city:'Kota',sport:'Cabang olahraga',vision:'Visi',history:'Sejarah',values:'Nilai klub',position:'Posisi',style:'Gaya bermain',experience:'Pengalaman',subject:'Topik',facts:'Fakta yang boleh dibagikan',channel:'Kanal publikasi',tone:'Gaya bahasa',cta:'Ajakan',clubProfile:'Profil klub',partner:'Calon sponsor',purpose:'Tujuan',benefits:'Manfaat',deliverables:'Paket kerja sama',duration:'Durasi',value:'Nilai penawaran',terms:'Ketentuan'};
 const showStatus=(r,id,s,c)=>{
  need(validStatus(r,id,s,c));
  if(!active())return;
  if(r.status==='SUCCEEDED'){status.textContent='Draf tersimpan di jurnal produksi. Tinjau sebelum digunakan.';result.replaceChildren();const editors={};for(const [k,v] of Object.entries(r.output.sections)){const l=el('label',labels[k]||k,result);const t=el('textarea',undefined,l);t.rows=4;t.value=v;editors[k]=t}const edited=()=>Object.fromEntries(Object.entries(editors).map(([k,t])=>[k,t.value]));button('Salin hasil',result,async()=>{if(!active())return;try{await navigator.clipboard.writeText(Object.values(edited()).join('\n\n'));status.textContent='Hasil disalin.'}catch{status.textContent='Salin teks dari editor secara manual.'}});if(onApply&&s===task&&transferable(s,r.output.sections))button('Gunakan di editor asal',result,()=>{if(!active()||busy)return;const values=transferable(s,edited());if(values&&onApply(values)===false)status.textContent='Hasil melebihi batas isian editor. Ringkas dahulu sebelum menggunakan.'});pending=null;pick.disabled=!!onApply;const submit=fields.querySelector('button[type=submit]');if(submit)submit.disabled=false}
  else status.textContent=r.status==='NOT_FOUND'?'Pekerjaan belum ditemukan. Jangan ulangi produksi sebelum status dipastikan.':r.status==='UNKNOWN'?'Status biaya/hasil belum pasti. Jangan ulangi produksi.':'Pekerjaan tercatat. Periksa kembali status tanpa membuat pekerjaan baru.';
 };
 function render(){
  if(!active()||busy||pending)return;epoch++;fields.replaceChildren();result.replaceChildren();history.replaceChildren();status.textContent='';
  const s=catalog.skills.find(x=>x.id===pick.value);if(!s)return;
  const c=s.scope==='SELF'?null:clubId;
  if(s.execution!=='TEXT_PILOT_CANDIDATE'||s.capability!=='TEXT'||s.scope!=='SELF'&&!uuid(c)){el('p','Fasilitas ini belum tersedia untuk produksi. Gunakan alur manual di workspace.',fields);return}
  const form=el('form',undefined,fields);const inputs={};
  for(const f of s.fields){const l=el('label',(labels[f.key]||f.key.replace(/([A-Z])/g,' $1'))+(f.required?' *':''),form);const t=el('textarea',undefined,l);t.rows=f.max>200?3:2;t.maxLength=f.max;t.required=f.required;t.value=typeof initial[f.key]==='string'&&s.id===task?initial[f.key].slice(0,f.max):f.key==='displayName'?profileName.slice(0,f.max):f.key==='name'?clubName.slice(0,f.max):'';inputs[f.key]=t}
  const consent=el('label','Saya setuju mengirim brief ini ke penyedia AI; tanpa data pribadi atau internal yang tidak diizinkan.',form);const check=el('input',undefined,consent);check.type='checkbox';check.required=true;
  const quoteBtn=el('button','Periksa estimasi',form);quoteBtn.type='submit';quoteBtn.className='primary';
  form.onsubmit=async e=>{
   e.preventDefault();if(!active()||busy||pending||!form.reportValidity())return;busy=true;quoteBtn.disabled=true;pick.disabled=true;const ticket=++epoch;result.replaceChildren();const input=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value.trim()]));const brief={task:s.id,clubId:c,input};
   try{const q=await invoke({op:'quote',...brief});if(!active()||ticket!==epoch)return;need(validQuote(q));result.replaceChildren();el('p','Estimasi '+money(q.quote.estimatedIdr)+'; bukan tagihan final. Konfirmasi hanya jika brief sudah benar.',result);
    const run=button('Konfirmasi & hasilkan',result,async()=>{if(!active()||busy||pending||ticket!==epoch||pick.value!==s.id||!check.checked)return;if(Object.entries(inputs).some(([k,v])=>v.value.trim()!==input[k])){status.textContent='Brief berubah. Periksa estimasi ulang.';result.replaceChildren();return}busy=true;run.disabled=true;quoteBtn.disabled=true;pick.disabled=true;const id=crypto.randomUUID();pending={id,skill:s.id,club:c};recoveryId.value=id;result.replaceChildren();el('p','ID pekerjaan: '+id,result);const recover=button('Periksa status',result,async()=>{if(!active()||busy)return;busy=true;try{showStatus(await invoke({op:'status',requestId:id}),id,s.id,c)}catch{if(active())status.textContent='Status belum dapat diperiksa. Jangan ulangi produksi.'}finally{busy=false}});status.textContent='Memproses pekerjaan…';
     try{showStatus(await invoke({op:'run',...brief,quote:q.quote,requestId:id,confirmed:true}),id,s.id,c)}catch{if(active())status.textContent='Hasil belum dapat dipastikan. Gunakan Periksa status; jangan ulangi produksi.'}finally{busy=false;recover.disabled=false}
    });run.className='primary';
   }catch{if(active())status.textContent='Estimasi belum tersedia. Layanan mungkin belum aktif atau kebijakan belum lengkap.'}finally{busy=false;quoteBtn.disabled=false;pick.disabled=!!onApply||!!pending}
  };
 }
 pick.onchange=render;render();
}
const api=Object.freeze({mount,validCatalog,validQuote,validStatus,validHistory,transferable});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBAIProduction=api;
})(globalThis);
