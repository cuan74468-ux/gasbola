'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('assets/supabase/client.js','utf8');
const code=source.slice(source.indexOf(' function commerceProjection('),source.indexOf(' async function commerce(input)'));
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const club=uid(1),membership=uid(2),offer=uid(3),order=uid(4),requestId=uid(5),date='2026-12-12T00:00:00Z';
const projection={contract:'GASBOLA_COMMERCE_V1',clubId:club,manage:false,paymentEnabled:false,moreOffers:false,moreOrders:false,offers:[{id:offer,category:'MERCHANDISE',title:'Jersey',unit_price:10000,capacity:2,remaining:1,revision:2,created_at:date,status:'ACTIVE'}],orders:[{id:order,offer_id:offer,buyer_membership_id:membership,offer_title:'Jersey',category:'MERCHANDISE',unit_price:10000,quantity:1,amount:10000,status:'UNPAID',revision:1,created_at:date,cancelled_at:null,fulfilled_at:null,settlement_state:'NONE',invoice_status:'UNPAID'}]};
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

test('settlement projection follows journal state and preserves fulfillment after reversal',()=>{const read=d=>run('commerceProjection(d,club,false,membership)',{d});const q=projection.orders[0],d={...projection,orders:[{...q,settlement_state:'RECORDED',invoice_status:'PAID'}]};a.equal(read(d),d);a.throws(()=>read({...d,orders:[{...d.orders[0],settlement_state:'REVERSED'}]}),/INVALID_COMMERCE_RESPONSE/);const reversed={...projection,orders:[{...q,settlement_state:'REVERSED',fulfilled_at:date}]};a.equal(read(reversed),reversed);});
