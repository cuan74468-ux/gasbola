/** GASBOLA v1.0.0 — container-bound Google Apps Script (V8). */
const GB = Object.freeze({
  version: '1.0.0-staging', cacheKey: 'GB_DASHBOARD_V1', ttl: 15,
  spreadsheetKey: 'GB_SPREADSHEET_ID', dirtyKey: 'GB_ROSTER_DIRTY',
  statsPending: 'GB_STATS_PENDING', maxQuota: 60,
  headers: {
    pengaturan_klub: ['nama_klub','pin_kapten','url_qris','nomor_wa_bendahara','biaya_default_lapangan','kuota_default'],
    jadwal_main: ['id_match','tanggal','jam','nama_lapangan','lokasi_maps','biaya_total','kuota_maks','pin_sesi','status_match'],
    peserta_match: ['id_daftar','id_match','nama_pemain','posisi','skill_level','status_slot','nominal_patungan','status_bayar','waktu_daftar'],
    klasemen_stats: ['nama_pemain','total_main','total_gol','total_assist','clean_sheet','last_update'],
    bursa_sparring: ['id_sparring','nama_tim_lawan','kontak_wa','tanggal_rencana','lapangan','status_sparring']
  },
  textColumns: {pengaturan_klub:[1,2,3,4],jadwal_main:[1,2,3,4,5,8,9],peserta_match:[1,2,3,4,6,8,9],klasemen_stats:[1,6],bursa_sparring:[1,2,3,4,5,6]}
});

/** Run once in the Apps Script editor, as the spreadsheet owner. */
function setupDatabase() {
  return locked_(true, function () {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) fail_('SETUP_CONTEXT','Buka Apps Script dari Google Sheets.');
    const props = PropertiesService.getScriptProperties();
    const existing = props.getProperty(GB.spreadsheetKey);
    if (existing && existing !== ss.getId()) fail_('WRONG_DATABASE','Script sudah terikat ke database lain.');
    const names = Object.keys(GB.headers);
    const fresh = names.every(n => !ss.getSheetByName(n) || ss.getSheetByName(n).getLastRow() <= 1);
    // Validate all existing headers before changing any sheet.
    names.forEach(n => { const s = ss.getSheetByName(n); if (s && s.getLastRow()) checkHeader_(s,n); });
    const date = Utilities.formatDate(new Date(Date.now()+7*86400000), ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd');
    const captain = Utilities.getUuid().replace(/-/g,'').slice(0,16);
    const session = String(parseInt(Utilities.getUuid().slice(0,8),16)%10000).padStart(4,'0');
    const matchId = id_('M');
    const now = new Date().toISOString();
    const samples = {
      pengaturan_klub:['GASBOLA Demo',captain,'','',300000,12],
      jadwal_main:[matchId,date,'19:00','Lapangan Contoh','',300000,12,session,'OPEN'],
      peserta_match:[id_('P'),matchId,'Pemain Contoh','MID',3,'UTAMA',300000,'BELUM',now],
      klasemen_stats:['Pemain Contoh',0,0,0,0,now],
      bursa_sparring:[id_('S'),'Tim Contoh','',date,'Lapangan Contoh','OPEN']
    };
    names.forEach(n => {
      const s = ss.getSheetByName(n) || ss.insertSheet(n);
      if (!s.getLastRow()) {
        s.getRange(1,1,1,GB.headers[n].length).setValues([GB.headers[n]]).setFontWeight('bold').setBackground('#166534').setFontColor('#ffffff');
      }
      s.setFrozenRows(1);
      GB.textColumns[n].forEach(c => s.getRange(2,c,s.getMaxRows()-1,1).setNumberFormat('@'));
      if (s.getLastRow() === 1 && (fresh || n === 'pengaturan_klub')) s.appendRow(samples[n]);
    });
    props.setProperty(GB.spreadsheetKey,ss.getId());
    SpreadsheetApp.flush();
    console.log('GASBOLA siap. PIN kapten dan PIN sesi tersedia hanya di spreadsheet privat.');
    return {ok:true, spreadsheetId:ss.getId(), tabs:names, demoSeeded:fresh};
  });
}

function requireStagingApi_() {
  if (PropertiesService.getScriptProperties().getProperty('GB_STAGING_API_ENABLED') !== 'true') fail_('API_DISABLED','Backend kandidat belum diaktifkan untuk pengujian privat.');
}
function doGet(e) {
  try {
    const action = String(e && e.parameter && e.parameter.action || 'health');
    if (action === 'health') return json_({ok:true,data:{service:'GASBOLA',version:GB.version,configured:!!PropertiesService.getScriptProperties().getProperty(GB.spreadsheetKey)}});
    requireStagingApi_();
    if (action === 'getDashboard') return json_({ok:true,data:dashboard_()});
    fail_('METHOD_NOT_ALLOWED','Gunakan POST untuk aksi ini.');
  } catch(err) { return errorOutput_(err); }
}
function doPost(e) {
  try {
    requireStagingApi_();
    const raw = e && e.postData && e.postData.contents;
    if (!raw || raw.length > 24000) fail_('INVALID_BODY','Body kosong atau terlalu besar.');
    let p; try { p = JSON.parse(raw); } catch (_) { fail_('INVALID_JSON','JSON tidak valid.'); }
    if (!p || typeof p !== 'object' || Array.isArray(p)) fail_('INVALID_BODY','Body harus berupa objek JSON.');
    const action = p.action;
    if (action === 'getDashboard') return json_({ok:true,data:dashboard_()});
    if (action === 'health') return doGet({parameter:{action:'health'}});
    const handlers = {joinMatch:joinMatch_, manageMatch:manageMatch_, togglePaid:togglePaid_, updateStats:updateStats_, manageSparring:manageSparring_, manageSettings:manageSettings_, getAdminDashboard:adminDashboard_, balanceTeams:balanceTeams_};
    if (!Object.prototype.hasOwnProperty.call(handlers,action)) fail_('UNKNOWN_ACTION','Aksi tidak dikenal.');
    const readOnly = action === 'getAdminDashboard' || action === 'balanceTeams';
    const data = locked_(!readOnly,function () {
      const ss = db_();
      // Authenticate before any application operation; recovery is server-owned.
      if (action !== 'joinMatch') authCaptain_(ss,p.pinKapten);
      recover_(ss);
      return handlers[action](ss,p);
    });
    return json_({ok:true,data:data});
  } catch(err) { return errorOutput_(err); }
}

function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function fail_(code,message) { const e = new Error(message); e.gbCode=code; throw e; }
function errorOutput_(err) {
  if (!err.gbCode) console.error('GASBOLA internal error: '+String(err.name || 'Error'));
  return json_({ok:false,error:{code:err.gbCode || 'INTERNAL_ERROR',message:err.gbCode ? err.message : 'Gangguan server. Periksa log eksekusi dan ulangi dengan hati-hati.'}});
}
function locked_(invalidate,fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) fail_('BUSY','Server sibuk. Coba lagi beberapa saat.');
  const cache = CacheService.getScriptCache();
  try {
    if (invalidate) cache.remove(GB.cacheKey);
    return fn();
  } finally {
    try { SpreadsheetApp.flush(); } finally {
      try { if (invalidate) cache.remove(GB.cacheKey); } finally { lock.releaseLock(); }
    }
  }
}
function db_() {
  const id = PropertiesService.getScriptProperties().getProperty(GB.spreadsheetKey);
  if (!id) fail_('NOT_CONFIGURED','Jalankan setupDatabase terlebih dahulu.');
  return SpreadsheetApp.openById(id);
}
function checkHeader_(s,n) {
  const h = GB.headers[n];
  const actual = s.getRange(1,1,1,h.length).getValues()[0];
  if (actual.some((v,i)=>v!==h[i])) fail_('SCHEMA_MISMATCH','Header tab '+n+' tidak sesuai.');
}
function sheet_(ss,n) {
  const s=ss.getSheetByName(n); if (!s) fail_('SCHEMA_MISMATCH','Tab '+n+' tidak ditemukan.');
  checkHeader_(s,n); return s;
}
function rows_(ss,n) {
  const s=sheet_(ss,n), count=s.getLastRow()-1;
  if (count<=0) return [];
  return s.getRange(2,1,count,GB.headers[n].length).getValues().map((v,i)=>({row:i+2,v:v})).filter(r=>r.v.some(x=>x!==''));
}
function write_(ss,n,row,values) { sheet_(ss,n).getRange(row,1,1,values.length).setValues([values]); }
function append_(ss,n,values) { sheet_(ss,n).appendRow(values); }
function id_(prefix) { return prefix+'-'+Utilities.getUuid(); }
function str_(v,label,max,optional) {
  if (typeof v !== 'string') { if (optional && v==null) return ''; fail_('INVALID_INPUT',label+' harus berupa teks.'); }
  const s=v.normalize('NFKC').trim().replace(/\s+/g,' ');
  if ((!optional && !s) || s.length>max || /^[=+\-@']/.test(s) || /[\x00-\x1f\x7f]/.test(s)) fail_('INVALID_INPUT',label+' tidak valid.');
  return s;
}
function key_(v) { return String(v).normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase(); }
function int_(v,label,min,max) {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v<min || v>max) fail_('INVALID_INPUT',label+' harus bilangan bulat '+min+'–'+max+'.');
  return v;
}
function enum_(v,values,label) { if (!values.includes(v)) fail_('INVALID_INPUT',label+' tidak valid.'); return v; }
function pin4_(v) { if (typeof v!=='string'||!/^\d{4}$/.test(v)) fail_('INVALID_INPUT','PIN sesi harus 4 digit teks.'); return v; }
function captainPin_(v) { if (typeof v!=='string'||!/^[A-Za-z0-9]{8,32}$/.test(v)) fail_('INVALID_INPUT','PIN kapten harus 8–32 huruf/angka.'); return v; }
function url_(v,label) {
  const s=str_(v,label,1000,true); if (s && !/^https:\/\/[^\s/?#]+(?:[/?#][^\s]*)?$/i.test(s)) fail_('INVALID_INPUT',label+' wajib URL HTTPS.'); return s;
}
function phone_(v,optional) {
  if (optional && (v==null||v==='')) return '';
  if (typeof v!=='string'||!/^\d{8,15}$/.test(v)||v[0]==='0') fail_('INVALID_INPUT','Nomor WA gunakan kode negara tanpa +, contoh 628123456789.'); return v;
}
function date_(v) {
  if (typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)) fail_('INVALID_INPUT','Tanggal wajib YYYY-MM-DD.');
  const d=new Date(v+'T00:00:00Z'); if (isNaN(d.getTime())||d.toISOString().slice(0,10)!==v||v<'2000-01-01'||v>'2100-12-31') fail_('INVALID_INPUT','Tanggal tidak valid.'); return v;
}
function time_(v) { if (typeof v!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) fail_('INVALID_INPUT','Jam wajib HH:mm.'); return v; }
function cellDate_(ss,v,format) { return v instanceof Date ? Utilities.formatDate(v,ss.getSpreadsheetTimeZone(),format) : String(v); }
function iso_(v) { return v instanceof Date ? v.toISOString() : String(v); }
function safeEqual_(a,b) {
  a=String(a); b=String(b); let diff=a.length^b.length; for(let i=0;i<Math.max(a.length,b.length);i++) diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0); return diff===0;
}
function settings_(ss) {
  const all=rows_(ss,'pengaturan_klub'); if(all.length!==1) fail_('CONFIG_INVALID','Pengaturan klub harus memiliki tepat satu baris.');
  const r=all[0], v=r.v;
  return {row:r.row,nama_klub:String(v[0]),pin_kapten:String(v[1]),url_qris:String(v[2]),nomor_wa_bendahara:String(v[3]),biaya_default_lapangan:Number(v[4]),kuota_default:Number(v[5])};
}
function publicSettings_(s) { return {nama_klub:s.nama_klub,url_qris:s.url_qris,nomor_wa_bendahara:s.nomor_wa_bendahara,biaya_default_lapangan:s.biaya_default_lapangan,kuota_default:s.kuota_default}; }
// Persistent global captain limit and per-match session limit. No trust in client IP.
function authAttempt_(bucket,correct,limit) {
  const props=PropertiesService.getScriptProperties(), k='GB_AUTH_'+bucket, now=Date.now();
  let r=JSON.parse(props.getProperty(k)||'{"n":0,"until":0}');
  if(r.until<=now) r={n:0,until:now+300000};
  if(r.n>=limit) fail_('RATE_LIMIT','Terlalu banyak percobaan PIN. Coba lagi dalam 5 menit.');
  if(!correct) { r.n++; props.setProperty(k,JSON.stringify(r)); fail_('BAD_PIN','PIN tidak sesuai.'); }
  if(r.n) props.deleteProperty(k);
}
function authCaptain_(ss,pin) {
  const expected=settings_(ss).pin_kapten;
  if(!/^[A-Za-z0-9]{8,32}$/.test(expected)) fail_('CONFIG_INVALID','PIN kapten di database wajib 8–32 huruf/angka.');
  authAttempt_('CAPTAIN',typeof pin==='string'&&pin.length<=32&&safeEqual_(pin,expected),8);
}
function match_(ss,id) {
  const r=rows_(ss,'jadwal_main').find(x=>String(x.v[0])===id);
  if(!r) fail_('NOT_FOUND','Jadwal tidak ditemukan.'); return r;
}
function player_(ss,id) {
  const r=rows_(ss,'peserta_match').find(x=>String(x.v[0])===id);
  if(!r) fail_('NOT_FOUND','Peserta tidak ditemukan.'); return r;
}
function participants_(ss,id) { return rows_(ss,'peserta_match').filter(r=>String(r.v[1])===id).sort((a,b)=>iso_(a.v[8]).localeCompare(iso_(b.v[8]))||a.row-b.row); }
function active_(m) { if(!['OPEN','FULL'].includes(m.v[8])) fail_('MATCH_CLOSED','Pertandingan sudah ditutup.'); }
function dirty_(id) { PropertiesService.getScriptProperties().setProperty(GB.dirtyKey,id); }
function finishRoster_(ss,id) {
  const result=reconcileRoster_(ss,id); SpreadsheetApp.flush();
  PropertiesService.getScriptProperties().deleteProperty(GB.dirtyKey); return result;
}
function reconcileRoster_(ss,id) {
  const m=match_(ss,id); if(m.v[8]==='SELESAI') return {paymentReview:[]};
  active_(m); const quota=int_(Number(m.v[6]),'Kuota',1,GB.maxQuota), cost=int_(Number(m.v[5]),'Biaya',0,100000000);
  const all=rows_(ss,'peserta_match');
  const list=all.filter(r=>String(r.v[1])===id).sort((a,b)=>iso_(a.v[8]).localeCompare(iso_(b.v[8]))||a.row-b.row);
  const main=Math.min(quota,list.length), amount=main?Math.ceil(cost/main/1000)*1000:0;
  const review=[]; const changes=[];
  list.forEach((r,i)=>{
    const slot=i<main?'UTAMA':'CADANGAN', nominal=i<main?amount:0;
    const changed=r.v[5]!==slot||Number(r.v[6])!==nominal;
    let paid=r.v[7];
    if(changed&&paid==='LUNAS'){review.push({id_daftar:String(r.v[0]),nama_pemain:String(r.v[2]),nominal_lama:Number(r.v[6]),nominal_baru:nominal});paid='BELUM';}
    if(changed||paid!==r.v[7]) changes.push({row:r.row,values:[slot,nominal,paid]});
  });
  // Batch consecutive affected rows only; do not touch other matches or blank rows.
  changes.sort((a,b)=>a.row-b.row);
  const s=sheet_(ss,'peserta_match');
  for(let i=0;i<changes.length;){let j=i+1;while(j<changes.length&&changes[j].row===changes[j-1].row+1)j++;s.getRange(changes[i].row,6,j-i,3).setValues(changes.slice(i,j).map(x=>x.values));i=j;}
  const status=main>=quota?'FULL':'OPEN';
  if(m.v[8]!==status) sheet_(ss,'jadwal_main').getRange(m.row,9).setValue(status);
  return {paymentReview:review,jumlah_utama:main,jumlah_cadangan:list.length-main,nominal_patungan:amount,status_match:status};
}
function recover_(ss) {
  const props=PropertiesService.getScriptProperties(), dirty=props.getProperty(GB.dirtyKey), pending=props.getProperty(GB.statsPending);
  if(dirty||pending){const cache=CacheService.getScriptCache();cache.remove(GB.cacheKey);if(dirty)finishRoster_(ss,dirty);if(pending)finishStats_(ss,JSON.parse(pending));cache.remove(GB.cacheKey);}
}

function joinMatch_(ss,p) {
  const mid=str_(p.id_match,'ID pertandingan',80), m=match_(ss,mid); active_(m);
  const pin=typeof p.pinSesi==='string'?p.pinSesi:'';
  authAttempt_('SESSION_'+mid,/^\d{4}$/.test(pin)&&safeEqual_(pin,String(m.v[7])),15);
  const name=str_(p.nama_pemain,'Nama pemain',60), position=enum_(p.posisi,['GK','DEF','MID','FWD'],'Posisi'), skill=int_(p.skill_level==null?3:p.skill_level,'Skill',1,5);
  const list=participants_(ss,mid), duplicate=list.find(x=>key_(x.v[2])===key_(name));
  if(duplicate) fail_('ALREADY_JOINED','Nama ini sudah terdaftar pada pertandingan.');
  if(list.length>=200) fail_('MATCH_LIMIT','Batas 200 pendaftar per pertandingan tercapai.');
  const id=id_('P'); dirty_(mid);
  append_(ss,'peserta_match',[id,mid,name,position,skill,'CADANGAN',0,'BELUM',new Date().toISOString()]);
  SpreadsheetApp.flush();
  const result=finishRoster_(ss,mid), r=player_(ss,id);
  // A public join must not disclose another player's previous payment status.
  return {peserta:playerObject_(r,false),jumlah_utama:result.jumlah_utama,jumlah_cadangan:result.jumlah_cadangan,nominal_patungan:result.nominal_patungan,status_match:result.status_match};
}
function matchValues_(p,settings,old) {
  return [old?old[0]:id_('M'),date_(p.tanggal),time_(p.jam),str_(p.nama_lapangan,'Nama lapangan',100),url_(p.lokasi_maps,'Lokasi Maps'),int_(p.biaya_total==null?settings.biaya_default_lapangan:p.biaya_total,'Biaya',0,100000000),int_(p.kuota_maks==null?settings.kuota_default:p.kuota_maks,'Kuota',1,GB.maxQuota),pin4_(p.pin_sesi==null&&old?String(old[7]):p.pin_sesi),old?old[8]:'OPEN'];
}
function manageMatch_(ss,p) {
  const op=enum_(p.op,['create','update','close','delete','removePlayer','updatePlayer'],'Operasi jadwal');
  if(op==='create') {const v=matchValues_(p,settings_(ss),null);append_(ss,'jadwal_main',v);return {id_match:v[0],status_match:'OPEN'};}
  const mid=str_(p.id_match,'ID pertandingan',80), m=match_(ss,mid);active_(m);
  if(op==='update') {const v=matchValues_(p,settings_(ss),m.v);dirty_(mid);write_(ss,'jadwal_main',m.row,v);SpreadsheetApp.flush();return finishRoster_(ss,mid);}
  if(op==='close'){dirty_(mid);const result=finishRoster_(ss,mid);sheet_(ss,'jadwal_main').getRange(m.row,9).setValue('SELESAI');return Object.assign(result,{status_match:'SELESAI'});}
  if(op==='delete'){if(participants_(ss,mid).length)fail_('MATCH_HAS_PLAYERS','Hapus peserta terlebih dahulu atau tutup jadwal.');sheet_(ss,'jadwal_main').deleteRow(m.row);PropertiesService.getScriptProperties().deleteProperty('GB_AUTH_SESSION_'+mid);return {deleted:true};}
  const r=player_(ss,str_(p.id_daftar,'ID peserta',80));if(String(r.v[1])!==mid)fail_('MATCH_MISMATCH','Peserta bukan bagian jadwal ini.');
  if(op==='removePlayer'){
    if(r.v[7]==='LUNAS'&&p.confirmPaidRemoval!==true)fail_('PAID_REMOVAL_CONFIRM','Konfirmasi pembatalan pemain LUNAS dan selesaikan pengembalian dana manual.');
    dirty_(mid);sheet_(ss,'peserta_match').deleteRow(r.row);SpreadsheetApp.flush();return Object.assign(finishRoster_(ss,mid),{removed:true,removedPaid:r.v[7]==='LUNAS'});
  }
  const pos=enum_(p.posisi,['GK','DEF','MID','FWD'],'Posisi'),skill=int_(p.skill_level,'Skill',1,5);
  sheet_(ss,'peserta_match').getRange(r.row,4,1,2).setValues([[pos,skill]]);return {updated:true};
}
function togglePaid_(ss,p) {
  const r=player_(ss,str_(p.id_daftar,'ID peserta',80));match_(ss,String(r.v[1]));
  const status=enum_(p.status_bayar,['BELUM','LUNAS'],'Status bayar');
  if(status==='LUNAS'&&(r.v[5]!=='UTAMA'||Number(r.v[6])<=0))fail_('NO_PAYMENT_DUE','Peserta tidak memiliki tagihan aktif.');
  sheet_(ss,'peserta_match').getRange(r.row,8).setValue(status);return {id_daftar:String(r.v[0]),status_bayar:status};
}

// Per-match, per-player contribution. The five-sheet schema remains unchanged.
// One player per request; repeat the same payload safely, or revise it explicitly.
function statsKey_(mid,name) {
  const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,mid+'\n'+key_(name),Utilities.Charset.UTF_8);
  return 'GB_STAT_'+bytes.map(b=>('0'+(b&255).toString(16)).slice(-2)).join('');
}
function statRow_(ss,name) {
  const matches=rows_(ss,'klasemen_stats').filter(r=>key_(r.v[0])===key_(name));
  if(matches.length>1)fail_('DUPLICATE_STATS','Nama pemain ganda pada klasemen. Perbaiki database.');
  return matches[0]||null;
}
function updateStats_(ss,p) {
  const mid=str_(p.id_match,'ID pertandingan',80), m=match_(ss,mid);
  if(m.v[8]!=='SELESAI')fail_('MATCH_NOT_CLOSED','Tutup pertandingan sebelum merekap statistik.');
  const player=player_(ss,str_(p.id_daftar,'ID peserta',80));
  if(String(player.v[1])!==mid||player.v[5]!=='UTAMA')fail_('INVALID_PARTICIPANT','Statistik hanya untuk peserta utama pada pertandingan ini.');
  const name=String(player.v[2]), played=p.played===undefined?true:p.played;
  if(typeof played!=='boolean')fail_('INVALID_INPUT','played harus boolean.');
  const next=[played?1:0,int_(p.gol,'Gol',0,100),int_(p.assist,'Assist',0,100),int_(p.clean_sheet,'Clean sheet',0,1)];
  if(!played&&next.slice(1).some(Boolean))fail_('INVALID_INPUT','Pemain tidak bermain harus memiliki statistik nol.');
  const props=PropertiesService.getScriptProperties(), k=statsKey_(mid,name), old=JSON.parse(props.getProperty(k)||'[0,0,0,0]');
  const r=statRow_(ss,name), current=r?r.v.slice(1,5).map(Number):[0,0,0,0];
  if(old.every((n,i)=>n===next[i]))return {nama_pemain:name,total_main:current[0],total_gol:current[1],total_assist:current[2],clean_sheet:current[3],unchanged:true};
  const target=current.map((n,i)=>int_(n-old[i]+next[i],'Total statistik',0,10000000));
  const journal={key:k,contribution:next,name:r?String(r.v[0]):name,target:target,at:new Date().toISOString()};
  // Reserve room for both journal and ledger before writing anything to Sheets.
  const all=props.getProperties();let bytes=0;Object.keys(all).forEach(x=>{bytes+=Utilities.newBlob(x+all[x]).getBytes().length;});
  if(bytes>430000)fail_('STATS_CAPACITY','Kapasitas jurnal hampir penuh. Arsipkan database dan jurnal melalui prosedur pemeliharaan.');
  props.setProperty(GB.statsPending,JSON.stringify(journal));
  finishStats_(ss,journal);
  return {nama_pemain:name,total_main:target[0],total_gol:target[1],total_assist:target[2],clean_sheet:target[3]};
}
function finishStats_(ss,j) {
  const r=statRow_(ss,j.name), v=[j.name].concat(j.target,[j.at]);
  if(r)write_(ss,'klasemen_stats',r.row,v);else append_(ss,'klasemen_stats',v);
  SpreadsheetApp.flush();
  const props=PropertiesService.getScriptProperties();
  props.setProperty(j.key,JSON.stringify(j.contribution));
  props.deleteProperty(GB.statsPending);
}
function manageSparring_(ss,p) {
  const op=enum_(p.op,['create','update','delete'],'Operasi sparring');
  const existing=op==='create'?null:rows_(ss,'bursa_sparring').find(r=>String(r.v[0])===str_(p.id_sparring,'ID sparring',80));
  if(op!=='create'&&!existing)fail_('NOT_FOUND','Sparring tidak ditemukan.');
  if(op==='delete'){sheet_(ss,'bursa_sparring').deleteRow(existing.row);return {deleted:true};}
  const v=[existing?String(existing.v[0]):id_('S'),str_(p.nama_tim_lawan,'Nama tim lawan',100),phone_(p.kontak_wa,true),date_(p.tanggal_rencana),str_(p.lapangan,'Lapangan',100),enum_(p.status_sparring==null&&op==='create'?'OPEN':p.status_sparring,['OPEN','DEAL','SELESAI'],'Status sparring')];
  if(existing)write_(ss,'bursa_sparring',existing.row,v);else append_(ss,'bursa_sparring',v);
  return {id_sparring:v[0],status_sparring:v[5]};
}
function manageSettings_(ss,p) {
  const s=settings_(ss), pin=p.pinKaptenBaru==null?s.pin_kapten:captainPin_(p.pinKaptenBaru);
  const v=[str_(p.nama_klub,'Nama klub',100),pin,url_(p.url_qris,'URL QRIS'),phone_(p.nomor_wa_bendahara,true),int_(p.biaya_default_lapangan,'Biaya default',0,100000000),int_(p.kuota_default,'Kuota default',1,GB.maxQuota)];
  write_(ss,'pengaturan_klub',s.row,v);
  return {pengaturan:publicSettings_(settings_(ss)),pinChanged:pin!==s.pin_kapten};
}
function playerObject_(r,admin) {
  const v=r.v,o={id_daftar:String(v[0]),id_match:String(v[1]),nama_pemain:String(v[2]),posisi:String(v[3]),status_slot:String(v[5]),nominal_patungan:Number(v[6])};
  if(admin){o.skill_level=Number(v[4]);o.status_bayar=String(v[7]);o.waktu_daftar=iso_(v[8]);}return o;
}
function buildDashboard_(ss,admin) {
  const all=rows_(ss,'peserta_match'), grouped=new Map();
  all.forEach(r=>{const k=String(r.v[1]);if(!grouped.has(k))grouped.set(k,[]);grouped.get(k).push(r);});
  const jadwal=rows_(ss,'jadwal_main').map(r=>{
    const v=r.v, id=String(v[0]), roster=(grouped.get(id)||[]).sort((a,b)=>iso_(a.v[8]).localeCompare(iso_(b.v[8]))||a.row-b.row).map(x=>playerObject_(x,admin));
    const main=roster.filter(x=>x.status_slot==='UTAMA'), reserve=roster.filter(x=>x.status_slot==='CADANGAN');
    const o={id_match:id,tanggal:cellDate_(ss,v[1],'yyyy-MM-dd'),jam:cellDate_(ss,v[2],'HH:mm'),nama_lapangan:String(v[3]),lokasi_maps:String(v[4]),biaya_total:Number(v[5]),kuota_maks:Number(v[6]),status_match:String(v[8]),jumlah_utama:main.length,jumlah_cadangan:reserve.length,nominal_patungan:main.length?main[0].nominal_patungan:0,peserta_utama:main,peserta_cadangan:reserve};
    if(admin)o.pin_sesi=String(v[7]);return o;
  }).sort((a,b)=>(b.tanggal+'T'+b.jam).localeCompare(a.tanggal+'T'+a.jam));
  const klasemen=rows_(ss,'klasemen_stats').map(r=>({nama_pemain:String(r.v[0]),total_main:Number(r.v[1]),total_gol:Number(r.v[2]),total_assist:Number(r.v[3]),clean_sheet:Number(r.v[4]),last_update:iso_(r.v[5])})).sort((a,b)=>b.total_gol-a.total_gol||b.total_assist-a.total_assist||b.total_main-a.total_main||a.nama_pemain.localeCompare(b.nama_pemain));
  const sparring=rows_(ss,'bursa_sparring').map(r=>{const v=r.v,o={id_sparring:String(v[0]),nama_tim_lawan:String(v[1]),tanggal_rencana:cellDate_(ss,v[3],'yyyy-MM-dd'),lapangan:String(v[4]),status_sparring:String(v[5])};if(admin)o.kontak_wa=String(v[2]);return o;}).sort((a,b)=>a.tanggal_rencana.localeCompare(b.tanggal_rencana));
  return {version:GB.version,pengaturan:publicSettings_(settings_(ss)),jadwal:jadwal,klasemen:klasemen,sparring:sparring,updatedAt:new Date().toISOString()};
}
function dashboard_() {
  const cache=CacheService.getScriptCache(), hit=cache.get(GB.cacheKey);
  if(hit){try{return JSON.parse(hit);}catch(_){cache.remove(GB.cacheKey);}}
  return locked_(false,function(){
    const again=cache.get(GB.cacheKey);if(again){try{return JSON.parse(again);}catch(_){cache.remove(GB.cacheKey);}}
    const ss=db_();recover_(ss);const data=buildDashboard_(ss,false), encoded=JSON.stringify(data);
    // CacheService has a 100 KB per-entry ceiling. Large dashboards still work.
    if(Utilities.newBlob(encoded).getBytes().length<95000)cache.put(GB.cacheKey,encoded,GB.ttl);
    return data;
  });
}
function adminDashboard_(ss) { return buildDashboard_(ss,true); }

// Position-grouped snake draft: hard size limits, skill-descending within position,
// lightest teams first in each group. A heuristic, not a mathematical optimum.
function balanceTeams_(ss,p) {
  const mid=str_(p.id_match,'ID pertandingan',80);match_(ss,mid);
  const n=enum_(p.jumlah_tim,[2,3],'Jumlah tim');
  const players=participants_(ss,mid).filter(r=>r.v[5]==='UTAMA').map(r=>playerObject_(r,true));
  if(players.length<n)fail_('NOT_ENOUGH_PLAYERS','Jumlah pemain utama kurang dari jumlah tim.');
  const teams=Array.from({length:n},(_,i)=>({nama_tim:'Tim '+String.fromCharCode(65+i),capacity:Math.floor(players.length/n)+(i<players.length%n?1:0),total_skill:0,pemain:[],posisi:{GK:0,DEF:0,MID:0,FWD:0}}));
  ['GK','DEF','MID','FWD'].forEach(pos=>{
    const group=players.filter(x=>x.posisi===pos).sort((a,b)=>b.skill_level-a.skill_level||a.waktu_daftar.localeCompare(b.waktu_daftar)||a.id_daftar.localeCompare(b.id_daftar));
    const order=teams.slice().sort((a,b)=>a.pemain.length-b.pemain.length||a.total_skill-b.total_skill||a.nama_tim.localeCompare(b.nama_tim));
    let cursor=0;
    group.forEach(player=>{
      let team;
      for(let t=0;t<2*n;t++){const step=cursor++%(2*n),idx=step<n?step:2*n-1-step;const candidate=order[idx];if(candidate.pemain.length<candidate.capacity){team=candidate;break;}}
      if(!team)fail_('BALANCE_ERROR','Kapasitas tim tidak konsisten.');
      team.pemain.push({id_daftar:player.id_daftar,nama_pemain:player.nama_pemain,posisi:pos,skill_level:player.skill_level});team.total_skill+=player.skill_level;team.posisi[pos]++;
    });
  });
  if(teams.reduce((s,t)=>s+t.pemain.length,0)!==players.length)fail_('BALANCE_ERROR','Ada pemain dengan posisi tidak valid.');
  return {id_match:mid,jumlah_tim:n,tim:teams.map(t=>({nama_tim:t.nama_tim,pemain:t.pemain,total_skill:t.total_skill,posisi:t.posisi,rata_rata_skill:Math.round(t.total_skill/t.pemain.length*100)/100}))};
}