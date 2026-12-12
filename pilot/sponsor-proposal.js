/* Free manual sponsor proposal. Portable drafts; no server storage or AI call. */
(function(root){'use strict';
 const fields=Object.freeze([
  Object.freeze({key:'title',label:'Judul proposal',max:100,required:true}),
  Object.freeze({key:'partner',label:'Calon mitra',max:100,required:true}),
  Object.freeze({key:'purpose',label:'Tujuan kerja sama',max:800,required:true}),
  Object.freeze({key:'benefits',label:'Manfaat untuk sponsor',max:1600,required:true}),
  Object.freeze({key:'deliverables',label:'Rencana aktivitas & bukti yang akan disiapkan',max:1600,required:true}),
  Object.freeze({key:'duration',label:'Periode kerja sama',max:120,required:true}),
  Object.freeze({key:'terms',label:'Ketentuan dan tindak lanjut',max:800,required:true}),
  Object.freeze({key:'contact',label:'Kontak publik (opsional)',max:160,required:false})
 ]);
 const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)};
 function str(x,max){need(typeof x==='string'&&x.length<=max&&!/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(x));return x.trim()}
 function context(c){need(c&&typeof c.clubId==='string'&&c.clubId.length>0&&c.clubId.length<=100&&typeof c.demo==='boolean');return {clubId:c.clubId,demo:c.demo,clubName:str(c.clubName,160),city:str(c.city||'',160),sport:str(c.sport||'',80)}}
 function validate(raw,complete=false){
  need(raw&&typeof raw==='object'&&!Array.isArray(raw));
  const out={};for(const f of fields){out[f.key]=str(raw[f.key]??'',f.max);if(complete&&f.required)need(out[f.key].length>=2)}
  need(Number.isSafeInteger(raw.value)&&raw.value>=0&&raw.value<=100000000);out.value=raw.value;return out;
 }
 function serialize(c,data){const x=context(c);return JSON.stringify({schema:'gasbola.sponsor-proposal.v1',clubId:x.clubId,demo:x.demo,data:validate(data)},null,2)}
 function parse(raw,c){need(typeof raw==='string'&&raw.length<=32768);const x=context(c);let v;try{v=JSON.parse(raw)}catch{throw Error('INVALID_INPUT')}
  need(v&&v.schema==='gasbola.sponsor-proposal.v1'&&v.clubId===x.clubId&&v.demo===x.demo,'FORBIDDEN');return validate(v.data)
 }
 function document(c,data){
  const x=context(c),v=validate(data,true),money=new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(v.value);
  return {title:v.title,club:x.clubName,mark:x.demo?'DEMO — DATA FIKTIF':'DRAF PROPOSAL — UNTUK REVIEW & NEGOSIASI',sections:[
   ['Ditujukan kepada',v.partner],['Profil klub',[x.clubName,x.sport,x.city].filter(Boolean).join(' / ')],['Tujuan kerja sama',v.purpose],['Manfaat sponsor',v.benefits],['Rencana aktivitas & bukti yang akan disiapkan',v.deliverables],['Periode',v.duration],['Nilai penawaran',money],['Ketentuan & tindak lanjut',v.terms],...(v.contact?[['Kontak publik',v.contact]]:[]),['Status dokumen','Usulan kerja sama; bukan kontrak yang telah disepakati, invoice, atau bukti pembayaran.']
  ]}
 }
 const api=Object.freeze({fields,validate,serialize,parse,document});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBSponsorProposal=api
})(globalThis);
