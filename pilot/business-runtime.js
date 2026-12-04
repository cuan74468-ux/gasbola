/* Internal club catalogue pilot. Separate root aggregate; never generic club projection. */
(function(root){'use strict';
const B=typeof module==='object'&&module.exports?require('./business-core'):root.GBBusinessCore;
const categories=['MERCHANDISE','ACADEMY','VENUE'],roles=['OWNER','TREASURER','MATCH_ADMIN','MEMBER'];
const clone=x=>JSON.parse(JSON.stringify(x)),need=(v,c)=>{if(!v)throw Error(c)};
const records=s=>s.businessRecords===undefined?[]:s.businessRecords;
function inspect(s){
 try{const rows=records(s);need(Array.isArray(rows)&&rows.length<=10,'BUSINESS_CAPACITY');need(new Set(rows.map(r=>r.clubId)).size===rows.length,'BUSINESS_INTEGRITY');
 let orders=0;
 for(const r of rows){need(s.clubs.some(c=>c.id===r.clubId)&&B.inspect(r.data).ok,'BUSINESS_INTEGRITY');need(r.data.offers.length<=20&&r.data.orders.length<=100&&r.data.offers.every(o=>categories.includes(o.category)),'BUSINESS_CAPACITY');need(r.data.orders.every(o=>categories.includes(o.category)&&s.members.some(m=>m.clubId===r.clubId&&m.id===o.memberId)),'BUSINESS_INTEGRITY');orders+=r.data.orders.length}
 need(orders<=200,'BUSINESS_CAPACITY');return true}catch{return false}
}
function allowed(s,a,id,cfg){
 return cfg?.enabled===true&&cfg.clubIds.includes(id)&&s.clubs.some(c=>c.id===id&&c.status==='APPROVED')&&s.members.some(m=>m.clubId===id&&m.uid===a.uid&&m.playerOnly!==true&&m.status==='APPROVED'&&roles.includes(m.role));
}
function scope(s,id){
 need(inspect(s),'BUSINESS_INTEGRITY');const row=records(s).find(r=>r.clubId===id);
 return {...s,clubs:s.clubs.map(c=>c.id===id?{...c,businessCore:row?.data??B.blank()}:c)};
}
function project(s,a,cfg){
 need(inspect(s),'BUSINESS_INTEGRITY');return s.clubs.filter(c=>allowed(s,a,c.id,cfg)).map(c=>{
 const m=s.members.find(m=>m.clubId===c.id&&m.uid===a.uid&&m.playerOnly!==true);
 const x=scope(s,c.id),manage=['OWNER','TREASURER'].includes(m.role);
 return {clubId:c.id,manage,member:B.memberProject(x,a,c.id),...(manage?{records:B.project(x,a,c.id)}:{})};
 });
}
function apply(s,a,p,cfg,ctx){
 need(allowed(s,a,p.clubId,cfg),'ACTION_DENIED');need(inspect(s),'BUSINESS_INTEGRITY');
 const action=p.action.slice('business.'.length);
 need(['offer.create','offer.edit','offer.activate','offer.archive','order.create','order.self','order.cancel'].includes(action),'ACTION_DENIED');
 if(action.startsWith('offer.')&&p.offer)need(categories.includes(p.offer.category),'INVALID_INPUT');
 const x=scope(s,p.clubId),result=B.apply(x,a,{...p,action},ctx),data=result.state.clubs.find(c=>c.id===p.clubId).businessCore;
 const next=clone(s);next.businessRecords=records(next).filter(r=>r.clubId!==p.clubId);next.businessRecords.push({clubId:p.clubId,data});
 need(inspect(next),'BUSINESS_CAPACITY');
 // Existing dispatcher owns global revision, receipt and atomic write.
 s.businessRecords=next.businessRecords;
 s.audit.push({...result.event,action:p.action,requestId:p.requestId});
}
const api={inspect,project,apply};if(typeof module==='object'&&module.exports)module.exports=api;else root.GBBusinessRuntime=api;
})(globalThis);
