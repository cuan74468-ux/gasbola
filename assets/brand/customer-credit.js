/* Separate, noncash credit action on the existing Super Admin account panel. */
'use strict';
(()=>{
 const number=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000000;
 const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x);
 const validBalance=b=>b&&Object.keys(b).sort().join(',')==='available,held,spent'&&Object.values(b).every(number);
 const amount=x=>number(x)&&x>=1&&x<=1000;
 const validReason=x=>typeof x==='string'&&x.length>=3&&x.length<=240&&!/[\u0000-\u001f\u007f]/.test(x);
 const declines={
  AI_CREDIT_STALE:'Saldo sudah berubah. Periksa saldo terbaru sebelum mengonfirmasi kembali.',
  AI_CREDIT_GRANT_LIMIT:'Alokasi melebihi batas kredit. Saldo tidak ditambah.',
  AI_EXECUTION_DISABLED:'Alokasi kredit dinonaktifkan.'
 };
 function mount({root,actor,account,current,invoke,run,updateBalance}){
  const target=account.id;
  if(!uuid(actor)||!uuid(target)||target===actor)throw Error('FORBIDDEN');
  const key='gb.customer.credit.pending.v1:'+actor+':'+target;
  const live=()=>root.isConnected&&current();
  const scoped=x=>x?.actor===actor&&x.target===target;
  const validReceipt=(x,id)=>scoped(x)&&x.contract==='GASBOLA_CUSTOMER_CREDIT_GRANT_V1'&&
    x.requestId===id&&amount(x.units)&&number(x.available)&&number(x.held)&&number(x.spent)&&
    x.cashValue===false&&x.paymentsEnabled===false;
  const el=(tag,text,parent=root)=>{
   const n=document.createElement(tag);if(text)n.textContent=text;parent.append(n);return n;
  };
  const button=(label,fn)=>{
   const n=el('button',label);n.type='button';n.onclick=()=>{if(live()&&n.isConnected&&!n.disabled)run(fn)};return n;
  };
  const status=text=>{const p=el('p',text);p.setAttribute('role','status');return p};
  function recovery(){
   if(!live())return;
   root.replaceChildren();
   status('Hasil belum terverifikasi. Periksa jurnal sebelum menambah kredit. Tidak ada pengiriman ulang otomatis.');
   button('Periksa jurnal kredit',()=>read());
  }
  async function read(message=''){
   if(!live())return;
   root.replaceChildren();status('Memeriksa jurnal kredit…');
   try{
    const requestId=sessionStorage.getItem(key);
    if(requestId!==null&&!uuid(requestId))throw Error('INVALID_REQUEST');
    const d=await invoke({op:'customerCreditAdminRead',target,requestId});
    if(!live())return;
    if(!scoped(d)||d.contract!=='GASBOLA_CUSTOMER_CREDIT_ADMIN_V1'||d.cashValue!==false||
       d.paymentsEnabled!==false||typeof d.enabled!=='boolean'||!validBalance(d.balance)||
       !Array.isArray(d.history)||d.history.length>5||!d.history.every(h=>uuid(h.requestId)&&amount(h.units)&&
         validReason(h.reason)&&Number.isFinite(Date.parse(h.createdAt)))||
       (d.receipt!==null&&(!requestId||!validReceipt(d.receipt,requestId))))throw Error('INVALID_RESPONSE');
    root.replaceChildren();updateBalance(d.balance);
    if(d.receipt){
     sessionStorage.removeItem(key);
     message=d.receipt.units+' kredit promosi tercatat untuk '+account.name+' · '+target.slice(-8)+'.';
    }
    if(message)status(message);
    const log=el('details');
    el('summary','Alokasi terbaru ('+d.history.length+')',log);
    if(!d.history.length)el('p','Belum ada alokasi pelanggan.',log);
    for(const h of d.history){
     const line=el('p','+'+h.units+' kredit · '+new Date(h.createdAt).toLocaleString('id-ID')+' · '+h.requestId.slice(-8),log);
     el('small',h.reason,line);
    }
    if(requestId&&!d.receipt){
     log.open=true;
     status('Bukti '+requestId.slice(-8)+' belum ditemukan. Periksa transaksi terakhir sebelum melanjutkan.');
     button('Periksa jurnal kredit',()=>read());
     button('Saya sudah memeriksa jurnal',async()=>{
      if(sessionStorage.getItem(key)===requestId)sessionStorage.removeItem(key);
      await read();
     });
     return;
    }
    if(!d.enabled){status('Alokasi kredit promosi sedang nonaktif.');return}
    const form=el('details');
    el('summary','Tambah kredit promosi',form);
    el('p','Kredit untuk layanan AI. Tidak dapat diuangkan. Hak akses layanan tetap terpisah.',form);
    const units=el('input','',el('label','Jumlah kredit (1–1.000)',form));
    units.type='text';units.inputMode='numeric';units.maxLength=4;units.autocomplete='off';
    const reason=el('input','',el('label','Alasan alokasi (3–240 karakter)',form));
    reason.maxLength=240;reason.autocomplete='off';
    const preview=el('p','',form);
    const confirm=el('label','',form),consent=el('input','',confirm);consent.type='checkbox';
    confirm.append('Saya menyetujui alokasi ini untuk '+account.name+' · '+target.slice(-8));
    let approved=null;
    const values=()=>({units:/^[1-9][0-9]{0,3}$/.test(units.value)?Number(units.value):0,reason:reason.value.trim()});
    const submit=button('Konfirmasi alokasi',async()=>{
     if(!approved||!consent.checked||JSON.stringify(values())!==JSON.stringify(approved))return;
     if(sessionStorage.getItem(key)!==null){await read();return}
     const requestId=crypto.randomUUID();
     try{
      // Persist only the receipt identifier. An uncertain request is recovered with reads only.
      sessionStorage.setItem(key,requestId);
      root.replaceChildren();status('Memeriksa hasil alokasi…');
      const x=await invoke({op:'customerCreditAdminGrant',target,requestId,...approved,balance:d.balance,confirmed:true});
      if(!live())return;
      if(scoped(x)&&x.requestId===requestId&&x.contract==='GASBOLA_CUSTOMER_CREDIT_DECLINED_V1'&&
         x.automaticRetry===false&&Object.hasOwn(declines,x.code)){
       sessionStorage.removeItem(key);await read(declines[x.code]);return;
      }
      if(!validReceipt(x,requestId)||x.units!==approved.units||x.available!==d.balance.available+approved.units||
         x.held!==d.balance.held||x.spent!==d.balance.spent)throw Error('INVALID_RECEIPT');
      await read();
     }catch{recovery()}
    });
    form.append(submit);
    const refresh=()=>{
     approved=null;consent.checked=false;submit.disabled=true;
     const v=values();consent.disabled=!amount(v.units)||!validReason(v.reason);
     preview.textContent=amount(v.units)?'Saldo tersedia setelah alokasi '+(d.balance.available+v.units)+' kredit.':'Masukkan jumlah kredit bulat.';
    };
    units.oninput=reason.oninput=refresh;
    consent.onchange=()=>{approved=consent.checked&&!consent.disabled?values():null;submit.disabled=!approved};
    refresh();
   }catch{recovery()}
  }
  button('Tinjau kredit promosi',()=>read());
 }
 window.GBCustomerCredit=Object.freeze({mount});
})();
