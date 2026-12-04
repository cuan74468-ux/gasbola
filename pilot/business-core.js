'use strict';
// Internal transaction candidate. Not wired into GAS or the live workspace.
// Caller must authenticate actor, acquire the existing club-state lock, enforce
// request receipt/revision checks, and persist returned state + audit atomically.
const CATEGORIES=new Set(['MEMBERSHIP','MABAR','SEASON','TOURNAMENT','SPONSOR','MERCHANDISE','ACADEMY','VENUE']);
const copy=x=>JSON.parse(JSON.stringify(x));
function need(v,code='INVALID_INPUT'){if(!v)throw Error(code)}
function int(v,min,max){need(Number.isSafeInteger(v)&&v>=min&&v<=max);return v}
function label(v,max=80){need(typeof v==='string'&&v.trim().length>=2&&v.trim().length<=max);return v.trim()}
function find(xs,id){const x=xs.find(y=>y.id===id);need(x,'NOT_FOUND');return x}
function access(s,a,clubId,roles,allowDraft=false){
 need(a&&typeof a.uid==='string'&&a.uid,'FORBIDDEN');
 const c=s.clubs.find(x=>x.id===clubId),m=s.members.find(x=>x.clubId===clubId&&x.uid===a.uid&&x.playerOnly!==true);
 need(c&&m&&roles.includes(m.role),'FORBIDDEN');
 need(c.status==='APPROVED'&&m.status==='APPROVED'||allowDraft&&c.status==='PENDING'&&c.privateSetup===true&&c.requestedBy===a.uid&&m.status==='PENDING'&&m.role==='OWNER','FORBIDDEN');return c
}
function blank(){return {offers:[],orders:[],invoices:[]}}
function aggregate(c){return c.businessCore===undefined?blank():c.businessCore}
function inspect(b){
 const issues=new Set(),check=(v,c)=>{if(!v)issues.add(c)},integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max,validId=v=>typeof v==='string'&&v.length>0,validText=(v,max)=>typeof v==='string'&&v.trim()===v&&v.length>=2&&v.length<=max;
 if(!b||!['offers','orders','invoices'].every(k=>Array.isArray(b[k])))return {ok:false,issues:['BUSINESS_SCHEMA']};
 if([...b.offers,...b.orders,...b.invoices].some(x=>!x||typeof x!=='object'||Array.isArray(x)))return {ok:false,issues:['BUSINESS_SCHEMA']};
 const all=[...b.offers,...b.orders,...b.invoices],ids=all.map(x=>x.id);
 check(ids.every(validId)&&new Set(ids).size===ids.length,'BUSINESS_ID');
 check(b.offers.length<=100&&b.orders.length<=1000&&b.invoices.length<=1000,'BUSINESS_CAPACITY');
 const offers=new Map(b.offers.map(x=>[x.id,x])),orders=new Map(b.orders.map(x=>[x.id,x]));
 for(const o of b.offers){
  check(CATEGORIES.has(o.category)&&validText(o.title,80)&&integer(o.unitPrice,0,10000000)&&integer(o.capacity,1,10000)&&['DRAFT','ACTIVE','ARCHIVED'].includes(o.status),'OFFER_SCHEMA');
  check(b.orders.filter(x=>x.offerId===o.id&&x.status!=='CANCELLED').reduce((n,x)=>n+x.quantity,0)<=o.capacity,'RESERVATION_CAPACITY');
 }
 for(const o of b.orders){
  const offer=offers.get(o.offerId),invoices=b.invoices.filter(i=>i.orderId===o.id),cancelled=o.status==='CANCELLED';
  check(offer&&CATEGORIES.has(o.category)&&o.category!=='MEMBERSHIP'&&validId(o.memberId)&&validText(o.offerTitle,80)&&integer(o.quantity,1,10000)&&integer(o.unitPrice,0,10000000)&&integer(o.amount,0,1000000000)&&o.amount===o.unitPrice*o.quantity&&o.currency==='IDR','ORDER_SCHEMA');
  check(['AWAITING_PAYMENT','NO_PAYMENT_REQUIRED','CANCELLED'].includes(o.status)&&(cancelled?validText(o.cancelReason,180):o.status===(o.amount===0?'NO_PAYMENT_REQUIRED':'AWAITING_PAYMENT')),'ORDER_STATUS');
  check(o.amount===0?invoices.length===0:invoices.length===1&&invoices[0].amount===o.amount&&invoices[0].status===(cancelled?'CANCELLED':'UNPAID'),'INVOICE_LINK');
 }
 for(const i of b.invoices){check(orders.has(i.orderId)&&integer(i.amount,1,1000000000)&&i.currency==='IDR'&&['UNPAID','CANCELLED'].includes(i.status),'INVOICE_SCHEMA')}
 return {ok:issues.size===0,issues:[...issues]};
}
function verified(b){need(inspect(b).ok,'BUSINESS_INTEGRITY');return b}
function project(s,a,clubId){return copy(verified(aggregate(access(s,a,clubId,['OWNER','TREASURER'],true))))}
function memberProject(s,a,clubId){
 const c=access(s,a,clubId,['OWNER','TREASURER','MATCH_ADMIN','PLAYER']),b=verified(aggregate(c)),m=s.members.find(x=>x.clubId===clubId&&x.uid===a.uid&&x.playerOnly!==true);
 const orders=b.orders.filter(o=>o.memberId===m.id);
 return copy({offers:b.offers.filter(o=>o.status==='ACTIVE').map(o=>({id:o.id,category:o.category,title:o.title,unitPrice:o.unitPrice,remaining:o.capacity-b.orders.filter(x=>x.offerId===o.id&&x.status!=='CANCELLED').reduce((n,x)=>n+x.quantity,0)})),orders,invoices:b.invoices.filter(i=>orders.some(o=>o.id===i.orderId))});
}
function apply(s,a,p,ctx){
 need(p&&typeof p.action==='string'&&ctx&&typeof ctx.id==='function'&&typeof ctx.now==='string');
 need(Number.isSafeInteger(s.rev)&&p.rev===s.rev,'STALE');
 const draftActions=['offer.create','offer.edit','offer.archive'];
 const c=access(s,a,p.clubId,p.action.startsWith('offer.')?['OWNER']:p.action==='order.self'?['OWNER','TREASURER','MATCH_ADMIN','PLAYER']:['OWNER','TREASURER'],draftActions.includes(p.action));
 const b=copy(verified(aggregate(c)));const event={clubId:c.id,uid:a.uid,at:ctx.now,action:p.action};
 const id=()=>{const v=ctx.id();need(typeof v==='string'&&v.length>0&&![...b.offers,...b.orders,...b.invoices].some(x=>x.id===v),'DUP_ID');return v};
 const used=offerId=>b.orders.filter(o=>o.offerId===offerId&&o.status!=='CANCELLED').reduce((n,o)=>n+o.quantity,0);
 const fields=x=>{need(CATEGORIES.has(x.category));return {category:x.category,title:label(x.title),unitPrice:int(x.unitPrice,0,10000000),capacity:int(x.capacity,1,10000)}};
 switch(p.action){
 case 'offer.create':{need(b.offers.length<100,'CAPACITY');const o={id:id(),...fields(p.offer||{}),status:'DRAFT',createdAt:ctx.now};b.offers.push(o);event.offerId=o.id;break}
 case 'offer.edit':{const o=find(b.offers,p.offerId);need(o.status!=='ARCHIVED','INVALID_STATE');const v=fields(p.offer||{});need(v.capacity>=used(o.id),'CAPACITY');need(!used(o.id)||v.category===o.category,'INVALID_STATE');Object.assign(o,v);event.offerId=o.id;break}
 case 'offer.activate':{const o=find(b.offers,p.offerId);need(o.status==='DRAFT','INVALID_STATE');o.status='ACTIVE';event.offerId=o.id;break}
 case 'offer.archive':{const o=find(b.offers,p.offerId);need(o.status!=='ARCHIVED','INVALID_STATE');o.status='ARCHIVED';event.offerId=o.id;break}
 case 'order.self':case 'order.create':{
   const o=find(b.offers,p.offerId);need(o.status==='ACTIVE','INVALID_STATE');need(o.category!=='MEMBERSHIP','DUE_LINK_REQUIRED');
   const buyer=s.members.find(m=>m.id===p.memberId&&m.clubId===c.id&&m.status==='APPROVED');need(buyer&&buyer.playerOnly!==true&&(p.action!=='order.self'||buyer.uid===a.uid),'FORBIDDEN');
   need(p.action!=='order.self'||p.expectedUnitPrice===o.unitPrice,'STALE');const q=int(p.quantity,1,10000);need(used(o.id)+q<=o.capacity,'CAPACITY');need(b.orders.length<1000,'CAPACITY');
   const amount=int(q*o.unitPrice,0,1000000000),orderId=id();
   const order={id:orderId,offerId:o.id,memberId:buyer.id,quantity:q,offerTitle:o.title,category:o.category,unitPrice:o.unitPrice,amount,currency:'IDR',status:amount===0?'NO_PAYMENT_REQUIRED':'AWAITING_PAYMENT',createdAt:ctx.now};
   b.orders.push(order);if(amount>0)b.invoices.push({id:id(),orderId,amount,currency:'IDR',status:'UNPAID',createdAt:ctx.now});event.orderId=orderId;break}
 case 'order.cancel':{const o=find(b.orders,p.orderId);need(['AWAITING_PAYMENT','NO_PAYMENT_REQUIRED'].includes(o.status),'INVALID_STATE');const invoice=b.invoices.find(i=>i.orderId===o.id);need(!invoice||invoice.status==='UNPAID','INVALID_STATE');o.status='CANCELLED';o.cancelReason=label(p.reason,180);if(invoice)invoice.status='CANCELLED';event.orderId=o.id;break}
 default:throw Error('ACTION_DENIED');
 }
 // No receipt, cash, dues, fulfillment, public publication or external calls.
 // Atomic return lets the future adapter commit once or reject without mutation.
 verified(b);const next=copy(s);next.clubs.find(x=>x.id===c.id).businessCore=b;next.rev=s.rev+1;
 return {state:next,event};
}
module.exports={blank,project,memberProject,apply,inspect};
