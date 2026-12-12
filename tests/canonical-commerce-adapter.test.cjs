'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('assets/supabase/client.js','utf8');
const code=source.slice(source.indexOf(' function commerceProjection('),source.indexOf(' async function commerce(input)'));
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const club=uid(1),membership=uid(2),offer=uid(3),order=uid(4),requestId=uid(5),date='2026-12-12T00:00:00Z';
const projection={contract:'GASBOLA_COMMERCE_V1',clubId:club,manage:false,paymentEnabled:false,summary:null,ledger:null,exceptions:null,moreOffers:false,moreOrders:false,offers:[{id:offer,category:'MERCHANDISE',title:'Jersey',unit_price:10000,capacity:2,remaining:1,revision:2,created_at:date,status:'ACTIVE'}],orders:[{id:order,offer_id:offer,buyer_membership_id:membership,offer_title:'Jersey',category:'MERCHANDISE',unit_price:10000,quantity:1,amount:10000,status:'UNPAID',revision:1,created_at:date,cancelled_at:null,fulfilled_at:null,settlement_state:'NONE',invoice_status:'UNPAID',cancel_blocked:false,receipt_state:null,receipt_entry_id:null}]};
const run=(expression,vars)=>vm.runInNewContext(code+'\n'+expression,{uuid:x=>typeof x==='string'&&/^[0-9a-f-]{36}$/.test(x),revision:x=>Number.isSafeInteger(x)&&x>=0,club,membership,...vars});
test('commerce projection rejects scope leakage, payment enablement and impossible totals',()=>{
 const read=d=>run('commerceProjection(d,club,false,membership)',{d});
 a.equal(read(projection),projection);
 for(const d of [{...projection,clubId:uid(99)},{...projection,paymentEnabled:true},{...projection,orders:[{...projection.orders[0],buyer_membership_id:uid(99)}]},{...projection,orders:[{...projection.orders[0],amount:9}]},{...projection,offers:[{...projection.offers[0],remaining:3}]},{...projection,offers:[{...projection.offers[0],status:'DRAFT'}]}])a.throws(()=>read(d),/INVALID_COMMERCE_RESPONSE/);
});
test('commerce command receipts bind request, status and price snapshot',()=>{
 const input={action:'ORDER',requestId,target:offer,expected:2,payload:{quantity:1,expectedUnitPrice:10000}};
 const d={contract:'GASBOLA_COMMERCE_V1',clubId:club,requestId,paymentEnabled:false,id:order,revision:1,status:'UNPAID',amount:10000};
 const read=x=>run('commerceCommandReceipt(d,club,input)',{d:x,input});
 a.equal(read(d),d);
 for(const x of [{...d,requestId:uid(99)},{...d,amount:999},{...d,status:'NO_PAYMENT_REQUIRED'},{...d,paymentEnabled:true}])a.throws(()=>read(x),/INVALID_COMMERCE_RESPONSE/);
 a.match(fs.readFileSync('assets/supabase/preview-config.js','utf8'),/"originalCommerceCandidate": false/);
 a.match(source,/config\.originalCommerceCandidate!==true/);
});

test('settlement projection follows journal state and preserves fulfillment after reversal',()=>{const read=d=>run('commerceProjection(d,club,false,membership)',{d});const q=projection.orders[0],d={...projection,orders:[{...q,settlement_state:'RECORDED',invoice_status:'PAID',cancel_blocked:true}]};a.equal(read(d),d);a.throws(()=>read({...d,orders:[{...d.orders[0],settlement_state:'REVERSED'}]}),/INVALID_COMMERCE_RESPONSE/);const reversed={...projection,orders:[{...q,settlement_state:'REVERSED',fulfilled_at:date,cancel_blocked:true}]};a.equal(read(reversed),reversed);});

test('authoritative receipt projection and full-club totals are manager-only and internally consistent',()=>{
 const q=projection.orders[0],entry=uid(6);
 const summary=['ACADEMY','MERCHANDISE','VENUE'].map(category=>({category,active_orders:category==='MERCHANDISE'?1:0,cancelled_orders:0,fulfilled_orders:0,order_value:category==='MERCHANDISE'?10000:0,linked_receipts:0,open_invoice_value:category==='MERCHANDISE'?10000:0}));
 const ledger={cash_in:10000,cash_out:0,cash_balance:10000,membership_receipts:0,commerce_receipts:0,unattributed_receipts:10000,net_receipts:10000,net_expense:0,correction_count:0,open_dues_count:0,open_dues_value:0,reconciled:true};
 const exceptions={receipt_count:1,receipt_value:10000,link_required_count:1,receipt_review_count:0,fulfilled_unpaid_count:0,fulfilled_unpaid_value:0,paid_unfulfilled_count:0,more_receipts:false,receipts:[{id:entry,title:'Commerce '+order,amount_idr:10000,recorded_at:date,order_id:order,reason:'LINK_REQUIRED'}]};
 const d={...projection,manage:true,summary,ledger,exceptions,orders:[{...q,cancel_blocked:true,receipt_state:'ELIGIBLE',receipt_entry_id:entry}]};
 const read=x=>run('commerceProjection(d,club,true,membership)',{d:x});
 a.equal(read(d),d);
 const page={...d,orders:[],moreOrders:false};a.equal(read(page),page); 
 for(const x of [{...d,summary:null},{...d,summary:[summary[0],summary[0],summary[2]]},{...d,summary:summary.map(v=>({...v,linked_receipts:1}))},{...d,orders:[{...d.orders[0],cancel_blocked:false}]},{...d,orders:[{...d.orders[0],receipt_entry_id:null}]},{...d,orders:[{...d.orders[0],receipt_state:'REVIEW'}]}])a.throws(()=>read(x),/INVALID_COMMERCE_RESPONSE/);
 a.throws(()=>run('commerceProjection(d,club,false,membership)',{d:{...projection,summary}}),/INVALID_COMMERCE_RESPONSE/);
 a.throws(()=>run('commerceProjection(d,club,false,membership)',{d:{...projection,orders:[{...q,receipt_entry_id:entry}]}}),/INVALID_COMMERCE_RESPONSE/);
});

test('canonical journal report preserves corrections and refuses arithmetic or scope forgery',()=>{
 const summary=['ACADEMY','MERCHANDISE','VENUE'].map(category=>({category,active_orders:0,cancelled_orders:0,fulfilled_orders:0,order_value:0,linked_receipts:0,open_invoice_value:0}));
 const ledger={cash_in:35000,cash_out:10000,cash_balance:25000,membership_receipts:20000,commerce_receipts:0,unattributed_receipts:5000,net_receipts:25000,net_expense:0,correction_count:1,open_dues_count:2,open_dues_value:40000,reconciled:true};
 const exceptions={receipt_count:1,receipt_value:5000,link_required_count:0,receipt_review_count:0,fulfilled_unpaid_count:0,fulfilled_unpaid_value:0,paid_unfulfilled_count:0,more_receipts:false,receipts:[{id:uid(7),title:'Sponsor receipt',amount_idr:5000,recorded_at:date,order_id:null,reason:'UNATTRIBUTED'}]};
 const d={...projection,manage:true,summary,ledger,exceptions,orders:[]};
 const read=x=>run('commerceProjection(d,club,true,membership)',{d:x});
 a.equal(read(d),d);
 for(const l of [null,{...ledger,cash_balance:35000},{...ledger,net_receipts:35000},{...ledger,commerce_receipts:1000},{...ledger,reconciled:false},{...ledger,open_dues_value:-1}])a.throws(()=>read({...d,ledger:l}),/INVALID_COMMERCE_RESPONSE/);
 for(const ex of [null,{...exceptions,receipt_value:4000},{...exceptions,more_receipts:true},{...exceptions,link_required_count:1},{...exceptions,receipts:[{...exceptions.receipts[0],reason:'LINK_REQUIRED'}]},{...exceptions,receipts:[{...exceptions.receipts[0],amount_idr:1000}]}])a.throws(()=>read({...d,exceptions:ex}),/INVALID_COMMERCE_RESPONSE/);
 a.throws(()=>run('commerceProjection(d,club,false,membership)',{d:{...projection,exceptions}}),/INVALID_COMMERCE_RESPONSE/);
 const secondPage={...d,exceptions:{...exceptions,receipt_count:51,receipt_value:5000,more_receipts:false}};
 a.equal(run('commerceProjection(d,club,true,membership,50)',{d:secondPage}),secondPage);
 a.throws(()=>run('commerceProjection(d,club,true,membership,0)',{d:secondPage}),/INVALID_COMMERCE_RESPONSE/);
 const emptyPage={...secondPage,exceptions:{...secondPage.exceptions,receipts:[]}};
 a.equal(run('commerceProjection(d,club,true,membership,100)',{d:emptyPage}),emptyPage);
 const discrepant={...d,ledger:{...ledger,cash_out:11000,cash_balance:24000,reconciled:false}};a.equal(read(discrepant),discrepant);
 a.throws(()=>run('commerceProjection(d,club,false,membership)',{d:{...projection,ledger}}),/INVALID_COMMERCE_RESPONSE/);
});

test('cross-domain attribution never treats external payment evidence as cash',()=>{
 const attribution={membership:'JOURNAL_LINKED',commerce:'JOURNAL_LINKED',openMabar:'EXTERNAL_EVIDENCE_ONLY',sponsorship:'NOT_JOURNAL_LINKED',competition:'NOT_JOURNAL_LINKED',includedInCash:false,externalEvents:{verified_count:2,verified_value:50000,refund_count:1,refund_value:25000,late_received_count:1,late_received_value:10000,late_refund_count:0,late_refund_value:0}};
 const code=source.slice(source.indexOf(' function businessFinanceAttribution('),source.indexOf(' function commerceRecoveryReceipt('));
 const read=x=>vm.runInNewContext(code+'\nbusinessFinanceAttribution(value)',{value:x});
 a.equal(read(attribution),attribution);
 for(const x of [{...attribution,includedInCash:true},{...attribution,sponsorship:'JOURNAL_LINKED'},{...attribution,openMabar:'JOURNAL_LINKED'},{...attribution,externalEvents:{...attribution.externalEvents,late_refund_value:1}},{...attribution,externalEvents:{...attribution.externalEvents,verified_value:-1}}])a.throws(()=>read(x),/INVALID_COMMERCE_RESPONSE/);
});

test('personal terminal receipts enforce exact fields and cannot imply pending or payment',()=>{
 const row={request_id:uid(6),requested_at:date,action:'ORDER',state:'COMMITTED',target_id:order,result_status:'UNPAID',amount:10000};
 const d={contract:'GASBOLA_COMMERCE_RECEIPT_HISTORY_V1',clubId:club,offset:0,paymentEnabled:false,rows:[row],more:false};
 const code=source.slice(source.indexOf(' function commerceReceiptHistory('),source.indexOf(' function commerceRecoveryReceipt('));
 const read=x=>vm.runInNewContext(code+'\ncommerceReceiptHistory(d,club,0)',{d:x,club,uuid:x=>typeof x==='string'&&/^[0-9a-f-]{36}$/.test(x)});
 a.equal(read(d),d);
 a.equal(read({...d,rows:[{...row,state:'ABANDONED',target_id:null,result_status:null,amount:null}]}).rows.length,1);
 for(const x of [{...d,offset:50},{...d,paymentEnabled:true},{...d,rows:[row,row]},{...d,rows:[{...row,payload:{}}]},{...d,rows:[{...row,state:'PENDING'}]},{...d,rows:[{...row,amount:-1}]},{...d,rows:[{...row,state:'ABANDONED'}]}])a.throws(()=>read(x),/INVALID_COMMERCE_RESPONSE/);
});
