'use strict';
// Offline server adapter contract. No real database, HTTP, provider or payment calls.
// Caller must resolve actor from verified session and hold the club-state lock.
// Persist the returned state as a single atomic commit; do not persist individual fields.
const B=require('./business-core');
const need=(v,c)=>{if(!v)throw Error(c)},copy=x=>JSON.parse(JSON.stringify(x));
function enabled(config,clubId){return config?.enabled===true&&Array.isArray(config.clubIds)&&config.clubIds.includes(clubId)}
function allowed(state,actor,clubId,config){
 need(enabled(config,clubId)&&actor?.demo!==true&&actor?.adminMode!==true,'BUSINESS_DISABLED');
 return B.project(state,actor,clubId);
}
function view(state,actor,clubId,config){return allowed(state,actor,clubId,config)}
function execute(state,actor,request,config,ctx){
 need(request&&typeof request.clubId==='string'&&typeof request.requestId==='string'&&/^[A-Za-z0-9-]{16,80}$/.test(request.requestId),'INVALID_REQUEST');
 need(ctx&&typeof ctx.hash==='function'&&Array.isArray(state.receipts)&&Array.isArray(state.audit),'BUSINESS_SCHEMA');
 const current=allowed(state,actor,request.clubId,config);
 const digest=ctx.hash(JSON.stringify(request));need(typeof digest==='string'&&digest.length>0,'INVALID_REQUEST');
 const existing=state.receipts.find(r=>r.uid===actor.uid&&r.id===request.requestId);
 if(existing){need(existing.digest===digest,'INVALID_REQUEST');return {state,view:current,replayed:true}}
 need(Number.isSafeInteger(state.rev)&&request.rev===state.rev,'STALE');
 const result=B.apply(state,actor,request,ctx),next=result.state;
 next.receipts.push({uid:actor.uid,id:request.requestId,digest});
 if(next.receipts.length>300)next.receipts.shift();
 next.audit.push({...result.event,requestId:request.requestId});
 return {state:next,view:B.project(next,actor,request.clubId),replayed:false};
}
// Existing generic projections must not expose businessCore even to platform admin.
// Access is available only from the dedicated, explicitly gated view above.
function redactClubProjection(projection){
 const safe=copy(projection);
 if(Array.isArray(safe.clubs))for(const c of safe.clubs)delete c.businessCore;
 return safe;
}
module.exports={view,execute,redactClubProjection};
