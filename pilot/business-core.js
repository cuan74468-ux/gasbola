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
 const c=s.clubs.find(x=>x.id===clubId),m=s.members.find(x=>x.clubId===clubId&&x.uid===a.uid);
 need(c&&m&&roles.includes(m.role),'FORBIDDEN');
 need(c.status==='APPROVED'&&m.status==='APPROVED'||allowDraft&&c.status==='PENDING'&&c.privateSetup===true&&c.requestedBy===a.uid&&m.status==='PENDING'&&m.role==='OWNER','FORBIDDEN');return c
}
function blank(){return {offers:[],orders:[],invoices:[]}}
function aggregate(c){return c.businessCore||blank()}
function project(s,a,clubId){return copy(aggregate(access(s,a,clubId,['OWNER','TREASURER'],true)))}
function apply(s,a,p,ctx){
 need(p&&typeof p.action==='string'&&ctx&&typeof ctx.id==='function'&&typeof ctx.now==='string');
 need(Number.isSafeInteger(s.rev)&&p.rev===s.rev,'STALE');
 const draftActions=['offer.create','offer.edit','offer.archive'];
 const c=access(s,a,p.clubId,p.action.startsWith('offer.')?['OWNER']:['OWNER','TREASURER'],draftActions.includes(p.action));
 const b=copy(aggregate(c));const event={clubId:c.id,uid:a.uid,at:ctx.now,action:p.action};
 const id=()=>{const v=ctx.id();need(typeof v==='string'&&v.length>0&&![...b.offers,...b.orders,...b.invoices].some(x=>x.id===v),'DUP_ID');return v};
 const used=offerId=>b.orders.filter(o=>o.offerId===offerId&&o.status!=='CANCELLED').reduce((n,o)=>n+o.quantity,0);
 const fields=x=>{need(CATEGORIES.has(x.category));return {category:x.category,title:label(x.title),unitPrice:int(x.unitPrice,0,10000000),capacity:int(x.capacity,1,10000)}};
 switch(p.action){
 case 'offer.create':{need(b.offers.length<100,'CAPACITY');const o={id:id(),...fields(p.offer||{}),status:'DRAFT',createdAt:ctx.now};b.offers.push(o);event.offerId=o.id;break}
 case 'offer.edit':{const o=find(b.offers,p.offerId);need(o.status!=='ARCHIVED','INVALID_STATE');const v=fields(p.offer||{});need(v.capacity>=used(o.id),'CAPACITY');need(!used(o.id)||v.category===o.category,'INVALID_STATE');Object.assign(o,v);event.offerId=o.id;break}
 case 'offer.activate':{const o=find(b.offers,p.offerId);need(o.status==='DRAFT','INVALID_STATE');o.status='ACTIVE';event.offerId=o.id;break}
 case 'offer.archive':{const o=find(b.offers,p.offerId);need(o.status!=='ARCHIVED','INVALID_STATE');o.status='ARCHIVED';event.offerId=o.id;break}
 case 'order.create':{
   const o=find(b.offers,p.offerId);need(o.status==='ACTIVE','INVALID_STATE');need(o.category!=='MEMBERSHIP','DUE_LINK_REQUIRED');
   const buyer=s.members.find(m=>m.id===p.memberId&&m.clubId===c.id&&m.status==='APPROVED');need(buyer,'FORBIDDEN');
   const q=int(p.quantity,1,10000);need(used(o.id)+q<=o.capacity,'CAPACITY');need(b.orders.length<1000,'CAPACITY');
   const amount=int(q*o.unitPrice,0,1000000000),orderId=id();
   const order={id:orderId,offerId:o.id,memberId:buyer.id,quantity:q,offerTitle:o.title,category:o.category,unitPrice:o.unitPrice,amount,currency:'IDR',status:amount===0?'NO_PAYMENT_REQUIRED':'AWAITING_PAYMENT',createdAt:ctx.now};
   b.orders.push(order);if(amount>0)b.invoices.push({id:id(),orderId,amount,currency:'IDR',status:'UNPAID',createdAt:ctx.now});event.orderId=orderId;break}
 case 'order.cancel':{const o=find(b.orders,p.orderId);need(['AWAITING_PAYMENT','NO_PAYMENT_REQUIRED'].includes(o.status),'INVALID_STATE');const invoice=b.invoices.find(i=>i.orderId===o.id);need(!invoice||invoice.status==='UNPAID','INVALID_STATE');o.status='CANCELLED';o.cancelReason=label(p.reason,180);if(invoice)invoice.status='CANCELLED';event.orderId=o.id;break}
 default:throw Error('ACTION_DENIED');
 }
 // No receipt, cash, dues, fulfillment, public publication or external calls.
 // Atomic return lets the future adapter commit once or reject without mutation.
 const next=copy(s);next.clubs.find(x=>x.id===c.id).businessCore=b;next.rev=s.rev+1;
 return {state:next,event};
}
module.exports={blank,project,apply};
