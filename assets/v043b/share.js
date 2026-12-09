/* Explicit share actions only. No external SDK, tokens, tracking or public private-record URLs. */
(function(root){'use strict';
const landing='https://cuan74468-ux.github.io/gasbola/';
function targets(text,privateInvite=false){const enc=encodeURIComponent,links=[['WhatsApp','https://wa.me/?text='+enc(text)]];if(!privateInvite){links.push(['Telegram','https://t.me/share/url?url='+enc(landing)+'&text='+enc(text)],['X','https://twitter.com/intent/tweet?text='+enc(Array.from(text).slice(0,240).join(''))],['Facebook (tautan)','https://www.facebook.com/sharer/sharer.php?u='+enc(landing)],['LinkedIn (tautan)','https://www.linkedin.com/sharing/share-offsite/?url='+enc(landing)],['Email','mailto:?subject='+enc('GASBOLA')+'&body='+enc(text)]);}return links}
function supported(data){try{return typeof navigator.share==='function'&&(!navigator.canShare||navigator.canShare(data))}catch{return false}}
const icons={WhatsApp:'<path d="M4 20l1.3-4.4A9 9 0 1 1 8 19l-4 1z"/><path d="M9 7c-2 1 0 5 2 7s5 3 6 1l-3-2-1 1c-2-1-3-2-3-4l1-1z"/>',Telegram:'<path d="m3 11 18-7-4 16-6-5-3 3v-6l10-6-8 8z"/>',X:'<path d="M4 4h4l12 16h-4zM20 4 4 20"/>',Facebook:'<path d="M14 21v-8h3l.5-4H14V7c0-1 1-2 3-1V3c-6-1-8 2-8 5v1H6v4h3v8"/>',LinkedIn:'<path d="M4 9v11M4 4v1M10 20V9m0 4c0-5 9-6 9 1v6" stroke-width="3"/>',Email:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',Instagram:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.1" stroke-width="3"/>',TikTok:'<path d="M14 3v12a4.5 4.5 0 1 1-5-4.5M14 3c1 4 3 5 7 5" stroke-width="3"/>',Threads:'<path d="M19 8c-1-5-12-8-15 1s4 14 11 11c7-3 5-10-1-10s-7 6-2 6c5 0 5-9-1-9-2 0-3 1-4 2"/>'};
function platformLink(a,label){const name=label.replace(/^Buka /,'').replace(/ \(tautan\)$/,'');const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.innerHTML=icons[name]||icons.Email;a.replaceChildren(svg);a.setAttribute('aria-label',label);a.title=label;a.dataset.platform=name;return a}
function mount(rootNode,{text='',title='GASBOLA',file=null,privateInvite=false,active=()=>true,download=null,nativeLabel='',compactNote=false}){rootNode.replaceChildren();const status=document.createElement('p');status.setAttribute('role','status');status.className='muted';const actions=document.createElement('div');actions.className='share-actions';const platforms=document.createElement('div');platforms.className='gb-share-platforms';platforms.setAttribute('role','group');platforms.setAttribute('aria-label','Platform berbagi');const add=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{if(active())fn()};actions.append(b);return b};const preferred=file?{files:[file],text}:{title,text},payload=file&&!supported(preferred)?{files:[file]}:preferred;const native=add(nativeLabel||(file?'Bagikan gambar':'Bagikan ke aplikasi'),async()=>{try{await navigator.share(payload);if(active())status.textContent='Konten diserahkan ke aplikasi pilihan. Periksa sebelum mengirim.'}catch(e){if(active()&&e.name!=='AbortError')status.textContent='Berbagi langsung tidak tersedia. Gunakan salin atau unduh.'}});native.disabled=!supported(payload);if(file&&download)add('Unduh gambar',download);add('Salin caption',async()=>{try{await navigator.clipboard.writeText(text);if(active())status.textContent='Caption disalin.'}catch{if(!active())return;const old=rootNode.querySelector('textarea.share-copy-fallback');if(old){old.select();return}const a=document.createElement('textarea');a.className='share-copy-fallback';a.readOnly=true;a.value=text;rootNode.append(a);a.select();status.textContent='Salin teks yang dipilih secara manual.'}});if(!file)for(const [label,url] of targets(text,privateInvite)){const a=document.createElement('a');a.className='share-link';a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.onclick=e=>{if(!active())e.preventDefault()};platforms.append(platformLink(a,a.textContent))}if(!privateInvite){for(const [label,url] of [['Instagram','https://www.instagram.com/'],['TikTok','https://www.tiktok.com/'],['Threads','https://www.threads.com/']]){const a=document.createElement('a');a.className='share-link';a.textContent='Buka '+label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.onclick=e=>{if(!active())e.preventDefault()};platforms.append(platformLink(a,a.textContent))}if(file){for(const [label,url] of [['Facebook','https://www.facebook.com/'],['WhatsApp','https://web.whatsapp.com/'],['Telegram','https://web.telegram.org/'],['X','https://x.com/'],['LinkedIn','https://www.linkedin.com/']]){const a=document.createElement('a');a.className='share-link';a.textContent='Buka '+label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.onclick=e=>{if(!active())e.preventDefault()};platforms.append(platformLink(a,a.textContent))}}}const note=document.createElement('p');note.className='muted';note.textContent=compactNote?'Salin caption untuk Instagram, TikTok dan Threads. Facebook/LinkedIn: tautan saja. X: cuplikan awal; pilih Ringkas untuk teks pendek.':privateInvite?'Undangan bersifat terbatas. Kirim hanya kepada calon anggota yang Anda kenal.':file?'Pilih aplikasi dari menu berbagi perangkat, atau unduh gambar lalu unggah ke platform pilihan. Tombol Buka tidak mengirim konten otomatis.':'WhatsApp, Telegram, X dan email membuka draft; Facebook/LinkedIn hanya membagikan tautan GASBOLA. Untuk Instagram, TikTok dan Threads, salin caption lalu tempel sendiri. X memakai cuplikan awal.';rootNode.append(actions,platforms,note,status)}
// Deterministic local captions. Only explicitly selected public-facing summary fields.
const clubStyles=Object.freeze([Object.freeze({id:'intro',label:'Profil klub'}),Object.freeze({id:'spirit',label:'Cerita klub'}),Object.freeze({id:'achievement',label:'Perjalanan klub'}),Object.freeze({id:'short',label:'Ringkas'})]);
function clubCaption(model,style='intro'){
 const clean=(v,max)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]+/g,' ').trim().slice(0,max):'';
 const name=clean(model?.name,120)||'Klub kami',sport=clean(model?.sport,50),city=clean(model?.city,90);
 const context=[sport,city].filter(Boolean).join(' · ');
 const number=v=>Number.isSafeInteger(v)&&v>=0?v:null;
 const roster=number(model?.roster),finished=number(model?.finished);
 const stats=[roster>0?roster+' anggota':'',finished>0?finished+' pertandingan selesai':''].filter(Boolean).join(' · ');
 const identity=sport&&city?'Komunitas '+sport.toLowerCase()+' di '+city+'.':sport?'Komunitas '+sport.toLowerCase()+'.':city?'Berbasis di '+city+'.':'';
 const facts=roster>0&&finished>0?'Saat ini, '+roster+' anggota terdaftar dan '+finished+' pertandingan telah diselesaikan.':roster>0?'Saat ini, klub memiliki '+roster+' anggota.':finished>0?finished+' pertandingan telah diselesaikan.':'';
 const lines=style==='spirit'?[name,identity,'Di balik setiap pertandingan ada orang-orang yang meluangkan waktu untuk bermain bersama. Kami ingin ruang ini tetap terbuka untuk berkembang sebagai sebuah tim.',stats]:style==='achievement'?[name+' | Catatan perjalanan',context,stats?'Catatan klub hingga saat ini: '+stats+'.':'Kami sedang membangun perjalanan klub dari awal.','Ikuti kabar pertandingan dan kegiatan kami berikutnya.']:style==='short'?[name,context,stats]:[name,identity,facts,'Di sini kami berbagi kegiatan klub, pertandingan, dan cerita dari lapangan. Ikuti perjalanan kami.'];
 return lines.filter(Boolean).join('\n\n');
}
function clubShareOutput(caption,demo=false,links=[]){
 const body=typeof caption==='string'?caption.trim():'';
 if(!body)return '';
 const prefix=demo?'[DEMO — DATA FIKTIF]\n\n':'';
 return prefix+body+(demo||!links.length?'':'\n\n'+links.join('\n'));
}
// Public content types are closed and distinct from private invitations and official publication.
const publicationKinds=Object.freeze({
 'Bagikan hasil':'match-result','Bagikan skor':'match-result','Bagikan jadwal':'agenda',
 'Bagikan rekap kompetisi':'competition-recap','Bagikan Open Mabar':'open-mabar',
 'Bagikan profil pemain':'player-profile','Bagikan statistik':'player-stats','Bagikan pengumuman':'announcement'
});
function announcementCaption(input){
 const keys=['clubName','subject','message','action'];
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==keys.length||!keys.every(k=>Object.hasOwn(input,k)&&typeof input[k]==='string'))throw Error('INVALID_ANNOUNCEMENT');
 const [club,subject,message,action]=keys.map(k=>input[k].trim());
 if(!club||club.length>120||subject.length<3||subject.length>100||message.length<5||message.length>1200||action.length>160||[club,subject,message,action].some(v=>/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v)))throw Error('INVALID_ANNOUNCEMENT');
 return [club,subject,message,action].filter(Boolean).join('\n\n');
}
function editorialCaption(kind,source,style='editorial'){
 const lines=String(source||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 // Keep complete facts; short form changes layout only, never truncates scores, dates or fees.
 if(style==='compact')return lines.join('\n');
 if(lines.length<2)return lines.join('');
 const first=lines.shift(),heading=kind==='agenda'?'Agenda pertandingan':kind==='match-result'?'':kind==='competition-recap'?'Rekap kompetisi':kind==='open-mabar'?'':kind==='player-profile'?'Profil pemain':kind==='player-stats'?'Catatan performa':kind==='tactics'?'Rencana permainan':'';
 return [first,heading&&!lines.some(x=>x.toLowerCase()===heading.toLowerCase())?heading:'',lines.join('\n')].filter(Boolean).join('\n\n');
}
function posterCaption(model){
 const name=String(model?.name||'').trim(),context=[model?.scope,model?.city].filter(Boolean).map(String).join(' · ');
 const heading=String(model?.kicker||'').trim();
 return [name,heading&&heading!=='GASBOLA'?heading:'',context,model?.recap?.date,...(model?.recap?.results||[]).map(x=>x.home+' '+x.score+' '+x.away)].filter(Boolean).join('\n\n');
}
function protectedCaption(text,demo=false,links=[]){
 const clean=String(text||'').replace(/^\s*\[DEMO — DATA FIKTIF\]\s*/i,'').trim();
 return clubShareOutput(clean,demo,links);
}
function captionTools(rootNode,field,{variants,active=()=>true,onChange=()=>{},initial='editorial'}){
 let selected=initial,generated=field.value;rootNode.replaceChildren();
 const group=document.createElement('div');group.className='gb-caption-style';group.setAttribute('role','group');group.setAttribute('aria-label','Gaya caption');
 const buttons=Object.keys(variants).map(key=>{const b=document.createElement('button');b.type='button';b.textContent=key==='editorial'?'Redaksional':'Ringkas';b.setAttribute('aria-pressed',String(key===selected));b.onclick=()=>{if(!active()||key===selected)return;if(field.value!==generated&&!confirm('Ganti caption yang sudah Anda edit?'))return;selected=key;generated=variants[key]();field.value=generated;for(const [k,el] of buttons)el.setAttribute('aria-pressed',String(k===selected));onChange()};group.append(b);return [key,b]});
 const ai=document.createElement('div');ai.className='gb-caption-ai';const btn=document.createElement('button');btn.type='button';btn.disabled=true;btn.textContent='Hasilkan dengan AI';const note=document.createElement('small');note.textContent='Segera hadir';ai.append(btn,note);rootNode.append(group,ai);
}
// One factual schedule caption for the direct WA action and reviewed publication.
function agendaFacts({name,day,fee}){
 const out=[name,'Jadwal main: '+day.date+' · '+day.time+' WIB','Lapangan: '+day.venue];
 if(day.external?.opponent)out.push('Lawan: '+day.external.opponent);
 if(day.playerFee!==undefined&&day.playerFee!==null)out.push('Biaya pemain: '+fee(day.playerFee)+' · Kiper: '+fee(day.goalkeeperFee??day.playerFee));
 return out.join('\n');
}
function agendaCaption(facts,{demo=false,destination='',writable=false}={}){
 return (demo?'[DEMO — DATA FIKTIF]\n':'')+facts+(!demo&&destination?'\n'+(writable?'Konfirmasi hadir melalui GASBOLA: ':'Lihat agenda melalui GASBOLA: ')+destination:'');
}
// Public activity brief only: no roster, application URL, free-form notes or payment claims.
function mabarPublication({name,day,demo=false,destination=''}){
 const lines=[name,'OPEN MABAR',day.date+' · '+day.time+' WIB',day.venue,'Biaya: '+(day.guestCost||'Lihat jadwal')];
 if(Number.isSafeInteger(day.guestCap)&&day.guestCap>0)lines.push('Kuota tamu: '+day.guestCap+' orang (bukan jumlah slot tersisa)');
 lines.push('Pengajuan ditinjau pengurus; keikutsertaan belum otomatis disetujui.');
 const facts=lines.join('\n'),text=[facts,day.guestCaption||'','Buka GASBOLA → Jadwal → Open Mabar untuk mengajukan keikutsertaan.',!demo?destination:''].filter(Boolean).join('\n');
 return {facts,text};
}
const api={mabarPublication,agendaFacts,agendaCaption,targets,mount,supported,announcementCaption,clubCaption,clubStyles,clubShareOutput,publicationKinds,editorialCaption,posterCaption,protectedCaption,captionTools};if(typeof module==='object'&&module.exports)module.exports=api;else root.GBShare=api})(globalThis);