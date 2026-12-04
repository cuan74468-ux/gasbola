'use strict';
const test=require('node:test'),a=require('node:assert/strict'),B=require('../pilot/business-runtime'),fs=require('node:fs'),vm=require('node:vm');
const copy=x=>JSON.parse(JSON.stringify(x));
function exercise(R){
 let n=0;const s={rev:0,clubs:[{id:'A',status:'APPROVED'},{id:'B',status:'APPROVED'}],members:[{id:'O',uid:'owner',clubId:'A',role:'OWNER',status:'APPROVED'},{id:'P',uid:'player',clubId:'A',role:'MEMBER',status:'APPROVED'},{id:'Q',uid:'peer',clubId:'A',role:'MEMBER',status:'APPROVED'},{id:'X',uid:'other',clubId:'B',role:'OWNER',status:'APPROVED'}],audit:[],cash:[],dues:[]},owner={uid:'owner'},player={uid:'player'},peer={uid:'peer'},other={uid:'other'},cfg={enabled:true,clubIds:['A']},ctx={now:'2026-12-04T00:00:00Z',id:()=>String(++n)},req=(action,p)=>({action:'business.'+action,clubId:'A',rev:s.rev,requestId:'request-'+(++n),...p}),go=(who,action,p)=>{R.apply(s,who,req(action,p),cfg,ctx);s.rev++};
 const product={category:'MERCHANDISE',title:'Jersey klub',unitPrice:50000,capacity:2};
 a.deepEqual(copy(R.project(s,owner,{enabled:false,clubIds:['A']})),[]);a.throws(()=>R.apply(s,owner,req('offer.create',{offer:product}),{enabled:false,clubIds:['A']},ctx),/ACTION_DENIED/);
 go(owner,'offer.create',{offer:product});let id=s.businessRecords[0].data.offers[0].id;a.equal(R.project(s,player,cfg)[0].member.offers.length,0);a.equal(R.project(s,other,cfg).length,0);a.equal(s.clubs[0].businessCore,undefined);
 go(owner,'offer.activate',{offerId:id});a.equal(R.project(s,player,cfg)[0].member.offers.length,1);const before=JSON.stringify(s);
 a.throws(()=>go(player,'order.self',{offerId:id,memberId:'Q',quantity:1,expectedUnitPrice:50000}),/FORBIDDEN/);a.throws(()=>go(player,'order.self',{offerId:id,memberId:'P',quantity:1,expectedUnitPrice:1}),/STALE/);a.equal(JSON.stringify(s),before);
 go(player,'order.self',{offerId:id,memberId:'P',quantity:2,expectedUnitPrice:50000});const b=R.project(s,player,cfg)[0];a.equal(b.records,undefined);a.equal(b.member.invoices[0].amount,100000);a.equal(b.member.invoices[0].status,'UNPAID');a.equal(R.project(s,peer,cfg)[0].member.orders.length,0);
 a.throws(()=>go(peer,'order.self',{offerId:id,memberId:'Q',quantity:1,expectedUnitPrice:50000}),/CAPACITY/);
 go(owner,'order.cancel',{orderId:b.member.orders[0].id,reason:'Uji pembatalan'});a.equal(R.project(s,peer,cfg)[0].member.offers[0].remaining,2);a.equal(R.project(s,player,cfg)[0].member.invoices[0].status,'CANCELLED');a.equal(s.cash.length,0);a.equal(s.dues.length,0);a.equal(R.inspect(s),true);
 s.businessRecords[0].data.invoices[0].amount=1;a.equal(R.inspect(s),false);
}
test('catalogue draft, publication, scoped member order, unpaid invoice, cancellation and no cash mutation',()=>exercise(B));
test('same catalogue lifecycle in exact GAS bundle',()=>{const env={};vm.runInNewContext(fs.readFileSync('gas/pilot/Pilot.gs','utf8'),env);exercise(env.GBBusinessRuntime)});
