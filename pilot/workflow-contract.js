'use strict';
// Product contract, not a feature flag or runtime availability claim.
(function(root){
 const stages=Object.freeze(['INPUT','EDITOR','REVIEW','OUTPUT','SAVE','HANDOVER','MONITOR']);
 const definitions=[
 ['identity','BUILD','Identitas & aset klub','Profil, foto dan brand kit','IMAGE','PRIVATE_ASSET','PARTIAL'],
 ['recruitment','BUILD','Rekrutmen','Materi rekrutmen dan roster disetujui','TEXT_IMAGE','APPROVED_ROSTER','PARTIAL'],
 ['agenda','MANAGE','Agenda & Open Mabar','Agenda, pendaftaran dan daftar peserta','TEXT_IMAGE','AGENDA_REGISTRATION','PARTIAL'],
 ['competition','MANAGE','Kompetisi','Jadwal, klasemen dan hasil resmi','TEXT_IMAGE','MATCH_REPORT','PARTIAL'],
 ['finance','MANAGE','Keuangan klub','Tagihan, penerimaan dan laporan','TEXT','FINANCIAL_REPORT','PARTIAL'],
 ['media','GROW','Media & publikasi','Poster, buletin dan konten siap terbit','TEXT_IMAGE_VIDEO','PUBLICATION','PARTIAL'],
 ['sponsor','GROW','Sponsorship','Proposal, kontrak disetujui dan laporan pemenuhan','TEXT','REVIEWED_DOCUMENT','PARTIAL'],
 ['membership','GROW','Membership','Program anggota, tagihan dan penerimaan','TEXT','MEMBERSHIP_BILL','PARTIAL'],
 ['merchandise','GROW','Merchandise','Katalog, pesanan dan pemenuhan','TEXT_IMAGE','ORDER_FULFILLMENT','CANDIDATE'],
 ['academy','GROW','Akademi','Program, pendaftaran dan jadwal','TEXT_IMAGE','PROGRAM_REGISTRATION','CANDIDATE'],
 ['venue','GROW','Venue','Reservasi dan konfirmasi','TEXT_IMAGE','CONFIRMED_RESERVATION','CANDIDATE'],
 ['development','GROW','Pengembangan klub','Laporan evaluasi dan rencana aksi','TEXT','GROWTH_REPORT','PLANNED']
 ];
 const workflows=Object.freeze(definitions.map(([id,phase,title,output,capability,kind,status])=>Object.freeze({id,phase,title,output,kind,status,manual:Object.freeze({required:true,creditCost:0}),ai:Object.freeze({optional:true,capability,pricing:'QUOTE_REQUIRED',enabled:false}),stages})));
 function get(id){return workflows.find(w=>w.id===id)||null}
 function inspect(){
  return new Set(workflows.map(w=>w.id)).size===workflows.length&&workflows.every(w=>['BUILD','MANAGE','GROW'].includes(w.phase)&&w.output.length>0&&w.manual.required&&w.manual.creditCost===0&&w.ai.optional&&w.ai.enabled===false&&w.ai.pricing==='QUOTE_REQUIRED'&&w.stages.includes('HANDOVER')&&w.stages.includes('MONITOR'));
 }
 const api=Object.freeze({workflows,stages,get,inspect});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBWorkflowContract=api;
})(globalThis);
